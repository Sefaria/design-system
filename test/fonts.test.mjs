import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkFonts, fontValues, listFontFiles } from '../scripts/fonts.mjs';
import { releaseKind } from '../scripts/tokens.mjs';

const files = ['fonts/a/A.ttf', 'fonts/a/LICENSE.txt'];
const face = (overrides = {}) => {
  const d = {
    'font-family': '"A"',
    src: 'url("./fonts/a/A.ttf") format("truetype")',
    'font-style': 'normal',
    'font-weight': 'normal',
    'unicode-range': 'U+0370-03FF, U+2126',
    ...overrides,
  };
  const lines = Object.entries(d).filter(([, value]) => value !== null);
  return `@font-face {\n${lines.map(([name, value]) => `  ${name}: ${value};`).join('\n')}\n}\n`;
};

test('the repo fonts pass', () => {
  assert.deepEqual(checkFonts(readFileSync('fonts.css', 'utf8'), listFontFiles()), []);
});

test('a valid face passes', () => {
  assert.deepEqual(checkFonts(face(), files), []);
});

test('src may only be one relative path inside fonts/', () => {
  for (const url of [
    'https://example.com/A.ttf',
    '//example.com/A.ttf',
    '/fonts/a/A.ttf',
    'fonts/a/A.ttf',
    './fonts/../A.ttf',
    './other/A.ttf',
    'data:font/ttf;base64,AAAA',
  ]) {
    assert.notDeepEqual(checkFonts(face({ src: `url("${url}") format("truetype")` }), files), [], url);
  }
  const two = 'url("./fonts/a/A.ttf") format("truetype"), url("https://example.com/A.ttf") format("truetype")';
  assert.notDeepEqual(checkFonts(face({ src: two }), files), []);
});

test('a missing unicode-range fails', () => {
  assert.match(checkFonts(face({ 'unicode-range': null }), files)[0], /no valid unicode-range/);
});

test('anything but @font-face fails', () => {
  for (const css of ['@import "x.css";\n', 'body {\n  color: red;\n}\n', '/* open']) {
    assert.notDeepEqual(checkFonts(face() + css, files), [], css);
  }
  assert.notDeepEqual(checkFonts(face({ color: 'red' }), files), []);
});

test('a missing file, an unused file, a missing license and a wrong format fail', () => {
  assert.match(checkFonts(face(), ['fonts/a/LICENSE.txt'])[0], /doesn't exist/);
  assert.match(checkFonts(face(), [...files, 'fonts/a/B.ttf'])[0], /isn't used/);
  assert.match(checkFonts(face(), ['fonts/a/A.ttf'])[0], /no LICENSE/);
  assert.match(checkFonts(face({ src: 'url("./fonts/a/A.ttf") format("woff2")' }), files)[0], /doesn't fit/);
});

test('the same face declared twice fails', () => {
  assert.match(checkFonts(face() + face(), files)[0], /declared twice/);
});

test('release kind: minor for an added or changed font, major for a removed one, none for comments', () => {
  const values = (css, hash = 'h1') => fontValues(css, () => hash);
  const before = values(face());
  assert.equal(releaseKind(before, values('/* note */\n' + face())), 'none');
  assert.equal(releaseKind(before, values(face(), 'h2')), 'minor');
  assert.equal(releaseKind(before, values(face({ 'unicode-range': 'U+0370-03FF' }))), 'minor');
  assert.equal(releaseKind(before, values(face() + face({ 'font-family': '"B"' }))), 'minor');
  assert.equal(releaseKind(before, new Map()), 'major');
});
