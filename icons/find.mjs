#!/usr/bin/env node
// Finds an icon by what it should mean, or by what it looks like.
// Usage: node find.mjs "delete a note" [--lucide] [--json]
// --lucide also searches the rest of Lucide, for prototypes (needs the network).
import { readFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { findIcons, findLucide } from './search.mjs';

export { findIcons, findLucide };

const LUCIDE_TAGS = 'https://unpkg.com/lucide-static@1.95.0/tags.json';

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
