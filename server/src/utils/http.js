import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Parse req[part] with a zod schema and return the clean data. */
export const parse = (schema, data) => schema.parse(data ?? {});

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    const field = issue?.path?.join('.');
    const missing = issue?.code === 'invalid_type' && /received undefined$/.test(issue.message || '');
    const message = missing ? 'is required' : issue?.message || 'Invalid input';
    return res.status(400).json({ error: field ? `${field}: ${message}` : message });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err?.name === 'CastError') return res.status(404).json({ error: 'Not found' });
  if (err?.code === 11000) return res.status(409).json({ error: 'That already exists' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  console.error('[pulse] Unhandled error:', err);
  return res.status(500).json({ error: 'Something went wrong on the server' });
}
