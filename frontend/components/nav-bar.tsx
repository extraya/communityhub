'use client';

import Link from 'next/link';
import { useAuth } from '../lib/auth-context';

export function NavBar() {
  const { user, loading, logout } = useAuth();

  return (
    <nav className="mb-6 flex items-center justify-between border-b border-ink/10 pb-4">
      <Link href="/communities" className="font-display text-xl">
        CommunityHub
      </Link>
      <div className="flex items-center gap-4 text-sm">
        {loading ? null : user ? (
          <>
            <span className="text-ink/60">{user.displayName}</span>
            <button onClick={() => logout()} className="rounded-md px-3 py-1.5 hover:bg-ink/5">
              Log out
            </button>
          </>
        ) : (
          <>
            <Link href="/login" className="rounded-md px-3 py-1.5 hover:bg-ink/5">
              Log in
            </Link>
            <Link href="/register" className="rounded-md bg-accent px-3 py-1.5 text-white hover:bg-accent/90">
              Sign up
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
