'use client';

import { ChangeEvent, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Files } from 'lucide-react';
import { filesApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { useToastStore } from '@/stores/toast-store';
import { ApiError } from '@/lib/api/client';
import { formatRelative } from '@/lib/utils';

type FileItem = {
  id: string;
  fileName: string;
  mimeType?: string;
  sizeBytes?: number;
  createdAt: string;
};

export default function FilesPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const qc = useQueryClient();
  const toast = useToastStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['files', workspaceId],
    queryFn: async () => {
      const res = (await filesApi.list(workspaceId)) as FileItem[] | { items: FileItem[] };
      return Array.isArray(res) ? res : res.items ?? [];
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => filesApi.remove(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['files', workspaceId] });
      toast.success('File deleted');
    },
    onError: (err) => {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Could not delete file',
      );
    },
  });

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('workspaceId', workspaceId);
      await filesApi.upload(form);
      void qc.invalidateQueries({ queryKey: ['files', workspaceId] });
      toast.success('Upload complete', file.name);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Upload failed';
      setError(message);
      toast.error('Upload failed', message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const onDownload = async (id: string) => {
    try {
      const res = await filesApi.download(id);
      if (res.url) window.open(res.url, '_blank');
      else toast.error('Download unavailable');
    } catch (err) {
      toast.error(
        'Download failed',
        err instanceof ApiError ? err.message : 'Could not download file',
      );
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Files"
        description="Upload and share workspace attachments."
        actions={
          <label className="btn-primary cursor-pointer">
            {uploading ? 'Uploading…' : 'Upload file'}
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              onChange={(e) => void onUpload(e)}
              disabled={uploading}
            />
          </label>
        }
      />
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {isLoading ? (
        <Spinner />
      ) : !data?.length ? (
        <EmptyState
          title="No files yet"
          description="Upload a PDF, image, or document to share with your workspace."
          icon={<Files className="h-5 w-5" aria-hidden />}
          action={
            <button
              type="button"
              className="btn-primary"
              onClick={() => inputRef.current?.click()}
            >
              Choose a file
            </button>
          }
        />
      ) : (
        <div className="card-panel divide-y divide-line">
          {data.map((f) => (
            <div
              key={f.id}
              className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{f.fileName}</p>
                <p className="text-xs text-ink-subtle">
                  {f.mimeType ?? 'file'} · {formatRelative(f.createdAt)}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button type="button" className="btn-ghost" onClick={() => void onDownload(f.id)}>
                  Download
                </button>
                <button
                  type="button"
                  className="btn-ghost text-danger"
                  onClick={() => {
                    if (window.confirm(`Delete ${f.fileName}?`)) remove.mutate(f.id);
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
