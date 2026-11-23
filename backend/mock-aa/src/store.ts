import { randomUUID } from 'node:crypto';

// In-memory on purpose: this is a throwaway sandbox that exists to give local dev and
// demos a Finvu-shaped server to talk to, not a system of record — restarting it and
// losing in-flight consents is fine, and a real Postgres table would be overkill for
// state that only needs to survive one consent-approval round trip.
export interface ConsentRecord {
  consentHandle: string;
  consentId: string | null;
  custId: string;
  consentDescription: string;
  redirectUrl: string;
  status: 'PENDING' | 'ACTIVE' | 'REJECTED';
  otpSent: boolean;
  otpVerified: boolean;
  selectedFipId: string | null;
  selectedAccountIndex: number | null;
  createdAt: number;
}

export interface SessionRecord {
  sessionId: string;
  consentHandle: string;
  custId: string;
}

const consentsByHandle = new Map<string, ConsentRecord>();
const sessionsById = new Map<string, SessionRecord>();

export function createConsent(input: {
  custId: string;
  consentDescription: string;
  redirectUrl: string;
}): ConsentRecord {
  const record: ConsentRecord = {
    consentHandle: randomUUID(),
    consentId: null,
    custId: input.custId,
    consentDescription: input.consentDescription,
    redirectUrl: input.redirectUrl,
    status: 'PENDING',
    otpSent: false,
    otpVerified: false,
    selectedFipId: null,
    selectedAccountIndex: null,
    createdAt: Date.now(),
  };
  consentsByHandle.set(record.consentHandle, record);
  return record;
}

export function getConsent(consentHandle: string): ConsentRecord | undefined {
  return consentsByHandle.get(consentHandle);
}

export function createSession(consentHandle: string, custId: string): SessionRecord {
  const record: SessionRecord = { sessionId: randomUUID(), consentHandle, custId };
  sessionsById.set(record.sessionId, record);
  return record;
}

export function getSession(sessionId: string): SessionRecord | undefined {
  return sessionsById.get(sessionId);
}
