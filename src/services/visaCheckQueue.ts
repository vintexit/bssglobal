/**
 * The visa check queue.
 *
 * A client uploads the e-visa with its details; the request lands here. An
 * agent opens the issuing authority's own site, checks the record, and records
 * the outcome. The client sees that outcome as a brief in their own account.
 *
 * Storage is local to this browser for now (same limit as the destination
 * switches); moving it to the shared table is the next step.
 */

export type CheckStatus = 'queued' | 'verifying' | 'done';

export type CheckVerdict = 'verified' | 'mismatch' | 'not-found';

export interface CheckOutcome {
  verdict: CheckVerdict;
  note: string;
  officialUrl: string;
  checkedAt: string;
  checkedBy: string;
}

export interface CheckRequest {
  id: string;
  createdAt: string;
  userEmail: string;
  userName: string;
  countryIso2: string;
  countryName: string;
  citizenIso2: string;
  route: 'electronic' | 'sticker';
  visaNumber: string;
  reference: string;
  passportNumber: string;
  fileName: string;
  fileDataUrl: string | null;
  status: CheckStatus;
  outcome: CheckOutcome | null;
}

const KEY = 'bss.visaCheckQueue.v1';
const EVENT = 'bss:visaCheckQueue';

export const STATUS_LABELS: Record<CheckStatus, string> = {
  queued: 'Waiting for the agent',
  verifying: 'Being checked now',
  done: 'Checked',
};

export const VERDICT_LABELS: Record<CheckVerdict, string> = {
  verified: 'The issuing authority shows this visa as valid',
  mismatch: 'The details do not match the official record',
  'not-found': 'The official site shows no record for this reference',
};

function read(): CheckRequest[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CheckRequest[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(list: CheckRequest[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* a full quota must not break the screen */
  }
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function subscribeQueue(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

export function listRequests(): CheckRequest[] {
  return read().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function requestsFor(email: string): CheckRequest[] {
  const who = email.trim().toLowerCase();
  return listRequests().filter((r) => r.userEmail.toLowerCase() === who);
}

export function createRequest(
  input: Omit<CheckRequest, 'id' | 'createdAt' | 'status' | 'outcome'>,
): CheckRequest {
  const request: CheckRequest = {
    ...input,
    id: `vc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    status: 'queued',
    outcome: null,
  };
  write([request, ...read()]);
  return request;
}

export function updateRequest(id: string, patch: Partial<CheckRequest>): void {
  write(read().map((r) => (r.id === id ? { ...r, ...patch } : r)));
}
