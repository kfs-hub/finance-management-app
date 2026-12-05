'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  FileSpreadsheet,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { upsertCategoryRules } from '@/lib/category-rules';
import { formatCurrency, getCurrentMonth } from '@/lib/format';
import {
  autoCategorize,
  extractKeywordSuggestion,
} from '@/lib/import/categorize';
import { generateImportHash } from '@/lib/import/hash';
import {
  extractTransactionsFromRows,
  MAX_IMPORT_FILE_BYTES,
  parseStatementFile,
  type ColumnMapping,
  type ParsedStatementRow,
  type StatementLayout,
} from '@/lib/import/parser';
import { createClient } from '@/lib/supabase/client';
import {
  bulkCreateImportedTransactions,
  getExistingImportHashes,
} from '@/lib/transactions';
import type { Category, CategoryRule, CategoryType } from '@/types/database';
import { useToast } from '@/components/ui/Toast';

interface StatementImporterProps {
  categories: Category[];
  userRules: CategoryRule[];
  initialDemoMode?: boolean;
}

function remapDateToMonth(dateStr: string, targetMonth: string): string {
  const [, , dayPart] = dateStr.split('-');
  const day = Number(dayPart) || 1;
  const [y, m] = targetMonth.split('-').map(Number);
  if (!y || !m) return dateStr;
  const maxDay = new Date(y, m, 0).getDate();
  return `${targetMonth}-${String(Math.min(day, maxDay)).padStart(2, '0')}`;
}

interface PreviewRow {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: CategoryType;
  categoryId: string | null;
  importHash: string;
  isDuplicate: boolean;
  duplicateReason: 'db' | 'file' | null;
  selected: boolean;
  rememberRule: boolean;
  ruleKeyword: string;
}

export function StatementImporter({
  categories,
  userRules,
  initialDemoMode = false,
}: StatementImporterProps) {
  const router = useRouter();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const demoLoadedRef = useRef(false);

  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [showMapping, setShowMapping] = useState(false);
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [demoRemapMonth, setDemoRemapMonth] = useState<string | null>(
    initialDemoMode ? getCurrentMonth() : null
  );

  const buildPreviewRows = useCallback(
    async (parsedRows: ParsedStatementRow[]) => {
      const hashes = await Promise.all(
        parsedRows.map((row) =>
          generateImportHash({
            date: row.date,
            description: row.description,
            amount: row.amount,
            balance: row.balance,
          })
        )
      );

      const supabase = createClient();
      const existingDbHashes = await getExistingImportHashes(supabase, hashes);
      const seenInFile = new Set<string>();

      const built: PreviewRow[] = parsedRows.map((row, idx) => {
        const hash = hashes[idx];
        const inDb = existingDbHashes.has(hash);
        const inFile = seenInFile.has(hash);
        seenInFile.add(hash);

        const isDuplicate = inDb || inFile;
        const duplicateReason = inDb ? 'db' : inFile ? 'file' : null;
        const categoryId = autoCategorize(
          row.description,
          row.type,
          categories,
          userRules
        );

        return {
          id: `${row.rowIndex}-${idx}-${hash.slice(0, 8)}`,
          date: row.date,
          description: row.description,
          amount: row.amount,
          type: row.type,
          categoryId,
          importHash: hash,
          isDuplicate,
          duplicateReason,
          selected: !isDuplicate,
          rememberRule: false,
          ruleKeyword: extractKeywordSuggestion(row.description),
        };
      });

      setPreviewRows(built);
    },
    [categories, userRules]
  );

  const processFile = useCallback(
    async (file: File, overrideMonth: string | null = null) => {
      setParseError(null);
      setFileName(file.name);
      setDemoRemapMonth(overrideMonth);

      if (file.size > MAX_IMPORT_FILE_BYTES) {
        const msg = 'File size exceeds 5 MB limit.';
        setParseError(msg);
        toast.error(msg);
        return;
      }

      setParsing(true);
      try {
        const result = await parseStatementFile(file);
        setRawRows(result.rows);
        setMapping(result.mapping);
        setShowMapping(!result.autoDetected);

        if (result.autoDetected) {
          if (result.transactions.length === 0) {
            setPreviewRows([]);
            setParseError(
              'Columns were detected, but no valid transaction rows were found. Try adjusting the column mapping.'
            );
            setShowMapping(true);
          } else {
            const adjusted = overrideMonth
              ? result.transactions.map((row) => ({
                  ...row,
                  date: remapDateToMonth(row.date, overrideMonth),
                }))
              : result.transactions;
            await buildPreviewRows(adjusted);
          }
        } else {
          setPreviewRows([]);
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Failed to parse statement file.';
        setParseError(msg);
        setRawRows([]);
        setMapping(null);
        setPreviewRows([]);
        toast.error(msg);
      } finally {
        setParsing(false);
      }
    },
    [buildPreviewRows, toast]
  );

  useEffect(() => {
    if (!initialDemoMode || demoLoadedRef.current) return;
    demoLoadedRef.current = true;

    async function loadSampleStatement() {
      try {
        const response = await fetch('/sample-statement.csv');
        if (!response.ok) {
          throw new Error('Could not load sample-statement.csv.');
        }
        const text = await response.text();
        const file = new File([text], 'sample-statement.csv', {
          type: 'text/csv',
        });
        await processFile(file, getCurrentMonth());
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Failed to load sample statement.';
        setParseError(msg);
        toast.error(msg);
      }
    }

    void loadSampleStatement();
  }, [initialDemoMode, processFile, toast]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  async function handleApplyMapping() {
    if (!mapping || rawRows.length === 0) return;

    const hasAmountSource =
      mapping.layout === 'debit_credit'
        ? mapping.debitColumn !== null || mapping.creditColumn !== null
        : mapping.amountColumn !== null;

    if (
      mapping.dateColumn === null ||
      mapping.descriptionColumn === null ||
      !hasAmountSource
    ) {
      const msg =
        'Select Date, Description, and at least one Amount/Debit/Credit column.';
      setParseError(msg);
      toast.error(msg);
      return;
    }

    setParseError(null);
    setParsing(true);
    try {
      const extracted = extractTransactionsFromRows(rawRows, mapping);
      if (extracted.length === 0) {
        setPreviewRows([]);
        setParseError(
          'No valid transactions matched this column mapping. Check the header row and column selections.'
        );
        return;
      }
      const adjusted = demoRemapMonth
        ? extracted.map((row) => ({
            ...row,
            date: remapDateToMonth(row.date, demoRemapMonth),
          }))
        : extracted;
      await buildPreviewRows(adjusted);
      setShowMapping(false);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to apply column mapping.';
      setParseError(msg);
      toast.error(msg);
    } finally {
      setParsing(false);
    }
  }

  function updateRow(id: string, patch: Partial<PreviewRow>) {
    setPreviewRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, ...patch };
        if (patch.type && patch.type !== row.type) {
          const matchingCats = categories.filter((c) => c.type === patch.type);
          const currentMatches = matchingCats.some(
            (c) => c.id === next.categoryId
          );
          if (!currentMatches) {
            next.categoryId = autoCategorize(
              next.description,
              patch.type,
              categories,
              userRules
            );
          }
        }
        return next;
      })
    );
  }

  function deletePreviewRow(id: string) {
    setPreviewRows((prev) => prev.filter((row) => row.id !== id));
  }

  const summary = useMemo(() => {
    let totalIncome = 0;
    let totalExpenses = 0;
    let selectedCount = 0;
    let duplicatesSkipped = 0;

    for (const row of previewRows) {
      if (row.selected) {
        selectedCount += 1;
        if (row.type === 'income') {
          totalIncome += row.amount;
        } else {
          totalExpenses += row.amount;
        }
      } else if (row.isDuplicate) {
        duplicatesSkipped += 1;
      }
    }

    return {
      rowsFound: previewRows.length,
      selectedCount,
      totalIncome,
      totalExpenses,
      duplicatesSkipped,
    };
  }, [previewRows]);

  const headerRowCells = useMemo(() => {
    if (!mapping || rawRows.length === 0) return [];
    const headerRow = rawRows[mapping.headerRowIndex] ?? [];
    const maxCols = rawRows.reduce(
      (max, r) => Math.max(max, r.length),
      headerRow.length
    );
    return Array.from({ length: maxCols }, (_, idx) => {
      const label = headerRow[idx]?.trim();
      return label ? `Col ${idx + 1}: ${label}` : `Col ${idx + 1}`;
    });
  }, [mapping, rawRows]);

  async function handleConfirmImport() {
    const selectedRows = previewRows.filter((r) => r.selected);
    if (selectedRows.length === 0) {
      toast.error('Select at least one row to import.');
      return;
    }

    for (const row of selectedRows) {
      if (!row.date || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
        toast.error('All selected rows must have a valid date.');
        return;
      }
      if (!row.description.trim()) {
        toast.error('All selected rows must have a description.');
        return;
      }
      if (!Number.isFinite(row.amount) || row.amount <= 0) {
        toast.error('All selected rows must have an amount greater than 0.');
        return;
      }
    }

    setImporting(true);
    try {
      const supabase = createClient();
      const inserted = await bulkCreateImportedTransactions(
        supabase,
        selectedRows.map((row) => ({
          date: row.date,
          description: row.description.trim(),
          amount: Math.round(row.amount * 100) / 100,
          type: row.type,
          category_id: row.categoryId,
          import_hash: row.importHash,
        }))
      );

      const rulesToSave = selectedRows
        .filter((row) => row.rememberRule && row.categoryId && row.ruleKeyword.trim())
        .map((row) => ({
          keyword: row.ruleKeyword.trim().toLowerCase(),
          category_id: row.categoryId as string,
        }));

      if (rulesToSave.length > 0) {
        await upsertCategoryRules(supabase, rulesToSave);
      }

      const skippedMsg =
        summary.duplicatesSkipped > 0
          ? ` (${summary.duplicatesSkipped} duplicate${summary.duplicatesSkipped === 1 ? '' : 's'} skipped)`
          : '';
      toast.success(
        `Imported ${inserted.length} transaction${inserted.length === 1 ? '' : 's'}${skippedMsg}.`
      );
      router.push('/transactions');
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to import transactions.'
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/transactions"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Transactions
          </Link>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">
            Import Bank Statement
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Parsed locally in your browser. Files are never uploaded or stored.
          </p>
        </div>

        <a
          href="/sample-statement.csv"
          download="sample-statement.csv"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <Download className="h-4 w-4 text-slate-500" />
          Sample CSV
        </a>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition ${
          dragging
            ? 'border-slate-900 bg-slate-100'
            : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50/60'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.pdf"
          onChange={handleFileChange}
          className="hidden"
        />
        <div className="rounded-full bg-slate-100 p-3 text-slate-700">
          <UploadCloud className="h-6 w-6" />
        </div>
        <p className="mt-3 text-sm font-medium text-slate-900">
          {parsing
            ? 'Parsing statement...'
            : fileName
              ? `Selected: ${fileName} (click or drop to replace)`
              : 'Drop your statement here, or click to browse'}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Supports CSV, XLSX, and text-based PDF up to 5 MB
        </p>
      </div>

      {parseError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p>{parseError}</p>
        </div>
      )}

      {/* Column Mapping Panel */}
      {mapping && rawRows.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between px-5 py-3.5">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-slate-500" />
              <span className="text-sm font-medium text-slate-900">
                Column Mapping
              </span>
              {!showMapping && previewRows.length > 0 && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                  Auto-detected
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowMapping((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {showMapping ? 'Hide mapping' : 'Adjust mapping'}
            </button>
          </div>

          {showMapping && (
            <div className="space-y-4 border-t border-slate-200 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Header Row
                  </label>
                  <select
                    value={mapping.headerRowIndex}
                    onChange={(e) =>
                      setMapping({
                        ...mapping,
                        headerRowIndex: Number(e.target.value),
                      })
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  >
                    {rawRows.slice(0, 25).map((row, idx) => (
                      <option key={idx} value={idx}>
                        Row {idx + 1}: {row.slice(0, 3).join(' | ').slice(0, 40)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Amount Layout
                  </label>
                  <select
                    value={mapping.layout}
                    onChange={(e) =>
                      setMapping({
                        ...mapping,
                        layout: e.target.value as StatementLayout,
                      })
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  >
                    <option value="debit_credit">
                      Separate Debit / Credit columns
                    </option>
                    <option value="single_amount">Single Amount column</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Date Column
                  </label>
                  <select
                    value={mapping.dateColumn ?? ''}
                    onChange={(e) =>
                      setMapping({
                        ...mapping,
                        dateColumn:
                          e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  >
                    <option value="">-- Select column --</option>
                    {headerRowCells.map((label, idx) => (
                      <option key={idx} value={idx}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Description / Narration Column
                  </label>
                  <select
                    value={mapping.descriptionColumn ?? ''}
                    onChange={(e) =>
                      setMapping({
                        ...mapping,
                        descriptionColumn:
                          e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  >
                    <option value="">-- Select column --</option>
                    {headerRowCells.map((label, idx) => (
                      <option key={idx} value={idx}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                {mapping.layout === 'debit_credit' ? (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Debit / Withdrawal Column
                      </label>
                      <select
                        value={mapping.debitColumn ?? ''}
                        onChange={(e) =>
                          setMapping({
                            ...mapping,
                            debitColumn:
                              e.target.value === ''
                                ? null
                                : Number(e.target.value),
                          })
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                      >
                        <option value="">-- None --</option>
                        {headerRowCells.map((label, idx) => (
                          <option key={idx} value={idx}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Credit / Deposit Column
                      </label>
                      <select
                        value={mapping.creditColumn ?? ''}
                        onChange={(e) =>
                          setMapping({
                            ...mapping,
                            creditColumn:
                              e.target.value === ''
                                ? null
                                : Number(e.target.value),
                          })
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                      >
                        <option value="">-- None --</option>
                        {headerRowCells.map((label, idx) => (
                          <option key={idx} value={idx}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Amount Column
                      </label>
                      <select
                        value={mapping.amountColumn ?? ''}
                        onChange={(e) =>
                          setMapping({
                            ...mapping,
                            amountColumn:
                              e.target.value === ''
                                ? null
                                : Number(e.target.value),
                          })
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                      >
                        <option value="">-- Select column --</option>
                        {headerRowCells.map((label, idx) => (
                          <option key={idx} value={idx}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Dr/Cr Indicator Column (optional)
                      </label>
                      <select
                        value={mapping.drCrColumn ?? ''}
                        onChange={(e) =>
                          setMapping({
                            ...mapping,
                            drCrColumn:
                              e.target.value === ''
                                ? null
                                : Number(e.target.value),
                          })
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                      >
                        <option value="">-- None --</option>
                        {headerRowCells.map((label, idx) => (
                          <option key={idx} value={idx}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Running Balance Column (optional)
                  </label>
                  <select
                    value={mapping.balanceColumn ?? ''}
                    onChange={(e) =>
                      setMapping({
                        ...mapping,
                        balanceColumn:
                          e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  >
                    <option value="">-- None --</option>
                    {headerRowCells.map((label, idx) => (
                      <option key={idx} value={idx}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleApplyMapping()}
                  disabled={parsing}
                  className="rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  Apply mapping
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Preview Table & Summary */}
      {previewRows.length > 0 && (
        <>
          {/* Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-6 text-sm">
              <div>
                <span className="text-slate-500">Rows found: </span>
                <span className="font-semibold text-slate-900">
                  {summary.rowsFound}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Total income: </span>
                <span className="font-semibold text-emerald-700">
                  {formatCurrency(summary.totalIncome)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Total expenses: </span>
                <span className="font-semibold text-rose-700">
                  {formatCurrency(summary.totalExpenses)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Duplicates skipped: </span>
                <span className="font-semibold text-amber-700">
                  {summary.duplicatesSkipped}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={importing || summary.selectedCount === 0}
              onClick={() => void handleConfirmImport()}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {importing
                ? 'Importing...'
                : `Confirm import (${summary.selectedCount})`}
            </button>
          </div>

          {/* Preview Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="w-10 px-3 py-3">
                      <input
                        type="checkbox"
                        aria-label="Toggle all rows"
                        checked={
                          previewRows.length > 0 &&
                          previewRows.every((r) => r.selected)
                        }
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setPreviewRows((prev) =>
                            prev.map((r) => ({ ...r, selected: checked }))
                          );
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-slate-900"
                      />
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Date
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Description
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Amount (₹)
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Type
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Category
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Remember Rule
                    </th>
                    <th scope="col" className="w-12 px-3 py-3 text-right">
                      Del
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {previewRows.map((row) => {
                    const filteredCategories = categories.filter(
                      (c) => c.type === row.type
                    );

                    return (
                      <tr
                        key={row.id}
                        className={
                          row.isDuplicate && !row.selected
                            ? 'bg-amber-50/40 opacity-75'
                            : 'hover:bg-slate-50/70'
                        }
                      >
                        <td className="px-3 py-2.5 align-top">
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.description}`}
                            checked={row.selected}
                            onChange={(e) =>
                              updateRow(row.id, { selected: e.target.checked })
                            }
                            className="mt-2 h-4 w-4 rounded border-slate-300 text-slate-900"
                          />
                        </td>

                        <td className="px-3 py-2.5 align-top">
                          <input
                            type="date"
                            value={row.date}
                            onChange={(e) =>
                              updateRow(row.id, { date: e.target.value })
                            }
                            className="w-36 rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-900"
                          />
                          {row.isDuplicate && (
                            <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                              {row.duplicateReason === 'db'
                                ? 'Duplicate (in DB)'
                                : 'Duplicate (in file)'}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2.5 align-top">
                          <input
                            type="text"
                            maxLength={200}
                            value={row.description}
                            onChange={(e) =>
                              updateRow(row.id, {
                                description: e.target.value,
                              })
                            }
                            className="w-56 rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-900"
                          />
                        </td>

                        <td className="px-3 py-2.5 align-top">
                          <div className="relative w-32">
                            <span className="pointer-events-none absolute inset-y-0 left-2 flex items-center text-xs text-slate-500">
                              ₹
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              value={row.amount}
                              onChange={(e) =>
                                updateRow(row.id, {
                                  amount: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full rounded-md border border-slate-300 py-1 pr-2 pl-5 text-xs font-medium text-slate-900 tabular-nums"
                            />
                          </div>
                        </td>

                        <td className="px-3 py-2.5 align-top">
                          <select
                            value={row.type}
                            onChange={(e) =>
                              updateRow(row.id, {
                                type: e.target.value as CategoryType,
                              })
                            }
                            className={`rounded-md border border-slate-300 px-2 py-1 text-xs font-medium ${
                              row.type === 'income'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            <option value="expense">expense</option>
                            <option value="income">income</option>
                          </select>
                        </td>

                        <td className="px-3 py-2.5 align-top">
                          <select
                            value={row.categoryId ?? ''}
                            onChange={(e) =>
                              updateRow(row.id, {
                                categoryId: e.target.value || null,
                              })
                            }
                            className="w-36 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                          >
                            {filteredCategories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                            <option value="">Uncategorized</option>
                          </select>
                        </td>

                        <td className="px-3 py-2.5 align-top">
                          <label className="flex items-start gap-1.5 text-xs text-slate-600">
                            <input
                              type="checkbox"
                              checked={row.rememberRule}
                              disabled={!row.categoryId}
                              onChange={(e) =>
                                updateRow(row.id, {
                                  rememberRule: e.target.checked,
                                })
                              }
                              className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-slate-900"
                            />
                            <span className="leading-tight">
                              Remember for similar
                            </span>
                          </label>
                          {row.rememberRule && (
                            <input
                              type="text"
                              value={row.ruleKeyword}
                              maxLength={40}
                              placeholder="Keyword"
                              onChange={(e) =>
                                updateRow(row.id, {
                                  ruleKeyword: e.target.value,
                                })
                              }
                              className="mt-1 w-36 rounded border border-slate-300 px-2 py-0.5 text-[11px] text-slate-800"
                            />
                          )}
                        </td>

                        <td className="px-3 py-2.5 text-right align-top">
                          <button
                            type="button"
                            aria-label={`Remove ${row.description}`}
                            onClick={() => deletePreviewRow(row.id)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
