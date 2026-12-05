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
