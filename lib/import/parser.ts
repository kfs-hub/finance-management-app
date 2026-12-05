export type StatementLayout = 'debit_credit' | 'single_amount';

export interface ColumnMapping {
  headerRowIndex: number;
  layout: StatementLayout;
  dateColumn: number | null;
  descriptionColumn: number | null;
  debitColumn: number | null;
  creditColumn: number | null;
  amountColumn: number | null;
  drCrColumn: number | null;
  balanceColumn: number | null;
}

export interface ParsedAmount {
  amount: number;
  indicator: 'dr' | 'cr' | null;
  isNegative: boolean;
}

export interface ParsedStatementRow {
  rowIndex: number;
  date: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  balance: number | null;
}

export interface ParsedStatementResult {
  rows: string[][];
  mapping: ColumnMapping;
  autoDetected: boolean;
  transactions: ParsedStatementRow[];
}

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024;

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function formatValidDate(year: number, month: number, day: number): string | null {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function expandTwoDigitYear(yy: number): number {
  return yy < 70 ? 2000 + yy : 1900 + yy;
}

export function parseDate(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;

  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    return formatValidDate(raw.getFullYear(), raw.getMonth() + 1, raw.getDate());
  }

  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  // Strip optional time portion (e.g. "2026-12-05T10:30:00" or "05/12/2026 14:22:00")
  const datePart = trimmed.split(/[T\s]+(?=\d{1,2}:\d{2})/)[0].trim();

  // 1. YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(datePart);
  if (isoMatch) {
    return formatValidDate(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3])
    );
  }

  // 2. DD/MM/YYYY or D/M/YYYY (and 2-digit year)
  const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(datePart);
  if (slashMatch) {
    const day = Number(slashMatch[1]);
    const month = Number(slashMatch[2]);
    const rawYear = Number(slashMatch[3]);
    const year = slashMatch[3].length === 2 ? expandTwoDigitYear(rawYear) : rawYear;
    return formatValidDate(year, month, day);
  }

  // 3. DD-MM-YYYY or D-M-YYYY (and 2-digit year)
  const dashMatch = /^(\d{1,2})-(\d{1,2})-(\d{2}|\d{4})$/.exec(datePart);
  if (dashMatch) {
    const day = Number(dashMatch[1]);
    const month = Number(dashMatch[2]);
    const rawYear = Number(dashMatch[3]);
    const year = dashMatch[3].length === 2 ? expandTwoDigitYear(rawYear) : rawYear;
    return formatValidDate(year, month, day);
  }

  // 4. DD MMM YYYY (e.g. "05 Dec 2026", "5-Dec-2026", "05 Dec, 2026")
  const textMonthMatch =
    /^(\d{1,2})[\s-]+([A-Za-z]{3,9}),?[\s-]+(\d{2}|\d{4})$/.exec(datePart);
  if (textMonthMatch) {
    const day = Number(textMonthMatch[1]);
    const month = MONTHS[textMonthMatch[2].toLowerCase()];
    if (!month) return null;
    const rawYear = Number(textMonthMatch[3]);
    const year =
      textMonthMatch[3].length === 2 ? expandTwoDigitYear(rawYear) : rawYear;
    return formatValidDate(year, month, day);
  }

  return null;
}

export function parseAmount(raw: unknown): ParsedAmount | null {
  if (raw === null || raw === undefined) return null;

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    return {
      amount: Math.round(Math.abs(raw) * 100) / 100,
      indicator: null,
      isNegative: raw < 0,
    };
  }

  let text = String(raw).trim();
  if (!text || text === '-' || text === '--' || /^n\/?a$/i.test(text)) {
    return null;
  }

  let indicator: 'dr' | 'cr' | null = null;
  let isNegative = false;

  // Accounting parentheses: (1,200.00)
  if (/^\(.*\)$/.test(text)) {
    isNegative = true;
    text = text.slice(1, -1).trim();
  }

  // Trailing or leading Dr / Cr indicator
  const trailingIndicator = /\b(dr|cr)\.?$/i.exec(text) ?? /(\d)(dr|cr)\.?$/i.exec(text);
  if (trailingIndicator) {
    const token = trailingIndicator[trailingIndicator.length - 1].toLowerCase();
    indicator = token === 'dr' ? 'dr' : 'cr';
    text = text.replace(/(?:\b|\d)\s*(dr|cr)\.?$/i, (match, _grp, offset) => {
      const firstChar = match[0];
      return /\d/.test(firstChar) && offset >= 0 ? firstChar : '';
    }).trim();
  } else {
    const leadingIndicator = /^(dr|cr)\.?\s+/i.exec(text);
    if (leadingIndicator) {
      indicator = leadingIndicator[1].toLowerCase() === 'dr' ? 'dr' : 'cr';
      text = text.slice(leadingIndicator[0].length).trim();
    }
  }

  // Strip currency symbols, labels, commas, and whitespace
  text = text
    .replace(/[₹$€£¥]/g, '')
    .replace(/\b(?:rs\.|rs|inr|usd)(?![a-z])/gi, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '');

  if (!text) return null;

  if (text.startsWith('-')) {
    isNegative = true;
    text = text.slice(1);
  } else if (text.startsWith('+')) {
    text = text.slice(1);
  }

  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text)) {
    return null;
  }

  const parsed = Number(text);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return {
    amount: Math.round(parsed * 100) / 100,
    indicator,
    isNegative,
  };
}

function normalizeHeader(cell: string): string {
  return cell
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/[()₹$]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

type ColumnRole =
  | 'date'
  | 'description'
  | 'debit'
  | 'credit'
  | 'amount'
  | 'drcr'
  | 'balance';

function classifyHeader(header: string): ColumnRole | null {
  const h = normalizeHeader(header);
  if (!h) return null;

  // Check Dr/Cr combined columns before separate Debit/Credit
  if (
    h === 'dr/cr' ||
    h === 'cr/dr' ||
    h === 'dr / cr' ||
    h === 'cr / dr' ||
    h === 'debit/credit' ||
    h === 'drcr' ||
    h === 'txn type' ||
    h === 'transaction type' ||
    h === 'type' ||
    h === 'indicator'
  ) {
    return 'drcr';
  }

  if (
    h === 'date' ||
    h === 'txn date' ||
    h === 'transaction date' ||
    h === 'trans date' ||
    h === 'posting date' ||
    h === 'value date' ||
    h === 'val date' ||
    h.includes('txn date') ||
    h.includes('transaction date') ||
    h.includes('value date')
  ) {
    return 'date';
  }

  if (
    h === 'narration' ||
    h === 'description' ||
    h === 'particulars' ||
    h === 'remarks' ||
    h === 'details' ||
    h === 'transaction details' ||
    h === 'transaction remarks' ||
    h === 'memo' ||
    h.includes('narration') ||
    h.includes('particulars') ||
    h.includes('description')
  ) {
    return 'description';
  }

  if (
    h === 'debit' ||
    h === 'dr' ||
    h === 'withdrawal' ||
    h === 'withdrawals' ||
    h.includes('debit') ||
    h.includes('withdrawal')
  ) {
    return 'debit';
  }

  if (
    h === 'credit' ||
    h === 'cr' ||
    h === 'deposit' ||
    h === 'deposits' ||
    h.includes('credit') ||
    h.includes('deposit')
  ) {
    return 'credit';
  }

  if (
    h === 'balance' ||
    h === 'closing balance' ||
    h === 'running balance' ||
    h === 'available balance' ||
    h.includes('balance')
  ) {
    return 'balance';
  }

  if (
    h === 'amount' ||
    h === 'txn amount' ||
    h === 'transaction amount' ||
    h === 'amt' ||
    h.includes('amount')
  ) {
    return 'amount';
  }

  return null;
}

export function detectColumns(rows: string[][]): {
  mapping: ColumnMapping;
  autoDetected: boolean;
} {
  let bestRowIndex = 0;
  let bestScore = -1;
  let bestRoles: Map<ColumnRole, number> = new Map();

  const maxScan = Math.min(rows.length, 30);

  for (let r = 0; r < maxScan; r++) {
    const row = rows[r];
    if (!row || row.length < 2) continue;

    const roles = new Map<ColumnRole, number>();
    let score = 0;

    for (let c = 0; c < row.length; c++) {
      const role = classifyHeader(row[c] ?? '');
      if (role && !roles.has(role)) {
        roles.set(role, c);
        score += 1;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestRowIndex = r;
      bestRoles = roles;
    }
  }

  const dateColumn = bestRoles.get('date') ?? null;
  const descriptionColumn = bestRoles.get('description') ?? null;
  const debitColumn = bestRoles.get('debit') ?? null;
  const creditColumn = bestRoles.get('credit') ?? null;
  const amountColumn = bestRoles.get('amount') ?? null;
  const drCrColumn = bestRoles.get('drcr') ?? null;
  const balanceColumn = bestRoles.get('balance') ?? null;

  const hasDebitCredit = debitColumn !== null || creditColumn !== null;
  const layout: StatementLayout =
    hasDebitCredit || amountColumn === null ? 'debit_credit' : 'single_amount';

  const hasAmountSource =
    layout === 'debit_credit'
      ? debitColumn !== null && creditColumn !== null
        ? true
        : debitColumn !== null || creditColumn !== null
      : amountColumn !== null;

  const autoDetected =
    bestScore >= 2 &&
    dateColumn !== null &&
    descriptionColumn !== null &&
    hasAmountSource;

  return {
    mapping: {
      headerRowIndex: bestRowIndex,
      layout,
      dateColumn,
      descriptionColumn,
      debitColumn,
      creditColumn,
      amountColumn,
      drCrColumn,
      balanceColumn,
    },
    autoDetected,
  };
}

function parseDrCrCell(raw: string | undefined): 'expense' | 'income' | null {
  if (!raw) return null;
  const val = raw.trim().toLowerCase();
  if (val === 'dr' || val === 'dr.' || val === 'debit' || val === 'withdrawal' || val === 'd') {
    return 'expense';
  }
  if (val === 'cr' || val === 'cr.' || val === 'credit' || val === 'deposit' || val === 'c') {
    return 'income';
  }
  return null;
}

export function extractTransactionsFromRows(
  rows: string[][],
  mapping: ColumnMapping
): ParsedStatementRow[] {
  const results: ParsedStatementRow[] = [];

  for (let i = mapping.headerRowIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((cell) => !cell?.trim())) continue;

    if (mapping.dateColumn === null || mapping.descriptionColumn === null) {
      continue;
    }

    const parsedDate = parseDate(row[mapping.dateColumn]);
    if (!parsedDate) continue;

    const description = (row[mapping.descriptionColumn] ?? '')
      .replace(/\s+/g, ' ')
      .trim();

    let amount: number | null = null;
    let type: 'income' | 'expense' | null = null;

    if (mapping.layout === 'debit_credit') {
      const debitParsed =
        mapping.debitColumn !== null ? parseAmount(row[mapping.debitColumn]) : null;
      const creditParsed =
        mapping.creditColumn !== null ? parseAmount(row[mapping.creditColumn]) : null;

      const debitAmt = debitParsed?.amount ?? 0;
      const creditAmt = creditParsed?.amount ?? 0;

      if (debitAmt > 0 && creditAmt === 0) {
        amount = debitAmt;
        type = 'expense';
      } else if (creditAmt > 0 && debitAmt === 0) {
        amount = creditAmt;
        type = 'income';
      }
    } else if (mapping.amountColumn !== null) {
      const parsed = parseAmount(row[mapping.amountColumn]);
      if (parsed && parsed.amount > 0) {
        amount = parsed.amount;
        const drCrOverride =
          mapping.drCrColumn !== null
            ? parseDrCrCell(row[mapping.drCrColumn])
            : null;

        if (drCrOverride) {
          type = drCrOverride;
        } else if (parsed.indicator === 'dr') {
          type = 'expense';
        } else if (parsed.indicator === 'cr') {
          type = 'income';
        } else {
          type = parsed.isNegative ? 'expense' : 'income';
        }
      }
    }

    if (amount === null || type === null || amount <= 0) continue;

    let balance: number | null = null;
    if (mapping.balanceColumn !== null) {
      const parsedBal = parseAmount(row[mapping.balanceColumn]);
      if (parsedBal) {
        const signed =
          parsedBal.isNegative || parsedBal.indicator === 'dr'
            ? -parsedBal.amount
            : parsedBal.amount;
        balance = Math.round(signed * 100) / 100;
      }
    }

    results.push({
      rowIndex: i,
      date: parsedDate,
      description: description || 'Bank transaction',
      amount,
      type,
      balance,
    });
  }

  return results;
}

async function parseCsvRows(file: File): Promise<string[][]> {
  const Papa = (await import('papaparse')).default;
  const text = await file.text();
  const parsed = Papa.parse<string[]>(text, {
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(parsed.errors[0].message || 'Unable to parse CSV file.');
  }

  return parsed.data.map((row) => row.map((cell) => String(cell ?? '').trim()));
}

async function parseXlsxRows(file: File): Promise<string[][]> {
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const firstSheetName = workbook.SheetNames[0];

  if (!firstSheetName) {
    throw new Error('The Excel workbook contains no sheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });

  return rawRows
    .map((row) =>
      Array.isArray(row) ? row.map((cell) => String(cell ?? '').trim()) : []
    )
    .filter((row) => row.some((cell) => cell.length > 0));
}

interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
}

function reconstructPdfRows(items: PdfTextItem[]): string[][] {
  if (items.length === 0) return [];

  // Sort top-to-bottom (higher y first in PDF coordinates), then left-to-right
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(a.y - b.y) > 3) {
      return b.y - a.y;
    }
    return a.x - b.x;
  });

  const lines: PdfTextItem[][] = [];
  for (const item of sorted) {
    const lastLine = lines[lines.length - 1];
    if (lastLine && Math.abs(lastLine[0].y - item.y) <= 3) {
      lastLine.push(item);
    } else {
      lines.push([item]);
    }
  }

  return lines
    .map((line) => {
      line.sort((a, b) => a.x - b.x);
      const cells: string[] = [];
      let currentCell = '';
      let prevEnd = line[0].x;

      for (let i = 0; i < line.length; i++) {
        const item = line[i];
        const gap = item.x - prevEnd;

        if (i === 0) {
          currentCell = item.str;
        } else if (gap > 10) {
          if (currentCell.trim()) {
            cells.push(currentCell.trim());
          }
          currentCell = item.str;
        } else {
          currentCell += (gap > 1.5 && !currentCell.endsWith(' ') ? ' ' : '') + item.str;
        }

        prevEnd = item.x + Math.max(item.width, 0);
      }

      if (currentCell.trim()) {
        cells.push(currentCell.trim());
      }

      return cells;
    })
    .filter((cells) => cells.length > 0);
}

async function parsePdfRows(file: File): Promise<string[][]> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const allRows: string[][] = [];
  let totalTextChars = 0;

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    const pageItems: PdfTextItem[] = [];
    for (const rawItem of content.items) {
      if ('str' in rawItem && typeof rawItem.str === 'string') {
        const str = rawItem.str;
        if (str.trim().length > 0) {
          totalTextChars += str.trim().length;
          const transform = rawItem.transform as number[];
          pageItems.push({
            str,
            x: transform[4] ?? 0,
            y: transform[5] ?? 0,
            width: rawItem.width ?? 0,
          });
        }
      }
    }

    allRows.push(...reconstructPdfRows(pageItems));
  }

  if (totalTextChars === 0 || allRows.length === 0) {
    throw new Error(
      'No selectable text was found in this PDF (it appears to be a scanned/image PDF). Please export your statement as CSV or XLSX and upload that instead.'
    );
  }

  return allRows;
}

export async function parseStatementFile(
  file: File
): Promise<ParsedStatementResult> {
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new Error('File exceeds the 5 MB size limit.');
  }

  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  let rows: string[][];

  if (ext === 'csv') {
    rows = await parseCsvRows(file);
  } else if (ext === 'xlsx') {
    rows = await parseXlsxRows(file);
  } else if (ext === 'pdf') {
    rows = await parsePdfRows(file);
  } else {
    throw new Error('Unsupported file format. Please upload a .csv, .xlsx, or .pdf file.');
  }

  if (rows.length === 0) {
    throw new Error('The uploaded statement appears to be empty.');
  }

  const { mapping, autoDetected } = detectColumns(rows);
  const transactions = autoDetected
    ? extractTransactionsFromRows(rows, mapping)
    : [];

  return {
    rows,
    mapping,
    autoDetected,
    transactions,
  };
}
