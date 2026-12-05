'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Download, Tags, Upload, X } from 'lucide-react';
import {
  createCategory,
  deleteCategory,
  updateCategory,
  type CategoryInput,
  type CategoryUpdateInput,
} from '@/lib/categories';
import { getTodayIsoDate } from '@/lib/format';
import { createClient } from '@/lib/supabase/client';
import {
  buildTransactionsCsv,
  calculateTransactionTotals,
  createTransaction,
  deleteTransaction,
  getTransactions,
  updateTransaction,
  type TransactionFilters,
  type TransactionInput,
} from '@/lib/transactions';
import type { Category, Transaction } from '@/types/database';
import { useToast } from '@/components/ui/Toast';
import { TransactionSummaryCards } from '@/components/transactions/TransactionSummaryCards';
import { TransactionForm } from '@/components/transactions/TransactionForm';
import { TransactionFiltersBar } from '@/components/transactions/TransactionFiltersBar';
import { TransactionsTable } from '@/components/transactions/TransactionsTable';
import { CategoryManagerModal } from '@/components/transactions/CategoryManagerModal';

interface TransactionsWorkspaceProps {
  initialTransactions: Transaction[];
  initialCategories: Category[];
}

const DEFAULT_FILTERS: TransactionFilters = {
  type: 'all',
  categoryId: 'all',
  startDate: '',
  endDate: '',
  search: '',
};

function TransactionsWorkspace({
  initialTransactions,
  initialCategories,
}: TransactionsWorkspaceProps) {
  const toast = useToast();
  const [transactions, setTransactions] =
    useState<Transaction[]>(initialTransactions);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [filters, setFilters] = useState<TransactionFilters>(DEFAULT_FILTERS);
  const [loadingList, setLoadingList] = useState(false);

  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  const isFirstRender = useRef(true);
  const activeFiltersRef = useRef<TransactionFilters>(DEFAULT_FILTERS);

  const categoryMap = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat])),
    [categories]
  );

  const totals = useMemo(
    () => calculateTransactionTotals(transactions),
    [transactions]
  );

  const fetchFilteredTransactions = useCallback(
    async (nextFilters: TransactionFilters) => {
      if (
        nextFilters.startDate &&
        nextFilters.endDate &&
        nextFilters.startDate > nextFilters.endDate
      ) {
        return;
      }

      setLoadingList(true);
      try {
        const supabase = createClient();
        const rows = await getTransactions(supabase, nextFilters);
        setTransactions(rows);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : 'Failed to load transactions.'
        );
      } finally {
        setLoadingList(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    activeFiltersRef.current = filters;

    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      void fetchFilteredTransactions(filters);
    }, 250);

    return () => window.clearTimeout(timer);
  }, [filters, fetchFilteredTransactions]);

  async function handleAddTransaction(input: TransactionInput): Promise<boolean> {
    try {
      const supabase = createClient();
      await createTransaction(supabase, input);
      toast.success('Transaction added.');
      await fetchFilteredTransactions(activeFiltersRef.current);
      return true;
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to add transaction.'
      );
      return false;
    }
  }

  async function handleUpdateTransaction(
    input: TransactionInput
  ): Promise<boolean> {
    if (!editingTransaction) return false;
    try {
      const supabase = createClient();
      await updateTransaction(supabase, editingTransaction.id, input);
      toast.success('Transaction updated.');
      setEditingTransaction(null);
      await fetchFilteredTransactions(activeFiltersRef.current);
      return true;
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update transaction.'
      );
      return false;
    }
  }

  async function handleDeleteTransaction(id: string): Promise<void> {
    try {
      const supabase = createClient();
      await deleteTransaction(supabase, id);
      toast.success('Transaction deleted.');
      await fetchFilteredTransactions(activeFiltersRef.current);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete transaction.'
      );
    }
  }

  async function handleCreateCategory(input: CategoryInput): Promise<boolean> {
    try {
      const supabase = createClient();
      const created = await createCategory(supabase, input);
      setCategories((prev) =>
        [...prev, created].sort(
          (a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name)
        )
      );
      toast.success(`Category "${created.name}" added.`);
      return true;
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to add category.'
      );
      return false;
    }
  }

  async function handleUpdateCategory(
    id: string,
    input: CategoryUpdateInput
  ): Promise<boolean> {
    try {
      const supabase = createClient();
      const updated = await updateCategory(supabase, id, input);
      setCategories((prev) =>
        prev
          .map((cat) => (cat.id === id ? updated : cat))
          .sort(
            (a, b) =>
              a.type.localeCompare(b.type) || a.name.localeCompare(b.name)
          )
      );
      toast.success(`Category "${updated.name}" updated.`);
      return true;
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update category.'
      );
      return false;
    }
  }

  async function handleDeleteCategory(id: string): Promise<boolean> {
    try {
      const supabase = createClient();
      await deleteCategory(supabase, id);
      setCategories((prev) => prev.filter((cat) => cat.id !== id));
      setTransactions((prev) =>
        prev.map((tx) =>
          tx.category_id === id ? { ...tx, category_id: null } : tx
        )
      );
      if (filters.categoryId === id) {
        setFilters((prev) => ({ ...prev, categoryId: 'all' }));
      }
      toast.success('Category deleted.');
      return true;
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete category.'
      );
      return false;
    }
  }

  function handleExportCsv() {
    if (transactions.length === 0) {
      toast.error('No transactions to export.');
      return;
    }
    const csv = buildTransactionsCsv(transactions, categoryMap);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `coinsight-transactions-${getTodayIsoDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${transactions.length} transactions to CSV.`);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Transactions
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Add, filter, and manage your income and expenses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/transactions/import"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800"
          >
            <Upload className="h-4 w-4" />
            Import statement
          </Link>
          <button
            type="button"
            disabled={transactions.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4 text-slate-500" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setCategoryModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <Tags className="h-4 w-4 text-slate-500" />
            Manage Categories
          </button>
        </div>
      </div>

      {/* Filtered Totals */}
      <TransactionSummaryCards totals={totals} count={transactions.length} />

      {/* Add Transaction Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-4 text-sm font-semibold text-slate-900">
          Add Transaction
        </h2>
        <TransactionForm
          categories={categories}
          submitLabel="Add Transaction"
          onSubmit={handleAddTransaction}
        />
      </section>

      {/* Filters */}
      <TransactionFiltersBar
        filters={filters}
        categories={categories}
        onChange={setFilters}
        onReset={() => setFilters(DEFAULT_FILTERS)}
      />

      {/* Transactions Table */}
      <TransactionsTable
        transactions={transactions}
        categoryMap={categoryMap}
        loading={loadingList}
        onEdit={setEditingTransaction}
        onDelete={handleDeleteTransaction}
      />

      {/* Edit Transaction Modal */}
      {editingTransaction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-tx-modal-title"
        >
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="edit-tx-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Edit Transaction
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEditingTransaction(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <TransactionForm
              key={editingTransaction.id}
              categories={categories}
              initialTransaction={editingTransaction}
              submitLabel="Save Changes"
              onSubmit={handleUpdateTransaction}
              onCancel={() => setEditingTransaction(null)}
            />
          </div>
        </div>
      )}

      {/* Category Manager Modal */}
      <CategoryManagerModal
        open={categoryModalOpen}
        categories={categories}
        onClose={() => setCategoryModalOpen(false)}
        onCreate={handleCreateCategory}
        onUpdate={handleUpdateCategory}
        onDelete={handleDeleteCategory}
      />
    </div>
  );
}

export { TransactionsWorkspace };
