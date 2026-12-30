// Parsing and rule checks for fonts.css and the files in fonts/. Strict like tokens.mjs: only
// @font-face blocks, one descriptor per line.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';

const FORMATS = { '.ttf': 'truetype', '.otf': 'opentype', '.woff2': 'woff2' };
const isFont = (file) => posix.extname(file) in FORMATS;
const isLicense = (file) => /^(LICENSE|OFL)(\.txt)?$/i.test(posix.basename(file));

// A face loads one file from fonts/. Each path segment starts with a letter or digit, so "..",
// an absolute path and another host can't match.
const SRC = /^url\("\.\/(fonts(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)+)"\) format\("([a-z0-9]+)"\)$/;
const DESCRIPTORS = {
  'font-family': /^"[A-Za-z0-9 -]+"$/,
  src: SRC,
  'font-style': /^(normal|italic)$/,
  'font-weight': /^(normal|bold|[1-9]00( [1-9]00)?)$/,
  'unicode-range': /^U\+[0-9A-F]{1,6}(-[0-9A-F]{1,6})?(, U\+[0-9A-F]{1,6}(-[0-9A-F]{1,6})?)*$/,
};

// Returns { faces: [{ descriptors: { name: value }, file, line }], errors: [string] }
export function parseFonts(text) {
  const faces = [];
  const errors = [];
  let current = null;
  const css = text.replace(/\/\*[\s\S]*?(\*\/|$)/g, (comment, end) => {
    if (!end) errors.push('fonts.css: a comment is never closed');
    return comment.replace(/[^\n]/g, ' ');
  });
  css.split('\n').forEach((raw, i) => {
    const line = i + 1;
    const s = raw.trim().replace(/\s+/g, ' ');
    if (!s) return;
    if (!current) {
      if (s === '@font-face {') current = { descriptors: {}, file: null, line };
      else errors.push(`fonts.css:${line}: only "@font-face {" blocks are allowed, got: ${s}`);
      return;
    }
    if (s === '}') {
      for (const name of Object.keys(DESCRIPTORS)) {
        if (!(name in current.descriptors)) errors.push(`fonts.css:${current.line}: @font-face has no valid ${name}`);
      }
      faces.push(current);
      current = null;
      return;
    }
    const [, name, value] = s.match(/^([a-z-]+): ?([^;]+);$/) || [];
    if (!name || !Object.hasOwn(DESCRIPTORS, name) || !DESCRIPTORS[name].test(value)) {
      errors.push(`fonts.css:${line}: not an allowed descriptor or value: ${s}`);
      return;
    }
    if (name in current.descriptors) errors.push(`fonts.css:${line}: ${name} is set twice`);
    current.descriptors[name] = value;
    if (name === 'src') {
      const [, file, format] = value.match(SRC);
      current.file = file;
      if (FORMATS[posix.extname(file)] !== format) errors.push(`fonts.css:${line}: format("${format}") doesn't fit ${file}`);
    }
  });
  if (current) errors.push(`fonts.css: block opened at line ${current.line} is never closed`);
  return { faces, errors };
}

// What a product relies on. Not the unicode-range: changing it is a change, not a removal.
const faceKey = ({ descriptors: d }) => `@font-face ${d['font-family']} ${d['font-style']} ${d['font-weight']}`;

// Checks fonts.css against `files`, the paths of everything in fonts/. Returns [error].
export function checkFonts(text, files) {
  const { faces, errors } = parseFonts(text);
  const used = new Set(faces.map((f) => f.file));
  const keys = new Set();
  for (const face of faces) {
    if (face.file && !files.includes(face.file)) errors.push(`fonts.css:${face.line}: ${face.file} doesn't exist`);
    const key = faceKey(face);
    if (keys.has(key)) errors.push(`fonts.css:${face.line}: declared twice: ${key}`);
    keys.add(key);
  }
  for (const file of files.filter(isFont)) {
    if (!used.has(file)) errors.push(`${file} isn't used in fonts.css`);
    const folder = posix.dirname(file);
    if (!files.some((f) => posix.dirname(f) === folder && isLicense(f))) {
      errors.push(`${folder} has a font but no LICENSE.txt`);
    }
  }
  return errors;
}

export const listFontFiles = () =>
  readdirSync('fonts', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => posix.join(entry.parentPath ?? entry.path, entry.name));

// Every face -> its rule plus its file's contents (as git's hash), in the shape tokenValues returns,
// so releaseKind treats a new or changed font as minor and a removed one as major.
export function fontValues(text, hashOf) {
  return new Map(
    parseFonts(text).faces.map((face) => [faceKey(face), `${JSON.stringify(face.descriptors)} ${hashOf(face.file)}`]),
  );
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

export const fontValuesNow = () =>
  fontValues(readFileSync('fonts.css', 'utf8'), (file) => git('hash-object', '--no-filters', file));

// The same at a commit; none if it's from before fonts.css existed.
export function fontValuesAt(ref) {
  if (!git('ls-tree', '--name-only', ref, 'fonts.css')) return new Map();
  return fontValues(git('show', `${ref}:fonts.css`), (file) => git('rev-parse', `${ref}:${file}`));
}
