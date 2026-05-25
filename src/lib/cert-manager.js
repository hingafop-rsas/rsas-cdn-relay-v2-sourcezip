'use strict';
const { execSync } = require('child_process');
const fs   = require('fs');
const path = require('path');
const cron = require('node-cron');

const DAYS = 90;
const dir  = () => process.env.CERT_DIR || (process.platform === 'win32' ? 'C:\\rsas\\certs' : '/etc/rsas/certs');
const ssl  = () => path.join(dir(), 'self-signed.pem');
const key  = () => path.join(dir(), 'self-signed-key.pem');
const meta = () => path.join(dir(), 'cert-meta.json');
const bin  = () => process.env.OPENSSL_PATH || 'openssl';

function generate(opts = {}) {
  const { cn = 'rsas-cdn', country = 'US', state = 'NY', org = 'My Radio', san = '' } = opts;
  fs.mkdirSync(dir(), { recursive: true });
  const subj    = `/C=${country}/ST=${state}/O=${org}/CN=${cn}`;
  const sanList = `DNS:localhost,IP:127.0.0.1${san ? ',' + san : ''}`;
  execSync(
    `"${bin()}" req -x509 -newkey rsa:4096 -keyout "${key()}" -out "${ssl()}" ` +
    `-days ${DAYS} -nodes -subj "${subj}" -addext "subjectAltName=${sanList}"`,
    { timeout: 90000 }
  );
  const now = new Date(), exp = new Date(now);
  exp.setDate(exp.getDate() + DAYS);
  fs.writeFileSync(meta(), JSON.stringify({ generated: now.toISOString(), expires: exp.toISOString() }));

  // Wire rsas.xml if configured
  try {
    const { read, write } = require('./rsas-config');
    const { root } = require('./rsas-config');
    const cfg = read();
    const ic  = root(cfg);
    ic.paths  = ic.paths || {};
    ic.paths['ssl-certificate']  = ssl();
    ic.paths['ssl-private-key']  = key();
    const sockets = [].concat(ic['listen-socket'] || []);
    if (!sockets.find(s => String(s.tls) === '1')) {
      sockets.push({ port: 8443, tls: 1, 'bind-address': '0.0.0.0' });
      ic['listen-socket'] = sockets;
    }
    write(cfg);
  } catch (e) {
    // rsas.xml not configured — that's fine, cert still generated
  }

  try { require('./rsas-reload').reload(); } catch (_) {}
  return `Certificate generated (RSA-4096, ${DAYS} days).`;
}

function getInfo() {
  if (!fs.existsSync(meta()) || !fs.existsSync(ssl())) return null;
  const m = JSON.parse(fs.readFileSync(meta()));
  let subject = '', notBefore = '', notAfter = '';
  try {
    const out = execSync(`"${bin()}" x509 -noout -subject -dates -in "${ssl()}"`, { timeout: 10000 }).toString();
    subject   = (out.match(/subject=(.+)/)   || [])[1]?.trim() || '';
    notBefore = (out.match(/notBefore=(.+)/) || [])[1]?.trim() || '';
    notAfter  = (out.match(/notAfter=(.+)/)  || [])[1]?.trim() || '';
  } catch (_) {}
  const daysLeft = Math.max(0, Math.round((new Date(m.expires) - Date.now()) / 86400000));
  return { subject, notBefore, notAfter, daysUntilRenewal: daysLeft, expires: m.expires };
}

function startScheduler() {
  cron.schedule('0 3 * * *', () => {
    const info = getInfo();
    if (info && info.daysUntilRenewal <= 7) {
      console.log('[cert] Auto-renewing…');
      try { generate(); } catch (e) { console.error('[cert] Renewal failed:', e.message); }
    }
  });
}

module.exports = { generate, getInfo, startScheduler };
