# Sefaria design system

Sefaria's design tokens (core and semantic, as CSS variables), fonts and icons: the source of truth for every product (Figma is not kept in sync). Used by the Library Assistant (`Sefaria/ai-chatbot`, bundled into the widget) and Sefaria-Project (served as `static/design-system/*.css` from `node_modules`, loaded in `base.html`).

| File | Holds | Rule |
|---|---|---|
| `core.css` | The only raw values: color palette, dimension scale | Raw values only |
| `semantic.css` | What a value is for (`--text-primary`) | Each value is `var(--a-core-token)` |
| `fonts.css` | `@font-face` rules for the fonts Sefaria hosts (files in `fonts/`) | Only relative paths into `fonts/`; each font has its license next to it |
| `site/` | The site that shows all of this to people | Built from the files above; no token or icon is written there by hand |
| `icons/` | The icon set: SVG files, and `icons.json` with what each one means | Every file has an entry and every entry a file; plain shapes only |

Products use semantic tokens. Product-specific variables (the Library Assistant's `--lc-*`) stay in the product and point at semantic tokens.

Every block uses the selector `:root, :host`: on a page `:root` matches, inside a web component's shadow root `:host` does, so the same file works in both. Dark mode, when it comes, is a second block in `semantic.css` with `:root[data-theme="dark"], :host([data-theme="dark"])` that points semantic tokens at other core tokens.

`npm run check` enforces the rules: the layers, exact selectors, one declaration per line, values limited to colors, lengths, numbers, `var()`, `calc()`, `rgb()` and font names (no `url()`, `!important` or markup; `fonts.css` has its own rules), and no install scripts in `package.json`.

## Changing a token

1. **Open a PR.** CI checks the rules. Removing or renaming a token needs the `breaking` label (CI checks it), because products use tokens by name.
2. **Preview it.** A bot comment on the PR has the links: any Sefaria page outside production (a cauldron, staging, or local) opened with `?design_system=<commit>` loads the PR's CSS over the released one, on the page and in the Library Assistant. Nothing is built. `?design_system=<branch>` follows the branch (a push shows within about 5 minutes); add `&chatbot_version=<n>` for a Library Assistant PR's preview; `?design_system=clear` turns it off.
3. **Merge** (one approval). If a token, font or icon was added or changed since the last release, the merge is tagged as a release, `v1.4.0`; `v2.0.0` if one was removed or renamed. Comments, formatting and the wording of an icon's entry don't release. The tag is the version (`package.json` stays `0.0.0`).
4. **The products update.** In each product the `sefaria-design-system` app opens (or updates) one PR, "fix(design-system): update to v1.4.0". Nothing changes in a product until that PR merges:
   - Sefaria-Project: merges itself once approved and CI passes; deploys to staging, then prod with the next promotion.
   - ai-chatbot: someone merges it once CI passes; it reaches chat-dev, then prod with the next `production` release.

**For a feature that needs new tokens:** test the feature's preview or cauldron with `?design_system=<this PR's commit>`, so the feature's code and the new tokens are seen together. Merge the design-system PR first; the feature merges once its branch uses the release (after the update PR, or by bumping the version itself). Products' CI fails a branch that points at an unreleased design-system commit.

## Using it in a product

```json
"@sefaria/design-system": "github:Sefaria/design-system#v1.0.0"
```

Products pin a tag; their CI checks that the lockfile installs that tag's commit and that the version isn't older than the base branch's. The CSS is copied into the product's build, so nothing is fetched at runtime (except a preview, outside production) and a rebuild gives the same result.

### Fonts

The font family tokens name the fonts; `fonts.css` loads the ones Sefaria hosts itself: Taamey Frank, Cardo, Meltho and Noto Color Emoji (flags only). A product that uses `--global-font-family-serif-*` must load it, on the page and not inside a shadow root, where browsers ignore `@font-face`:

- Served as files: serve `fonts.css` and `fonts/` side by side and link `fonts.css`.
- Bundled: `import '@sefaria/design-system/fonts.css'`; the bundler has to handle `url()` in CSS and emit the font files. Not `?inline`: the paths wouldn't resolve.

The product loads the rest itself: Roboto, Heebo, Miriam Libre, Crimson Text and Noto Sans Samaritan from Google Fonts (the last two only for the characters they're needed for), and adobe-garamond-pro from Sefaria's Adobe Fonts kit. One that isn't loaded falls through to the next font in the stack. Without the Adobe kit, English serif text mixes Georgia (letters) with Taamey Frank (digits and punctuation), so load the kit wherever `-serif-*` is used.

`?design_system=` previews load `core.css` and `semantic.css` only, so they don't show a change to `fonts.css`; use `npm link`.

To add a font: put the file and its license in a folder under `fonts/`, and add its `@font-face` to `fonts.css`. Adding or changing a font releases a minor version, removing one a major.

### Icons

`icons/` holds the icons for Reader Next and the Library Assistant: one SVG file each, and `icons.json`, which says for every icon what it means, what to use it for, what not to use it for, what it does in Hebrew, what color it starts at and what it looks like. The rules for choosing and drawing one are in [AGENTS.md](AGENTS.md), for people and coding agents alike.

- Find one: `npm run find-icon "delete a note"` here, or `node node_modules/@sefaria/design-system/icons/find.mjs "delete a note"` in a product.
- Use one: import the file (`@sefaria/design-system/icons/trash.svg`) through the product's one Icon component. Don't paste SVG code into React or Svelte files.
- Point agents to it: a product's own CLAUDE.md or AGENTS.md has to say to read `node_modules/@sefaria/design-system/AGENTS.md`; they don't look inside a package by themselves.

To add an icon: add `icons/<name>.svg` and its entry in `icons.json`; `npm run check` says what's missing. Use Lucide's name for a Lucide icon. A new or changed drawing releases a minor version, a removed icon a major. New wording alone doesn't release; it goes out with the next one.

Previews (`?design_system=`) load the CSS only, so they don't show icons; use `npm link`.

To try local changes in a product, `npm link` this checkout there and restart its dev server (Vite doesn't watch `node_modules`). `npm link` rewrites `package.json` and the lockfile: restore them (`npm install github:Sefaria/design-system#vX.Y.Z`) before committing.

## The site

`site/` is a browsable version of the system: every token, and every icon with search, categories and a playground. `npm run site` builds it into `site/dist/`, plain files any static host can serve (`python3 -m http.server -d site/dist` to see it locally). It isn't part of the package products install.

- Names, values and icons come from the files above, so a change there shows up on the next build.
- A comment beside a token in the CSS is its note on the site. To document a token, write that comment.
- `site/icon-groups.json` sorts the icons into categories: ours, and Lucide's own. An icon missing from it still shows, under "Not grouped yet".

## Setup (once)

- `main` protected: PR, one approval, CI (`Check tokens`).
- The `sefaria-design-system` GitHub App (Contents and Pull requests: read and write), installed on this repo, ai-chatbot and Sefaria-Project. Org variable `DESIGN_SYSTEM_APP_ID`. The private key is the secret `DESIGN_SYSTEM_APP_PRIVATE_KEY` of a `design-system` environment in each of the three repos, which only the default branch may use, so a workflow pushed on another branch can't read it. Here only `release.yml`'s release job uses it.
- "Allow auto-merge" on in Sefaria-Project.
- Label `breaking`.
