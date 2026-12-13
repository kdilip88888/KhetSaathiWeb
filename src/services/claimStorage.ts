import type { ExistingClaimRecord } from '../types/khetsaathi';

const CLAIMS_STORAGE_KEY = 'khetsaathi_submitted_claims_v1';

export function loadSavedClaims(): ExistingClaimRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(CLAIMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExistingClaimRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveSubmittedClaim(claim: ExistingClaimRecord): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  const existing = loadSavedClaims();
  const next = [claim, ...existing];
  window.localStorage.setItem(CLAIMS_STORAGE_KEY, JSON.stringify(next));
}

export function clearSavedClaims(): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  window.localStorage.removeItem(CLAIMS_STORAGE_KEY);
}
