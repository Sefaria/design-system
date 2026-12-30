# Using Sefaria's icons

For anyone, or any coding agent, building in Reader Next or the Library Assistant. The current sefaria.org site keeps its own icons.

## Choosing an icon

1. **Search by meaning first.** Say what the icon should mean, not what it should look like:
   `node node_modules/@sefaria/design-system/icons/find.mjs "delete a note"` (in this repo, `npm run find-icon "delete a note"`).
2. **Then search by look.** If no meaning fits, describe the picture: `"a trash can"`. An icon that looks right can mean something else here, so read its meaning before you use it.
3. **Read "Use for" and "Not for".** If an icon's meaning fits, use it, even if another one looks nicer. One icon has one meaning.
4. **If nothing fits, ask whether a text label would be clearer.** If not, a prototype or experiment may use another Lucide icon: add `--lucide` to the search. Tell the person which one you used and where.
5. **Before a feature ships with a new icon, Penina adds it here first.** Don't add icons to the set yourself. The same goes for a Jewish or Sefaria icon we don't have: ask, don't draw one.

Everything the search knows is in `icons/icons.json`.

## Drawing it

- **Color:** start with the icon's `color` value. That is `--icon-muted` for every icon except `trash`, which is `--icon-error`. Change it only when a design says so, even beside darker text. Despite its name, `--icon-default` is not the starting color: it is the darker one, for hover or when a design asks for it. The other choices are `--icon-disabled`, `--icon-inverse` (on a dark background) and `--icon-error` (errors, and deleting for good). Never a hex value or a `--core-*` token. The SVG files have no color of their own and take the text color, so the Icon component has to set it.
- **Hover:** the icon gets darker, from `--icon-muted` to `--icon-default`. `trash` stays red. It doesn't get a background. This is about an icon on its own; a menu row that contains an icon can still highlight. Some buttons don't follow this yet: use it for new work, and don't copy the old ones.
- **Size:** only `--icon-small` (12px), `--icon-medium` (18px) or `--icon-large` (24px). Use one size within a row or toolbar.
- **Line weight:** leave it alone. It scales with the size.
- **Hebrew:** follow the icon's `hebrew` value. `flip` means mirror it when the direction around it is right to left; `same` means never mirror it.
- **Code:** import the SVG file through the product's Icon component. Don't paste SVG code into React or Svelte files, and don't add another icon library.
- **Accessibility:** a button that is only an icon needs a label. An icon beside text is decorative, so hide it from screen readers.
