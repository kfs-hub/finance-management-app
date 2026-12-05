'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function LogoutPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function performLogout() {
      try {
        const supabase = createClient();
        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError && active) {
          setError(signOutError.message);
          return;
        }
        router.replace('/login');
        router.refresh();
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to sign out.'
          );
        }
      }
    }

    performLogout();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">
          {error ? 'Sign out issue' : 'Signing out...'}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {error ?? 'Ending your session and redirecting to login.'}
        </p>
        <Link
          href="/login"
          className="mt-5 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Go to login
        </Link>
      </div>
    </div>
  );
}
