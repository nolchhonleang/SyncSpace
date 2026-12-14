'use client';

import { AuthGuard } from '@/components/auth/auth-guard';
import { OfflineBanner } from '@/components/layout/offline-banner';

export default function AppRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <OfflineBanner />
      {children}
    </AuthGuard>
  );
}
