'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Carica la logica nell'ordine di index.html, così i nuovi livelli entrano nei test da soli
const root = path.join(__dirname, '..');
const BROWSER_ONLY = /(models|themes|renderer|input|ui|main)\.js$/;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const [, src] of html.matchAll(/<script src="([^"]+)"/g)) {
  if (!BROWSER_ONLY.test(src)) require(path.join(root, src));
}

module.exports = globalThis.SR;
