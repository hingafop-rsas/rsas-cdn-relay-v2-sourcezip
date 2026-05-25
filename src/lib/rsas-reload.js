'use strict';
const { execSync } = require('child_process');
const os = require('os');

function reload() {
  const method = process.env.RSAS_RELOAD_METHOD || 'auto';
  if (method === 'none') return 'Reload skipped (RSAS_RELOAD_METHOD=none). Restart RSAS manually.';
  try {
    if (os.platform() === 'win32' || method === 'nssm') {
      execSync('nssm restart rsas', { timeout: 15000 });
      return 'RSAS restarted via NSSM.';
    }
    try {
      execSync('systemctl reload rsas', { timeout: 10000 });
      return 'RSAS hot-reloaded (no listener dropouts).';
    } catch (_) {
      execSync('systemctl restart rsas', { timeout: 15000 });
      return 'RSAS restarted via systemctl.';
    }
  } catch (e) {
    return `Config written. RSAS reload failed (${e.message}) — restart RSAS manually to apply.`;
  }
}

module.exports = { reload };
