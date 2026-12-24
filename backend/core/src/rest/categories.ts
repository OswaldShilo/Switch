import { z } from 'zod';
import { setPayeeCategory, unsortedPayees } from '../adapter/corrections.js';
import { requireUser } from '../auth/requireUser.js';
import { SPENDING_CATEGORIES } from '../categorize/spendingCategories.js';
import { asyncRouter } from './asyncRouter.js';

export const categoriesRouter = asyncRouter();

const answerSchema = z.object({ transaction_id: z.string().uuid(), category: z.enum(SPENDING_CATEGORIES) });

// Payees Switch couldn't place, for the Spending page to ask about.
categoriesRouter.get('/categories/unsorted', requireUser, async (req, res) => {
  res.json({ payees: await unsortedPayees(req.userId!), categories: SPENDING_CATEGORIES.filter((c) => c !== 'Other') });
});

categoriesRouter.post('/categories', requireUser, async (req, res) => {
  const answer = answerSchema.safeParse(req.body);
  if (!answer.success) {
    res.status(400).json({ error: 'transaction_id and a known category are required' });
    return;
  }
  const result = await setPayeeCategory(req.userId!, answer.data.transaction_id, answer.data.category);
  if (result.ok) res.json(result.data);
  else res.status(result.error.code === 'NO_PAYEE' ? 422 : 404).json({ error: result.error.message, code: result.error.code });
});
