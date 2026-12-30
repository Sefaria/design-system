// The site's pages. Every token and icon on them comes from data.js, which build.mjs makes.
import data from './data.js';
import { findIcons } from './search.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icons = new Map(data.icons.map((i) => [i.name, i]));
const core = new Map(data.core.map((t) => [t.name, t]));
const semantic = new Map(data.semantic.map((t) => [t.name, t]));

const svg = (name, attrs = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${attrs}>${icons.get(name)?.shapes ?? ''}</svg>`;
const copyable = (text, label = text) => `<button type="button" class="copy" data-copy="${esc(text)}" title="Copy ${esc(text)}">${esc(label)}</button>`;
// Notes in the CSS name other tokens; show those as code.
const prose = (text) => esc(text.charAt(0).toUpperCase() + text.slice(1)).replace(/--[a-z0-9-]*[a-z0-9]/g, '<code>$&</code>');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/* ---------- Colors ---------- */

const COLORS = [
  ['text', 'Text'],
  ['icon', 'Icons'],
  ['action', 'Actions', 'Buttons and other things people press.'],
  ['surface', 'Surfaces', 'Backgrounds.'],
  ['border', 'Borders'],
  ['focus', 'Keyboard focus'],
  ['feedback-error', 'Feedback: error'],
  ['feedback-warning', 'Feedback: warning'],
  ['feedback-success', 'Feedback: success'],
  ['feedback-info', 'Feedback: info'],
  ['module', 'Module', 'The product’s own color. These are the Library’s.'],
  ['chatbot', 'Library Assistant', 'The buttons that open the Assistant.'],
  ['category', 'Text categories', 'One color for each category of the library.'],
];
const isColor = (t) => t.value.startsWith('#');
const belongs = (prefix) => (t) => `${t.name}-`.startsWith(`--${prefix}-`);
const colorGroups = COLORS.map(([prefix, title, intro = '']) => ({ title, intro, prefix, tokens: data.semantic.filter(isColor).filter(belongs(prefix)) }));
const placedColors = new Set(colorGroups.flatMap((g) => g.tokens));
const otherColors = data.semantic.filter((t) => isColor(t) && !placedColors.has(t));
if (otherColors.length) colorGroups.push({ title: 'Other', intro: '', prefix: 'other', tokens: otherColors });

const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const onWhite = (hex) => (1.05 / (light(hex) + 0.05)).toFixed(1);

const swatch = (t) => `<i class="swatch" style="--c:var(${t.name})"></i>`;
const row = (t, picture, extra = '') => `
  <li id="t-${t.name.slice(2)}" class="token">${picture}
    <div><p class="name">${copyable(t.name)}</p>${t.note ? `<p>${prose(t.note)}</p>` : ''}</div>
    <p class="value">${t.from ? `<span>${t.from.slice(2)}</span>` : ''}<span>${esc(t.value)}</span>${extra}</p>
  </li>`;
const section = (id, title, intro, body) => `<section id="${id}"><h2>${title}</h2>${intro ? `<p class="intro">${intro}</p>` : ''}${body}</section>`;
const jump = (list) => `<p class="jump">${list.map(([id, title]) => `<button type="button" data-jump="${id}">${title}</button>`).join('')}</p>`;

function colors() {
  return `<h1>Color</h1>
  <p class="lead">Choose a color by what it’s for. These names stay the same if the shade behind them changes. Click a name to copy it.</p>
  <p class="tabs"><a href="#color" aria-current="page">By use</a><a href="#palette">Palette</a></p>
  ${jump(colorGroups.map((g) => [`g-${g.prefix}`, g.title]))}
  ${colorGroups
    .map((g) =>
      section(`g-${g.prefix}`, g.title, g.intro, `<ul class="tokens">${g.tokens
        .map((t) => row(t, swatch(t), ['text', 'icon'].includes(g.prefix) && !t.name.endsWith('inverse') ? `<span>${onWhite(t.value)}:1 on white</span>` : ''))
        .join('')}</ul>`),
    )
    .join('')}`;
}

function palette() {
  const ramps = new Map();
  for (const t of data.core.filter(isColor)) {
    const ramp = t.name.replace(/^--core-/, '').replace(/-(\d+|white|black|transparent|black-alpha-\d+)$/, '');
    ramps.set(ramp, [...(ramps.get(ramp) ?? []), t]);
  }
  const used = (t) => data.semantic.filter((s) => s.from === t.name);
  const title = (ramp) => ramp.replace(/^(brand|validation|neutral)-/, '').replace(/^./, (c) => c.toUpperCase()) + (ramp.startsWith('validation') ? ' (validation)' : '');
  return `<h1>Color</h1>
  <p class="lead">Every shade the system holds. Don’t use these names in a product: use the ones on the “By use” tab, which point here. Under each shade is what uses it today.</p>
  <p class="tabs"><a href="#color">By use</a><a href="#palette" aria-current="page">Palette</a></p>
  ${[...ramps]
    .map(([ramp, tokens]) =>
      section(`p-${ramp}`, title(ramp), '', `<ul class="ramp">${tokens
        .map((t) => `<li id="t-${t.name.slice(2)}">${swatch(t)}<b>${t.name.match(/([a-z]+)-alpha-(\d+)$/)?.slice(1).join(' ').concat('%') ?? t.name.match(/[a-z0-9]+$/)[0]}</b><span>${t.value}</span>${used(t)
          .map((s) => `<a href="#t-${s.name.slice(2)}">${s.name.slice(2)}</a>`)
          .join('')}</li>`)
        .join('')}</ul>`),
    )
    .join('')}`;
}

/* ---------- The other foundations ---------- */

const EN = 'In the beginning God created heaven and earth.';
const HE = 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ';

function typography() {
  const families = data.core.filter(belongs('global-font-family'));
  const sizes = data.core.filter(belongs('global-font-size'));
  const kinds = { sans: 'Sans', serif: 'Serif', secondary: 'Secondary' };
  return `<h1>Typography</h1>
  <p class="lead">Each role has an English font and a Hebrew one that go together.</p>
  ${section('fonts', 'Fonts', '', Object.entries(kinds)
    .map(([kind, title]) => `<div class="pair"><h3>${title}</h3>${families
      .filter((t) => t.name.includes(`-${kind}-`))
      .map((t) => {
        const he = t.name.endsWith('-he');
        return `<div id="t-${t.name.slice(2)}"><p class="specimen" ${he ? 'lang="he" dir="rtl"' : ''} style="font-family:var(${t.name})">${he ? HE : EN}</p>
          <p class="name">${copyable(t.name)}</p><p class="stack">${esc(t.value)}</p></div>`;
      })
      .join('')}</div>`)
    .join(''))}
  <p class="aside">English serif text is Adobe Garamond on sefaria.org. Its license doesn’t let this site load it, so you see a stand-in above.</p>
  ${section('sizes', 'Sizes', 'Which size goes where isn’t decided yet: text styles, line heights and how Hebrew sizes pair with English ones aren’t in the system.', `<ul class="tokens sizes">${sizes
    .map((t) => `<li id="t-${t.name.slice(2)}" class="token"><p class="size" style="font-size:var(${t.name})">Sefaria <span lang="he">ספריא</span></p><p class="name">${copyable(t.name)}</p><p class="value"><span>${t.value}</span></p></li>`)
    .join('')}</ul>`)}`;
}

const list = (prefix, picture) => `<ul class="tokens">${data.semantic.filter(belongs(prefix)).map((t) => row(t, picture(t))).join('')}</ul>`;

const spacing = () => `<h1>Spacing</h1>
  <p class="lead">The gaps between and inside things: padding, margins and the space between items.</p>
  ${list('spacing', (t) => `<i class="bar" style="--w:var(${t.name})"></i>`)}`;

const shape = () => `<h1>Corners and borders</h1>
  <p class="lead">How round a corner is, and how thick a line is. Corners go up in steps of 4px.</p>
  ${section('radius', 'Corners', '', list('radius', (t) => `<i class="corner" style="border-radius:var(${t.name})"></i>`))}
  ${section('widths', 'Border widths', 'Border colors are on the <a href="#color">Color</a> page.', list('border-width', (t) => `<i class="line" style="border-top-width:var(${t.name})"></i>`))}`;

const shadows = () => `<h1>Shadows</h1>
  <p class="lead">Pick a shadow by where it goes, not by how deep it looks.</p>
  <ul class="cards">${data.semantic
    .filter(belongs('shadow'))
    .map((t) => `<li id="t-${t.name.slice(2)}"><i style="box-shadow:var(${t.name})"></i><p class="name">${copyable(t.name)}</p><p>${prose(t.note)}</p></li>`)
    .join('')}</ul>`;

/* ---------- Icons ---------- */

const ICON_COLORS = [...semantic.values()].filter((t) => isColor(t) && belongs('icon')(t));
const ICON_SIZES = [...semantic.values()].filter((t) => !isColor(t) && belongs('icon')(t));
const view = { query: '', by: 'use', group: '', icon: 'book-open', open: false };
const play = { color: '--icon-muted', hover: false, size: '--icon-medium', dir: 'ltr' };

// On hover an icon goes from muted to default; any other color stays (AGENTS.md, "Hover").
const hovered = (color) => (color === '--icon-muted' ? '--icon-default' : color);
const shown = () => (play.hover ? hovered(play.color) : play.color);
const colorsOf = (i) => `style="--rest:var(--${i.color});--hover:var(${hovered(`--${i.color}`)})"`;

const tile = (name) => {
  const i = icons.get(name);
  return `<button type="button" class="tile" data-icon="${name}" aria-pressed="${view.icon === name}" title="${esc(i.meaning)}" ${colorsOf(i)}>${svg(name)}<span>${esc(name)}</span></button>`;
};
const tiles = (names) => `<div class="tiles">${names.map(tile).join('')}</div>`;

const hit = (i) => `<button type="button" class="hit" data-icon="${i.name}" aria-pressed="${view.icon === i.name}" ${colorsOf(i)}>${svg(i.name)}<span><b>${esc(i.meaning)}</b> <em>${i.name}</em><br>${esc(i.useFor)}</span></button>`;

function results() {
  if (view.query.trim()) {
    const { byMeaning, byLook } = findIcons(data.icons, view.query);
    const part = (title, note, found) => (found.length ? `<section><h2>${title}</h2><p class="intro">${note}</p><div class="hits">${found.map(hit).join('')}</div></section>` : '');
    return (
      part('By meaning', 'What the icon says to people. Start here.', byMeaning) +
        part('By look', 'What it’s a picture of. It may mean something else here, so read “Use for” first.', byLook) ||
      `<section><h2>Nothing for “${esc(view.query)}”</h2><p class="intro">Try other words, or describe the picture: “a trash can”. If nothing fits, ask whether a text label would be clearer. For a prototype you can also look through <a href="https://lucide.dev/icons/">all of Lucide</a>.</p></section>`
    );
  }
  return data.groups[view.by]
    .filter((g) => !view.group || g.title === view.group)
    .map((g) => `<section><h2>${esc(g.title)} <small>${g.icons.length}</small></h2>${tiles(g.icons)}</section>`)
    .join('');
}

function drawResults() {
  $('#results').innerHTML = results();
  $('#group').innerHTML = `<option value="">All categories</option>${data.groups[view.by].map((g) => `<option ${g.title === view.group ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}`;
  $('#group').disabled = Boolean(view.query.trim());
  $$('[data-by]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.by === view.by));
}

function panel() {
  const i = icons.get(view.icon);
  const flips = i.hebrew === 'flip';
  const now = shown();
  const dark = play.color === '--icon-inverse';
  const flip = flips && play.dir === 'rtl' ? 'class="flip"' : '';
  const path = `@sefaria/design-system/icons/${i.name}.svg`;
  const css = `color: var(${play.color});\nwidth: var(${play.size});\nheight: var(${play.size});`;
  const option = (key, value, text, body = '') => `<button type="button" data-play="${key}" data-value="${value}" aria-pressed="${String(play[key]) === String(value)}">${body}<span>${text}</span></button>`;
  return `<button type="button" id="close" aria-label="Close">${svg('x')}</button>
  <h2 id="panel-title" tabindex="-1">${esc(i.meaning)}</h2>
  <p class="name">${copyable(i.name)}</p>
  <div class="stage ${dark ? 'dark' : ''}" dir="${play.dir}" style="--now:var(${now});--size:var(${play.size})">
    <div class="big">${svg(i.name, flip)}</div>
    <div class="real"><span class="alone">${svg(i.name, flip)}</span><span class="menu-row">${svg(i.name, flip)}${play.dir === 'rtl' ? '<span lang="he">טקסט לדוגמה</span>' : '<span>Sample text</span>'}</span></div>
  </div>
  <p class="caption"><b>${play.hover ? 'Hover' : 'Default'}</b> ${now}${play.hover ? (now === play.color ? ', stays the same on hover' : ', no background behind it') : ''}</p>
  <fieldset><legend>State</legend><div class="options">${option('hover', false, 'Default')}${option('hover', true, 'Hover')}</div></fieldset>
  <fieldset><legend>Color</legend><div class="options colors">${ICON_COLORS.map((t) =>
    option('color', t.name, t.name.replace('--icon-', '') + (t.name === `--${i.color}` ? ' (starts here)' : ''), `<i class="${t.name === '--icon-inverse' ? 'dark' : ''}" style="color:var(${t.name})">${svg(i.name)}</i>`),
  ).join('')}</div></fieldset>
  <fieldset><legend>Size</legend><div class="options">${ICON_SIZES.map((t) => option('size', t.name, `${t.name.replace('--icon-', '')} ${t.value}`)).join('')}</div></fieldset>
  <fieldset><legend>Page direction</legend><div class="options">${option('dir', 'ltr', 'English')}${option('dir', 'rtl', 'Hebrew')}</div><p>${flips ? 'This icon mirrors in Hebrew.' : 'This icon stays the same in Hebrew.'}</p></fieldset>
  <dl><dt>Use for</dt><dd>${esc(i.useFor)}</dd><dt>Not for</dt><dd>${esc(i.notFor).replace(/\(use ([^)]+)\)/g, (all, names) => `(use ${names.split(' or ').map((n) => (icons.has(n) ? `<a href="#icon-${n}">${n}</a>` : n)).join(' or ')})`)}</dd>
  <dt>Looks like</dt><dd>${esc(i.looksLike)}</dd><dt>Drawn by</dt><dd>${i.source === 'lucide' ? 'Lucide' : 'Sefaria'}</dd></dl>
  <div class="code"><button type="button" data-copy="${esc(path)}">Copy file path</button><pre>${esc(path)}</pre></div>
  <div class="code"><button type="button" data-copy="${esc(css)}">Copy styles</button><pre>${esc(css)}</pre></div>`;
}

const drawPanel = () => {
  const box = $('#panel');
  const top = box.scrollTop;
  box.innerHTML = panel();
  box.scrollTop = top;
  box.classList.toggle('open', view.open);
  $$('[data-icon]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.icon === view.icon));
};

function pick(name, open = true) {
  view.icon = name;
  view.open = open;
  play.color = `--${icons.get(name).color}`;
  play.hover = false;
  drawPanel();
  $('#panel').scrollTop = 0;
}

const iconPage = () => `<div class="library"><div class="browse">
  <h1>Icons</h1>
  <p class="lead">${data.icons.length} icons for Reader Next and the Library Assistant, each with one meaning. Say what you need it to mean, or describe the picture.</p>
  <p class="tabs"><a href="#icons" aria-current="page">Library</a><a href="#icon-rules">Rules</a></p>
  <div class="tools"><div class="search">${svg('search')}<input id="q" type="search" placeholder="Try “delete a note” or “a trash can”" aria-label="Search icons by meaning or look" autocomplete="off" value="${esc(view.query)}"></div>
    <div class="options" role="group" aria-label="Group by"><button type="button" data-by="use">Our groups</button><button type="button" data-by="lucide">Lucide categories</button></div>
    <select id="group" aria-label="Category"></select></div>
  <div id="results" aria-live="polite"></div></div>
  <aside id="panel" aria-labelledby="panel-title"></aside></div>`;

const iconRules = () => `<h1>Icons</h1>
  <p class="tabs"><a href="#icons">Library</a><a href="#icon-rules" aria-current="page">Rules</a></p>
  <div class="text">${data.iconRules.replace(/<h1>.*?<\/h1>/, '')}</div>`;

/* ---------- Home and setup ---------- */

const PAGES = {
  home: ['Overview', home],
  start: ['Using it', start],
  color: ['Color', colors, 'What each color is for, and the full palette'],
  palette: ['Palette', palette],
  typography: ['Typography', typography, 'English and Hebrew fonts, and sizes'],
  spacing: ['Spacing', spacing, 'Gaps, padding and margins'],
  shape: ['Corners and borders', shape, 'How round, how thick'],
  shadows: ['Shadows', shadows, 'Which shadow goes where'],
  icons: ['Library', iconPage],
  'icon-rules': ['Rules', iconRules],
};
const NAV = [
  ['', ['home', 'start']],
  ['Foundations', ['color', 'typography', 'spacing', 'shape', 'shadows']],
  ['Icons', ['icons', 'icon-rules']],
];

function home() {
  const wall = data.icons.filter((i) => !i.name.startsWith('layout-')).map((i) => `<a href="#icon-${i.name}" title="${esc(i.meaning)}" aria-label="${esc(i.meaning)}">${svg(i.name)}</a>`).join('');
  const sample = {
    color: `<i class="strip">${data.semantic.filter(belongs('category')).map((t) => `<b style="background:var(${t.name})"></b>`).join('')}</i>`,
    typography: '<i class="letters"><b>Aa</b><b lang="he">אב</b></i>',
    spacing: `<i class="bars">${['small', 'large', '3xlarge', '6xlarge'].map((s) => `<b style="width:var(--spacing-${s})"></b>`).join('')}</i>`,
    shape: `<i class="corners">${['none', 'small', 'large', 'full'].map((s) => `<b style="border-radius:var(--radius-${s})"></b>`).join('')}</i>`,
    shadows: `<i class="corners">${['xsmall', 'medium', 'large'].map((s) => `<b class="lift" style="box-shadow:var(--shadow-${s})"></b>`).join('')}</i>`,
  };
  return `<div class="hero"><div><h1>One place for how Sefaria looks</h1>
    <p>The colors, fonts, spacing, shadows and icons for Sefaria’s products, and what each one is for.</p>
    <p class="go"><a class="main" href="#icons">Find an icon</a><a href="#color">See the colors</a></p></div>
    <div class="wall">${wall}</div></div>
  <section><h2>Foundations</h2><ul class="doors">${NAV[1][1].map((id) => `<li><a href="#${id}">${sample[id]}<h3>${PAGES[id][0]}</h3><p>${PAGES[id][2]}</p></a></li>`).join('')}</ul></section>
  <section class="two"><div><h2>In the system</h2><ul>
    <li><a href="#color">${plural(data.semantic.filter(isColor).length, 'color')} by use</a>, from ${plural(data.core.filter(isColor).length, 'shade')}</li>
    <li><a href="#icons">${plural(data.icons.length, 'icon')}</a>, ${data.icons.filter((i) => i.source === 'sefaria').length} of them drawn for Sefaria</li>
    <li><a href="#typography">${plural(data.core.filter(belongs('global-font-family')).length, 'font family').replace('familys', 'families')} and ${plural(data.core.filter(belongs('global-font-size')).length, 'size')}</a></li>
    <li><a href="#spacing">${plural(data.semantic.filter(belongs('spacing')).length, 'spacing step')}</a>, <a href="#shape">${plural(data.semantic.filter(belongs('radius')).length, 'corner')}</a> and <a href="#shadows">${plural(data.semantic.filter(belongs('shadow')).length, 'shadow')}</a></li></ul></div>
  <div><h2>Not in it yet</h2><ul><li>Components, such as buttons and menus</li><li>Text styles and line heights</li><li>Stacking order (z-index)</li><li>Dark mode</li></ul></div></section>`;
}

function start() {
  const agent = 'Before you build any UI, read node_modules/@sefaria/design-system/AGENTS.md. For colors, spacing, corners and shadows use the variables in node_modules/@sefaria/design-system/semantic.css, never raw values or --core-* names.';
  return `<h1>Using it</h1><p class="lead">Two kinds of names matter, and you only need one of them.</p>
  <div class="chain"><div><p class="name">--text-primary</p><p><b>Semantic: what it’s for.</b> Use these.</p></div><span>${svg('arrow-right')}</span><div><p class="name">--core-neutral-gray-1000</p><p><b>Core: which shade it is.</b> Only the system uses these.</p></div><span>${svg('arrow-right')}</span><div><i class="swatch" style="--c:var(--text-primary)"></i><p>${semantic.get('--text-primary').value}</p></div></div>
  <div class="text"><p>Fonts and font sizes only have core names so far (<code>--global-font-*</code>), so use those until text styles exist.</p>
  <h2>Building with Claude Code</h2><p>Tell it where the rules are. It won’t look inside a package by itself.</p>
  <div class="code"><button type="button" data-copy="${esc(agent)}">Copy instruction</button><pre>${esc(agent)}</pre></div>
  <h2>Writing CSS</h2><p>The variables are already loaded on sefaria.org pages and in the Library Assistant.</p>
  <div class="code"><button type="button" data-copy=".card {\n  color: var(--text-primary);\n  background: var(--surface-page);\n  padding: var(--spacing-large);\n  border-radius: var(--radius-small);\n  box-shadow: var(--shadow-xsmall);\n}">Copy example</button><pre>.card {
  color: var(--text-primary);
  background: var(--surface-page);
  padding: var(--spacing-large);
  border-radius: var(--radius-small);
  box-shadow: var(--shadow-xsmall);
}</pre></div>
  <h2>Changing something</h2><p>The system lives in code. A color, token or icon changes through a pull request in <a href="https://github.com/Sefaria/design-system">Sefaria/design-system</a>, whose README says how. This site is built from the same files.</p></div>`;
}

/* ---------- Moving around ---------- */

$('#menu').innerHTML = svg('menu');
$('#find-icon').innerHTML = svg('search');
$('#nav').innerHTML = NAV.map(([title, ids]) => `${title ? `<h2>${title}</h2>` : ''}<ul>${ids.map((id) => `<li><a href="#${id}">${PAGES[id][0]}</a></li>`).join('')}</ul>`).join('');
if (data.notice) {
  $('#notice').textContent = data.notice;
  $('#notice').hidden = false;
}

const pageOfToken = (name) => {
  if (core.has(name)) return isColor(core.get(name)) ? 'palette' : name.includes('-font-') ? 'typography' : null;
  if (isColor(semantic.get(name))) return 'color';
  return { spacing: 'spacing', radius: 'shape', border: 'shape', shadow: 'shadows', icon: 'icons' }[name.split('-')[2]] ?? null;
};

let current = '';
function draw(page) {
  if (page !== current) {
    current = page;
    $('#main').innerHTML = PAGES[page][1]();
    $('#main').className = page === 'home' ? 'wide' : page;
    if (page === 'icons') {
      drawResults();
      drawPanel();
    }
  }
  const here = page === 'palette' ? 'color' : page;
  $$('#nav a').forEach((a) => (a.hash === `#${here}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
}
const openMenu = (open) => {
  document.body.classList.toggle('menu-open', open);
  $('#menu').setAttribute('aria-expanded', open);
};

function route() {
  const id = location.hash.slice(1);
  openMenu(false);
  if (id.startsWith('t-') && (semantic.has(`--${id.slice(2)}`) || core.has(`--${id.slice(2)}`))) {
    draw(pageOfToken(`--${id.slice(2)}`) ?? 'home');
    const target = document.getElementById(id);
    $$('.found').forEach((e) => e.classList.remove('found'));
    target?.classList.add('found');
    target?.scrollIntoView({ block: 'center' });
    return;
  }
  if (id.startsWith('icon-') && icons.has(id.slice(5))) {
    draw('icons');
    pick(id.slice(5));
    if (matchMedia('(min-width: 1241px)').matches) $(`.tile[data-icon="${id.slice(5)}"]`)?.scrollIntoView({ block: 'center' });
    return;
  }
  view.open = false;
  draw(Object.hasOwn(PAGES, id) ? id : 'home');
  if (current === 'icons') drawPanel();
  scrollTo(0, 0);
}
addEventListener('hashchange', route);

/* ---------- Search in the header: icons, tokens and pages ---------- */

function find(text) {
  const q = text.toLowerCase().trim();
  if (!q) return '';
  const { byMeaning, byLook } = findIcons(data.icons, q);
  const words = q.replace(/^--/, '').split(/[\s-]+/).filter(Boolean);
  const tokens = [...data.semantic, ...data.core]
    .map((t) => ({ t, in: words.every((w) => t.name.includes(w)) ? 2 : words.every((w) => `${t.name} ${t.note} ${t.value}`.toLowerCase().includes(w)) ? 1 : 0 }))
    .filter((x) => x.in && pageOfToken(x.t.name))
    .sort((a, b) => b.in - a.in)
    .slice(0, 20);
  const found = [...byMeaning, ...byLook].slice(0, 6);
  return (
    (found.length ? `<h2>Icons</h2>${found.map((i) => `<a href="#icon-${i.name}">${svg(i.name)}<span>${esc(i.meaning)} <em>${i.name}</em></span></a>`).join('')}` : '') +
      (tokens.length ? `<h2>Tokens</h2>${tokens.map(({ t }) => `<a href="#t-${t.name.slice(2)}">${isColor(t) ? swatch(t) : '<i></i>'}<span>${t.name} <em>${esc(t.value.length > 24 ? '' : t.value)}</em></span></a>`).join('')}` : '') ||
    `<p>Nothing for “${esc(text)}”.</p>`
  );
}
const showFound = (html) => {
  $('#found').innerHTML = html;
  $('#found').hidden = !html;
};
$('#find').addEventListener('input', (e) => showFound(find(e.target.value)));
$('#find').addEventListener('focus', (e) => showFound(find(e.target.value)));

/* ---------- Clicks and keys ---------- */

let toastTimer;
async function copy(text) {
  let said = `Copied ${text.length > 60 ? '' : text}`.trim();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    said = 'Couldn’t copy. Select the text instead.';
  }
  $('#toast').textContent = said;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('#toast').textContent = ''), 2000);
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.find') || e.target.closest('#found a')) showFound('');
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'menu') openMenu(!document.body.classList.contains('menu-open'));
  else if (b.id === 'close') closePanel();
  else if (b.dataset.copy) copy(b.dataset.copy);
  else if (b.dataset.jump) document.getElementById(b.dataset.jump).scrollIntoView();
  else if (b.dataset.icon) {
    // Keep the address right for sharing without scrolling the grid.
    history.replaceState(null, '', `#icon-${b.dataset.icon}`);
    pick(b.dataset.icon);
    if (getComputedStyle($('#panel')).position === 'fixed') $('#panel-title').focus();
  } else if (b.dataset.by) {
    view.by = b.dataset.by;
    view.group = '';
    drawResults();
  } else if (b.dataset.play) {
    const { play: key, value } = b.dataset;
    play[key] = key === 'hover' ? value === 'true' : value;
    drawPanel();
    $(`[data-play="${key}"][data-value="${value}"]`).focus();
  }
});
function closePanel() {
  view.open = false;
  history.replaceState(null, '', '#icons'); // so a link to the same icon opens it again
  $('#panel').classList.remove('open');
  $(`.browse [data-icon="${view.icon}"]`)?.focus();
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'q') {
    view.query = e.target.value;
    drawResults();
  } else if (e.target.id === 'group') {
    view.group = e.target.value;
    drawResults();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#found').hidden) showFound('');
  else if (view.open && current === 'icons') closePanel();
  else openMenu(false);
});

route();
