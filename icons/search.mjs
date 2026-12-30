// The icon search, shared by find.mjs (command line and agents) and the site. No Node APIs, so it runs in a browser.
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
