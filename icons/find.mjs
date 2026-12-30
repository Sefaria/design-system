#!/usr/bin/env node
// Finds an icon by what it should mean, or by what it looks like.
// Usage: node find.mjs "delete a note" [--lucide] [--json]
// --lucide also searches the rest of Lucide, for prototypes (needs the network).
import { readFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const LUCIDE_TAGS = 'https://unpkg.com/lucide-static@1.95.0/tags.json';
const SKIP = new Set('a an and button for icon in it my of on or some something that the this to with'.split(' '));

const stem = (word) => (word.length > 4 ? word.replace(/(ing|es|ed|s|e)$/, '') : word.replace(/s$/, ''));
const words = (text) => (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((w) => !SKIP.has(w)).map(stem);

// The average, over the words of `query`, of the weight of the best field each one appears in.
function score(query, fields) {
  let total = 0;
  for (const q of query) {
    total += Math.max(
      0,
      ...fields.flatMap(([text, weight]) =>
        words(text).map((w) => (w === q ? weight : q.length > 2 && w.startsWith(q) ? weight * 0.6 : 0)),
      ),
    );
  }
  return query.length ? total / query.length : 0;
}

// Best first. On a tie, the icon whose first field is closest to the whole query wins.
function rank(icons, query, fieldsOf, least) {
  const q = words(query);
  const scored = icons.map((icon) => {
    const main = words(fieldsOf(icon)[0][0]);
    const sameOrder = main.join(' ').startsWith(q.join(' ')) ? 1 : 0;
    return { icon, points: score(q, fieldsOf(icon)), close: sameOrder - Math.abs(main.length - q.length) / 100 };
  });
  const floor = Math.max(least, Math.max(0, ...scored.map((s) => s.points)) * 0.4);
  return scored
    .filter((s) => s.points >= floor)
    .sort((a, b) => b.points - a.points || b.close - a.close)
    .map((s) => s.icon);
}

// Meaning comes first. Icons that only match by their look are listed apart, because an icon that
// looks right can mean something else here.
export function findIcons(icons, query) {
  const byMeaning = rank(icons, query, (i) => [[i.meaning, 10], [i.name, 8], [i.useFor, 7], [i.keywords.join(' '), 7]], 3).slice(0, 5);
  const byLook = rank(icons, query, (i) => [[i.looksLike, 10], [i.name, 8]], 5)
    .filter((i) => !byMeaning.includes(i))
    .slice(0, 5);
  return { byMeaning, byLook };
}

export const findLucide = (tags, query) =>
  rank(Object.entries(tags).map(([name, t]) => ({ name, tags: t })), query, (i) => [[i.name, 10], [i.tags.join(' '), 6]], 3)
    .slice(0, 10)
    .map((i) => i.name);

const show = (icon) =>
  `\n  ${icon.name}: ${icon.meaning}\n    Use for: ${icon.useFor}\n    Not for: ${icon.notFor}\n` +
  `    Hebrew:  ${icon.hebrew === 'flip' ? 'flips' : 'stays the same'}\n    Color:   --${icon.color}\n    Looks like: ${icon.looksLike}`;

async function main(args) {
  const query = args.filter((a) => !a.startsWith('--')).join(' ').trim();
  if (!query) {
    console.error('Usage: node find.mjs "what the icon should mean, or what it looks like" [--lucide] [--json]');
    process.exit(2);
  }
  const icons = JSON.parse(readFileSync(new URL('./icons.json', import.meta.url), 'utf8'));
  const { byMeaning, byLook } = findIcons(icons, query);

  let lucide = null;
  if (args.includes('--lucide')) {
    try {
      const response = await fetch(LUCIDE_TAGS);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const ours = new Set(icons.map((i) => i.name));
      const rest = Object.entries(await response.json()).filter(([name]) => !ours.has(name));
      lucide = findLucide(Object.fromEntries(rest), query);
    } catch (e) {
      console.error(`Couldn't load Lucide's list (${e.cause?.code ?? e.message}). Search https://lucide.dev/icons instead.`);
    }
  }

  if (args.includes('--json')) {
    console.log(JSON.stringify({ query, byMeaning, byLook, lucide }, null, 2));
    return;
  }
  if (byMeaning.length) console.log(`By meaning:\n${byMeaning.map(show).join('\n')}`);
  if (byLook.length) console.log(`${byMeaning.length ? '\n' : ''}By look (check the meaning before you use one):\n${byLook.map(show).join('\n')}`);
  if (!byMeaning.length && !byLook.length) console.log(`Nothing in the design system for "${query}".`);
  if (lucide) console.log(`\nIn the rest of Lucide, for prototypes only: ${lucide.join(', ') || 'nothing'}`);
  else console.log('\nIf none of these fits, try other words, then --lucide.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) await main(process.argv.slice(2));
