import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { MOCK_BANKS, findBank } from '../banks.js';
import { createConsent, createSession, getConsent, getSession } from '../store.js';
import { generateSyntheticStatement } from '../syntheticData.js';
import { buildFinvuAccountXml } from '../xml.js';

// Mirrors the exact request/response shapes backend/core/src/adapter/finvuAdapter.ts
// and finvuAuth.ts already send to the real Finvu sandbox (captured from
// sandbox/FIU Finsense Dhanaprayoga Redirection - Multiconsent.postman_collection.json)
// — mounted at the same /finsense/API/V2 base path, so pointing FINVU_BASE_URL at this
// server is the only change needed to run Switch against it instead of the real sandbox.
export const apiRouter = Router();

function envelope(body: unknown) {
  return { header: { rid: randomUUID(), ts: new Date().toISOString() }, body };
}

apiRouter.post('/User/Login', (req, res) => {
  // Any credentials are accepted — this sandbox has nothing to protect; the token only
  // exists so finvuAdapter's Bearer-auth code path has something to carry.
  res.json(envelope({ token: `mock-token-${randomUUID()}` }));
});

apiRouter.post('/ConsentRequestPlus', (req, res) => {
  const body = req.body?.body ?? {};
  const consent = createConsent({
    custId: body.custId,
    consentDescription: body.consentDescription ?? 'Financial data sharing',
    redirectUrl: body.redirectUrl ?? 'http://localhost:3000/dashboard/connect',
  });
  const publicBase = process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`;
  res.json(
    envelope({
      ConsentHandle: consent.consentHandle,
      url: `${publicBase}/approve/${consent.consentHandle}`,
    })
  );
});

apiRouter.get('/ConsentStatus/:consentHandle/:custId', (req, res) => {
  const consent = getConsent(req.params.consentHandle);
  if (!consent) {
    res.status(404).json(envelope({ error: 'Consent not found' }));
    return;
  }
  res.json(envelope({ consentStatus: consent.status, consentId: consent.consentId }));
});

apiRouter.get('/Consent/:consentHandle', (req, res) => {
  const consent = getConsent(req.params.consentHandle);
  if (!consent) {
    res.status(404).json(envelope({ error: 'Consent not found' }));
    return;
  }
  res.json(envelope({ ConsentHandle: consent.consentHandle, consentStatus: consent.status }));
});

apiRouter.post('/FIRequest', (req, res) => {
  const body = req.body?.body ?? {};
  const consent = getConsent(body.consentHandleId);
  if (!consent || consent.status !== 'ACTIVE') {
    res.status(409).json(envelope({ error: 'Consent is not ACTIVE' }));
    return;
  }
  const session = createSession(consent.consentHandle, consent.custId);
  res.json(envelope({ sessionId: session.sessionId }));
});

// Real Finvu's FIStatus is async (PENDING while the FIP round-trip happens); this
// sandbox has no such round-trip to wait on, so it reports READY immediately. Switch's
// own /fetch-data route (backend/core/src/rest/consents.ts) makes exactly one
// FIRequest -> FIStatus -> FIDataFetch pass with no retry loop, so this has to be READY
// on the very first check or the UI would silently show "done" with no data.
apiRouter.get('/FIStatus/:consentId/:sessionId/:consentHandle/:custId', (req, res) => {
  const session = getSession(req.params.sessionId);
  if (!session) {
    res.status(404).json(envelope({ error: 'Session not found' }));
    return;
  }
  res.json(envelope({ fiRequestStatus: 'READY' }));
});

apiRouter.get('/FIDataFetch/:consentHandle/:sessionId', (req, res) => {
  const consent = getConsent(req.params.consentHandle);
  const session = getSession(req.params.sessionId);
  if (!consent || !session || !consent.selectedFipId || consent.selectedAccountIndex === null) {
    res.status(404).send('No data available for this session');
    return;
  }
  const bank = findBank(consent.selectedFipId)!;
  const account = bank.accounts[consent.selectedAccountIndex];
  const { transactions, currentBalance } = generateSyntheticStatement(account, `${consent.custId}:${bank.fipId}`);
  const xml = buildFinvuAccountXml(account, consent.consentHandle, transactions, currentBalance);
  res.type('application/xml').send(xml);
});

apiRouter.get('/fips/', (_req, res) => {
  res.json(MOCK_BANKS.map((b) => ({ fipId: b.fipId, name: b.name })));
});

apiRouter.get('/fips/:fipId', (req, res) => {
  const bank = findBank(req.params.fipId);
  if (!bank) {
    res.status(404).json({ error: 'Unknown FIP' });
    return;
  }
  res.json({ fipId: bank.fipId, name: bank.name });
});
