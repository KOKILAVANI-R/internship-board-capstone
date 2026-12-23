'use strict';
const express = require('express');
const { validateInternship, clean } = require('./validate');
const { toRow, COLUMNS } = require('./db');
const path = require('node:path');
const { securityHeaders } = require('./security');
const { applicationsRouter } = require('./applications');

const PAGE_SIZE_DEFAULT = 10;
const PAGE_SIZE_MAX = 50;

/** Every success looks like { status: "ok", data, ...extra }. */
function ok(res, data, extra = {}, code = 200) {
  return res.status(code).json({ status: 'ok', data, ...extra });
}

/** Every failure looks like { status: "error", error: { code, message, details? } }. */
function fail(res, code, errorCode, message, details) {
  const error = { code: errorCode, message };
  if (details) error.details = details;
  return res.status(code).json({ status: 'error', error });
}

/** Database row -> API object (skills back to an array, 0/1 back to true/false). */
function toApi(row) {
  return { ...row, skills: JSON.parse(row.skills), applications_open: row.applications_open === 1 };
}

function createApp(db,options={}) {
  const app = express();
  app.disable('x-powered-by');
  if (options.log) {
    // One JSON line per request. Only method, path (no query string), status and time: never bodies.
    app.use((req, res, next) => {
      const started = process.hrtime.bigint();
      res.on('finish', () => {
        const ms = Math.round(Number(process.hrtime.bigint() - started) / 1e6);
        console.log(JSON.stringify({ level: 'info', msg: 'request', method: req.method, path: req.path, status: res.statusCode, ms }));
      });
      next();
    });
  }
  app.use(securityHeaders());
  app.use(express.json({ limit: '20kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));
  app.use(applicationsRouter(db, { limit: options.applyLimit }));

  // Readiness: proves the database answers, not just that the process is alive.
  app.get('/api/ready', (req, res) => {
    try {
      const { n } = db.prepare('SELECT COUNT(*) AS n FROM internships').get();
      return ok(res, { database: 'ok', internships: n });
    } catch (error) {
      console.error(JSON.stringify({ level: 'error', msg: 'readiness failed', error: error.message }));
      return fail(res, 503, 'NOT_READY', 'Database is not available');
    }
  });
  app.get('/api/health', (req, res) => ok(res, { uptime_s: Math.round(process.uptime()) }));

  const findById = db.prepare('SELECT * FROM internships WHERE id = ?');
  const insert = db.prepare(
    `INSERT INTO internships (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map(() => '?').join(', ')})`);
  const changeable = COLUMNS.filter((c) => c !== 'id');
  const update = db.prepare(`UPDATE internships SET ${changeable.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`);
  const remove = db.prepare('DELETE FROM internships WHERE id = ?');

  const invalid = (res, details) => fail(res, 400, 'VALIDATION_ERROR', 'Some fields are not valid', details);
  const missing = (res) => fail(res, 404, 'NOT_FOUND', 'No internship with that id');

  // GET /api/internships?q=&domain=&mode=&page=1&pageSize=10
  app.get('/api/internships', (req, res) => {
    const errors = [];
    const number = (field, fallback, max) => {
      const raw = req.query[field];
      if (raw === undefined) return fallback;
      const n = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : NaN;
      if (!(n >= 1 && n <= max)) errors.push({ field, message: `Whole number from 1 to ${max}` });
      return n;
    };
    const page = number('page', 1, 1000000);
    const pageSize = number('pageSize', PAGE_SIZE_DEFAULT, PAGE_SIZE_MAX);
    for (const field of ['q', 'domain', 'mode']) {
      if (req.query[field] !== undefined && typeof req.query[field] !== 'string') {
        errors.push({ field, message: 'Send this only once' });
      }
    }
    if (errors.length) return invalid(res, errors);

    const where = [];
    const params = [];
    const { q, domain, mode } = req.query;
    if (q) {
      // % and _ are escaped so they are searched for as ordinary characters.
      const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
      where.push(`(title LIKE ? ESCAPE '\\'
        OR EXISTS (SELECT 1 FROM json_each(internships.skills) WHERE value LIKE ? ESCAPE '\\'))`);
      params.push(like, like);
    }
    if (domain) { where.push('domain = ?'); params.push(domain); }
    if (mode) { where.push('mode = ?'); params.push(mode); }
    const filter = where.length ? ` WHERE ${where.join(' AND ')}` : '';

    const total = db.prepare(`SELECT COUNT(*) AS n FROM internships${filter}`).get(...params).n;
    const rows = db.prepare(`SELECT * FROM internships${filter} ORDER BY id LIMIT ? OFFSET ?`)
      .all(...params, pageSize, (page - 1) * pageSize);
    return ok(res, rows.map(toApi), {
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  });

  app.get('/api/internships/:id', (req, res) => {
    const row = findById.get(req.params.id);
    return row ? ok(res, toApi(row)) : missing(res);
  });

  app.post('/api/internships', (req, res) => {
    const errors = validateInternship(req.body);
    if (errors.length) return invalid(res, errors);
    const item = clean(req.body);
    if (findById.get(item.id)) return fail(res, 409, 'CONFLICT', 'An internship with that id already exists');
    insert.run(...toRow(item));
    res.location(`/api/internships/${item.id}`);
    return ok(res, toApi(findById.get(item.id)), {}, 201);
  });

  app.patch('/api/internships/:id', (req, res) => {
    const row = findById.get(req.params.id);
    if (!row) return missing(res);
    const errors = validateInternship(req.body, { partial: true });
    if (errors.length) return invalid(res, errors);
    const values = toRow({ ...toApi(row), ...clean(req.body) });
    update.run(...values.filter((_, i) => COLUMNS[i] !== 'id'), row.id);
    return ok(res, toApi(findById.get(row.id)));
  });

  app.delete('/api/internships/:id', (req, res) => {
    if (remove.run(req.params.id).changes === 0) return missing(res);
    return res.status(204).end();
  });

  // Unknown routes and unexpected errors keep the same JSON shape.
  app.use((req, res) => fail(res, 404, 'NOT_FOUND', 'No such route'));
  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    if (err.type === 'entity.parse.failed') return fail(res, 400, 'BAD_JSON', 'The request body is not valid JSON');
    if (err.type === 'entity.too.large') return fail(res, 413, 'TOO_LARGE', 'The request body is too large');
    if (err.status >= 400 && err.status < 500) return fail(res, err.status, 'BAD_REQUEST', 'The request could not be read');
    console.error('Unexpected error:', err.message);
    return fail(res, 500, 'SERVER_ERROR', 'Something went wrong');
  });
  return app;
}

module.exports = { createApp, ok, fail, toApi, PAGE_SIZE_DEFAULT, PAGE_SIZE_MAX, COLUMNS, toRow };
