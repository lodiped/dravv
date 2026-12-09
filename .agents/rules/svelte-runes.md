---
trigger: always_on
description: Always write Svelte 5 runes-mode code in .svelte and .svelte.ts files, and keep brand components free of hardcoded colors.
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

- Derive the palette with `$derived`: for example, the darkest brand color as the surface and the lightest as the foreground. Fall back to tints of `accent` when the brand has no suitable color.
- Pick foreground colors by contrast against the background they sit on.
- Apply dynamic colors with `style:color={...}` / `style:background-color={...}` or SVG `fill` / `stroke` attributes.
