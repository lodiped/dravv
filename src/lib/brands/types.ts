export interface LocalizedText {
	pt: string;
	en: string;
}

export interface BrandColor {
	name: LocalizedText;
	role: 'primary' | 'secondary' | 'accent' | 'surface' | 'muted' | string;
	value: string;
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

export interface BrandData {
	slug: string;
	name: string;
	year: string;
	tagline: LocalizedText;
	summary: LocalizedText;
	accent: string;
	colors: BrandColor[];
	typography: BrandTypeface[];
	logos: BrandLogo[];
}
