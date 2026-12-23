import { asyncRouter } from './asyncRouter.js';
import { getAdapter } from '../adapter/index.js';
import { requireUser } from '../auth/requireUser.js';

export const banksRouter = asyncRouter();

banksRouter.get('/banks', requireUser, async (_req, res) => {
  const banks = await getAdapter().listSupportedBanks();
  res.json(banks);
});
