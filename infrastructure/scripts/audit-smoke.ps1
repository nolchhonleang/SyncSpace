$ErrorActionPreference = 'Stop'

$alice = Invoke-RestMethod -Method POST -Uri http://localhost:4000/api/v1/auth/login -ContentType 'application/json' -Body '{"email":"alice@syncspace.dev","password":"Password123!"}'
$bob = Invoke-RestMethod -Method POST -Uri http://localhost:4000/api/v1/auth/login -ContentType 'application/json' -Body '{"email":"bob@syncspace.dev","password":"Password123!"}'
$ah = @{ Authorization = "Bearer $($alice.accessToken)" }
$bh = @{ Authorization = "Bearer $($bob.accessToken)" }

$slug = "audit-private-" + (Get-Random)
$orgBody = @{ name = 'Audit Private Org'; slug = $slug } | ConvertTo-Json
$org = Invoke-RestMethod -Method POST -Uri http://localhost:4000/api/v1/organizations -Headers $ah -ContentType 'application/json' -Body $orgBody
$privWs = $org.defaultWorkspace.id

try {
  Invoke-WebRequest "http://localhost:4000/api/v1/workspaces/$privWs" -Headers $bh -UseBasicParsing | Out-Null
  Write-Output 'bob_access=LEAK'
} catch {
  Write-Output ("bob_access=" + [int]$_.Exception.Response.StatusCode)
}

try {
  Invoke-WebRequest "http://localhost:4000/api/v1/analytics/dashboard?workspaceId=$privWs" -Headers $bh -UseBasicParsing | Out-Null
  Write-Output 'bob_analytics=LEAK'
} catch {
  Write-Output ("bob_analytics=" + [int]$_.Exception.Response.StatusCode)
}

$ws = Invoke-RestMethod http://localhost:4000/api/v1/workspaces -Headers $bh
Write-Output ("bob_workspaces=" + $ws.Count)

$shared = '8cf3692f-a20c-40ab-9569-4c1e5d1ceafc'
$mine = Invoke-RestMethod "http://localhost:4000/api/v1/tasks/mine?workspaceId=$shared" -Headers $ah
$taskId = $mine[0].id
$clientId = 'audit-' + (Get-Random)
$syncBody = @{
  workspaceId = $shared
  operations = @(
    @{
      clientId = $clientId
      entityType = 'task'
      entityId = $taskId
      operation = 'update'
      payload = @{ title = 'Presence sync title'; status = 'IN_PROGRESS'; priority = 'URGENT' }
    }
  )
} | ConvertTo-Json -Depth 8

$sync = Invoke-RestMethod -Method POST -Uri http://localhost:4000/api/v1/sync/push -Headers $ah -ContentType 'application/json' -Body $syncBody
Write-Output ("sync_status=" + $sync.results[0].status)

$upload = curl.exe -s -w "%{http_code}" -o "$env:TEMP\syncspace-upload.json" -H "Authorization: Bearer $($alice.accessToken)" -F "file=@README.md;type=text/markdown" -F "workspaceId=$shared" http://localhost:4000/api/v1/files/upload
Write-Output ("upload_http=" + $upload)
Get-Content "$env:TEMP\syncspace-upload.json" | Select-Object -First 1

$search = Invoke-RestMethod "http://localhost:4000/api/v1/search?workspaceId=$shared&q=Launch" -Headers $ah
Write-Output ("search_projects=" + $search.results.projects.Count)

$mark = Invoke-RestMethod -Method PATCH -Uri http://localhost:4000/api/v1/notifications/read-all -Headers $ah
Write-Output ("mark_all=" + $mark.message)
