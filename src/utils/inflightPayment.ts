import axios from 'axios';
import type { PaymentStatusResult } from '@/types';

/**
 * Tracks the idempotency key of a payment whose submission outcome is not yet
 * confirmed, so a remounted send form can look the outcome up instead of
 * silently losing the payment or auto-retrying it (a retry could duplicate the
 * transfer). Client-side only; never contains signing material.
 */
export const INFLIGHT_PAYMENT_STORAGE_KEY = 'chenpilot_inflight_payment';

export interface InflightPaymentRecord {
  idempotencyKey: string;
  transactionHash?: string;
  transactionId?: string;
  status?: string;
  updatedAt: string;
}

function isRecord(value: unknown): value is InflightPaymentRecord {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as InflightPaymentRecord).idempotencyKey === 'string' &&
    (value as InflightPaymentRecord).idempotencyKey.length > 0
  );
}

export function readInflightPayment(): InflightPaymentRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(INFLIGHT_PAYMENT_STORAGE_KEY) ?? 'null');
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveInflightPayment(record: Omit<InflightPaymentRecord, 'updatedAt'>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      INFLIGHT_PAYMENT_STORAGE_KEY,
      JSON.stringify({ ...record, updatedAt: new Date().toISOString() }),
    );
  } catch {
    // Ignore storage write failures.
  }
}

export function clearInflightPayment(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(INFLIGHT_PAYMENT_STORAGE_KEY);
  } catch {
    // Ignore storage write failures.
  }
}

/**
 * Fallback status lookup for a recovered in-flight payment. Mirrors the
 * envelope handling of the wallet API module (`{ success, data }` or a bare
 * result) and resolves to null when the backend cannot answer, so the caller
 * can keep showing the uncertain-state guidance instead of guessing.
 */
export async function fetchInflightPaymentStatus(
  idempotencyKey: string,
): Promise<PaymentStatusResult | null> {
  try {
    const response = await axios.get<
      | PaymentStatusResult
      | { success: boolean; message?: string; data?: PaymentStatusResult }
    >('/payments/status', { params: { idempotencyKey } });
    const payload = response?.data;
    if (!payload || typeof payload !== 'object') return null;
    if ('success' in payload) {
      if (!payload.success) return null;
      const data = payload.data;
      return data && typeof data.status === 'string' ? data : null;
    }
    return typeof payload.status === 'string' ? (payload as PaymentStatusResult) : null;
  } catch {
    return null;
  }
}
