'use strict';
const { fail } = require('./app-helpers');
// Small, readable security middleware. You may use helmet and express-rate-limit instead,
// as long as the tests still pass and you can explain each header.

/**
 * Fixed-window rate limit per client IP.
 * options: { windowMs, max, now = Date.now }
 * Over the limit: 429 with a Retry-After header (seconds) and the error envelope, code RATE_LIMITED.
 */
function rateLimit({ windowMs, max, now = Date.now }) {
  const hits = new Map(); // ip -> { count, resetAt }
  return function limiter(req, res, next) {
    const time = now();
    // Delete old windows now and then so the Map does not grow forever.
    if (hits.size > 1000) {
      for (const [ip, entry] of hits) if (entry.resetAt <= time) hits.delete(ip);
    }
    let entry = hits.get(req.ip);
    if (!entry || entry.resetAt <= time) {
      entry = { count: 0, resetAt: time + windowMs };
      hits.set(req.ip, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      const seconds = Math.max(1, Math.ceil((entry.resetAt - time) / 1000));
      res.set('Retry-After', String(seconds));
      return fail(res, 429, 'RATE_LIMITED', 'Too many requests. Please try again later.');
    }
    next();
  };
}

/** Security headers for every response. */
function securityHeaders() {
  return function headers(req, res, next) {
    res.set({
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    next();
  };
}

module.exports = { rateLimit, securityHeaders };
