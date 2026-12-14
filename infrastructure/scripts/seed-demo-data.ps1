$ErrorActionPreference = 'Stop'

$alice = Invoke-RestMethod -Method POST -Uri http://localhost:4000/api/v1/auth/login -ContentType 'application/json' -Body '{"email":"alice@syncspace.dev","password":"Password123!"}'
$bob = Invoke-RestMethod -Method POST -Uri http://localhost:4000/api/v1/auth/login -ContentType 'application/json' -Body '{"email":"bob@syncspace.dev","password":"Password123!"}'
$ah = @{ Authorization = "Bearer $($alice.accessToken)" }
$bh = @{ Authorization = "Bearer $($bob.accessToken)" }

$memberships = @(Invoke-RestMethod http://localhost:4000/api/v1/workspaces -Headers $ah)
$matches = @($memberships | Where-Object {
  $_.workspace -and ($_.workspace.slug -eq 'product' -or $_.workspace.name -eq 'Product')
})
if ($matches.Count -lt 1) { throw 'Product workspace not found for Alice' }
$product = $matches[0]
$ws = $product.workspace.id
if (-not $ws) { $ws = $product.workspaceId }
if ($ws -is [Array]) { $ws = $ws[0] }
$ws = "$ws".Trim()
if ($ws -notmatch '^[0-9a-fA-F-]{36}$') { throw "Invalid workspace id: $ws" }
Write-Output "workspace=$ws"

# Archive duplicate empty audit projects when possible
$projectPayload = Invoke-RestMethod "http://localhost:4000/api/v1/projects?workspaceId=$ws" -Headers $ah
$projects = if ($projectPayload -is [System.Array]) { @($projectPayload) } elseif ($projectPayload.items) { @($projectPayload.items) } else { @($projectPayload) }
$auditDupes = @($projects | Where-Object { $_.name -eq 'Audit Fix Project' })
if ($auditDupes.Count -gt 1) {
  foreach ($p in ($auditDupes | Select-Object -Skip 1)) {
    try {
      Invoke-RestMethod -Method POST -Uri "http://localhost:4000/api/v1/projects/$($p.id)/archive" -Headers $ah | Out-Null
      Write-Output "archived_duplicate=$($p.id)"
    } catch {
      Write-Output "archive_skip=$($p.id)"
    }
  }
}

# Create showcase project (idempotent-ish: skip if already exists)
$existingPortal = $projects | Where-Object { $_.name -eq 'Customer Portal Redesign' } | Select-Object -First 1
if ($existingPortal) {
  $portal = $existingPortal
  Write-Output "project_existing=$($portal.id)"
} else {
  $portalBody = @{
    workspaceId = $ws
    name = 'Customer Portal Redesign'
    description = 'End-to-end redesign of the customer portal with realtime status and docs.'
    color = '#0EA5E9'
  } | ConvertTo-Json
  $portal = Invoke-RestMethod -Method POST -Uri http://localhost:4000/api/v1/projects -Headers $ah -ContentType 'application/json' -Body $portalBody
  Write-Output "project=$($portal.id)"
}

$dueSoon = (Get-Date).ToUniversalTime().AddDays(3).ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
$dueWeek = (Get-Date).ToUniversalTime().AddDays(7).ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
$dueTwo = (Get-Date).ToUniversalTime().AddDays(14).ToString('yyyy-MM-ddTHH:mm:ss.fffZ')

$tasks = @(
  @{ title = 'Audit current IA and pain points'; status = 'DONE'; priority = 'HIGH' }
  @{ title = 'Define portal information architecture'; status = 'IN_REVIEW'; priority = 'HIGH'; dueDate = $dueSoon }
  @{ title = 'Build billing overview widgets'; status = 'IN_PROGRESS'; priority = 'URGENT'; dueDate = $dueSoon }
  @{ title = 'Implement notification preferences'; status = 'TODO'; priority = 'MEDIUM'; dueDate = $dueWeek }
  @{ title = 'Write onboarding help center draft'; status = 'TODO'; priority = 'MEDIUM'; dueDate = $dueWeek }
  @{ title = 'Accessibility pass on forms'; status = 'BACKLOG'; priority = 'HIGH'; dueDate = $dueTwo }
  @{ title = 'QA regression on mobile checkout'; status = 'BACKLOG'; priority = 'MEDIUM'; dueDate = $dueTwo }
)

$board = Invoke-RestMethod "http://localhost:4000/api/v1/tasks/board/$($portal.id)" -Headers $ah
$existingTitles = @()
if ($board.tasks) { $existingTitles = @($board.tasks | ForEach-Object { $_.title }) }
elseif ($board.columns) {
  foreach ($key in $board.columns.PSObject.Properties.Name) {
    $existingTitles += @($board.columns.$key | ForEach-Object { $_.title })
  }
}

$createdTaskIds = @()
foreach ($t in $tasks) {
  if ($existingTitles -contains $t.title) {
    Write-Output "task_skip=$($t.title)"
    continue
  }
  $body = @{
    projectId = $portal.id
    title = $t.title
    status = $t.status
    priority = $t.priority
  }
  if ($t.dueDate) { $body.dueDate = $t.dueDate }
  $task = Invoke-RestMethod -Method POST -Uri http://localhost:4000/api/v1/tasks -Headers $ah -ContentType 'application/json' -Body ($body | ConvertTo-Json)
  $createdTaskIds += $task.id
  Write-Output "task=$($task.title)"
}

# Ensure project progress reflects DONE tasks even when creates were skipped
$boardRefresh = Invoke-RestMethod "http://localhost:4000/api/v1/tasks/board/$($portal.id)" -Headers $ah
$anyTaskId = $null
if ($boardRefresh.tasks -and $boardRefresh.tasks.Count -gt 0) {
  $anyTaskId = $boardRefresh.tasks[0].id
} elseif ($boardRefresh.columns) {
  foreach ($key in $boardRefresh.columns.PSObject.Properties.Name) {
    $col = @($boardRefresh.columns.$key)
    if ($col.Count -gt 0) { $anyTaskId = $col[0].id; break }
  }
}
if ($anyTaskId) {
  $probe = Invoke-RestMethod "http://localhost:4000/api/v1/tasks/$anyTaskId" -Headers $ah
  Invoke-RestMethod -Method PATCH -Uri "http://localhost:4000/api/v1/tasks/$anyTaskId" -Headers $ah -ContentType 'application/json' -Body (@{ priority = $probe.priority } | ConvertTo-Json) | Out-Null
  Write-Output 'progress_recalc=ok'
}

$billingTask = $null
if ($boardRefresh.tasks) {
  $billingTask = @($boardRefresh.tasks | Where-Object { $_.title -like '*billing*' })[0]
} elseif ($boardRefresh.columns) {
  foreach ($key in $boardRefresh.columns.PSObject.Properties.Name) {
    $hit = @($boardRefresh.columns.$key | Where-Object { $_.title -like '*billing*' })[0]
    if ($hit) { $billingTask = $hit; break }
  }
}
if ($billingTask) {
  $commentBody = @{ body = 'Blocked on billing API contract — syncing with backend tomorrow.' } | ConvertTo-Json
  try {
    Invoke-RestMethod -Method POST -Uri "http://localhost:4000/api/v1/tasks/$($billingTask.id)/comments" -Headers $bh -ContentType 'application/json' -Body $commentBody | Out-Null
    Write-Output 'comment=ok'
  } catch {
    Write-Output 'comment_skip=exists_or_denied'
  }
}

$docTitles = @('Portal Redesign Brief', 'Customer Journey Map Notes')
$docsPayload = Invoke-RestMethod "http://localhost:4000/api/v1/documents?workspaceId=$ws" -Headers $ah
$docs = if ($docsPayload -is [System.Array]) { @($docsPayload) } elseif ($docsPayload.items) { @($docsPayload.items) } else { @() }
foreach ($title in $docTitles) {
  if ($docs | Where-Object { $_.title -eq $title }) {
    Write-Output "doc_skip=$title"
    continue
  }
  $docBody = @{ workspaceId = $ws; title = $title; projectId = $portal.id } | ConvertTo-Json
  $doc = Invoke-RestMethod -Method POST -Uri http://localhost:4000/api/v1/documents -Headers $ah -ContentType 'application/json' -Body $docBody
  Write-Output "doc=$($doc.title)"
}

$channelsPayload = Invoke-RestMethod "http://localhost:4000/api/v1/messages/channels?workspaceId=$ws" -Headers $ah
$channels = if ($channelsPayload -is [System.Array]) { @($channelsPayload) } elseif ($channelsPayload.items) { @($channelsPayload.items) } else { @($channelsPayload) }
$channel = $channels | Where-Object { $_.name -eq 'general' } | Select-Object -First 1
if (-not $channel -and $channels.Count -gt 0) { $channel = $channels[0] }

if ($channel) {
  $msgs = @(
    @{ headers = $ah; text = 'Portal redesign kickoff is live — board and docs are in Customer Portal Redesign.' }
    @{ headers = $bh; text = 'I will take the billing widgets task and post API notes today.' }
    @{ headers = $ah; text = 'Thanks Bob. Let us keep blockers visible in #general and on the board.' }
  )
  foreach ($m in $msgs) {
    $body = @{ content = $m.text } | ConvertTo-Json
    Invoke-RestMethod -Method POST -Uri "http://localhost:4000/api/v1/messages/channels/$($channel.id)" -Headers $m.headers -ContentType 'application/json' -Body $body | Out-Null
  }
  Write-Output "messages=ok channel=$($channel.id)"
} else {
  Write-Output 'messages=skipped_no_channel'
}

try {
  $existingWf = @(Invoke-RestMethod "http://localhost:4000/api/v1/workflows?workspaceId=$ws" -Headers $ah)
  $named = $existingWf | Where-Object { $_.name -eq 'Notify on urgent task' } | Select-Object -First 1
  if ($named) {
    Write-Output "workflow_existing=$($named.id)"
  } else {
    $wfBody = @{
      workspaceId = $ws
      name = 'Notify on urgent task'
      description = 'Ping assignees when an urgent task moves to in progress'
      enabled = $true
      triggerType = 'TASK_UPDATED'
      conditions = @{ field = 'priority'; equals = 'URGENT' }
      actions = @(
        @{ type = 'notify'; config = @{ body = 'Urgent task is now in progress' } }
      )
    } | ConvertTo-Json -Depth 8
    $wf = Invoke-RestMethod -Method POST -Uri "http://localhost:4000/api/v1/workflows?workspaceId=$ws" -Headers $ah -ContentType 'application/json' -Body $wfBody
    Write-Output "workflow=$($wf.id)"
  }
} catch {
  Write-Output ("workflow_skip=" + $_.Exception.Message)
}

# Refresh dashboard cache after data changes
try {
  docker compose exec -T redis redis-cli FLUSHDB | Out-Null
  Write-Output 'redis_flush=ok'
} catch {
  Write-Output 'redis_flush=skip'
}

Write-Output 'seed_demo_data=done'
