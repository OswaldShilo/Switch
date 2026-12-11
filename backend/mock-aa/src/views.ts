import type { ConsentRecord } from './store.js';
import { MOCK_BANKS } from './banks.js';

// Plain server-rendered HTML, no client framework or build step — this is a sandbox
// approval page, not a product surface, so a template-literal shell keeps it legible
// without dragging in a templating engine or the frontend's whole toolchain.
function shell(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${title} — Mock Account Aggregator</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif; background: #f4f6f8; color: #111827; }
  header { background: #fff; border-bottom: 1px solid #e5e7eb; padding: 16px 24px; display: flex; align-items: center; gap: 10px; }
  header .mark { width: 28px; height: 28px; border-radius: 6px; background: #111827; color: #88b67c; font-weight: 700; display: flex; align-items: center; justify-content: center; font-size: 13px; }
  header .name { font-weight: 700; font-size: 16px; }
  header .tag { margin-left: auto; font-size: 11px; font-family: ui-monospace, monospace; color: #6b7280; background: #f3f4f6; border: 1px solid #e5e7eb; padding: 3px 8px; border-radius: 6px; }
  main { max-width: 420px; margin: 48px auto; padding: 0 16px; }
  .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 14px; padding: 28px; box-shadow: 0 1px 2px rgba(0,0,0,0.04); }
  h1 { font-size: 18px; margin: 0 0 6px; }
  p.sub { color: #6b7280; font-size: 13px; margin: 0 0 20px; }
  label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
  input[type=text], input[type=tel] { width: 100%; padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 8px; font-size: 14px; margin-bottom: 16px; }
  .hint { font-size: 11px; color: #9ca3af; margin: -12px 0 16px; }
  button, .btn { width: 100%; padding: 11px; border-radius: 8px; border: none; font-weight: 600; font-size: 14px; cursor: pointer; text-align: center; display: block; text-decoration: none; }
  .btn-primary { background: #88b67c; color: #111827; }
  .btn-primary:hover { background: #7aa870; }
  .btn-secondary { background: #f3f4f6; color: #374151; margin-top: 8px; }
  .bank-list { display: flex; flex-direction: column; gap: 8px; margin-bottom: 20px; }
  .bank-row { display: flex; align-items: center; gap: 10px; border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px 14px; cursor: pointer; }
  .bank-row:hover { border-color: #88b67c; }
  .bank-row input { margin: 0; }
  .summary-row { display: flex; justify-content: space-between; font-size: 13px; padding: 8px 0; border-bottom: 1px solid #f3f4f6; }
  .summary-row:last-child { border-bottom: none; }
  .account-row { display: flex; align-items: center; gap: 10px; border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; }
  .actions { display: flex; gap: 10px; margin-top: 20px; }
  .actions form { flex: 1; }
  .btn-reject { background: #fee2e2; color: #991b1b; }
  .result-icon { width: 48px; height: 48px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 22px; margin: 0 auto 16px; }
  .result-ok { background: #e4f4e0; color: #3e6836; }
  .result-bad { background: #fee2e2; color: #991b1b; }
  .center { text-align: center; }
</style>
</head>
<body>
<header>
  <div class="mark">S</div>
  <span class="name">Mock Account Aggregator</span>
  <span class="tag">SANDBOX &middot; NOT A REAL BANK</span>
</header>
<main>
  <div class="card">
    ${body}
  </div>
</main>
</body>
</html>`;
}

export function otpRequestPage(consent: ConsentRecord): string {
  const mobile = consent.custId.split('@')[0];
  return shell(
    'Verify mobile',
    `<h1>Verify your mobile number</h1>
     <p class="sub">${escapeHtml(consent.consentDescription)}</p>
     <form method="post" action="/approve/${consent.consentHandle}/otp/request">
       <label>Mobile number</label>
       <input type="tel" value="${escapeHtml(mobile)}" readonly />
       <button class="btn-primary" type="submit">Send OTP</button>
     </form>`
  );
}

export function otpVerifyPage(consent: ConsentRecord, error?: string): string {
  return shell(
    'Enter OTP',
    `<h1>Enter the OTP</h1>
     <p class="sub">Sent to ${escapeHtml(consent.custId.split('@')[0])}</p>
     ${error ? `<p class="sub" style="color:#991b1b">${escapeHtml(error)}</p>` : ''}
     <form method="post" action="/approve/${consent.consentHandle}/otp/verify">
       <label>One-time password</label>
       <input type="text" name="otp" inputmode="numeric" maxlength="6" placeholder="123456" />
       <p class="hint">Sandbox OTP is always 123456</p>
       <button class="btn-primary" type="submit">Verify</button>
     </form>`
  );
}

export function bankListPage(consent: ConsentRecord): string {
  const rows = MOCK_BANKS.map(
    (b) => `<label class="bank-row">
      <input type="radio" name="fipId" value="${b.fipId}" required />
      <span>${escapeHtml(b.name)}</span>
    </label>`
  ).join('\n');
  return shell(
    'Link a bank',
    `<h1>Link an account</h1>
     <p class="sub">Choose the bank you want to share data from</p>
     <form method="post" action="/approve/${consent.consentHandle}/banks">
       <div class="bank-list">${rows}</div>
       <button class="btn-primary" type="submit">Continue</button>
     </form>`
  );
}

export function accountSelectPage(consent: ConsentRecord, bankName: string): string {
  return shell(
    'Select account & confirm',
    `<h1>Confirm consent</h1>
     <p class="sub">${escapeHtml(bankName)}</p>
     <div class="account-row">
       <input type="checkbox" checked disabled />
       <span>Savings account &middot; linked via ${escapeHtml(bankName)}</span>
     </div>
     <div style="margin: 16px 0;">
       <div class="summary-row"><span>Purpose</span><span>${escapeHtml(consent.consentDescription)}</span></div>
       <div class="summary-row"><span>Data shared</span><span>Account summary &amp; transactions</span></div>
       <div class="summary-row"><span>Consent validity</span><span>1 year</span></div>
     </div>
     <div class="actions">
       <form method="post" action="/approve/${consent.consentHandle}/decide">
         <input type="hidden" name="decision" value="reject"/>
         <button class="btn-reject" type="submit">Decline</button>
       </form>
       <form method="post" action="/approve/${consent.consentHandle}/decide">
         <input type="hidden" name="decision" value="approve"/>
         <button class="btn-primary" type="submit">Approve</button>
       </form>
     </div>`
  );
}

export function resultPage(ok: boolean, redirectUrl: string): string {
  return shell(
    ok ? 'Approved' : 'Declined',
    `<div class="center">
       <div class="result-icon ${ok ? 'result-ok' : 'result-bad'}">${ok ? '✓' : '✕'}</div>
       <h1>${ok ? 'Consent approved' : 'Consent declined'}</h1>
       <p class="sub">${ok ? 'You can close this tab and return to Switch.' : 'No data will be shared.'}</p>
       <a class="btn btn-secondary" href="${escapeHtml(redirectUrl)}">Return to Switch</a>
     </div>`
  );
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
