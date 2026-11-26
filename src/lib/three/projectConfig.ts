// Project configuration type — stored as /3d/projects/[slug].json in static/
// Add a new file to static/3d/projects/ and a new asset folder to
// static/3d/[slug]/assets/ to register a new project without touching any code.

export interface ProjectSpecs {
	base: string;
	coating: string;
	pages: string;
	binding: string;
}

export interface ProjectConfig {
	/** Unique slug used in the URL: /3d/[id] */
	id: string;
	/** Studio / client name shown in the badge and page title */
	name: string;
	/** Short descriptor shown below the name in the UI (e.g. "Calendário 2027") */
	subtitle: string;
	/** Eyebrow pill text in ALL CAPS (e.g. "NACIOPETRO · MATERIAL IMPRESSO") */
	eyebrow: string;
	/** Base URL path to the asset folder, served from /static (e.g. "/3d/naciopetro/assets") */
	assetBasePath: string;
	/** Number of sheets in the wire-O calendar (default 13 → 26 pages) */
	totalSheets: number;
	/** Page/month labels indexed 0 = cover, 1-N = months. Length must equal totalSheets + 1. */
	months: {
		pt: string[];
		en: string[];
	};
	/** Technical specs shown in the edit panel */
	specs: {
		pt: ProjectSpecs;
		en: ProjectSpecs;
	};
	/** Optional: back-view label for sheet 0 */
	backCoverLabel?: {
		pt: string;
		en: string;
	};
}
