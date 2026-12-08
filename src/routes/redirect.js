const express = require('express');
const db = require('../db');
const { NotFoundError } = require('../errors');

const router = express.Router();

router.get('/:code', async (req, res) => {
  const row = await db.oneOrNone(
    `UPDATE links
     SET clicks = clicks + 1
     WHERE code = $1
     RETURNING original_url`,
    [req.params.code]
  );

  if (!row) {
    throw new NotFoundError(`Коротке посилання "${req.params.code}" не знайдено`);
  }

  res.redirect(302, row.original_url);
});

module.exports = router;