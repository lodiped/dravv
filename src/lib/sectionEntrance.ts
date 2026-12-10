import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export type SectionEntranceSide = 'left' | 'right';

/**
 * Svelte action: the whole section slides in from one side as it enters the viewport, so moving
 * from one section to the next reads as a change of page. Plays once.
 *
 * The element is translated sideways, so its parent must clip horizontal overflow
 * (wrap the section in `<div class="overflow-x-clip">`). Transforms are cleared when the entrance
 * ends, so `position: fixed` children (dialogs) keep working.
 *
 * Usage: `<section use:sectionEntrance={'right'}>`
 */
export function sectionEntrance(node: HTMLElement, side: SectionEntranceSide = 'right') {
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return {};

	const tween = gsap.fromTo(
		node,
		{ xPercent: side === 'right' ? 18 : -18, opacity: 0 },
		{
			xPercent: 0,
			opacity: 1,
			duration: 1.1,
			ease: 'expo.out',
			clearProps: 'transform,opacity',
			scrollTrigger: { trigger: node, start: 'top 88%', once: true }
		}
	);

	return {
		destroy() {
			tween.scrollTrigger?.kill();
			tween.kill();
			gsap.set(node, { clearProps: 'transform,opacity' });
		}
	};
}
