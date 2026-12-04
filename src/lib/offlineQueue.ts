import type { QueuedTransactionPayload } from '../types/finance';

const STORAGE_KEY = 'krt_offline_tx_queue_v1';
const MAX_QUEUE_SIZE = 50;

export function loadOfflineQueue(householdId: string): QueuedTransactionPayload[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QueuedTransactionPayload[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item.householdId === householdId);
  } catch {
    return [];
  }
}

export function enqueueOfflineTransaction(item: QueuedTransactionPayload): QueuedTransactionPayload[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const existing: QueuedTransactionPayload[] = raw ? JSON.parse(raw) : [];
    // Deduplicate by clientRequestId
    if (existing.some((x) => x.clientRequestId === item.clientRequestId)) {
      return existing.filter((x) => x.householdId === item.householdId);
    }
    const updated = [...existing, item].slice(-MAX_QUEUE_SIZE);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated.filter((x) => x.householdId === item.householdId);
  } catch {
    return [item];
  }
}

export function removeFromOfflineQueue(clientRequestId: string, householdId: string): QueuedTransactionPayload[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const existing: QueuedTransactionPayload[] = raw ? JSON.parse(raw) : [];
    const updated = existing.filter((x) => x.clientRequestId !== clientRequestId);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated.filter((x) => x.householdId === householdId);
  } catch {
    return [];
  }
}
