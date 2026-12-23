'use strict';
// Input rules for internships. Returns a list of { field, message }; an empty list means valid.
const DOMAINS = ["Cloud Computing", "Content Writing", "Cyber Security", "Data Analytics", "Digital Marketing", "Full Stack Development", "Python Development", "UI/UX"];
const MODES = ['Remote', 'Hybrid', 'On-site'];
const FIELDS = ['id', 'title', 'domain', 'mode', 'location', 'skills', 'openings', 'duration_weeks', 'apply_by',
  'applications_open', 'summary', 'team', 'organisation'];
const REQUIRED = ['id', 'title', 'domain', 'mode', 'location', 'skills', 'openings', 'duration_weeks', 'apply_by'];

function isRealDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

/** partial = true for PATCH: only check fields that are present, and id may not change. */
function validateInternship(body, { partial = false } = {}) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return [{ field: 'body', message: 'Send a JSON object' }];
  }
  const errors = [];
  const has = (f) => Object.prototype.hasOwnProperty.call(body, f);

  // Done for you: unknown fields are rejected, so clients cannot set columns you did not plan for.
  for (const key of Object.keys(body)) {
    if (!FIELDS.includes(key)) errors.push({ field: key, message: 'Unknown field' });
  }
  if (!partial) {
    for (const f of REQUIRED) if (!has(f)) errors.push({ field: f, message: 'Required' });
  }

  const check = (field, valid, message) => {
    if (has(field) && !valid(body[field])) errors.push({ field, message });
  };
  const text = (min, max) => (v) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
  const whole = (min, max) => (v) => Number.isInteger(v) && v >= min && v <= max;

  if (partial) check('id', () => false, 'The id cannot be changed');
  else check('id', (v) => typeof v === 'string' && /^INT-\d{3,}$/.test(v), '"INT-" and at least 3 digits');
  check('title', text(3, 80), '3-80 characters');
  check('domain', (v) => DOMAINS.includes(v), `One of: ${DOMAINS.join(', ')}`);
  check('mode', (v) => MODES.includes(v), `One of: ${MODES.join(', ')}`);
  check('location', text(2, 60), '2-60 characters');
  check('skills', (v) => Array.isArray(v) && v.length >= 1 && v.length <= 8 && v.every(text(1, 30)),
    '1-8 items, each 1-30 characters');
  check('openings', whole(1, 50), 'Whole number from 1 to 50');
  check('duration_weeks', whole(1, 26), 'Whole number from 1 to 26');
  check('apply_by', isRealDate, 'A real date as YYYY-MM-DD');
  check('applications_open', (v) => typeof v === 'boolean', 'true or false');
  for (const f of ['summary', 'team', 'organisation']) check(f, text(0, 300), 'Text up to 300 characters');

  return errors;
}

/** Trim strings before saving, so stored values match what was validated. Call only on valid input. */
function clean(body) {
  const trim = (v) => (typeof v === 'string' ? v.trim() : v);
  return Object.fromEntries(Object.entries(body).map(([k, v]) => [k, Array.isArray(v) ? v.map(trim) : trim(v)]));
}

module.exports = { clean, validateInternship, isRealDate, DOMAINS, MODES, FIELDS };
