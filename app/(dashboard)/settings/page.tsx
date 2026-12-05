import type { Metadata } from 'next';
import { countDemoTransactions } from '@/lib/demo';
import { createClient } from '@/lib/supabase/server';
import { SettingsWorkspace } from '@/components/settings/SettingsWorkspace';

export const metadata: Metadata = {
  title: 'Settings',
};

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const supabase = await createClient();
  const demoCount = await countDemoTransactions(supabase);

  return <SettingsWorkspace initialDemoTxCount={demoCount} />;
}
