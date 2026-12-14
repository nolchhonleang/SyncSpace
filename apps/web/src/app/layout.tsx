import type { Metadata } from 'next';
import { DM_Sans, Source_Sans_3 } from 'next/font/google';
import { Providers } from '@/components/providers';
import './globals.css';

const display = DM_Sans({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['500', '600', '700'],
});

const sans = Source_Sans_3({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: {
    default: 'SyncSpace',
    template: '%s · SyncSpace',
  },
  description: 'Real-time collaborative workspace for teams that ship together.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${display.variable} ${sans.variable} font-sans`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
