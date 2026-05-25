'use strict';
const fs   = require('fs');
const path = require('path');
const { XMLParser, XMLBuilder } = require('fast-xml-parser');

function cfgPath() {
  return process.env.RSAS_CONFIG_PATH ||
    (process.platform === 'win32' ? 'C:\\rsas\\rsas.xml' : '/etc/rsas/rsas.xml');
}

const parserOpts = {
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  isArray: (name) => ['mount', 'relay', 'listen-socket'].includes(name),
};
const builderOpts = {
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  format: true,
  indentBy: '  ',
};

function read() {
  const p = cfgPath();
  if (!fs.existsSync(p)) {
    throw new Error(
      `rsas.xml not found at: ${p}\n` +
      `Please set the correct path in Settings → "rsas.xml Path" and save.`
    );
  }
  return new XMLParser(parserOpts).parse(fs.readFileSync(p, 'utf8'));
}

function write(obj) {
  fs.writeFileSync(cfgPath(), new XMLBuilder(builderOpts).build(obj), 'utf8');
}

// Returns the root element regardless of whether it's <icecast> or <rsas>
function root(cfg) {
  return cfg.icecast || cfg.rsas || Object.values(cfg)[0];
}

function listRelays() {
  const cfg = read();
  return [].concat(root(cfg).relay || []);
}

function addRelay({ originUrl, localMount, maxListeners = 500, onDemand = true, mountUser = 'source', mountPass }) {
  const cfg  = read();
  const ic   = root(cfg);
  ic.mount   = [].concat(ic.mount || []);
  ic.relay   = [].concat(ic.relay || []);

  const password = mountPass || process.env.DEFAULT_MOUNT_PASS || 'changeme';

  // Avoid duplicates — update if exists
  const existingMount = ic.mount.find(m => m['mount-name'] === localMount);
  if (!existingMount) {
    ic.mount.push({ 'mount-name': localMount, username: mountUser, password, 'max-listeners': maxListeners });
  }
  const existingRelay = ic.relay.find(r => r['local-mount'] === localMount);
  if (existingRelay) {
    existingRelay.url = originUrl;
    existingRelay['on-demand'] = onDemand ? 1 : 0;
  } else {
    ic.relay.push({ url: originUrl, 'local-mount': localMount, 'on-demand': onDemand ? 1 : 0 });
  }
  write(cfg);
}

function removeRelay(localMount) {
  const cfg = read();
  const ic  = root(cfg);
  ic.mount  = [].concat(ic.mount || []).filter(m => m['mount-name'] !== localMount);
  ic.relay  = [].concat(ic.relay || []).filter(r => r['local-mount'] !== localMount);
  write(cfg);
}

module.exports = { read, write, root, listRelays, addRelay, removeRelay, cfgPath };
