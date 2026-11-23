import { Router } from 'express';
import { findBank, type MockBank } from '../banks.js';
import { getConsent } from '../store.js';
import { accountSelectPage, bankListPage, otpRequestPage, otpVerifyPage, resultPage } from '../views.js';

export const approvalRouter = Router();

function requireConsent(consentHandle: string, res: import('express').Response) {
  const consent = getConsent(consentHandle);
  if (!consent) {
    res.status(404).send('Unknown or expired consent request.');
    return undefined;
  }
  if (consent.status !== 'PENDING') {
    res.status(409).send(`This consent was already ${consent.status.toLowerCase()}.`);
    return undefined;
  }
  return consent;
}

approvalRouter.get('/approve/:consentHandle', (req, res) => {
  const consent = requireConsent(req.params.consentHandle, res);
  if (!consent) return;
  res.send(otpRequestPage(consent));
});

approvalRouter.post('/approve/:consentHandle/otp/request', (req, res) => {
  const consent = requireConsent(req.params.consentHandle, res);
  if (!consent) return;
  consent.otpSent = true;
  res.send(otpVerifyPage(consent));
});

// Fixed OTP (123456) by design — this is a sandbox, not a place to simulate real SMS
// delivery, and a fixed value keeps the demo/test flow reliable and scriptable.
approvalRouter.post('/approve/:consentHandle/otp/verify', (req, res) => {
  const consent = requireConsent(req.params.consentHandle, res);
  if (!consent) return;
  if (req.body?.otp !== '123456') {
    res.send(otpVerifyPage(consent, 'Incorrect OTP — try 123456.'));
    return;
  }
  consent.otpVerified = true;
  res.send(bankListPage(consent));
});

approvalRouter.post('/approve/:consentHandle/banks', (req, res) => {
  const consent = requireConsent(req.params.consentHandle, res);
  if (!consent) return;
  if (!consent.otpVerified) {
    res.redirect(`/approve/${consent.consentHandle}`);
    return;
  }
  const bank: MockBank | undefined = findBank(req.body?.fipId);
  if (!bank) {
    res.send(bankListPage(consent));
    return;
  }
  consent.selectedFipId = bank.fipId;
  consent.selectedAccountIndex = 0;
  res.send(accountSelectPage(consent, bank.name));
});

approvalRouter.post('/approve/:consentHandle/decide', (req, res) => {
  const consent = requireConsent(req.params.consentHandle, res);
  if (!consent) return;
  if (!consent.selectedFipId) {
    res.redirect(`/approve/${consent.consentHandle}`);
    return;
  }
  const approve = req.body?.decision === 'approve';
  consent.status = approve ? 'ACTIVE' : 'REJECTED';
  if (approve) {
    consent.consentId = `consent-${consent.consentHandle.slice(0, 8)}`;
  }
  res.send(resultPage(approve, consent.redirectUrl));
});
