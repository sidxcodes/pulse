import { test } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { errorHandler, HttpError } from '../src/utils/http.js';

/** Runs the error handler with a fake response and returns { status, body }. */
function handle(err) {
  const out = {};
  const res = {
    status(code) {
      out.status = code;
      return this;
    },
    json(body) {
      out.body = body;
      return this;
    },
  };
  errorHandler(err, {}, res, () => {});
  return out;
}

const schema = z.object({
  name: z.string().trim().min(2, 'must be at least 2 characters'),
  email: z.string().email('must be a valid email'),
});

test('validation errors name the field and keep custom messages', () => {
  const r = handle(schema.safeParse({ name: 'A', email: 'a@b.co' }).error);
  assert.equal(r.status, 400);
  assert.equal(r.body.error, 'name: must be at least 2 characters');
});

test('missing fields read "is required" instead of a type error', () => {
  const r = handle(schema.safeParse({ name: 'Alex' }).error);
  assert.equal(r.status, 400);
  assert.equal(r.body.error, 'email: is required');
});

test('HttpError keeps its status and message', () => {
  const r = handle(new HttpError(409, 'This game is full'));
  assert.deepEqual(r, { status: 409, body: { error: 'This game is full' } });
});

test('duplicate keys become a 409', () => {
  const r = handle({ code: 11000 });
  assert.equal(r.status, 409);
});
