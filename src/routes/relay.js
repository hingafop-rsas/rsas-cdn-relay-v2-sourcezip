'use strict';
const express  = require('express');
const router   = express.Router();
const cfg      = require('../lib/rsas-config');
const { reload } = require('../lib/rsas-reload');

// List all relays currently in rsas.xml
router.get('/list', (_req, res) => {
  try {
    res.json({ relays: cfg.listRelays(), configPath: cfg.cfgPath() });
  } catch (e) {
    // Return empty list with error — not a 500, so the UI can still show the "add" form
    res.json({ relays: [], error: e.message, configPath: cfg.cfgPath() });
  }
});

// Add a new relay (or update existing one with same localMount)
router.post('/add', (req, res) => {
  const { originUrl, localMount, maxListeners = 500, onDemand = true, mountPass } = req.body;
  if (!originUrl || !localMount)
    return res.status(400).json({ error: 'originUrl and localMount are required' });
  try {
    cfg.addRelay({ originUrl, localMount, maxListeners: parseInt(maxListeners), onDemand, mountPass });
    const msg = reload();
    res.json({ ok: true, message: msg });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Remove a relay by its local mount name
router.delete('/remove', (req, res) => {
  const { localMount } = req.body;
  if (!localMount) return res.status(400).json({ error: 'localMount required' });
  try {
    cfg.removeRelay(localMount);
    const msg = reload();
    res.json({ ok: true, message: msg });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
