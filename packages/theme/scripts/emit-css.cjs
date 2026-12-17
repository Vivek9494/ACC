'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { buildTokensCss } = require('../dist/css-vars.js');

const out = path.join(__dirname, '..', 'dist', 'tokens.css');
fs.writeFileSync(out, buildTokensCss(), 'utf8');
console.log('wrote', out);
