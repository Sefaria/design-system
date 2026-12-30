#!/usr/bin/env node
// Builds the design system's site into site/dist/, a folder of plain files any static host can serve.
// Usage: node site/build.mjs ["a notice for the top of every page"]
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { readEntries, readSvgs } from '../scripts/icons.mjs';
import { iconData, markdown, tokenData } from './data.mjs';

process.chdir(new URL('..', import.meta.url).pathname);
const read = (file) => readFileSync(file, 'utf8');
const OUT = 'site/dist';

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const file of ['index.html', 'site.css', 'site.js']) cpSync(`site/${file}`, `${OUT}/${file}`);
for (const file of ['core.css', 'semantic.css', 'fonts.css', 'fonts']) cpSync(file, `${OUT}/${file}`, { recursive: true });
cpSync('icons/search.mjs', `${OUT}/search.js`);
cpSync('icons/LICENSE.txt', `${OUT}/icons-license.txt`);

const data = {
  notice: process.argv[2] ?? '',
  ...tokenData(read('core.css'), read('semantic.css')),
  ...iconData(readEntries(), readSvgs(), JSON.parse(read('site/icon-groups.json'))),
  iconRules: markdown(read('AGENTS.md')),
};
const rows = (list) => `[\n${list.map((x) => `  ${JSON.stringify(x)},`).join('\n')}\n]`;
writeFileSync(
  `${OUT}/data.js`,
  `// Made by site/build.mjs from the design system's files. Don't edit.\nexport default {\n${Object.entries(data)
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? rows(value) : JSON.stringify(value)}`)
    .join(',\n')}\n};\n`,
);
console.log(`${OUT}: ${data.icons.length} icons, ${data.semantic.length} semantic and ${data.core.length} core tokens`);
