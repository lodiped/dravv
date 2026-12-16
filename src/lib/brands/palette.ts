import type { BrandColor } from './types';

/** Shared color helpers so brand components can derive every color from the brand's palette. */

export type RGB = [number, number, number];

const BLACK: RGB = [0, 0, 0];
const WHITE: RGB = [255, 255, 255];

export function parseHex(hex: string): RGB | null {
	let clean = hex.trim().replace('#', '');
	if (clean.length === 3) clean = [...clean].map((c) => c + c).join('');
	if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
	return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16)) as RGB;
}

export const luminance = ([r, g, b]: RGB) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

export const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => v + (b[i] - v) * t) as RGB;

export const toHex = (rgb: RGB) =>
	'#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

export const rgba = (rgb: RGB, alpha: number) => `rgba(${rgb.map(Math.round).join(', ')}, ${alpha})`;

export interface ParsedBrandColor {
	role: string;
	rgb: RGB;
	lum: number;
}

export function parseBrandColors(colors: BrandColor[]): ParsedBrandColor[] {
	return colors.flatMap((c) => {
		const rgb = parseHex(c.value);
		return rgb ? [{ role: c.role, rgb, lum: luminance(rgb) }] : [];
	});
}

export interface BrandTones {
	accent: RGB;
	/** Dark base: an explicit dark `surface` color, else the darkest brand color, else a deep accent tint. */
	surface: RGB;
	/** Light foreground: the lightest brand color, else a pale accent tint. */
	ink: RGB;
	/** The `muted` brand color, else halfway between ink and surface. */
	muted: RGB;
}

export function brandTones(
	colors: BrandColor[],
	accent: string,
	/** The page background the section sits on. Without it the page is assumed dark (surface). */
	background?: string
): BrandTones {
	const accentRgb = parseHex(accent) ?? [128, 128, 128];
	const parsed = parseBrandColors(colors);
	const byLuminance = [...parsed].sort((a, b) => a.lum - b.lum);

	const explicitSurface = parsed.find((c) => c.role === 'surface' && c.lum < 0.5);
	const darkest = byLuminance[0];
	const surface =
		explicitSurface?.rgb ??
		(darkest && darkest.lum < 0.35 ? darkest.rgb : mix(accentRgb, BLACK, 0.9));

	const lightest = byLuminance.at(-1);
	const ink = lightest && lightest.lum > 0.65 ? lightest.rgb : mix(accentRgb, WHITE, 0.92);

	const muted = parsed.find((c) => c.role === 'muted')?.rgb ?? mix(ink, surface, 0.5);

	// A given page background becomes the surface; text (ink) is whichever brand tone reads on
	// it. So a light page (e.g. white) gets dark text and light cards, with no extra props.
	const page = background ? parseHex(background) : null;
	if (page) {
		const text = pickContrast(page, ink, surface);
		return { accent: accentRgb, surface: page, ink: text, muted: mix(text, page, 0.5) };
	}

	return { accent: accentRgb, surface, ink, muted };
}

const linear = (v: number) => {
	const c = v / 255;
	return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** WCAG contrast ratio between two colors (1 to 21). */
export function contrastRatio(a: RGB, b: RGB): number {
	const lum = ([r, g, b]: RGB) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
	const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

/**
 * First candidate that reaches `min` contrast on `bg` (WCAG: 4.5 for body text, 3 for large
 * text and icons). If none does, the candidate with the highest contrast.
 */
export function pickReadable(bg: RGB, candidates: RGB[], min = 4.5): RGB {
	const found = candidates.find((c) => contrastRatio(bg, c) >= min);
	if (found) return found;
	return [...candidates].sort((a, b) => contrastRatio(bg, b) - contrastRatio(bg, a))[0] ?? bg;
}

export interface SectionTheme {
	/** Section background, or `null` to keep the page background. */
	bg: string | null;
	/** Background for cards inside the section: the section color, else the surface. */
	card: RGB;
	fg: string;
	soft: string;
	line: string;
}

/**
 * Colors for a brand section with an optional background (a component's `background` prop).
 * Without one the section keeps the page background and its cards stay on the dark surface.
 * With one, the section and its cards take that color and text follows by contrast.
 */
export function sectionTheme(colors: BrandColor[], accent: string, background?: string): SectionTheme {
	const { surface, ink } = brandTones(colors, accent);
	const bg = background ? parseHex(background) : null;
	const fg = bg ? pickReadable(bg, [ink, surface], 4.5) : ink;
	return {
		bg: bg ? toHex(bg) : null,
		card: bg ?? surface,
		fg: toHex(fg),
		soft: rgba(fg, bg ? 0.75 : 0.65),
		line: rgba(fg, 0.2)
	};
}

/**
 * A highlight color (marks, labels) that reads on `bg`: the accent if it reaches `min` contrast,
 * else another brand color, else the best of ink / surface.
 */
export function accentOn(bg: RGB, colors: BrandColor[], accent: string, min = 2.5): RGB {
	const { accent: accentRgb, ink, surface } = brandTones(colors, accent);
	return pickReadable(bg, [accentRgb, ...parseBrandColors(colors).map((c) => c.rgb), ink, surface], min);
}

/**
 * Universal status colors (success / error). They are deliberately not brand colors:
 * a green check and a red X must read the same on every brand page.
 */
export const STATUS_COLORS = { ok: '#22C55E', error: '#EF4444' } as const;

/**
 * Paint color for inverted UI (`mix-blend-mode: difference`): white minus whatever sits below,
 * so it reads on any background (photo, brand color, light or dark page). It must be pure white
 * for the inversion to be exact, which is why it is not a brand color.
 */
export const INVERT_INK = '#FFFFFF';

/** Whichever of `a` / `b` contrasts more with `bg`. */
export function pickContrast(bg: RGB, a: RGB, b: RGB): RGB {
	const bgLum = luminance(bg);
	return Math.abs(luminance(a) - bgLum) >= Math.abs(luminance(b) - bgLum) ? a : b;
}
