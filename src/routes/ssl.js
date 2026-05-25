'use strict';
const express = require('express');
const router  = express.Router();
const cm      = require('../lib/cert-manager');

router.get('/info', (_req, res) => {
  const i = cm.getInfo();
  i ? res.json(i) : res.status(404).json({ error: 'No certificate found.' });
});
router.post('/generate', (req, res) => {
  try { res.json({ ok: true, message: cm.generate(req.body || {}) }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
