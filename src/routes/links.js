const express = require('express');
const db = require('../db');
const { ValidationError, NotFoundError, ConflictError } = require('../errors');
const { validateUrl, validateAlias, generateShortCode } = require('../utils/validation');

const router = express.Router();

function formatLink(row) {
  const baseUrl = (process.env.BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
  return {
    code: row.code,
    shortUrl: `${baseUrl}/${row.code}`,
    originalUrl: row.original_url,
    clicks: row.clicks,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

router.route('/')
  .get(async (req, res) => {
    const rows = await db.any(
      'SELECT code, original_url, clicks, created_at FROM links ORDER BY created_at DESC'
    );
    res.status(200).json(rows.map(formatLink));
  })
  .post(async (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new ValidationError('Очікується JSON-об’єкт із заголовком Content-Type: application/json');
    }

    const originalUrl = validateUrl(req.body.originalUrl);
    const hasCustomAlias = req.body.alias !== undefined && req.body.alias !== null && req.body.alias !== '';
    const customAlias = hasCustomAlias ? validateAlias(req.body.alias) : null;

    const maxAttempts = customAlias ? 1 : 5;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const code = customAlias || generateShortCode();
      try {
        const created = await db.one(
          `INSERT INTO links (code, original_url)
           VALUES ($1, $2)
           RETURNING code, original_url, clicks, created_at`,
          [code, originalUrl]
        );

        return res
          .status(201)
          .location(`/api/links/${created.code}`)
          .json(formatLink(created));
      } catch (err) {
        if (err.code === '23505') {
          if (customAlias) {
            throw new ConflictError(`Alias "${customAlias}" уже використовується`);
          }
          if (attempt === maxAttempts) {
            throw new Error('Не вдалося згенерувати унікальний короткий код');
          }
          continue;
        }
        throw err;
      }
    }
  });

router.route('/:code')
  .get(async (req, res) => {
    const row = await db.oneOrNone(
      'SELECT code, original_url, clicks, created_at FROM links WHERE code = $1',
      [req.params.code]
    );
    if (!row) {
      throw new NotFoundError(`Посилання з кодом "${req.params.code}" не знайдено`);
    }
    res.status(200).json(formatLink(row));
  })
  .patch(async (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new ValidationError('Очікується JSON-об’єкт із заголовком Content-Type: application/json');
    }

    const originalUrl = validateUrl(req.body.originalUrl);

    const updated = await db.oneOrNone(
      `UPDATE links
       SET original_url = $1
       WHERE code = $2
       RETURNING code, original_url, clicks, created_at`,
      [originalUrl, req.params.code]
    );

    if (!updated) {
      throw new NotFoundError(`Посилання з кодом "${req.params.code}" не знайдено`);
    }

    res.status(200).json(formatLink(updated));
  })
  .delete(async (req, res) => {
    const result = await db.result('DELETE FROM links WHERE code = $1', [req.params.code]);
    if (result.rowCount === 0) {
      throw new NotFoundError(`Посилання з кодом "${req.params.code}" не знайдено`);
    }
    res.sendStatus(204);
  });

module.exports = router;