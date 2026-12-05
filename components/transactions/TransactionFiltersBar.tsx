'use client';

import { Search, RotateCcw } from 'lucide-react';
import type { TransactionFilters } from '@/lib/transactions';
import type { Category } from '@/types/database';

interface TransactionFiltersBarProps {
  filters: TransactionFilters;
  categories: Category[];
  onChange: (next: TransactionFilters) => void;
  onReset: () => void;
}

export function TransactionFiltersBar({
  filters,
  categories,
  onChange,
  onReset,
}: TransactionFiltersBarProps) {
  const hasInvalidDateRange =
    Boolean(filters.startDate) &&
    Boolean(filters.endDate) &&
    (filters.startDate as string) > (filters.endDate as string);

  const hasActiveFilters =
    (filters.type && filters.type !== 'all') ||
    (filters.categoryId && filters.categoryId !== 'all') ||
    Boolean(filters.startDate) ||
    Boolean(filters.endDate) ||
    Boolean(filters.search?.trim());

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        {/* Search */}
        <div className="sm:col-span-2 lg:col-span-4">
          <label
            htmlFor="tx-search"
            className="block text-xs font-medium text-slate-600"
          >
            Search
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute top-2 left-3 h-4 w-4 text-slate-400" />
            <input
              id="tx-search"
              type="search"
              value={filters.search ?? ''}
              onChange={(e) =>
                onChange({ ...filters, search: e.target.value })
              }
              placeholder="Search description..."
              className="block w-full rounded-lg border border-slate-300 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
        </div>

        {/* Type */}
        <div className="lg:col-span-2">
          <label
            htmlFor="tx-filter-type"
            className="block text-xs font-medium text-slate-600"
          >
            Type
          </label>
          <select
            id="tx-filter-type"
            value={filters.type ?? 'all'}
            onChange={(e) =>
              onChange({
                ...filters,
                type: e.target.value as TransactionFilters['type'],
              })
            }
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          >
            <option value="all">All types</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </div>

        {/* Category */}
        <div className="lg:col-span-2">
          <label
            htmlFor="tx-filter-category"
            className="block text-xs font-medium text-slate-600"
          >
            Category
          </label>
          <select
            id="tx-filter-category"
            value={filters.categoryId ?? 'all'}
            onChange={(e) =>
              onChange({ ...filters, categoryId: e.target.value })
            }
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name} ({cat.type})
              </option>
            ))}
            <option value="uncategorized">Uncategorized</option>
          </select>
        </div>

        {/* Start Date */}
        <div className="lg:col-span-2">
          <label
            htmlFor="tx-filter-start"
            className="block text-xs font-medium text-slate-600"
          >
            From
          </label>
          <input
            id="tx-filter-start"
            type="date"
            value={filters.startDate ?? ''}
            onChange={(e) =>
              onChange({ ...filters, startDate: e.target.value })
            }
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
        </div>

        {/* End Date */}
        <div className="lg:col-span-2">
          <label
            htmlFor="tx-filter-end"
            className="block text-xs font-medium text-slate-600"
          >
            To
          </label>
          <input
            id="tx-filter-end"
            type="date"
            value={filters.endDate ?? ''}
            onChange={(e) =>
              onChange({ ...filters, endDate: e.target.value })
            }
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
        </div>
      </div>

      {(hasInvalidDateRange || hasActiveFilters) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div>
            {hasInvalidDateRange && (
              <p className="text-xs text-rose-600">
                Start date must be on or before end date.
              </p>
            )}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
