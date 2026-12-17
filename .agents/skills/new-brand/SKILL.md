---
name: new-brand
description: >-
  Create or extend a brand guidelines page (/<slug>) in this SvelteKit portfolio.
  Use whenever the user asks to add a new brand, create a brand page, or add new blocks
  (colors, logos, patterns, typography, story, archetypes) to an existing brand.
---

# New Brand Page Workflow

Build static brand guideline pages under `src/routes/<slug>/` using only the assets already placed in `static/brand/<slug>/` and the details provided in the user's prompt. The expected folder layout, file names and fixed-name conventions are described in `docs/static-de-marca.md`.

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
| **Logos** | Logo file(s) exist in `static/brand/<slug>/` | `<Logos logos={brand.logos} accent={brand.accent} colors={brand.colors} />` wrapped in `.scroll-hidden` + `use:animateOnScroll`. |
| **Clear Space** | User gives the logo's clear-space rule | `<ClearSpace clearspace={brand.clearspace} accent={brand.accent} colors={brand.colors} />`. One `brand.clearspace[]` entry per logo version (horizontal, compact, symbol…). See **Clear Space data** below. |
| **Minimum Size** | User gives the logo's minimum width | `<MinimumSize items={brand.minimumSize} accent={brand.accent} colors={brand.colors} />`. Includes the card screen calibrator. See **Minimum Size data** below. |
| **Misuse** | Files exist in `static/brand/<slug>/misuse/` | `<Misuse items={brand.misuse} accent={brand.accent} colors={brand.colors} />`. "Don't" cards with a red X. See **Misuse data** below. If `misuse/chatgpt.png` exists (a transparent PNG of the logo "dressed up" with effects, e.g. by an AI tool), it's shown automatically after the cards with an info note against effects (no JSON needed; `effectsSrc` overrides the path). |
| **Section entrances** | Automatic | Applications, Clear Space, Minimum Size and Misuse slide in whole from alternating sides (`use:sectionEntrance` from `$lib/sectionEntrance`, inside an `overflow-x-clip` wrapper). Nothing to add on the page. |
| **Section backgrounds** | Optional, per page | Clear Space, Minimum Size and Misuse take a `background` prop (a brand color hex). Without it the section keeps the page background. With it, the section and its inner items (diagram, misuse cards) take that color, and text, marks and badges follow by contrast (`sectionTheme` / `accentOn` in `palette.ts`). Rovaro: Clear Space and Misuse in Terracota. |
| **Section ruler** | Every brand page | Required. `<SectionRuler />` inside `<main>` right after `<SafariToolbarTint />` (no props: it inverts against any background), plus `data-ruler` on the morph stage and the story section. Components already label their own sections. It appears with the footer's blur-in, and on load on later visits once that page's footer was reached (localStorage). Read `.agents/rules/section-ruler.md`. |
| **Link preview** | Every brand page | Required. Add a card to `CARDS` in `scripts/og-images.mjs` (logo, `bg`/`ink`/`accent` from the brand palette), run `npm run og <slug>` and check `static/og/<slug>.png` (1200×630). On the page, `<SeoMeta title=… description=… path="/<slug>" image="<slug>" />` (title "<Name> · Manual de Marca", description from `brand.tagline.pt`) replaces the `<title>` in `<svelte:head>`. |
| **Light page** | Brand whose main background is light (e.g. white) | Pages are dark by default. For a light page, set the page background on `<main>`, use the logo version made for that background in the morph and footer, and pass `background={pageBg}` to Applications, Archetypes and Typography (also to Clear Space, Minimum Size and Misuse). `brandTones(colors, accent, background)` then treats that color as the surface and picks the brand tone that reads on it as text. Use logo versions that show on the page in Clear Space, and avoid application cards in the page color. Naciopetro is the example. |
| **Applications** | Logo variations exist in `static/brand/<slug>/aplic/`. To recolor an SVG per application (`logoColor` / `subtextColor` in JSON), the file must use the classes `.cls-1` (mark/wordmark) and `.cls-2` (tagline) in an internal `<style>`; other SVGs are shown as-is. If `aplic/foto.png` exists, it's shown automatically at the end of the block as the "logo over a photo" example, with a contrast note (no JSON needed). | `<Applications applications={brand.applications} variants={brand.applicationVariants} colors={brand.colors} accent={brand.accent} />` (GSAP staggered grid that automatically picks the highest-contrast background color from `brand.colors` for each SVG). **Several logo versions** (horizontal / vertical / symbol): list them in `brand.applicationVariants` (`[{ id, name }]`, tab order) and set `variant` on each application; the block shows one tab per version, each with its own black/white band (see Naciopetro). If the download PNG isn't named like the SVG (e.g. `Logo 1@2000x.png`), set `png` on the application. |
| **Mockups** | Mockup images exist in `static/brand/<slug>/mockup/` | `<Mockups mockups={brand.mockups} accent={brand.accent} colors={brand.colors} />` (GSAP pinned horizontal scroll gallery with scale/depth transitions and live progress). |
| **Patterns** | Pattern image(s) exist in `static/brand/<slug>/` | `<Patterns patterns={brand.patterns} accent={brand.accent} colors={brand.colors} />`. |
| **Colors** | User provides palette colors | `<Colors colors={brand.colors} accent={brand.accent} />` (full-height pinned GSAP `.color-stripe` choreography with click-to-copy HEX/Pantone and contrast switching). |
| **Archetypes** | User provides brand archetypes | `<Archetypes archetypes={brand.archetypes} accent={brand.accent} colors={brand.colors} />`. Use `[{ id, percentage, backgroundColor }]`. `percentage` is optional (e.g. `70` / `30`). The donut shows the real split, but the two cards never look more uneven than 70/30 (an 80/20 brand gets 70/30 cards) so the smaller card's text has room. `backgroundColor` sets each description panel's background and should be one of the brand colors (ask the user which); the default is the brand's darkest color. Icon and text colors are picked automatically by contrast. |
| **Typography** | User provides font files or CDN links | Isolate fonts per `.agents/rules/brand-fonts.md` (`src/routes/<slug>/fonts.css` or `<svelte:head>` link), then render `<Typography fonts={brand.typography} accent={brand.accent} colors={brand.colors} />`. |
| **Footer + Downloads** | Always, at the very end | `<BrandFooter logoSrc={brand.logos[0]?.src} brandName={brand.name} accent={brand.accent} colors={brand.colors} downloads={brand.downloads} />`. Set `brand.downloads` in the JSON: `zip` (static path, e.g. `/brand/<slug>/download/<slug>-logos.zip`) and/or `drive` (shared Google Drive folder URL, ask the user). The buttons appear centered under the two logos; missing ones are hidden. Pass the same `brand.downloads?.zip` as `downloadAllHref` to `<Applications>`. |
| **Brand Footer** | Always include at the end of the page | `<BrandFooter logoSrc={brand.logos[0]?.src} brandName={brand.name} accent={brand.accent} />` (full-viewport centered `LOGO \| DRAVV` lockup with resize-aware viewport height). |

### Clear Space data

Each `clearspace` entry draws one diagram: the logo, the protected zone around it, guide lines on the logo edges, and an "x" marker in every margin. Types live in `src/lib/brands/types.ts` (`BrandClearSpace`).

```json
"clearspace": [
	{
		"id": "<slug>-primary-clearspace",
		"name": { "pt": "Logotipo Principal", "en": "Primary Wordmark" },
		"src": "/brand/<slug>/Logo 1.svg",
		"unit": { "type": "ratio", "of": "height", "value": "1/4" }
	},
	{
		"id": "<slug>-compact-clearspace",
		"name": { "pt": "Versão Compacta", "en": "Compact Version" },
		"src": "/brand/<slug>/compact.svg",
		"unit": {
			"type": "element",
			"selector": "path:nth-of-type(3)",
			"dimension": "height",
			"label": { "pt": "letra O", "en": "letter O" }
		},
		"sides": { "top": 1, "right": 2, "bottom": 1, "left": 2 }
	}
]
```

- **Proportion of the logo** (`"type": "ratio"`): `of` is `"height"` or `"width"`. `value` can be `"1/4"`, `"15%"` or `0.25`. Strings are shown on the page as written, so use the form the brand manual uses. The diagram draws the H/W reference line next to the logo.
- **Element of the logo** (`"type": "element"`): `selector` is a CSS selector run inside the logo SVG. Open the SVG to find the element (`path:nth-of-type(n)`, `rect[x="94.9"]`, an `id`…). `dimension` picks its height or width, `multiplier` scales it (default 1) and `label` names it in the legend. The diagram outlines the element in the logo and places a copy of it in each margin.
- **Sides:** `sides` sets how many "x" per side. Missing sides are 1, and 0 hides that side's marker.
- **Background:** `backgroundColor` is optional. The default is the brand's darkest color, and the line and text colors follow by contrast.
- **Order:** place the block right after Applications, followed by Minimum Size.

### Minimum Size data

`<MinimumSize items={brand.minimumSize} accent={brand.accent} colors={brand.colors} />` shows each logo version at its smallest allowed width with a "30 mm" dimension line. Types: `BrandMinimumSize` in `src/lib/brands/types.ts`.

```json
"minimumSize": [
	{
		"id": "<slug>-primary-minimum",
		"name": { "pt": "Logotipo Principal", "en": "Primary Wordmark" },
		"src": "/brand/<slug>/Logo 1.svg",
		"widthMm": 30,
		"widthPx": 120
	}
]
```

- `widthMm` is the minimum printed **width**. `widthPx` (optional) is the minimum on-screen width and only appears in the caption.
- Browsers don't know a screen's physical size, so the section includes a **card calibrator** (`ScreenCalibrator.svelte`): the user matches a standard ID-1 card (85.60 × 53.98 mm) on screen. The result lives in `$lib/screenCalibration.svelte.ts` (localStorage, stored as device px per mm so browser zoom is compensated). Uncalibrated screens fall back to CSS mm and the page says the size is approximate.
- Place the block right after Clear Space.

### Misuse data

Misuse examples always live in `static/brand/<slug>/misuse/`. List every file there in `brand.misuse`, one entry each, and open each SVG to see what's wrong with it before writing the label (stretched, skewed, missing tagline, reordered elements, wrong colors…).

```json
"misuse": [
	{
		"id": "<slug>-misuse-stretched",
		"src": "/brand/<slug>/misuse/stretched.svg",
		"label": { "pt": "Não distorça as proporções", "en": "Don't stretch or squash" },
		"description": { "pt": "A logo sempre escala por igual…", "en": "Always scale the logo evenly…" }
	}
]
```

- `label` is a short "don't" rule; `description` (optional) explains the correct use.
- `backgroundColor` is optional; the default is the brand's darkest color.
- The red X uses `STATUS_COLORS.error` from `palette.ts`.
- Place the block right after Minimum Size.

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
