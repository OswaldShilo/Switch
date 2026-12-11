import type { MockBankAccount } from './banks.js';
import type { SyntheticTransaction } from './syntheticData.js';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// REBIT deposit-schema XML (xmlns=".../FISchema/deposit") — the exact shape
// backend/core/src/adapter/finvuXml.ts's parseFinvuAccountXml expects, matching
// tests/adapter/fixtures/finvu-fi-data-sample.xml. Profile/Holders is included (real
// Finvu responses have it) but intentionally carries no real PII, since this is
// synthetic data and backend/core's parser never reads that block anyway.
export function buildFinvuAccountXml(
  account: MockBankAccount,
  linkedAccRef: string,
  transactions: SyntheticTransaction[],
  currentBalance: number
): string {
  let runningBalance =
    currentBalance - transactions.reduce((sum, t) => sum + (t.type === 'CREDIT' ? t.amount : -t.amount), 0);

  const txnXml = transactions
    .map((t) => {
      runningBalance += t.type === 'CREDIT' ? t.amount : -t.amount;
      return (
        `        <Transaction amount="${t.amount.toFixed(2)}" currentBalance="${runningBalance.toFixed(2)}" ` +
        `mode="${t.mode}" narration="${esc(t.narration)}" reference="${esc(t.reference)}" ` +
        `transactionTimestamp="${t.transactionTimestamp}" txnId="${t.txnId}" type="${t.type}" valueDate="${t.valueDate}"/>`
      );
    })
    .join('\n');

  const startDate = transactions[0]?.valueDate ?? '';
  const endDate = transactions[transactions.length - 1]?.valueDate ?? '';

  return `<?xml version="1.0" encoding="utf-8"?>
<Account xmlns="http://api.rebit.org.in/FISchema/deposit" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://api.rebit.org.in/FISchema/deposit ../FISchema/deposit.xsd" type="deposit" version="1.1" linkedAccRef="${linkedAccRef}" maskedAccNumber="${account.maskedAccNumber}">
    <Profile>
        <Holders type="SINGLE">
            <Holder address="" ckycCompliance="true" dob="" email="" landline="" mobile="" name="" nominee="" pan=""/>
        </Holders>
    </Profile>
    <Summary currentBalance="${currentBalance.toFixed(2)}" currency="INR" branch="${esc(account.branch)}" balanceDateTime="${new Date().toISOString()}" drawingLimit="${currentBalance.toFixed(2)}" ifscCode="${account.ifscCode}" micrCode="" status="ACTIVE" type="${account.type}"></Summary>
    <Transactions startDate="${startDate}" endDate="${endDate}">
${txnXml}
    </Transactions>
</Account>
`;
}
