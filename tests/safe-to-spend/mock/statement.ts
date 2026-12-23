// Writes a mock account as the ReBIT deposit XML a bank sends, so every case goes through the
// app's real import (parseFinvuAccountXml), blank merchant names included.
export interface StatementRow { date: string; amount: number; direction: 'credit' | 'debit'; narration: string }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function toStatementXml(a: { masked: string; balance: number; asOf: string; rows: StatementRow[] }): string {
  const rows = a.rows.map((r, i) =>
    `<Transaction amount="${r.amount.toFixed(2)}" currentBalance="0" mode="OTHERS" narration="${esc(r.narration)}" reference="" transactionTimestamp="${r.date}T12:00:00+05:30" txnId="${a.masked.slice(-4)}-${i}" type="${r.direction.toUpperCase()}" valueDate="${r.date}"/>`);
  return `<?xml version="1.0" encoding="utf-8"?>
<Account xmlns="http://api.rebit.org.in/FISchema/deposit" type="deposit" version="1.1" maskedAccNumber="${a.masked}">
<Summary currentBalance="${a.balance.toFixed(2)}" currency="INR" balanceDateTime="${a.asOf}T07:00:00+05:30" status="ACTIVE" type="SAVINGS"/>
<Transactions>
${rows.join('\n')}
</Transactions></Account>`;
}
