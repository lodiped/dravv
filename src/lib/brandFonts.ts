import ScrollTrigger from 'gsap/ScrollTrigger';
import type { BrandTypeface } from '$lib/brands/types';

/**
 * Loads the brand's CDN fonts (Adobe Fonts / Google Fonts) as early as possible and repaints the
 * page once they arrive.
 *
 * On a first visit (empty cache) CDN fonts arrive after the first paint. Text inside pinned or
 * animated GSAP layers can keep the fallback font until something forces a new layout, so the
 * page only shows the brand font after a reload. This asks for every weight up front
 * (`document.fonts.load`), waits for them, then forces a style recalc and refreshes ScrollTrigger
 * (font metrics change section heights, so pins need new positions too).
 *
 * Call from `onMount` and return the cleanup.
 */
export function repaintWhenBrandFontsLoad(main: HTMLElement, typography: BrandTypeface[]): () => void {
	if (!('fonts' in document)) return () => {};
	let cancelled = false;

	const loads = typography.flatMap((face) => {
		const family = face.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
		const weights = face.weights.length ? face.weights.map((w) => w.value) : [400];
		return weights.map((weight) =>
			document.fonts.load(`${weight} 1em "${family}"`).catch(() => [] as FontFace[])
		);
	});

	Promise.all(loads)
		.then(() => document.fonts.ready)
		.then(() => {
			if (cancelled) return;
			// Swap the font-family away and back: every text node below `main` is restyled and
			// repainted with the font that just loaded.
			const family = main.style.fontFamily;
			main.style.fontFamily = 'serif';
			void main.offsetHeight;
			main.style.fontFamily = family;
			requestAnimationFrame(() => {
				if (cancelled) return;
				ScrollTrigger.refresh();
			});
		});

	return () => {
		cancelled = true;
	};
}
