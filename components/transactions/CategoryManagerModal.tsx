'use client';

import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { CategoryInput, CategoryUpdateInput } from '@/lib/categories';
import type { Category, CategoryType } from '@/types/database';

const PRESET_COLORS = [
  '#f97316',
  '#6366f1',
  '#06b6d4',
  '#ec4899',
  '#eab308',
  '#a855f7',
  '#ef4444',
  '#22c55e',
  '#14b8a6',
  '#64748b',
];

interface CategoryManagerModalProps {
  open: boolean;
  categories: Category[];
  onClose: () => void;
  onCreate: (input: CategoryInput) => Promise<boolean>;
  onUpdate: (id: string, input: CategoryUpdateInput) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}

export function CategoryManagerModal({
  open,
  categories,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: CategoryManagerModalProps) {
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<CategoryType>('expense');
  const [newColor, setNewColor] = useState('#6366f1');
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#64748b');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (!open) return null;

  async function handleAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = newName.trim();

    if (!trimmed) {
      setAddError('Category name is required.');
      return;
    }
    if (trimmed.length > 40) {
      setAddError('Category name must be 40 characters or less.');
      return;
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(newColor)) {
      setAddError('Choose a valid hex color.');
      return;
    }
    const duplicate = categories.some(
      (c) =>
        c.type === newType && c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setAddError(`"${trimmed}" already exists for ${newType}.`);
      return;
    }

    setAddError(null);
    setAdding(true);
    try {
      const ok = await onCreate({
        name: trimmed,
        type: newType,
        color: newColor,
      });
      if (ok) {
        setNewName('');
      }
    } finally {
      setAdding(false);
    }
  }

  function startEdit(cat: Category) {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
    setEditError(null);
    setConfirmDeleteId(null);
  }

  async function handleSaveEdit(cat: Category) {
    const trimmed = editName.trim();
    if (!trimmed) {
      setEditError('Name is required.');
      return;
    }
    if (trimmed.length > 40) {
      setEditError('Name must be 40 characters or less.');
      return;
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(editColor)) {
      setEditError('Invalid hex color.');
      return;
    }
    const duplicate = categories.some(
      (c) =>
        c.id !== cat.id &&
        c.type === cat.type &&
        c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setEditError(`"${trimmed}" already exists for ${cat.type}.`);
      return;
    }

    setEditError(null);
    setSavingEdit(true);
    try {
      const ok = await onUpdate(cat.id, { name: trimmed, color: editColor });
      if (ok) {
        setEditingId(null);
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDelete(id: string) {
    setDeletingId(id);
    try {
      const ok = await onDelete(id);
      if (ok) {
        setConfirmDeleteId(null);
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-modal-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2
              id="category-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Manage Categories
            </h2>
            <p className="text-xs text-slate-500">
              Add, rename, recolor, or remove categories.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Add category form */}
        <form
          onSubmit={handleAdd}
          noValidate
          className="border-b border-slate-200 bg-slate-50/70 p-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label
                htmlFor="new-cat-name"
                className="block text-xs font-medium text-slate-700"
              >
                Category name
              </label>
              <input
                id="new-cat-name"
                type="text"
                maxLength={40}
                placeholder="e.g. Subscriptions"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (addError) setAddError(null);
                }}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="new-cat-type"
                className="block text-xs font-medium text-slate-700"
              >
                Type
              </label>
              <select
                id="new-cat-type"
                value={newType}
                onChange={(e) => setNewType(e.target.value as CategoryType)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>

            <div className="sm:col-span-4">
              <span className="block text-xs font-medium text-slate-700">
                Color
              </span>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Custom category color"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                />
                <button
                  type="submit"
                  disabled={adding}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {adding ? 'Adding...' : 'Add'}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {PRESET_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Select color ${hex}`}
                onClick={() => setNewColor(hex)}
                className={`h-5 w-5 rounded-full border transition ${
                  newColor.toLowerCase() === hex
                    ? 'scale-110 border-slate-900 ring-2 ring-slate-300'
                    : 'border-white shadow-xs'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>

          {addError && (
            <p className="mt-2 text-xs text-rose-600">{addError}</p>
          )}
        </form>

        {/* Category list */}
        <div className="flex-1 overflow-y-auto p-5">
          {categories.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No categories yet. Add one above.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {categories.map((cat) => {
                const isEditing = editingId === cat.id;
                const isConfirmingDelete = confirmDeleteId === cat.id;
                const isDeleting = deletingId === cat.id;

                return (
                  <li key={cat.id} className="py-2.5">
                    {isEditing ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            aria-label="Edit category color"
                            value={editColor}
                            onChange={(e) => setEditColor(e.target.value)}
                            className="h-8 w-9 shrink-0 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                          />
                          <input
                            type="text"
                            maxLength={40}
                            value={editName}
                            onChange={(e) => {
                              setEditName(e.target.value);
                              if (editError) setEditError(null);
                            }}
                            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                          />
                          <button
                            type="button"
                            disabled={savingEdit}
                            aria-label="Save category"
                            onClick={() => handleSaveEdit(cat)}
                            className="rounded-lg bg-slate-900 p-1.5 text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={savingEdit}
                            aria-label="Cancel edit"
                            onClick={() => {
                              setEditingId(null);
                              setEditError(null);
                            }}
                            className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                        {editError && (
                          <p className="text-xs text-rose-600">{editError}</p>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span className="truncate text-sm font-medium text-slate-900">
                            {cat.name}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                              cat.type === 'income'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {cat.type}
                          </span>
                        </div>

                        {isConfirmingDelete ? (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleConfirmDelete(cat.id)}
                              className="rounded bg-rose-600 px-2 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              {isDeleting ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Rename ${cat.name}`}
                              onClick={() => startEdit(cat)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${cat.name}`}
                              onClick={() => {
                                setConfirmDeleteId(cat.id);
                                setEditingId(null);
                              }}
                              className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
