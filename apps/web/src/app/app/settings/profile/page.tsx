'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usersApi } from '@/lib/api/endpoints';
import { useAuthStore } from '@/stores/auth-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { Spinner } from '@/components/ui/spinner';
import { TopNav } from '@/components/layout/top-nav';
import { OfflineBanner } from '@/components/layout/offline-banner';

export default function ProfileSettingsPage() {
  const qc = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspaceId);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [timezone, setTimezone] = useState('UTC');

  const { data, isLoading } = useQuery({
    queryKey: ['users', 'me'],
    queryFn: () =>
      usersApi.me() as Promise<{
        id: string;
        email: string;
        displayName: string;
        bio?: string | null;
        timezone?: string;
        avatarUrl?: string | null;
        emailVerified: boolean;
        createdAt: string;
      }>,
  });

  useEffect(() => {
    if (data) {
      setDisplayName(data.displayName);
      setBio(data.bio ?? '');
      setTimezone(data.timezone ?? 'UTC');
    }
  }, [data]);

  const save = useMutation({
    mutationFn: () => usersApi.updateMe({ displayName, bio, timezone }),
    onSuccess: (updated) => {
      const u = updated as {
        id: string;
        email: string;
        displayName: string;
        avatarUrl: string | null;
        emailVerified: boolean;
        createdAt: string;
      };
      setUser(u);
      void qc.invalidateQueries({ queryKey: ['users', 'me'] });
    },
  });

  const onSave = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <div className="min-h-screen">
      <OfflineBanner />
      <TopNav title="Profile settings" />
      <main className="mx-auto max-w-xl px-4 py-8">
        {workspaceId ? (
          <Link href={`/app/w/${workspaceId}`} className="text-sm text-brand-700 hover:underline">
            ← Back to workspace
          </Link>
        ) : null}

        <h1 className="page-title mt-4">Profile</h1>
        <p className="page-subtitle">Update how you appear across SyncSpace.</p>

        {isLoading ? (
          <Spinner className="mt-8" />
        ) : (
          <form onSubmit={onSave} className="card-panel mt-6 space-y-4 p-5">
            <div>
              <label className="label">Email</label>
              <input className="input" value={data?.email ?? ''} disabled />
            </div>
            <div>
              <label className="label" htmlFor="displayName">
                Display name
              </label>
              <input
                id="displayName"
                className="input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="bio">
                Bio
              </label>
              <textarea
                id="bio"
                className="input min-h-24"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="timezone">
                Timezone
              </label>
              <input
                id="timezone"
                className="input"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary" disabled={save.isPending}>
              Save profile
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
