export interface ImportHashInput {
  date: string;
  description: string;
  amount: number;
  balance?: number | null;
}

export function normalizeDescriptionForHash(description: string): string {
  return description.trim().toLowerCase().replace(/\s+/g, ' ');
}

export async function generateImportHash({
  date,
  description,
  amount,
  balance,
}: ImportHashInput): Promise<string> {
  const normalizedDesc = normalizeDescriptionForHash(description);
  const amountPart = amount.toFixed(2);
  const balancePart =
    balance !== undefined && balance !== null && Number.isFinite(balance)
      ? balance.toFixed(2)
      : '';

  const raw = `${date}|${normalizedDesc}|${amountPart}|${balancePart}`;
  const encoded = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const bytes = Array.from(new Uint8Array(digest));

  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}
