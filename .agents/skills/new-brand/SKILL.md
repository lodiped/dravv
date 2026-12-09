---
name: new-brand
description: >-
  Create or extend a brand guidelines page (/<slug>) in this SvelteKit portfolio.
  Use whenever the user asks to add a new brand, create a brand page, or add new blocks
  (colors, logos, patterns, typography, story, archetypes) to an existing brand.
---

# New Brand Page Workflow

Build static brand guideline pages under `src/routes/<slug>/` using only the assets already placed in `static/brand/<slug>/` and the details provided in the user's prompt.

## 1. Inspect Existing Assets & Reference Files

Before creating or editing anything:

1. **List `static/brand/<slug>/`** to see which files the user already added (logos, patterns, fonts). Keep existing filenames and paths untouched unless asked otherwise.
2. **Inspect the primary SVG logo** (if present) to get:
   - Exact `viewBox` dimensions (`width`, `height`).
   - Default fill color(s) and whether a specific `<path>` should act as the MorphSVG pivot (default: longest `d` path; override if the user requests a specific element such as an icon or emblem).
3. **Check `src/lib/brands/types.ts`** and **`src/lib/brands/archetypes.ts`** for the exact `BrandData` schema and Jung archetype IDs (`innocent`, `sage`, `hero`, `magician`, `jester`, `lover`, `explorer`, `everyman`, `rebel`, `creator`, `caregiver`, `ruler`).
4. **Use `src/routes/fistel/+page.svelte` and `src/routes/rovaro/+page.svelte`** as structural references for layout, GSAP choreography, and styling.

## 2. Modular Blocks (Include Only What Exists)

Never invent placeholder blocks or fake data for sections the user hasn't provided yet. Assemble the page strictly from the available inputs:

| Block | Include When | Implementation |
| :--- | :--- | :--- |
| **Hero MorphSVG** | Primary `.svg` logo exists in `static/brand/<slug>/` | Scroll-scrubbed & pinned GSAP `MorphSVGPlugin` (`$lib/assets/dravvlogo.svg?raw` → brand SVG) + background transition from `#ebebeb` to a dark brand surface (`ROVARO_DARK_BG` / primary dark color with strong contrast for the logo and white text). |
| **Story** | User provides narrative/story text | `brand.story` (`heading` + `text` in `pt`/`en`), revealed with `use:animateOnScroll`. |
| **Logos** | Logo file(s) exist in `static/brand/<slug>/` | `<Logos logos={brand.logos} accent={brand.accent} />` wrapped in `.scroll-hidden` + `use:animateOnScroll`. |
| **Applications** | Logo variations exist in `static/brand/<slug>/aplic/` | `<Applications applications={brand.applications} colors={brand.colors} accent={brand.accent} />` (GSAP staggered grid that automatically picks the highest-contrast background color from `brand.colors` for each SVG). |
| **Mockups** | Mockup images exist in `static/brand/<slug>/mockup/` | `<Mockups mockups={brand.mockups} accent={brand.accent} />` (GSAP pinned horizontal scroll gallery with scale/depth transitions and live progress). |
| **Patterns** | Pattern image(s) exist in `static/brand/<slug>/` | `<Patterns patterns={brand.patterns} accent={brand.accent} />`. |
| **Colors** | User provides palette colors | `<Colors colors={brand.colors} />` (full-height pinned GSAP `.color-stripe` choreography with click-to-copy HEX/Pantone and contrast switching). |
| **Archetypes** | User provides brand archetypes | `<Archetypes archetypes={brand.archetypes} accent={brand.accent} colors={brand.colors} />`. Use `[{ id, percentage }]` when weights are provided (e.g. `70` / `30`), or plain `string[]` IDs as fallback when no percentages are given. |
| **Typography** | User provides font files or CDN links | Isolate fonts per `.agents/rules/brand-fonts.md` (`src/routes/<slug>/fonts.css` or `<svelte:head>` link), then render `<Typography fonts={brand.typography} accent={brand.accent} />`. |
| **Cheatsheet PDF** | Always safe to include at the bottom | `<CheatsheetButton {brand} />` (`cheatsheet.ts` automatically skips empty sections). |
| **Brand Footer** | Always include at the end of the page | `<BrandFooter logoSrc={brand.logos[0]?.src} brandName={brand.name} accent={brand.accent} />` (full-viewport centered `LOGO \| DRAVV` lockup with resize-aware viewport height). |

## 3. Files to Create or Update

1. **`src/lib/brands/<slug>.json`**
   - Populate `slug`, `name`, `year`, `tagline` (`pt`/`en`), `summary` (`pt`/`en`), `accent`, `colors`, `logos`, `typography` (`[]` if none yet), and optional `story`, `patterns`, `archetypes`.
   - Use `pt` and `en` for all `LocalizedText` fields.
2. **`src/lib/brands/index.ts`**
   - Import `<slug>.json` and add it to the exported `brands` array so it appears on `/brand`.
3. **`src/routes/<slug>/+page.svelte`**
   - Must be a static route directory directly under `src/routes/` (never under `/brand/<slug>` and never a dynamic `[slug]` route).
   - Follow `.agents/rules/gsap-svelte.md` and `.agents/rules/animations.md`:
     - Scope GSAP animations with `gsap.context()` / `gsap.matchMedia()` and revert on unmount.
     - Respect `prefers-reduced-motion` (skip scrub/morph animations and apply final state immediately).
     - Reset `cursorText.value = 'DRAVV'` on unmount.
4. **`src/routes/<slug>/fonts.css`** *(only if local fonts are present)*
   - Follow `.agents/rules/brand-fonts.md`; never add client fonts to `app.html` or `src/routes/layout.css`.

## 4. Constraints

- Never run `npm run build`, `vite build`, `npm run check`, or `svelte-check` (per `.agents/rules/no-build.md`).
- Always use `write_file` / `edit_file` for file modifications.
