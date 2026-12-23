'use strict';
// npm start   (PORT defaults to 4000)
const { createApp } = require('./app');
const { openDb, seed } = require('./db');

const port = Number(process.env.PORT) || 4000;
const db = openDb();

// First run (or a fresh deploy): fill an empty database so the site is never blank.
if (db.prepare('SELECT COUNT(*) AS n FROM internships').get().n === 0) {
  const records = require('../data/internships.json').internships;
  console.log(JSON.stringify({ level: 'info', msg: 'database empty, seeded', count: seed(db, records) }));
}

const server = createApp(db, { log: true }).listen(port, () => {
  console.log(JSON.stringify({ level: 'info', msg: 'server started', port }));
});

function shutdown(signal) {
  console.log(JSON.stringify({ level: 'info', msg: 'shutting down', signal }));
  server.close(() => { db.close(); process.exit(0); });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
