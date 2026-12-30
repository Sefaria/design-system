// Turns the design system's own files into the data the site shows. Nothing about a token or an icon
// is written here: names, values and notes come from core.css and semantic.css, icons from icons/.
import { parse } from '../scripts/tokens.mjs';

const clean = (text) => text.replace(/\s+/g, ' ').trim();

// Notes for tokens, from the comments beside them: `--name: value; /* note */`, or a comment on the
// lines right above a token. A comment after a blank line titles its group instead, so it isn't one.
export function readNotes(css) {
  const notes = {};
  let above = null; // the comment just read, and whether it titles a group
  let open = null;
  let blank = true;
  for (const raw of css.split('\n')) {
    const line = raw.trim();
    if (open) {
      open.text += ` ${line.replace(/\*\/$/, '')}`;
      if (line.endsWith('*/')) {
        above = open;
        open = null;
      }
      continue;
    }
    const decl = line.match(/^(--[a-z0-9-]+)\s*:[^;]+;\s*(?:\/\*(.*)\*\/)?$/);
    if (decl) {
      const note = decl[2] ?? (above && !above.title ? above.text : '');
      if (clean(note)) notes[decl[1]] = clean(note);
      above = null;
    } else if (line.startsWith('/*')) {
      const text = line.slice(2).replace(/\*\/$/, '');
      const comment = { text, title: blank };
      if (line.endsWith('*/')) above = comment;
      else open = comment;
    } else if (line) {
      above = null;
    }
    blank = !line || line.endsWith('{');
  }
  return notes;
}

const declarations = (css, file) => parse(css, file).blocks.flatMap((b) => b.decls);

export function tokenData(coreCss, semanticCss) {
  const notes = { ...readNotes(coreCss), ...readNotes(semanticCss) };
  const core = declarations(coreCss, 'core.css').map(({ name, value }) => ({ name, value, note: notes[name] ?? '' }));
  const values = new Map(core.map((t) => [t.name, t.value]));
  const semantic = declarations(semanticCss, 'semantic.css').map(({ name, value }) => {
    const from = value.match(/--[a-z0-9-]+/)[0];
    return { name, from, value: values.get(from), note: notes[name] ?? '' };
  });
  return { core, semantic };
}

// Icons without the outer <svg>, which the site draws itself. A group can name an icon that is gone,
// and a new icon can be missing from every group: neither may break the site.
export function iconData(entries, svgs, groups) {
  const names = new Set(entries.map((e) => e.name));
  const grouped = (list, rest) => {
    const kept = list.map((g) => ({ ...g, icons: g.icons.filter((n) => names.has(n)) })).filter((g) => g.icons.length);
    const placed = new Set(kept.flatMap((g) => g.icons));
    const drawn = entries.filter((e) => !placed.has(e.name));
    for (const [title, source] of rest) {
      const icons = drawn.filter((e) => !source || e.source === source).map((e) => e.name);
      if (icons.length) kept.push({ title, icons });
    }
    return kept;
  };
  return {
    icons: entries.map((e) => ({ ...e, shapes: svgs[e.name].split('\n').slice(1, -2).join('').replace(/ {2}/g, '') })),
    groups: {
      use: grouped(groups.use, [['Not grouped yet', null]]),
      lucide: grouped(groups.lucide, [
        ['Drawn by Sefaria (not in Lucide)', 'sefaria'],
        ['Not grouped yet', 'lucide'],
      ]),
    },
  };
}

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => escape(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`(.+?)`/g, '<code>$1</code>');

// The little Markdown AGENTS.md uses: headings, paragraphs, one level of lists, bold and code.
export function markdown(text) {
  const out = [];
  let list = null;
  const close = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };
  let item = -1;
  for (const line of text.split('\n')) {
    const heading = line.match(/^(#+) (.*)/);
    const li = line.match(/^(?:(\d+)\.|-) (.*)/);
    if (heading) {
      close();
      out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
    } else if (li) {
      const kind = li[1] ? 'ol' : 'ul';
      if (list !== kind) {
        close();
        out.push(`<${kind}>`);
        list = kind;
      }
      item = out.push(`<li>${inline(li[2])}</li>`) - 1;
    } else if (/^\s+\S/.test(line) && list) {
      out[item] = out[item].replace(/<\/li>$/, ` ${inline(line.trim())}</li>`);
    } else if (line.trim()) {
      close();
      out.push(`<p>${inline(line.trim())}</p>`);
    }
  }
  close();
  return out.join('\n');
}
