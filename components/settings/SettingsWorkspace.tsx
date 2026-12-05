'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Database, FileSpreadsheet, Sparkles, Trash2 } from 'lucide-react';
import { clearDemoData, seedDemoData } from '@/lib/demo';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/Toast';

interface SettingsWorkspaceProps {
  initialDemoTxCount: number;
}

export function SettingsWorkspace({
  initialDemoTxCount,
}: SettingsWorkspaceProps) {
  const router = useRouter();
  const toast = useToast();

  const [demoCount, setDemoCount] = useState(initialDemoTxCount);
  const [seeding, setSeeding] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  async function handleSeed() {
    setSeeding(true);
    try {
      const supabase = createClient();
      const result = await seedDemoData(supabase);
      setDemoCount((prev) => prev + result.transactionsAdded);

      if (
        result.transactionsAdded === 0 &&
        result.budgetsAdded === 0 &&
        !result.goalAdded
      ) {
        toast.success('Demo data is already loaded.');
      } else {
        toast.success(
          `Seeded ${result.transactionsAdded} transactions, ${result.budgetsAdded} budgets${result.goalAdded ? ', and 1 savings goal' : ''}.`
        );
      }
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to seed demo data.'
      );
    } finally {
      setSeeding(false);
    }
  }

  async function handleClear() {
    setClearing(true);
    try {
      const supabase = createClient();
      const result = await clearDemoData(supabase);
      setDemoCount(0);
      setConfirmClear(false);
      toast.success(
        `Cleared ${result.transactionsDeleted} demo transactions${
          result.budgetsDeleted > 0 ? `, ${result.budgetsDeleted} budgets` : ''
        }${result.goalsDeleted > 0 ? `, and ${result.goalsDeleted} goal` : ''}.`
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to clear demo data.'
      );
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage demo data and test workflows.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="rounded-lg bg-slate-100 p-2 text-slate-700">
              <Database className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Demo data
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Populate 6 months of sample INR transactions, budgets, and a
                savings goal, or test the bank statement importer without
                uploading a file.
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              demoCount > 0
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {demoCount > 0
              ? `${demoCount} demo transactions`
              : 'No demo data'}
          </span>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={seeding || clearing}
            onClick={() => void handleSeed()}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {seeding ? 'Seeding demo data...' : 'Seed demo data'}
          </button>

          <Link
            href="/transactions/import?demo=sample"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-slate-500" />
            Try sample statement import
          </Link>

          {confirmClear ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5">
              <span className="text-xs font-medium text-rose-800">
                Remove demo rows only?
              </span>
              <button
                type="button"
                disabled={clearing}
                onClick={() => void handleClear()}
                className="rounded bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {clearing ? 'Clearing...' : 'Confirm clear'}
              </button>
              <button
                type="button"
                disabled={clearing}
                onClick={() => setConfirmClear(false)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={seeding || clearing || demoCount === 0}
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              Clear demo data
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
