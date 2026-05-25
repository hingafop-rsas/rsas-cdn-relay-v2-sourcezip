'use strict';
const express = require('express');
const router  = express.Router();
const fetch   = require('node-fetch');

function rsasBase() {
  return `http://${process.env.RSAS_HOST || '127.0.0.1'}:${process.env.RSAS_PORT || '8000'}`;
}

// Auth header — only added when ADMIN_PASS is set
function authHeader() {
  if (!process.env.ADMIN_PASS) return {};
  return { Authorization: 'Basic ' + Buffer.from('admin:' + process.env.ADMIN_PASS).toString('base64') };
}

async function proxy(urlPath, res, opts = {}) {
  try {
    const r  = await fetch(rsasBase() + urlPath, {
      ...opts,
      headers: { ...authHeader(), ...(opts.headers || {}) },
      timeout: 8000,
    });
    const ct = r.headers.get('content-type') || 'text/plain';
    res.setHeader('Content-Type', ct).status(r.status).send(await r.text());
  } catch (e) {
    res.status(502).json({ error: e.message, code: e.code || 'ECONNREFUSED',
      hint: 'Check RSAS Host and Port in Settings' });
  }
}

// ── Health / Stats ─────────────────────────────────────────────────────────
router.get('/health',           (_q, res) => proxy('/health', res));
router.get('/health/:mount',    (q,  res) => proxy(`/${q.params.mount}/health`, res));
router.get('/admin/stats',      (_q, res) => proxy('/admin/stats', res));
router.get('/admin/listmounts', (_q, res) => proxy('/admin/listmounts', res));
router.get('/admin/listclients', (q, res) =>
  proxy('/admin/listclients?mount=' + encodeURIComponent(q.query.mount || ''), res));

// ── Metadata update ────────────────────────────────────────────────────────
// mount = e.g. /radio   artist = "Daft Punk"   title = "Harder Better Faster"
// RSAS expects: GET /admin/metadata?mount=/radio&mode=updinfo&song=Daft+Punk+-+Harder+Better+Faster
router.post('/metadata', async (req, res) => {
  const { mount, artist, title } = req.body;
  if (!mount) return res.status(400).json({ error: 'mount is required (e.g. /radio)' });
  const song = [artist, title].filter(Boolean).join(' - ');
  const qs = `mount=${encodeURIComponent(mount)}&mode=updinfo&song=${encodeURIComponent(song)}`;
  await proxy('/admin/metadata?' + qs, res);
});

// ── Source control ─────────────────────────────────────────────────────────
// Kick: forces the streaming encoder to disconnect
router.post('/kick', async (req, res) => {
  const mount = (req.body.mount || '').replace(/^\//, '');
  if (!mount) return res.status(400).json({ error: 'mount required' });
  await proxy(`/${mount}/manage`, res, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'action=kick',
  });
});

// Move listeners from one mount to another
router.post('/movelisteners', async (req, res) => {
  const mount = (req.body.mount || '').replace(/^\//, '');
  const dest  = req.body.dest || '';
  if (!mount || !dest) return res.status(400).json({ error: 'mount and dest required' });
  await proxy(`/${mount}/manage`, res, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `action=movelisteners&dest=${encodeURIComponent(dest)}`,
  });
});

// ── Connection test ────────────────────────────────────────────────────────
router.get('/test', async (_req, res) => {
  try {
    const r = await fetch(rsasBase() + '/health', {
      headers: authHeader(), timeout: 5000,
    });
    if (r.ok) {
      const d = await r.json().catch(() => ({}));
      res.json({ ok: true, host: process.env.RSAS_HOST, port: process.env.RSAS_PORT,
        version: d.server || 'RSAS' });
    } else {
      res.json({ ok: false, status: r.status,
        message: r.status === 401 ? 'Wrong admin password' : `HTTP ${r.status}` });
    }
  } catch (e) {
    res.json({ ok: false, message: e.message, code: e.code });
  }
});

module.exports = router;
