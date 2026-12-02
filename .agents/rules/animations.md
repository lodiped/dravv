---
trigger: model_decision
description: Guidelines for choosing between GSAP and animateOnScroll, and how to use each in this Svelte 5 + SvelteKit project.
---

# Animation Guidelines

## Decision: `animateOnScroll` vs GSAP

### Use `animateOnScroll` when:
- Toggling a **Tailwind class** as an element enters/leaves the viewport (`opacity-0 → opacity-100`, `translate-y-4 → translate-y-0`, etc.)
- The animation is **entirely CSS-driven** — transitions and keyframes defined in CSS/Tailwind, not in JS.
- You want the simplest possible DX: `use:animateOnScroll={{ visibleClass: 'opacity-100 translate-y-0', once: true }}`.
- You need **no JavaScript animation runtime** (lighter, no GSAP import).

```svelte
<!-- Good use of animateOnScroll -->
<div
  class="opacity-0 translate-y-4 transition-all duration-700"
  use:animateOnScroll={{ visibleClass: '!opacity-100 !translate-y-0', once: true }}
>
  Content
</div>
```

### Use GSAP (+ ScrollTrigger) when:
- The animation **scrubs with scroll position** (progress tied to how far user scrolled).
- You need **pinning** (element stays fixed while content scrolls past).
- You need **complex timelines**: sequences, staggers, overlapping tweens triggered by scroll.
- You need **parallax**: different elements moving at different scroll speeds.
- The animation involves `morphSVG`, `DrawSVG`, or other GSAP plugins.
- You need fine control over `toggleActions` (enter / leave / enterBack / leaveBack independently).

```ts
// Good use of GSAP ScrollTrigger
import ScrollTrigger from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);

// Inside onMount, wrapped in gsap.context():
const ctx = gsap.context(() => {
  gsap.from('.card', {
    scrollTrigger: {
      trigger: '.card',
      start: 'top 85%',
      toggleActions: 'play none none reverse'
    },
    y: 40,
    opacity: 0,
    duration: 0.6,
    ease: 'power3.out'
  });
}, rootEl);

return () => ctx.revert();
```

---

## `animateOnScroll` — API Reference

```ts
import { animateOnScroll } from '$lib/animate.svelte';

use:animateOnScroll={params}
```

| Param | Type | Default | Description |
|---|---|---|---|
| `visibleClass` | `string` | `''` | Space-separated classes added when element enters viewport. |
| `exitClass` | `string` | `''` | Space-separated classes added when element exits viewport. |
| `threshold` | `number \| number[]` | `0` | Fraction(s) of element visible before triggering (0 = any pixel, 1 = fully visible). Pass an array for progressive triggers. |
| `rootMargin` | `string` | `'-5%'` | CSS margin on the viewport edge. Negative values trigger earlier. |
| `once` | `boolean` | `false` | If `true`, unobserves after first entry — good for entrance animations. |
| `onEnter` | `(node) => void` | — | Callback on enter — use this to trigger a GSAP tween instead of classes. |
| `onExit` | `(node) => void` | — | Callback on exit. |

> `update()` is implemented — params can be reactive `$state`/`$derived` values and the observer will re-configure automatically.

---

## GSAP Scroll Patterns

### Pattern 1 — Simple entrance via ScrollTrigger

```ts
gsap.from(el, {
  scrollTrigger: { trigger: el, start: 'top 80%', once: true },
  y: 30, opacity: 0, duration: 0.7, ease: 'power3.out'
});
```

### Pattern 2 — Scrub (progress tied to scroll)

```ts
gsap.to(el, {
  scrollTrigger: { trigger: section, start: 'top top', end: 'bottom top', scrub: 1 },
  y: -100 // parallax upward
});
```

### Pattern 3 — Pin + timeline sequence

```ts
const tl = gsap.timeline({
  scrollTrigger: {
    trigger: section,
    start: 'top top',
    end: '+=200%',
    pin: true,
    scrub: 1
  }
});
tl.from('.step-1', { opacity: 0 })
  .from('.step-2', { opacity: 0 }, '+=0.5');
```

### Pattern 4 — `onEnter` bridge between animateOnScroll and GSAP

```svelte
<div use:animateOnScroll={{ once: true, onEnter: (node) => {
  gsap.from(node.querySelectorAll('.word'), { y: 20, opacity: 0, stagger: 0.05, duration: 0.5 });
}}}>
```

---

## Accessibility

Both approaches must respect `prefers-reduced-motion`:

```ts
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// For GSAP: set duration to 0.01 or skip the animation entirely
// For animateOnScroll: use once: true so at minimum the final state is applied
```
