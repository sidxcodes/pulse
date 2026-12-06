/**
 * The page to return to after logging in (from ?next=). Only same-site paths are allowed:
 * "//evil.com", "/\evil.com" or anything with control characters would leave the app.
 */
export function safeNext(search) {
  const raw = new URLSearchParams(search).get('next');
  return raw && /^\/(?![/\\])/.test(raw) && !/[\u0000-\u001f]/.test(raw) ? raw : null;
}
