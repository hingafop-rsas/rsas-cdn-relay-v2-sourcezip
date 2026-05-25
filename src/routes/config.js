'use strict';
const express = require('express');
const router  = express.Router();
const fs      = require('fs');
const path    = require('path');
const os      = require('os');

// Find writable .env path
function envPath() {
  // Prefer same dir as the executable, then /etc, then cwd
  const candidates = [
    path.join(path.dirname(process.execPath || ''), '.env'),
    '/etc/rsas-cdn-relay/.env',
    path.join(__dirname, '..', '..', '.env'),
  ];
  for (const p of candidates) {
    try { fs.accessSync(path.dirname(p), fs.constants.W_OK); return p; } catch (_) {}
  }
  return path.join(process.cwd(), '.env');
}

router.get('/current', (_req, res) => {
  res.json({
    RSAS_HOST:          process.env.RSAS_HOST          || '',
    RSAS_PORT:          process.env.RSAS_PORT          || '8000',
    ADMIN_PASS:         process.env.ADMIN_PASS          ? '(set)' : '',
    RSAS_CONFIG_PATH:   process.env.RSAS_CONFIG_PATH    || '',
    CERT_DIR:           process.env.CERT_DIR            || '',
    PROXY_PORT:         process.env.PROXY_PORT          || '3000',
    RSAS_RELOAD_METHOD: process.env.RSAS_RELOAD_METHOD  || 'auto',
    platform:           os.platform(),
    envPath:            envPath(),
  });
});

router.post('/save', (req, res) => {
  try {
    const { RSAS_HOST, RSAS_PORT, ADMIN_PASS, RSAS_CONFIG_PATH, CERT_DIR, RSAS_RELOAD_METHOD, PROXY_PORT } = req.body;
    const lines = [
      `RSAS_HOST=${RSAS_HOST || '127.0.0.1'}`,
      `RSAS_PORT=${RSAS_PORT || '8000'}`,
      `ADMIN_PASS=${(ADMIN_PASS && !ADMIN_PASS.startsWith('(')) ? ADMIN_PASS : (process.env.ADMIN_PASS || '')}`,
      RSAS_CONFIG_PATH ? `RSAS_CONFIG_PATH=${RSAS_CONFIG_PATH}` : '',
      CERT_DIR         ? `CERT_DIR=${CERT_DIR}` : '',
      `RSAS_RELOAD_METHOD=${RSAS_RELOAD_METHOD || 'auto'}`,
      PROXY_PORT       ? `PROXY_PORT=${PROXY_PORT}` : '',
    ].filter(Boolean);

    const p = envPath();
    try { fs.mkdirSync(path.dirname(p), { recursive: true }); } catch (_) {}
    fs.writeFileSync(p, lines.join('\n') + '\n', 'utf8');

    // Apply to live process.env immediately
    if (RSAS_HOST)   process.env.RSAS_HOST   = RSAS_HOST;
    if (RSAS_PORT)   process.env.RSAS_PORT   = RSAS_PORT;
    if (ADMIN_PASS && !ADMIN_PASS.startsWith('(')) process.env.ADMIN_PASS = ADMIN_PASS;
    if (RSAS_CONFIG_PATH) process.env.RSAS_CONFIG_PATH = RSAS_CONFIG_PATH;
    if (CERT_DIR)    process.env.CERT_DIR    = CERT_DIR;
    if (RSAS_RELOAD_METHOD) process.env.RSAS_RELOAD_METHOD = RSAS_RELOAD_METHOD;

    res.json({ ok: true, message: `Settings saved to ${p} and applied.` });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
