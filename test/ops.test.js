// Health checks and request logging.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');
const { openDb, seed } = require('../src/db');
const records = require('../data/internships.json').internships;

async function withServer(options, fn) {
  const db = openDb(':memory:');
  seed(db, records);
  const server = createApp(db, options).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try { await fn(`http://127.0.0.1:${server.address().port}`, db); } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('health and readiness answer 200 with the envelope', () => withServer({}, async (base) => {
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.status, 'ok');
  const ready = await fetch(`${base}/api/ready`);
  assert.equal(ready.status, 200);
  assert.equal((await ready.json()).data.database, 'ok');
}));

test('readiness is 503 when the database is broken', () => withServer({}, async (base, db) => {
  db.exec('DROP TABLE internships');
  const res = await fetch(`${base}/api/ready`);
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error.code, 'NOT_READY');
}));

test('request log has method, path, status and time, never the query or body', () => {
  const lines = [];
  const original = console.log;
  console.log = (line) => lines.push(String(line));
  return withServer({ log: true }, async (base) => {
    await fetch(`${base}/api/internships?q=secret-search`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }).finally(() => { console.log = original; }).then(() => {
    const entry = lines.map((l) => { try { return JSON.parse(l); } catch { return null; } })
      .find((e) => e && e.msg === 'request' && e.path === '/api/internships');
    assert.ok(entry);
    assert.equal(entry.status, 200);
    assert.equal(typeof entry.ms, 'number');
    assert.ok(!lines.join('\n').includes('secret-search'));
  });
});
