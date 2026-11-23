// fipId values match backend/core/src/adapter/banks.ts's SUPPORTED_BANKS where Switch
// already has one (hdfc-bank, icici-bank) — the rest are additional FIPs only this mock
// knows about, so the approval page's bank list has enough variety to "iterate through"
// the way a real AA app's does.
export interface MockBank {
  fipId: string;
  name: string;
  accounts: MockBankAccount[];
}

export interface MockBankAccount {
  maskedAccNumber: string;
  type: string;
  ifscCode: string;
  branch: string;
  baseBalance: number;
}

export const MOCK_BANKS: MockBank[] = [
  {
    fipId: 'hdfc-bank',
    name: 'HDFC Bank',
    accounts: [
      { maskedAccNumber: 'XXXXXXXXXXXX1234', type: 'SAVINGS', ifscCode: 'HDFC0000123', branch: 'Koramangala', baseBalance: 84250 },
    ],
  },
  {
    fipId: 'icici-bank',
    name: 'ICICI Bank',
    accounts: [
      { maskedAccNumber: 'XXXXXXXXXXXX5678', type: 'SAVINGS', ifscCode: 'ICIC0000567', branch: 'Indiranagar', baseBalance: 21430 },
    ],
  },
  {
    fipId: 'sbi',
    name: 'State Bank of India',
    accounts: [
      { maskedAccNumber: 'XXXXXXXXXXXX9012', type: 'SAVINGS', ifscCode: 'SBIN0009012', branch: 'MG Road', baseBalance: 53110 },
    ],
  },
  {
    fipId: 'axis-bank',
    name: 'Axis Bank',
    accounts: [
      { maskedAccNumber: 'XXXXXXXXXXXX3456', type: 'SAVINGS', ifscCode: 'UTIB0003456', branch: 'HSR Layout', baseBalance: 12980 },
    ],
  },
  {
    fipId: 'kotak-bank',
    name: 'Kotak Mahindra Bank',
    accounts: [
      { maskedAccNumber: 'XXXXXXXXXXXX7890', type: 'SAVINGS', ifscCode: 'KKBK0007890', branch: 'Whitefield', baseBalance: 6730 },
    ],
  },
];

export function findBank(fipId: string): MockBank | undefined {
  return MOCK_BANKS.find((b) => b.fipId === fipId);
}
