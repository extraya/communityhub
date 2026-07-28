import type { Metadata } from 'next';
import { AuthProvider } from '../lib/auth-context';
import { ToastProvider } from '../components/toast';
import './globals.css';

export const metadata: Metadata = {
  title: 'CommunityHub',
  description: 'Join communities, share updates, organise meetups.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-body min-h-screen bg-paper text-ink antialiased">
        <ToastProvider>
          <AuthProvider>
            <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">{children}</div>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
