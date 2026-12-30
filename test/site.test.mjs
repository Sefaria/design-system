import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readEntries, readSvgs } from '../scripts/icons.mjs';
import { iconData, markdown, readNotes, tokenData } from '../site/data.mjs';

test('a comment beside or right above a token is its note; one that titles a group is not', () => {
  const css = `:root,
:host {
  /* Text */
  --a: 1px;
  --b: 2px; /* for b */
  /* for c,
     on two lines */
  --c: 3px;
  --d: 4px;

  /* Another group */
  --e: 5px;
}`;
  assert.deepEqual(readNotes(css), { '--b': 'for b', '--c': 'for c, on two lines' });
});

test('a semantic token carries its core token and that value', () => {
  const { semantic } = tokenData(':root, :host {\n  --core-x: #FFFFFF;\n}', ':root, :host {\n  --text-x: var(--core-x);\n}');
  assert.deepEqual(semantic, [{ name: '--text-x', from: '--core-x', value: '#FFFFFF', note: '' }]);
});

test('every icon shows in both groupings, even one no group names, and a removed one is dropped', () => {
  const entries = readEntries();
  const groups = JSON.parse(readFileSync('site/icon-groups.json', 'utf8'));
  for (const g of [groups, { use: [{ title: 'Old', icons: ['gone', 'x'] }], lucide: [] }]) {
    const made = iconData(entries, readSvgs(), g).groups;
    for (const list of [made.use, made.lucide]) {
      assert.deepEqual([...new Set(list.flatMap((x) => x.icons))].sort(), entries.map((e) => e.name).sort());
    }
  }
});

test('markdown escapes HTML and joins wrapped list items', () => {
  assert.equal(markdown('1. **a** <b>\n   `c`'), '<ol>\n<li><strong>a</strong> &lt;b&gt; <code>c</code></li>\n</ol>');
});
