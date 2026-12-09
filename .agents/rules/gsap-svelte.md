---
trigger: model_decision
description: Guidelines for implementing GSAP animations and SVG logo animations in this Svelte 5 + SvelteKit project.
---

# GSAP + Svelte 5 Guidelines

When writing or editing GSAP animations in `.svelte` components:

1. **Always scope and revert with `gsap.context()`**
   - Pass a root DOM reference (`bind:this={root}`) as the second argument: `gsap.context(() => { ... }, root)`.
   - Never use unscoped global selectors like `gsap.to('.box')`.
   - Always return `() => ctx.revert()` in the cleanup function so tweens, timelines, and inline styles are cleaned up on unmount or re-run.

2. **`onMount` vs `$effect`**
   - Use `onMount` for entrance animations and timelines that run once when the component mounts.
   - Use `$effect` only when an animation depends on reactive `$state` / `$derived` values (and still wrap in `gsap.context()` + return `() => ctx.revert()`).

3. **SVG Logo Animations**
   - Inline the `<svg>` in the `.svelte` component (instead of `<img src="...">`) whenever internal `<path>`, `<g>`, `strokeDashoffset`, or `transformOrigin` need to be animated.
   - Prefer `gsap.timeline({ defaults: { ease: 'power3.out' } })` for choreographed reveals.
   - Animate GPU-composited properties (`transform` / `x`, `y`, `scale`, `rotation`, `opacity`, `clipPath`, `strokeDashoffset`) rather than layout properties (`width`, `height`, `top`, `left`).

4. **Do not fight Svelte reactivity (`$state` for `bind:this`)**
   - Declare DOM refs used with `bind:this` as `let el = $state<HTMLElement | null>(null)` whenever they live inside conditional `{#if ...}` blocks or are read inside `$effect` / `$derived`. Plain `let el: HTMLElement;` triggers `non_reactive_update` warnings and won't re-run `$effect` when conditional elements mount/unmount.
   - Keep GSAP-animated attributes separate from Svelte reactive bindings (`bind:...`, conditional `{#if}` toggles on the same node during an active tween).

5. **Accessibility**
   - Respect `window.matchMedia('(prefers-reduced-motion: reduce)')` (skip or shorten non-essential entrance animations when reduced motion is enabled).
   - For modal backdrops, handle `if (e.target === e.currentTarget) closeModal()` on the outer `role="dialog"` container rather than attaching `onclick`/`onkeydown` to a non-interactive `role="document"` element (`a11y_no_noninteractive_element_interactions`).
