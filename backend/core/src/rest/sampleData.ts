import { todayInIndia } from '../adapter/safeToSpend.js';
import { startSample } from '../adapter/sampleData.js';
import { requireUser } from '../auth/requireUser.js';
import { asyncRouter } from './asyncRouter.js';

export const sampleDataRouter = asyncRouter();

// Starts the made-up account, or starts it over so its bills are due soon again.
sampleDataRouter.post('/sample-data', requireUser, async (req, res) => {
  const result = await startSample(req.userId!, todayInIndia());
  if (result.ok) res.status(201).json(result.data);
  else res.status(409).json({ error: result.error.message, code: result.error.code });
});
