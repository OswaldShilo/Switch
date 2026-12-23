import type { Party, StatementStyle } from './types.js';

// Bank statement text per layout. sbi follows the shape of the Finvu sample already in
// tests/adapter/fixtures (eight-letter payee, trailing handle); the others are written from
// general knowledge of those banks' statements and have not been checked against real ones.
type Rand = () => number;
const digits = (rand: Rand, n: number) => Array.from({ length: n }, () => Math.floor(rand() * 10)).join('');
const BANKS = ['YESB', 'SBIN', 'HDFC', 'ICIC', 'UTIB', 'KKBK'];

export function narrate(style: StatementStyle, p: Party, direction: 'credit' | 'debit', rand: Rand): string {
  const ref = digits(rand, 12);
  const short = digits(rand, 8);
  // One payee keeps one bank and handle; only the references change.
  const bank = BANKS[[...p.name].reduce((s, c) => s + c.charCodeAt(0), 0) % BANKS.length];
  const NAME = p.name.toUpperCase();
  const vpa = p.vpa ?? p.name.toLowerCase().replace(/[^a-z]/g, '');
  const note = p.note ?? 'Payment';
  const dr = direction === 'debit';

  switch (style) {
    case 'sbi':
      switch (p.channel) {
        case 'upi': return `${dr ? 'WDL' : 'DEP'} TFR   UPI/${dr ? 'DR' : 'CR'}/${ref}/${p.name.slice(0, 8)}/${bank}/${vpa.slice(0, 10)}/`;
        case 'mandate': return `DEBIT ACHDr ${bank}${short} ${NAME.slice(0, 16)}`;
        case 'transfer': return `${dr ? 'WDL' : 'DEP'} TFR   NEFT*${bank}000${digits(rand, 4)}*${bank}N${short}*${NAME.slice(0, 14)}`;
        case 'card': return `POS PURCH OTHPG ${ref} ${NAME.slice(0, 18)}`;
        case 'billpay': return `WDL TFR   INB ${NAME.slice(0, 16)} ${short}`;
        case 'cash': return `ATM WDL ATM CASH ${digits(rand, 5)} ${NAME.slice(0, 14)}`;
      }
    case 'hdfc':
      switch (p.channel) {
        case 'upi': return `UPI-${NAME}-${vpa}@${bank === 'YESB' ? 'ybl' : 'ok' + bank.toLowerCase()}-${bank}0${digits(rand, 6)}-${ref}-${note.toUpperCase()}`;
        case 'mandate': return `ACH D- ${NAME}-${short}`;
        case 'transfer': return `NEFT ${dr ? 'DR' : 'CR'}-${bank}0${digits(rand, 6)}-${NAME}-NETBANK, MUM-${bank}N${ref}`;
        case 'card': return `ME DC SI 4160XXXXXX1234 ${NAME}`;
        case 'billpay': return `IB BILLPAY DR-${NAME}-${digits(rand, 6)}`;
        case 'cash': return `NWD-4160XXXXXX1234-${digits(rand, 8)}-${NAME}`;
      }
    case 'icici':
      switch (p.channel) {
        case 'upi': return `UPI/${ref}/${note}/${vpa}@${bank.toLowerCase()}/${bank}/ICI${short}`;
        case 'mandate': return `ACH/${NAME}/ICIC${short}/${digits(rand, 10)}`;
        case 'transfer': return `${dr ? 'MMT/IMPS' : 'NEFT'}/${ref}/${NAME}/${bank}`;
        case 'card': return `VSI/${NAME}/${ref}/`;
        case 'billpay': return `BIL/ONL/${short}/${NAME}/`;
        case 'cash': return `ATM/CASH WDL/${digits(rand, 6)}/${NAME}`;
      }
    case 'axis':
      switch (p.channel) {
        case 'upi': return `UPI/P2${p.note === 'friend' ? 'A' : 'M'}/${ref}/${NAME.slice(0, 20)}/${note}/${bank}`;
        case 'mandate': return `NACH-DR-${NAME}-UTIB${short}`;
        case 'transfer': return `${dr ? 'IB FUNDS TRANSFER TO' : 'NEFT/' + bank + ref}/${NAME}`;
        case 'card': return `ECOM PUR/${NAME}/+${digits(rand, 10)}/${digits(rand, 6)}`;
        case 'billpay': return `BBPS/${short}/${NAME}`;
        case 'cash': return `ATM-CASH/${NAME}/${digits(rand, 6)}`;
      }
    case 'kotak':
      switch (p.channel) {
        case 'upi': return `UPI/${NAME}/${ref}/${note}`;
        case 'mandate': return `NACH_${NAME.replace(/ /g, '_')}_${short}`;
        case 'transfer': return `${dr ? 'Sent' : 'Recd'} NEFT ${NAME} ${bank}${ref}`;
        case 'card': return `PCI/${digits(rand, 4)}/${NAME}/${short}`;
        case 'billpay': return `OS ${NAME} ${ref}`;
        case 'cash': return `ATW/${digits(rand, 4)}/${NAME}`;
      }
  }
}
