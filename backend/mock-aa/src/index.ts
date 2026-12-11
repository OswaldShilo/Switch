import express from 'express';
import { apiRouter } from './routes/api.js';
import { approvalRouter } from './routes/approval.js';

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'switch-mock-aa' }));

// Same base path the real Finvu sandbox uses (see finvuConfig.ts's FINVU_BASE_URL
// default) — only the host changes when switching between this and the real sandbox.
app.use('/finsense/API/V2', apiRouter);
app.use('/', approvalRouter);

const PORT = process.env.PORT ? Number.parseInt(process.env.PORT, 10) : 4000;
app.listen(PORT, () => {
  console.log(`Mock Account Aggregator listening on http://localhost:${PORT}`);
});
