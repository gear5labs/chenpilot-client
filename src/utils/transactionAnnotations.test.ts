import { beforeEach, describe, expect, it } from 'vitest';
import {
  deleteTransactionAnnotation,
  readTransactionAnnotation,
  saveTransactionAnnotation,
  saveTransactionPurpose,
} from './transactionAnnotations';

const STORAGE_KEY = 'transaction_private_annotations';

describe('transaction private annotations', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns null when no annotation exists for a hash', () => {
    expect(readTransactionAnnotation('tx-1')).toBeNull();
  });

  it('saves and re-reads category, note, and purpose together', () => {
    const saved = saveTransactionAnnotation('tx-1', 'Travel', 'Taxi in Lisbon', 'Conference trip');
    expect(saved).not.toBeNull();
    expect(saved?.purpose).toBe('Conference trip');
    const stored = readTransactionAnnotation('tx-1');
    expect(stored).toMatchObject({ category: 'Travel', note: 'Taxi in Lisbon', purpose: 'Conference trip' });
  });

  it('normalizes and caps the purpose label', () => {
    saveTransactionPurpose('tx-2', '   Rent for September  ');
    expect(readTransactionAnnotation('tx-2')?.purpose).toBe('Rent for September');
    saveTransactionPurpose('tx-2', `x`.repeat(200));
    expect(readTransactionAnnotation('tx-2')?.purpose.length).toBe(64);
  });

  it('keeps an existing purpose when the annotation is saved without one', () => {
    saveTransactionAnnotation('tx-3', 'Utilities', 'Electricity bill', 'Monthly utilities');
    saveTransactionAnnotation('tx-3', 'Utilities', 'Electricity bill, second notice');
    const stored = readTransactionAnnotation('tx-3');
    expect(stored?.purpose).toBe('Monthly utilities');
    expect(stored?.note).toBe('Electricity bill, second notice');
  });

  it('updates only the purpose and preserves category and note', () => {
    saveTransactionAnnotation('tx-4', 'Groceries', 'Weekly market run');
    saveTransactionPurpose('tx-4', 'Weekly groceries');
    const stored = readTransactionAnnotation('tx-4');
    expect(stored).toMatchObject({
      purpose: 'Weekly groceries',
      category: 'Groceries',
      note: 'Weekly market run',
    });
  });

  it('removes the annotation once every field is cleared', () => {
    saveTransactionAnnotation('tx-5', 'Travel', 'Bus ticket', 'Commute');
    expect(readTransactionAnnotation('tx-5')).not.toBeNull();
    const cleared = saveTransactionAnnotation('tx-5', '   ', '');
    expect(cleared).toBeNull();
    expect(readTransactionAnnotation('tx-5')).toBeNull();
  });

  it('deleting an annotation also removes its purpose', () => {
    saveTransactionPurpose('tx-6', 'Savings transfer');
    deleteTransactionAnnotation('tx-6');
    expect(readTransactionAnnotation('tx-6')).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{}');
  });

  it('treats corrupted storage as empty instead of throwing', () => {
    localStorage.setItem(STORAGE_KEY, '{not-json');
    expect(readTransactionAnnotation('tx-7')).toBeNull();
    saveTransactionPurpose('tx-7', 'Recovers after corruption');
    expect(readTransactionAnnotation('tx-7')?.purpose).toBe('Recovers after corruption');
  });
});
