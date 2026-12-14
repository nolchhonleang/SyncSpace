'use client';

import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { workspacesApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';

export default function MembersPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const members = useQuery({
    queryKey: ['members', workspaceId],
    queryFn: () =>
      workspacesApi.members(workspaceId) as Promise<
        Array<{
          role: string;
          user: { id: string; displayName: string; email: string; lastActiveAt?: string | null };
        }>
      >,
  });
  const invite = useMutation({
    mutationFn: () => workspacesApi.invite(workspaceId, { email, role: 'MEMBER' }),
    onSuccess: async (res) => {
      setEmail('');
      setInviteToken((res as { inviteToken?: string }).inviteToken ?? null);
      await qc.invalidateQueries({ queryKey: ['members', workspaceId] });
    },
  });

  if (members.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner label="Loading members…" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Members</h1>
        <p className="text-sm text-ink-muted">Manage roles and invitations.</p>
      </div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          invite.mutate();
        }}
      >
        <input
          className="input w-72"
          type="email"
          placeholder="invite@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <button type="submit" className="btn-primary" disabled={invite.isPending}>
          Invite
        </button>
      </form>
      {inviteToken ? (
        <p className="break-all text-xs text-ink-subtle">Dev invite token: {inviteToken}</p>
      ) : null}
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface-raised shadow-soft">
        {(members.data ?? []).map((m) => (
          <li key={m.user.id} className="flex items-center justify-between px-4 py-3">
            <div>
              <p className="font-medium">{m.user.displayName}</p>
              <p className="text-xs text-ink-subtle">{m.user.email}</p>
            </div>
            <span className="rounded-md bg-surface-muted px-2 py-1 text-xs font-medium">{m.role}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
