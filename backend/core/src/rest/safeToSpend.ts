import { Router } from 'express';
import { z } from 'zod';
import { addSpendingRule, canAffordForUser, listSpendingRules, removeSpendingRule, safeToSpendForUser } from '../adapter/safeToSpend.js';
import { requireUser } from '../auth/requireUser.js';
import { spendingRuleSchema } from '../safeToSpend/schemas.js';

export const safeToSpendRouter = Router();

// GET /safe-to-spend            the figure and its working
// GET /safe-to-spend?price=4000 "can I afford this?", with the same working inside
safeToSpendRouter.get('/safe-to-spend', requireUser, async (req, res) => {
  const price = req.query.price === undefined ? null : z.coerce.number().positive().safeParse(req.query.price);
  if (price && !price.success) {
    res.status(400).json({ error: 'price must be a positive number' });
    return;
  }
  const result = price ? await canAffordForUser(req.userId!, price.data) : await safeToSpendForUser(req.userId!);
  if (result.ok) res.json(result.data);
  else res.status(404).json({ error: result.error.message });
});

safeToSpendRouter.get('/spending-rules', requireUser, async (req, res) => {
  res.json(await listSpendingRules(req.userId!));
});

safeToSpendRouter.post('/spending-rules', requireUser, async (req, res) => {
  const rule = spendingRuleSchema.safeParse(req.body);
  if (!rule.success) {
    res.status(400).json({ error: rule.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
    return;
  }
  res.status(201).json(await addSpendingRule(req.userId!, rule.data));
});

safeToSpendRouter.delete('/spending-rules/:id', requireUser, async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.id);
  const removed = id.success && (await removeSpendingRule(req.userId!, id.data));
  if (removed) res.json({ deleted: true });
  else res.status(404).json({ error: 'Rule not found' });
});
