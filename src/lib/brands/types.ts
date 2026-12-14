export interface LocalizedText {
	pt: string;
	en: string;
}

export interface BrandColor {
	name: LocalizedText;
	role: 'primary' | 'secondary' | 'accent' | 'surface' | 'muted' | string;
	value: string;
	pantone?: string;
	rgb?: string;
	cmyk?: string;
	usage?: LocalizedText;
}

export interface BrandTypeface {
	name: string;
	role: LocalizedText;
	classification?: string;
	weights: Array<{ label: string; value: number }>;
	sample?: LocalizedText;
	source?: string;
	fontFamily: string;
	fontUrl?: string;
}

export interface BrandLogo {
	id: string;
	name: LocalizedText;
	description?: LocalizedText;
	src: string;
	surface: 'dark' | 'light' | 'grid' | string;
	clearspace?: LocalizedText;
	downloads?: Array<{ label: string; href: string }>;
}

export interface BrandPattern {
	id: string;
	name: LocalizedText;
	src: string;
	tile?: boolean;
	surface?: 'dark' | 'light' | string;
	backgroundColor?: string;
}

export interface BrandApplication {
	id: string;
	src: string;
	name?: LocalizedText;
	backgroundColor?: string;
	/**
	 * Recolors the SVG: `logoColor` replaces the fill of the `.cls-1` class (the mark/wordmark)
	 * and `subtextColor` the fill of `.cls-2` (tagline). Export the SVG with those two classes
	 * (Illustrator "Style Attributes" / internal CSS); otherwise the colors are ignored.
	 */
	logoColor?: string;
	subtextColor?: string;
	/** Which logo version this belongs to (`applicationVariants[].id`), shown as a tab. */
	variant?: string;
	/** PNG for the download button when it isn't named like the SVG (`Logo 1.svg` → `Logo 1.png`). */
	png?: string;
}

/** A logo version (horizontal, vertical, symbol…): one tab in the Applications block. */
export interface BrandApplicationVariant {
	id: string;
	name: LocalizedText;
}

export interface BrandMockup {
	id: string;
	src: string;
	caption?: LocalizedText;
}

export type BrandArchetypeEntry =
	| string
	| {
			id: string;
			percentage?: number;
			/** Background of this archetype's description panel. Defaults to the brand's darkest color. */
			backgroundColor?: string;
	  };

/**
 * A fraction written as a number (0.25), a fraction string ("1/4") or a percentage string ("15%").
 * The string form is kept as-is for labels, so "1/4" reads as "1/4" on the page.
 */
export type ClearSpaceFraction = number | string;

// String unions end in `| string` (like BrandColor.role) so brand JSON files type-check without casts.
// Unknown values fall back to 'height'.

/** Clear-space unit ("x") measured as a fraction of the logo's height or width. */
export interface ClearSpaceRatioUnit {
	type: 'ratio' | string;
	of: 'height' | 'width' | string;
	value: ClearSpaceFraction;
}

/** Clear-space unit ("x") measured from an element of the logo itself (e.g. the height of the "O"). */
export interface ClearSpaceElementUnit {
	type: 'element' | string;
	/** CSS selector run inside the logo SVG, e.g. `path:nth-of-type(3)` or `rect[x="94.9"]`. */
	selector: string;
	/** Which side of the element's bounding box becomes "x". */
	dimension: 'height' | 'width' | string;
	/** Name of the element for the legend, e.g. { pt: 'letra O', en: 'letter O' }. */
	label: LocalizedText;
	/** Optional scale of the element's size. Defaults to 1. */
	multiplier?: number;
}

export type ClearSpaceUnit = ClearSpaceRatioUnit | ClearSpaceElementUnit;

/** One clear-space diagram. Add several to show horizontal, compact or symbol-only versions. */
export interface BrandClearSpace {
	id: string;
	name?: LocalizedText;
	description?: LocalizedText;
	/** SVG of the logo version this diagram is for. */
	src: string;
	unit: ClearSpaceUnit;
	/** How many "x" on each side. Missing sides default to 1. */
	sides?: { top?: number; right?: number; bottom?: number; left?: number };
	/** Diagram background. Defaults to the brand's darkest color. */
	backgroundColor?: string;
}

/** A "don't" example: the logo used wrong. Files live in `static/brand/<slug>/misuse/`. */
export interface BrandMisuse {
	id: string;
	src: string;
	/** Short rule, phrased as a "don't" (e.g. "Don't stretch the logo"). */
	label: LocalizedText;
	description?: LocalizedText;
	/** Card background. Defaults to the brand's darkest color. */
	backgroundColor?: string;
}

/** Smallest size a logo version may be reproduced at. Width is the measured side. */
export interface BrandMinimumSize {
	id: string;
	name?: LocalizedText;
	description?: LocalizedText;
	/** SVG/PNG of the logo version. */
	src: string;
	/** Minimum printed width in millimetres. */
	widthMm: number;
	/** Optional minimum on-screen width in CSS pixels. */
	widthPx?: number;
	/** Panel background. Defaults to the brand's darkest color. */
	backgroundColor?: string;
}

/** Files offered in the Downloads section at the end of a brand page. */
export interface BrandDownloads {
	/** Static path of the ZIP with every logo, e.g. "/brand/<slug>/download/<slug>-logos.zip". */
	zip?: string;
	/** Shared Google Drive folder with every file, kept as a backup. */
	drive?: string;
}

export interface BrandData {
	slug: string;
	downloads?: BrandDownloads;
	name: string;
	year: string;
	tagline: LocalizedText;
	summary: LocalizedText;
	story?: {
		heading: LocalizedText;
		text: LocalizedText;
	};
	accent: string;
	colors: BrandColor[];
	typography: BrandTypeface[];
	logos: BrandLogo[];
	clearspace?: BrandClearSpace[];
	minimumSize?: BrandMinimumSize[];
	misuse?: BrandMisuse[];
	applications?: BrandApplication[];
	/** Splits `applications` into tabs by their `variant`. Omit for a single grid. */
	applicationVariants?: BrandApplicationVariant[];
	mockups?: BrandMockup[];
	patterns?: BrandPattern[];
	archetypes?: BrandArchetypeEntry[];
}
