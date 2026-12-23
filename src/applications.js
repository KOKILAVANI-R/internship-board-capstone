'use strict';
const express = require('express');
const { validateApplication } = require('../shared/validate-application');
const { fail, ok } = require('./app-helpers');
const { rateLimit } = require('./security');

/**
 * POST /api/internships/:id/applications
 * 201 { status: "ok", data: { id, internship_id, created_at } }
 * 400 VALIDATION_ERROR (details: [{ field, message }]), 404 NOT_FOUND,
 * 409 APPLICATIONS_CLOSED or DUPLICATE_APPLICATION, 429 RATE_LIMITED
 */
function applicationsRouter(db, { limit = { windowMs: 10 * 60 * 1000, max: 5 } } = {}) {
  const router = express.Router();
  const findInternship = db.prepare('SELECT id, applications_open FROM internships WHERE id = ?');
  const insertApplication = db.prepare(
    'INSERT INTO applications (internship_id, applicant_name, applicant_email, portfolio_url, message) VALUES (?, ?, ?, ?, ?)',
  );
  const findApplication = db.prepare('SELECT created_at FROM applications WHERE id = ?');

  router.post('/api/internships/:id/applications', rateLimit(limit), (req, res) => {
    const internship = findInternship.get(req.params.id);
    if (!internship) return fail(res, 404, 'NOT_FOUND', 'No internship with that id');
    if (internship.applications_open === 0) {
      return fail(res, 409, 'APPLICATIONS_CLOSED', 'This internship is not taking applications');
    }

    const result = validateApplication(req.body || {});
    if (!result.ok) {
      const details = Object.entries(result.errors).map(([field, message]) => ({ field, message }));
      return fail(res, 400, 'VALIDATION_ERROR', 'Some fields are not valid', details);
    }

    const { name, email, portfolio_url: url, message } = result.clean;
    try {
      const info = insertApplication.run(internship.id, name, email, url || null, message || null);
      const id = Number(info.lastInsertRowid);
      const saved = findApplication.get(id);
      // Log ids only. Never the name, email, link or message.
      console.log(`application saved internship=${internship.id} id=${id}`);
      return ok(res, { id, internship_id: internship.id, created_at: saved.created_at }, {}, 201);
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) {
        return fail(res, 409, 'DUPLICATE_APPLICATION', 'This email has already applied to this internship');
      }
      throw error;
    }
  });

  return router;
}

module.exports = { applicationsRouter };
