import { asyncRouter } from './asyncRouter.js';
import { z } from 'zod';
import { addBill, addSpendingRule, ignoreBill, removeBillCorrection, canAffordForUser, listSpendingRules, removeSpendingRule, safeToSpendForUser, todayInIndia } from '../adapter/safeToSpend.js';
import { regularPaymentsForUser } from '../adapter/regularPayments.js';
import { requireUser } from '../auth/requireUser.js';
import { addBillSchema, ignoreBillSchema, spendingRuleSchema } from '../safeToSpend/schemas.js';

export const safeToSpendRouter = asyncRouter();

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
  else res.status(404).json({ error: result.error.message, code: result.error.code });
});

const problems = (error: z.ZodError) => error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');

safeToSpendRouter.get('/regular-payments', requireUser, async (req, res) => {
  res.json(await regularPaymentsForUser(req.userId!));
});

// "You've missed one"
safeToSpendRouter.post('/bills', requireUser, async (req, res) => {
  const bill = addBillSchema.safeParse(req.body);
  if (!bill.success) {
    res.status(400).json({ error: problems(bill.error) });
    return;
  }
  if (bill.data.due_date < todayInIndia()) {
    res.status(400).json({ error: 'due_date: must be today or later' });
    return;
  }
  res.status(201).json(await addBill(req.userId!, { name: bill.data.name, amount: bill.data.amount, dueDate: bill.data.due_date, billId: bill.data.bill_id }));
});

// "That isn't a bill"
safeToSpendRouter.post('/bills/ignore', requireUser, async (req, res) => {
  const bill = ignoreBillSchema.safeParse(req.body);
  if (!bill.success) {
    res.status(400).json({ error: problems(bill.error) });
    return;
  }
  res.status(201).json(await ignoreBill(req.userId!, { billId: bill.data.bill_id, name: bill.data.name }));
});

// Undoes either of the two above.
safeToSpendRouter.delete('/bills/:id', requireUser, async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.id);
  const removed = id.success && (await removeBillCorrection(req.userId!, id.data));
  if (removed) res.json({ deleted: true });
  else res.status(404).json({ error: 'Bill not found' });
});

safeToSpendRouter.get('/spending-rules', requireUser, async (req, res) => {
  res.json(await listSpendingRules(req.userId!));
});

safeToSpendRouter.post('/spending-rules', requireUser, async (req, res) => {
  const rule = spendingRuleSchema.safeParse(req.body);
  if (!rule.success) {
    res.status(400).json({ error: problems(rule.error) });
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
