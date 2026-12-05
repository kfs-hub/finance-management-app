const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

function formatCompactUnit(value: number, suffix: string): string {
  const formatted = value.toFixed(1).replace(/\.0$/, '');
  return `₹${formatted}${suffix}`;
}

export function formatCurrencyCompact(amount: number): string {
  if (!Number.isFinite(amount)) {
    return '₹0';
  }

  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);

  if (abs >= 1_00_00_000) {
    return `${sign}${formatCompactUnit(abs / 1_00_00_000, 'Cr')}`;
  }
  if (abs >= 1_00_000) {
    return `${sign}${formatCompactUnit(abs / 1_00_000, 'L')}`;
  }
  if (abs >= 1_000) {
    return `${sign}${formatCompactUnit(abs / 1_000, 'K')}`;
  }

  return `${sign}₹${Math.round(abs)}`;
}

export function formatDate(dateString: string): string {
  const [year, month, day] = dateString.split('-').map(Number);
  if (!year || !month || !day) {
    return dateString;
  }
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getMonthDateRange(month: string): {
  startDate: string;
  endDate: string;
} {
  const [year, mon] = month.split('-').map(Number);
  if (!year || !mon || mon < 1 || mon > 12) {
    const fallback = getCurrentMonth();
    return getMonthDateRange(fallback);
  }
  const lastDay = new Date(year, mon, 0).getDate();
  const paddedMon = String(mon).padStart(2, '0');
  return {
    startDate: `${year}-${paddedMon}-01`,
    endDate: `${year}-${paddedMon}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function formatMonthLabel(month: string): string {
  const [year, mon] = month.split('-').map(Number);
  if (!year || !mon || mon < 1 || mon > 12) {
    return month;
  }
  return new Date(year, mon - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortMonthLabel(month: string): string {
  const [year, mon] = month.split('-').map(Number);
  if (!year || !mon || mon < 1 || mon > 12) {
    return month;
  }
  return new Date(year, mon - 1, 1).toLocaleDateString('en-IN', {
    month: 'short',
    year: '2-digit',
  });
}

export function getPreviousMonth(month: string): string {
  const [year, mon] = month.split('-').map(Number);
  if (!year || !mon || mon < 1 || mon > 12) {
    return getCurrentMonth();
  }
  if (mon === 1) {
    return `${year - 1}-12`;
  }
  return `${year}-${String(mon - 1).padStart(2, '0')}`;
}

export function getNextMonth(month: string): string {
  const [year, mon] = month.split('-').map(Number);
  if (!year || !mon || mon < 1 || mon > 12) {
    return getCurrentMonth();
  }
  if (mon === 12) {
    return `${year + 1}-01`;
  }
  return `${year}-${String(mon + 1).padStart(2, '0')}`;
}
