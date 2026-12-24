'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { BankDto, ConsentDto } from '@switch/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { apiSend } from '@/lib/apiClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Step = 'select' | 'pending' | 'fetching' | 'waiting' | 'error';

/** The mock bank's approval address isn't a real site, so its approval happens on this page. */
const isDemoApproval = (url: string) => url.startsWith('https://mock-finvu.sandbox/');

const POLL_MS = 3000;
const POLL_TRIES = 20;

interface ConsentState {
  consentId: string;
  approvalUrl: string;
  status: string;
}

const postJson = <T,>(path: string, accessToken: string, body?: unknown) => apiSend<T>('POST', path, accessToken, body);

export function ConnectFlow({
  banks,
  consents,
  accessToken,
}: {
  banks: BankDto[];
  consents: ConsentDto[];
  accessToken: string;
}) {
  const router = useRouter();
  const connectedFipIds = new Set(consents.filter((c) => c.status === 'ACTIVE').map((c) => c.fipId));

  const [fipId, setFipId] = useState('');
  const [mobile, setMobile] = useState('');
  // People paste numbers as +91 98765 43210 or 098765 43210.
  const digits = mobile.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  const validMobile = digits.length === 10;
  const [step, setStep] = useState<Step>('select');
  const [consent, setConsent] = useState<ConsentState | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleConnect() {
    if (!fipId || !validMobile) return;
    setError(null);
    try {
      const data = await postJson<ConsentState>('/api/consents', accessToken, { fipId, mobile: digits });
      setConsent(data);
      if (data.status === 'ACTIVE') {
        await fetchData(data.consentId);
      } else {
        setStep('pending');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setStep('error');
    }
  }

  async function handleCheckApproval() {
    if (!consent) return;
    setError(null);
    try {
      const data = await postJson<{ status: string }>(`/api/consents/${consent.consentId}/activate`, accessToken);
      setConsent({ ...consent, status: data.status });
      if (data.status === 'ACTIVE') {
        await fetchData(consent.consentId);
      } else if (data.status === 'PENDING') {
        setError('Your bank hasn’t confirmed the approval yet. Try again in a moment.');
      } else {
        setError('The request wasn’t approved.');
        setStep('error');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setStep('error');
    }
  }

  async function fetchData(consentId: string) {
    setStep('fetching');
    try {
      const { status } = await postJson<{ status: string }>(`/api/consents/${consentId}/fetch-data`, accessToken);
      if (status === 'READY') finish();
      else await waitForData(consentId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setStep('error');
    }
  }

  async function waitForData(consentId: string) {
    setError(null);
    setStep('fetching');
    try {
      for (let i = 0; i < POLL_TRIES; i++) {
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
        const { status } = await postJson<{ status: string }>(`/api/consents/${consentId}/data-status`, accessToken);
        if (status === 'READY') return finish();
      }
      setStep('waiting');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setStep('error');
    }
  }

  function finish() {
    router.push('/dashboard/ready');
    router.refresh();
  }

  function reset() {
    setFipId('');
    setMobile('');
    setConsent(null);
    setError(null);
    setStep('select');
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Choose your bank</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {banks.map((bank) => {
              const isConnected = connectedFipIds.has(bank.fipId);
              return (
                <button
                  key={bank.fipId}
                  type="button"
                  disabled={isConnected || step !== 'select'}
                  aria-pressed={fipId === bank.fipId}
                  onClick={() => setFipId(bank.fipId)}
                  className={`flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-xl border-[1.5px] px-4 py-3 text-left font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    fipId === bank.fipId ? 'border-foreground bg-primary' : 'border-input bg-field hover:border-foreground'
                  }`}
                >
                  <span>{bank.name}</span>
                  {isConnected && <Badge>Connected</Badge>}
                </button>
              );
            })}
          </div>

          {step === 'select' && fipId && (
            <div className="space-y-3 border-t pt-5">
              <Field
                label={`Mobile number registered with ${banks.find((b) => b.fipId === fipId)?.name}`}
                  type="tel"
                  autoComplete="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="9999999999"
              />
              <p className="text-[15px] text-muted-foreground">10 digits. For the demo banks, any number works.</p>
              <Button onClick={handleConnect} size="lg" disabled={!validMobile}>
                Connect
              </Button>
            </div>
          )}

          {step === 'pending' && consent && isDemoApproval(consent.approvalUrl) && (
            <div className="space-y-3 border-t pt-5">
              <p className="font-medium">Demo approval</p>
              <p className="text-muted-foreground">
                With a real bank you’d approve this in your Account Aggregator app. Here the bank and its data are made up. Switch is asking to read one year of transactions and the balance.
              </p>
              <div className="flex gap-2">
                <Button size="lg" onClick={handleCheckApproval}>Approve</Button>
                <Button size="lg" variant="outline" onClick={reset}>Cancel</Button>
              </div>
            </div>
          )}

          {step === 'pending' && consent && !isDemoApproval(consent.approvalUrl) && (
            <div className="space-y-3 border-t pt-5">
              <p className="text-muted-foreground">
                Approve the consent request to continue:{' '}
                <a
                  href={consent.approvalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-foreground underline"
                >
                  Open approval link
                </a>
              </p>
              <Button onClick={handleCheckApproval}>I&apos;ve approved — check status</Button>
            </div>
          )}

          {step === 'fetching' && <p className="text-muted-foreground">Getting your transactions. This can take a minute with some banks…</p>}

          {step === 'waiting' && consent && (
            <div className="space-y-3 border-t pt-5">
              <p className="text-muted-foreground">Your bank is still preparing the data.</p>
              <Button size="lg" onClick={() => waitForData(consent.consentId)}>Check again</Button>
            </div>
          )}

          {error && <p role="alert" className="font-medium text-destructive">{error}</p>}
          {step === 'error' && <Button size="lg" variant="outline" onClick={reset}>Start again</Button>}
        </CardContent>
      </Card>
    </div>
  );
}
