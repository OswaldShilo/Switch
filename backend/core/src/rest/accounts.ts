import { asyncRouter } from './asyncRouter.js';
import { listAccountsForUser } from '../adapter/accounts.js';
import { requireUser } from '../auth/requireUser.js';

export const accountsRouter = asyncRouter();

accountsRouter.get('/accounts', requireUser, async (req, res) => {
  const accounts = await listAccountsForUser(req.userId!);
  res.json(accounts);
});
