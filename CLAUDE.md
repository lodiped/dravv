# Project rules

The source of truth for agent rules and skills is `.agents/`. Edit those files, not this one.

## Always on

@.agents/rules/no-build.md

@.agents/rules/svelte-runes.md

## Read when relevant

Before working on these topics, read the matching rule file in full:

- **Animations** (choosing between `animateOnScroll` and GSAP, scroll patterns): `.agents/rules/animations.md`
- **GSAP in Svelte components** (`gsap.context`, `onMount` vs `$effect`, SVG logo animation, `bind:this` refs): `.agents/rules/gsap-svelte.md`
- **Brand fonts** (local or CDN fonts per brand route, static brand routes): `.agents/rules/brand-fonts.md`
- **Section ruler** (left navigation ruler on every brand page, `data-ruler` labels, footer-synced reveal): `.agents/rules/section-ruler.md`

## Skills

- **new-brand**: create or extend a brand page under `src/routes/<slug>/`. See `.agents/skills/new-brand/SKILL.md` (also available as the `/new-brand` skill).
