import { Router, type ErrorRequestHandler, type RequestHandler } from 'express';

/**
 * A Router whose async handlers pass their errors on. Express 4 doesn't do this itself, so one
 * failed query (a malformed id, a missing table) used to stop the whole server.
 */
export function asyncRouter(): Router {
  const router = Router();
  const wrap = (handler: RequestHandler): RequestHandler => (req, res, next) =>
    void Promise.resolve(handler(req, res, next)).catch(next);
  for (const method of ['get', 'post', 'delete'] as const) {
    const add = router[method].bind(router) as (path: string, ...handlers: RequestHandler[]) => Router;
    router[method] = ((path: string, ...handlers: RequestHandler[]) => add(path, ...handlers.map(wrap))) as Router[typeof method];
  }
  return router;
}

export const apiErrorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  // Postgres class 22 means a value it couldn't read, such as an id that isn't a UUID.
  const code = err?.code ?? err?.cause?.code;
  if (typeof code === 'string' && code.startsWith('22')) {
    res.status(400).json({ error: 'A value in the request is not valid' });
    return;
  }
  console.error(`${req.method} ${req.path} failed:`, err);
  res.status(500).json({ error: 'Something went wrong' });
};
