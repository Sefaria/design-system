// Parsing and rule checks for icons/: one SVG per entry in icons.json, all drawn the same way.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const FIELDS = ['name', 'source', 'meaning', 'useFor', 'notFor', 'hebrew', 'color', 'looksLike', 'keywords'];
const VALUES = { source: ['lucide', 'sefaria'], hebrew: ['same', 'flip'], color: ['icon-muted', 'icon-error'] };

// Products put these files in their pages, so only plain shapes are allowed: no script, style, link,
// text or metadata, and no color or line weight of its own.
const OPEN =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" ' +
  'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
const SHAPE =
  /^ {2}<(path|circle|ellipse|rect|line|polyline|polygon)( (d|cx|cy|r|rx|ry|x|y|x1|y1|x2|y2|width|height|points)="[A-Za-z0-9 .,-]+")+\/>$/;

export function checkSvg(name, svg) {
  const lines = svg.split('\n');
  const shapes = lines.slice(1, -2);
  if (lines[0] !== OPEN || lines.at(-2) !== '</svg>' || lines.at(-1) !== '' || !shapes.length) {
    return [`icons/${name}.svg: must be the shapes, one per line, inside the same <svg> tag as the other icons`];
  }
  return shapes.filter((s) => !SHAPE.test(s)).map((s) => `icons/${name}.svg: not an allowed shape: ${s.trim()}`);
}

// `entries` is icons.json parsed, `svgs` maps each file's name (without .svg) to its text. Returns [error].
export function checkIcons(entries, svgs) {
  const errors = [];
  const names = new Set(entries.map((e) => e.name));
  const seen = { name: new Set(), meaning: new Set() };
  for (const entry of entries) {
    const at = `icons.json: ${entry.name}`;
    if (Object.keys(entry).join() !== FIELDS.join()) {
      errors.push(`${at} must have exactly these fields, in this order: ${FIELDS.join(', ')}`);
      continue;
    }
    for (const field of FIELDS) {
      const value = entry[field];
      const ok =
        field === 'keywords'
          ? Array.isArray(value) && value.length > 0 && value.every((k) => typeof k === 'string' && k)
          : typeof value === 'string' && value.trim() !== '' && (!VALUES[field] || VALUES[field].includes(value));
      if (!ok) errors.push(`${at} has no valid ${field}`);
    }
    for (const field of ['name', 'meaning']) {
      if (seen[field].has(entry[field])) errors.push(`${at}: another icon has the same ${field}`);
      seen[field].add(entry[field]);
    }
    if (!NAME.test(entry.name)) errors.push(`${at}: names are lowercase words joined by hyphens`);
    if (!Object.hasOwn(svgs, entry.name)) errors.push(`${at} has no icons/${entry.name}.svg`);
    for (const [, list] of String(entry.notFor).matchAll(/\(use ([^)]+)\)/g)) {
      for (const other of list.replace(/ with --icon-error$/, '').split(' or ')) {
        if (!names.has(other)) errors.push(`${at} says to use ${other}, which isn't an icon here`);
      }
    }
  }
  for (const [name, svg] of Object.entries(svgs)) {
    if (!names.has(name)) errors.push(`icons/${name}.svg has no entry in icons.json`);
    errors.push(...checkSvg(name, svg));
  }
  return errors;
}

export const readEntries = () => JSON.parse(readFileSync('icons/icons.json', 'utf8'));
export const readSvgs = () =>
  Object.fromEntries(
    readdirSync('icons')
      .filter((file) => file.endsWith('.svg'))
      .map((file) => [file.slice(0, -4), readFileSync(`icons/${file}`, 'utf8')]),
  );

// Every icon -> its drawing, its starting color and what it does in Hebrew, in the shape tokenValues returns, so
// releaseKind treats a new or changed icon as minor and a removed one as major. The wording of an
// entry doesn't count, like a comment in the CSS: it reaches the products with the next release.
export const iconValues = (entries, svgs) =>
  new Map(entries.map(({ name, hebrew, color }) => [`icon ${name}`, `${hebrew} ${color} ${svgs[name]}`]));

export const iconValuesNow = () => iconValues(readEntries(), readSvgs());

// The same at a commit; none if it's from before icons/ existed.
export function iconValuesAt(ref) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (!git('ls-tree', '--name-only', ref, 'icons/icons.json').trim()) return new Map();
  const entries = JSON.parse(git('show', `${ref}:icons/icons.json`));
  return iconValues(entries, Object.fromEntries(entries.map(({ name }) => [name, git('show', `${ref}:icons/${name}.svg`)])));
}
