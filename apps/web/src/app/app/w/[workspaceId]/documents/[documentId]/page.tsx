'use client';

import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { documentsApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';

const CollaborativeEditor = dynamic(
  () =>
    import('@/components/editor/collaborative-editor').then((m) => m.CollaborativeEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center">
        <Spinner className="h-6 w-6" />
      </div>
    ),
  },
);

export default function DocumentEditorPage() {
  const { documentId } = useParams<{ documentId: string }>();

  const { data, isLoading } = useQuery({
    queryKey: ['document', documentId],
    queryFn: () => documentsApi.get(documentId) as Promise<{ id: string; title: string }>,
  });

  if (isLoading) return <Spinner className="mt-8" />;
  if (!data) return <p className="text-danger">Document not found.</p>;

  return (
    <div className="space-y-4">
      <CollaborativeEditor documentId={data.id} title={data.title} />
    </div>
  );
}
