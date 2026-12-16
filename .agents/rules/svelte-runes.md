---
trigger: always_on
description: Always write Svelte 5 runes-mode code in .svelte and .svelte.ts files, and keep brand components free of hardcoded colors and non-brand fonts.
---

# Svelte 5 Runes

This project is Svelte 5 in runes mode. When writing or editing `.svelte` / `.svelte.ts` files:

## Reactivity

- **Props:** `let { a, b = 'default' }: Props = $props();`. Never `export let`.
- **Local state:** `$state(...)`. Never rely on plain `let` for values that change and are shown in the template.
- **Computed values:** `$derived(expr)` or `$derived.by(() => { ... })`. Never `$:` reactive statements.
- **Side effects:** `$effect` only when something must react to state changes. Use `onMount` for one-time setup (see `gsap-svelte.md`).
- **DOM refs:** `let el = $state<HTMLElement | null>(null)` with `bind:this={el}`. In `onMount`, copy refs into local `const`s and null-check them before use.
- **Shared state:** export `$state` objects from `.svelte.ts` modules (like `$lib/cursor.svelte.ts`), not Svelte stores.

## Template

- **Events:** attributes like `onclick={...}` and `onmouseenter={...}`. Never `on:click`.
- **Reuse:** `{#snippet name(args)}` + `{@render name(args)}` instead of slots or copy-pasted markup.
- **Inline styles:** `style:prop={value}` for dynamic values.

## Brand components: no hardcoded colors

Components in `src/lib/components/brand/` must take every color from props (`accent`, `colors: BrandColor[]`, or per-item fields like `backgroundColor`). Never hardcode hex, `rgba(...)`, or Tailwind color classes such as `text-white`, `bg-[#0f0f0f]` or `border-white/10`.

- Derive the palette with `$derived` using the helpers in `$lib/brands/palette.ts`: `brandTones(colors, accent)` gives `surface` (darkest), `ink` (lightest), `muted` and `accent`, falling back to tints of `accent` when the brand has no suitable color. Don't copy `parseHex` / luminance helpers into components.
- Pick foreground colors by contrast against the background they sit on (`pickContrast`).
- Apply dynamic colors with `style:color={...}` / `style:background-color={...}` or SVG `fill` / `stroke` attributes.
- Exceptions, both from `palette.ts`, never a new hex:
  - Status feedback (success check, error X): `STATUS_COLORS.ok` / `STATUS_COLORS.error`.
  - Inverted UI that must read on any background (the section ruler): `INVERT_INK` with `mix-blend-mode: difference`.

## Brand components and pages: only the brand's fonts

Text on a brand page must use the fonts that brand ships (its `typography[].fontFamily`, loaded by the route's `fonts.css` / `<svelte:head>`, see `brand-fonts.md`). The brand page sets the font on `<main>`, and components inherit it.

- Never use `font-mono`, `font-sans`, `font-serif`, `font-space` or any other Tailwind font-family class in `src/lib/components/brand/` or in `src/routes/<brand>/`.
- Never set `font-family="monospace"` (or any generic/system family) on SVG `<text>`. Inline SVG text inherits the page font; leave the attribute out.
- For a "technical label" look, use size, weight, `uppercase` and `tracking-*` instead of a monospace font.
- If a component needs a specific brand font (e.g. headings vs body), take it as a prop from `brand.typography`, never hardcode a family name.
