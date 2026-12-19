'use strict';

const assert = require('node:assert/strict');
const {
  palette,
  colors,
  buttonDisabledFill,
  fonts,
  radius,
  ACCENT_GRADIENT,
  TEAL_GRADIENT,
  glowCss,
  buildTokensCss,
} = require('../dist/index.js');

assert.equal(palette.navy, '#01406D');
assert.equal(palette.teal, '#01B4BA');
assert.equal(palette.orange, '#FF7A0F');
assert.equal(palette.ice, '#F5FEFE');
assert.equal(colors.background, '#EBECF0');
assert.equal(radius, 15);
assert.equal(fonts.family, 'Montserrat');
assert.deepEqual(fonts.weights, { regular: 400, medium: 500, semibold: 600, bold: 700 });
assert.deepEqual([...ACCENT_GRADIENT], ['#FF9A45', '#FF7A0F', '#E8650A']);
assert.deepEqual([...TEAL_GRADIENT], ['#2CCACF', '#01B4BA', '#009CA2']);
assert.equal(buttonDisabledFill.primary, '#FFD2AE');
assert.match(glowCss.primary, /rgba\(255, 122, 15, 0\.4\)/);
assert.match(buildTokensCss(), /--color-navy:\s*#01406D/);
assert.match(buildTokensCss(), /--radius:\s*15px/);
assert.match(buildTokensCss(), /--font-brand:\s*'Montserrat'/);
assert.deepEqual(fonts.rn, {
  regular: 'Montserrat_400Regular',
  medium: 'Montserrat_500Medium',
  semibold: 'Montserrat_600SemiBold',
  bold: 'Montserrat_700Bold',
});

console.log('theme token asserts ok');
