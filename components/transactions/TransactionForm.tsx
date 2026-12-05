'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { getTodayIsoDate } from '@/lib/format';
import type { TransactionInput } from '@/lib/transactions';
import type { Category, CategoryType, Transaction } from '@/types/database';

interface TransactionFormProps {
  categories: Category[];
  initialTransaction?: Transaction;
  submitLabel: string;
  onSubmit: (input: TransactionInput) => Promise<boolean>;
  onCancel?: () => void;
}

interface FormErrors {
  amount?: string;
  date?: string;
  description?: string;
}

export function TransactionForm({
  categories,
  initialTransaction,
  submitLabel,
  onSubmit,
  onCancel,
}: TransactionFormProps) {
  const defaultType: CategoryType = initialTransaction?.type ?? 'expense';
  const [type, setType] = useState<CategoryType>(defaultType);
  const [amount, setAmount] = useState(
    initialTransaction ? String(initialTransaction.amount) : ''
  );
  const [categoryId, setCategoryId] = useState<string>(
    initialTransaction?.category_id ??
      categories.find((c) => c.type === defaultType)?.id ??
      ''
  );
  const [date, setDate] = useState(
    initialTransaction?.date ?? getTodayIsoDate()
  );
  const [description, setDescription] = useState(
    initialTransaction?.description ?? ''
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const availableCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  function handleTypeChange(nextType: CategoryType) {
    setType(nextType);
    const matchesCurrent = categories.some(
      (c) => c.id === categoryId && c.type === nextType
    );
    if (!matchesCurrent) {
      const firstMatch = categories.find((c) => c.type === nextType);
      setCategoryId(firstMatch?.id ?? '');
    }
  }

  function validate(): TransactionInput | null {
    const nextErrors: FormErrors = {};

    const parsedAmount = Number(amount);
    if (!amount.trim()) {
      nextErrors.amount = 'Amount is required.';
    } else if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = 'Enter a valid amount greater than 0.';
    } else if (parsedAmount > 9999999999.99) {
      nextErrors.amount = 'Amount exceeds maximum allowed value.';
    }

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      nextErrors.date = 'Select a valid date.';
    }

    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      nextErrors.description = 'Description is required.';
    } else if (trimmedDesc.length > 200) {
      nextErrors.description = 'Description must be 200 characters or less.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return null;
    }

    const validCategoryId = availableCategories.some((c) => c.id === categoryId)
      ? categoryId
      : null;

    return {
      type,
      amount: Math.round(parsedAmount * 100) / 100,
      category_id: validCategoryId,
      date,
      description: trimmedDesc,
    };
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const payload = validate();
    if (!payload) return;

    setSubmitting(true);
    try {
      const ok = await onSubmit(payload);
      if (ok && !initialTransaction) {
        setAmount('');
        setDescription('');
        setDate(getTodayIsoDate());
        setErrors({});
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
        {/* Type */}
        <div className="lg:col-span-2">
          <span className="block text-xs font-medium text-slate-700">Type</span>
          <div className="mt-1 grid grid-cols-2 rounded-lg border border-slate-300 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`rounded-md px-2 py-1.5 text-xs font-medium transition ${
                type === 'expense'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`rounded-md px-2 py-1.5 text-xs font-medium transition ${
                type === 'income'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Income
            </button>
          </div>
        </div>

        {/* Amount */}
        <div className="lg:col-span-2">
          <label
            htmlFor={initialTransaction ? 'edit-tx-amount' : 'add-tx-amount'}
            className="block text-xs font-medium text-slate-700"
          >
            Amount (₹)
          </label>
          <div className="relative mt-1">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
              ₹
            </span>
            <input
              id={initialTransaction ? 'edit-tx-amount' : 'add-tx-amount'}
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
              }}
              className={`block w-full rounded-lg border py-1.5 pr-3 pl-7 text-sm text-slate-900 focus:outline-none focus:ring-1 ${
                errors.amount
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                  : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900'
              }`}
            />
          </div>
          {errors.amount && (
            <p className="mt-1 text-xs text-rose-600">{errors.amount}</p>
          )}
        </div>

        {/* Category */}
        <div className="lg:col-span-3">
          <label
            htmlFor={initialTransaction ? 'edit-tx-category' : 'add-tx-category'}
            className="block text-xs font-medium text-slate-700"
          >
            Category
          </label>
          <select
            id={initialTransaction ? 'edit-tx-category' : 'add-tx-category'}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          >
            {availableCategories.length === 0 ? (
              <option value="">Uncategorized</option>
            ) : (
              <>
                {availableCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
                <option value="">Uncategorized</option>
              </>
            )}
          </select>
        </div>

        {/* Date */}
        <div className="lg:col-span-2">
          <label
            htmlFor={initialTransaction ? 'edit-tx-date' : 'add-tx-date'}
            className="block text-xs font-medium text-slate-700"
          >
            Date
          </label>
          <input
            id={initialTransaction ? 'edit-tx-date' : 'add-tx-date'}
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
            }}
            className={`mt-1 block w-full rounded-lg border px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-1 ${
              errors.date
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900'
            }`}
          />
          {errors.date && (
            <p className="mt-1 text-xs text-rose-600">{errors.date}</p>
          )}
        </div>

        {/* Description */}
        <div className="sm:col-span-2 lg:col-span-3">
          <label
            htmlFor={
              initialTransaction ? 'edit-tx-description' : 'add-tx-description'
            }
            className="block text-xs font-medium text-slate-700"
          >
            Description
          </label>
          <input
            id={
              initialTransaction ? 'edit-tx-description' : 'add-tx-description'
            }
            type="text"
            maxLength={200}
            placeholder="e.g. Grocery run"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description) {
                setErrors((prev) => ({ ...prev, description: undefined }));
              }
            }}
            className={`mt-1 block w-full rounded-lg border px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 ${
              errors.description
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900'
            }`}
          />
          {errors.description && (
            <p className="mt-1 text-xs text-rose-600">{errors.description}</p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
