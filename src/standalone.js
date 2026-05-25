'use strict';

const path = require('path');
const http = require('http');
const os   = require('os');
const fs   = require('fs');

// ── Load .env ─────────────────────────────────────────────────────────────────
// Search order: next to binary, /etc/rsas-cdn-relay/.env, cwd
const envCandidates = [
  path.join(path.dirname(process.execPath || ''), '.env'),
  '/etc/rsas-cdn-relay/.env',
  path.join(__dirname, '..', '.env'),
  path.join(process.cwd(), '.env'),
  path.join(__dirname, '.env'),
];
for (const p of envCandidates) {
  try { if (fs.existsSync(p)) { require('dotenv').config({ path: p }); break; } } catch (_) {}
}

const PORT = parseInt(process.env.PROXY_PORT || '3000', 10);
const app  = require('./server');
const server = http.createServer(app);

server.listen(PORT, '0.0.0.0', () => {
  const url = `http://127.0.0.1:${PORT}`;
  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║   RSAS CDN Relay Manager v2                      ║');
  console.log('╠══════════════════════════════════════════════════╣');
  console.log(`║   Dashboard: ${url.padEnd(36)}║`);
  console.log('║   Press Ctrl+C to stop                           ║');
  console.log('╚══════════════════════════════════════════════════╝\n');

  // Auto-open browser
  try {
    const { exec } = require('child_process');
    if (os.platform() === 'win32')       exec(`start "" "${url}"`);
    else if (os.platform() === 'darwin') exec(`open "${url}"`);
    else exec(`xdg-open "${url}" 2>/dev/null || sensible-browser "${url}" 2>/dev/null || true`);
  } catch (_) {}
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`\nError: Port ${PORT} is already in use.`);
    console.error(`Either stop the other process or set PROXY_PORT= in your .env file.\n`);
  } else {
    console.error('Server error:', e.message);
  }
  process.exit(1);
});

process.on('SIGINT',  () => { server.close(); process.exit(0); });
process.on('SIGTERM', () => { server.close(); process.exit(0); });
