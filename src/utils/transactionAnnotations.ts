export interface TransactionAnnotation {
  /** Private, client-only label describing why a payment was made. */
  purpose: string;
  category: string;
  note: string;
  updatedAt: string;
}

const STORAGE_KEY = "transaction_private_annotations";
const PURPOSE_MAX_LENGTH = 64;
const CATEGORY_MAX_LENGTH = 32;
const NOTE_MAX_LENGTH = 500;

function normalize(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function readStorage(): Record<string, TransactionAnnotation> {
  if (typeof window === "undefined") return {};
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? parsed as Record<string, TransactionAnnotation>
      : {};
  } catch {
    return {};
  }
}

function writeStorage(value: Record<string, TransactionAnnotation>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Keep annotations usable in memory even when browser storage is unavailable.
  }
}

export function readTransactionAnnotation(transactionHash: string): TransactionAnnotation | null {
  return readStorage()[transactionHash] ?? null;
}

/**
 * Persist a full private annotation for a transaction hash. `purpose` is
 * optional so existing callers keep working; omitting it preserves a purpose
 * that was captured earlier (for example at send time).
 */
export function saveTransactionAnnotation(
  transactionHash: string,
  category: string,
  note: string,
  purpose?: string,
): TransactionAnnotation | null {
  const existing = readStorage()[transactionHash];
  const normalizedPurpose = normalize(purpose ?? existing?.purpose ?? "", PURPOSE_MAX_LENGTH);
  const normalizedCategory = normalize(category, CATEGORY_MAX_LENGTH);
  const normalizedNote = normalize(note, NOTE_MAX_LENGTH);

  if (!normalizedPurpose && !normalizedCategory && !normalizedNote) {
    deleteTransactionAnnotation(transactionHash);
    return null;
  }

  const annotations = readStorage();
  const annotation = {
    purpose: normalizedPurpose,
    category: normalizedCategory,
    note: normalizedNote,
    updatedAt: new Date().toISOString(),
  };
  annotations[transactionHash] = annotation;
  writeStorage(annotations);
  return annotation;
}

/**
 * Attach (or clear) only the private purpose label for a transaction without
 * touching a category or note the user may already have saved. Used right after
 * a payment is confirmed so the purpose typed in the send flow follows the
 * on-chain transaction hash.
 */
export function saveTransactionPurpose(
  transactionHash: string,
  purpose: string,
): TransactionAnnotation | null {
  const existing = readStorage()[transactionHash];
  return saveTransactionAnnotation(
    transactionHash,
    existing?.category ?? "",
    existing?.note ?? "",
    purpose,
  );
}

export function deleteTransactionAnnotation(transactionHash: string): void {
  const annotations = readStorage();
  delete annotations[transactionHash];
  writeStorage(annotations);
}
