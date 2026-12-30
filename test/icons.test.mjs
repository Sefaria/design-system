import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findIcons, findLucide } from '../icons/find.mjs';
import { checkIcons, checkSvg, iconValues, readEntries, readSvgs } from '../scripts/icons.mjs';
import { releaseKind, removedTokens } from '../scripts/tokens.mjs';

const entries = readEntries();
const svgs = readSvgs();
const search = entries.find((e) => e.name === 'search');
const only = (entry, svg = svgs.search) => checkIcons([entry], { [entry.name]: svg });
const alone = { ...search, notFor: 'Anything else' };

test('the repo icons pass', () => {
  assert.deepEqual(checkIcons(entries, svgs), []);
});

test('an entry needs its file, and a file its entry', () => {
  assert.match(checkIcons([alone], {})[0], /has no icons\/search\.svg/);
  assert.match(checkIcons([], { search: svgs.search })[0], /has no entry/);
});

test('an entry needs every field, with a value that is allowed', () => {
  assert.deepEqual(only(alone), []);
  const { looksLike, ...missing } = alone;
  assert.match(only(missing)[0], /exactly these fields/);
  assert.match(only({ ...alone, useFor: ' ' })[0], /no valid useFor/);
  assert.match(only({ ...alone, hebrew: 'mirror' })[0], /no valid hebrew/);
  assert.match(only({ ...alone, color: 'red' })[0], /no valid color/);
  assert.match(only({ ...alone, keywords: [] })[0], /no valid keywords/);
});

test('two icons may not share a meaning', () => {
  const errors = checkIcons([alone, { ...alone, name: 'x' }], { search: svgs.search, x: svgs.x });
  assert.match(errors[0], /same meaning/);
});

test('"use another icon" must name one that exists', () => {
  assert.match(only({ ...alone, notFor: 'Closing (use nope)' })[0], /use nope, which isn't an icon/);
});

test('a drawing may hold only plain shapes in the shared <svg> tag', () => {
  const add = (line) => checkSvg('search', svgs.search.replace('</svg>', `${line}\n</svg>`));
  assert.deepEqual(checkSvg('search', svgs.search), []);
  for (const line of [
    '  <script>alert(1)</script>',
    '  <path d="M0 0" onload="alert(1)"/>',
    '  <path d="M0 0" stroke="#000"/>',
    '  <image href="https://example.com/a.png"/>',
    '  <metadata>x</metadata>',
  ]) {
    assert.match(add(line)[0], /not an allowed shape/, line);
  }
  assert.match(checkSvg('search', svgs.search.replace('stroke-width="2"', 'stroke-width="1.5"'))[0], /same <svg> tag/);
});

test('a release: new or redrawn is minor, removed is major, wording is nothing', () => {
  const before = iconValues([search], svgs);
  const values = (entry, drawings = svgs) => iconValues([entry], drawings);
  assert.equal(releaseKind(new Map(), before), 'minor');
  assert.equal(releaseKind(before, values(search, { search: svgs.x })), 'minor');
  assert.equal(releaseKind(before, values({ ...search, hebrew: 'flip' })), 'minor');
  assert.equal(releaseKind(before, values({ ...search, color: 'icon-error' })), 'minor');
  assert.equal(releaseKind(before, values({ ...search, useFor: 'Something else' })), 'none');
  assert.equal(releaseKind(before, new Map()), 'major');
  assert.deepEqual(removedTokens(new Set(before.keys()), new Set()), ['icon search']);
});

test('the search finds icons by meaning first, then by look', () => {
  const first = (query, list = 'byMeaning') => findIcons(entries, query)[list][0]?.name;
  assert.equal(first('delete a note'), 'trash');
  assert.equal(first('translations'), 'languages-hebrew');
  assert.equal(first('save this text'), 'star');
  assert.equal(first('display settings'), 'letter-a');
  assert.equal(first('a magnifying glass', 'byLook'), 'search');
  assert.deepEqual(findIcons(entries, 'rocket'), { byMeaning: [], byLook: [] });
  assert.deepEqual(findLucide({ rocket: ['launch'], bomb: ['danger'] }, 'launch'), ['rocket']);
});

test('every icon is the first result for its own meaning', () => {
  const wrong = entries.filter((e) => findIcons(entries, e.meaning).byMeaning[0] !== e).map((e) => e.name);
  assert.deepEqual(wrong, []);
});
