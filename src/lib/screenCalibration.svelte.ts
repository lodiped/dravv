import { browser } from '$app/environment';

/**
 * Physical screen calibration.
 *
 * Browsers don't know a screen's real size: CSS `mm` is just 96px / 25.4, which only matches
 * reality by chance. The user calibrates once by matching an ID-1 card (credit/debit card,
 * 85.60 × 53.98 mm) on screen. We store *device* pixels per mm, so later browser-zoom changes
 * (which change devicePixelRatio in Chromium and Firefox) are compensated automatically.
 */

export const CARD_MM = { w: 85.6, h: 53.98, radius: 3.18 } as const;

/** What CSS assumes: 96 CSS px per inch. Used when the screen isn't calibrated. */
export const CSS_PX_PER_MM = 96 / 25.4;

/** Plausible CSS px per mm range, from big low-density monitors to dense phones. */
export const PX_PER_MM_RANGE = { min: 2, max: 9 } as const;

const STORAGE_KEY = 'dravv:screen-calibration';

interface StoredCalibration {
	devicePxPerMm: number;
	/** Screen size in device pixels and in CSS pixels, to tell whether we're on the same screen. */
	devicePixels: string;
	cssPixels: string;
}

export type CalibrationStatus = 'none' | 'calibrated' | 'other-screen';

export const screenCalibration = $state({
	/** CSS px per real millimetre on this screen, or null when not calibrated. */
	pxPerMm: null as number | null,
	status: 'none' as CalibrationStatus,
	/** Pinch zoom on touch devices (1 = none). */
	pinchZoom: 1
});

function sizeKey(w: number, h: number) {
	return `${Math.round(Math.max(w, h))}x${Math.round(Math.min(w, h))}`;
}

function currentScreen() {
	const dpr = window.devicePixelRatio || 1;
	return {
		dpr,
		devicePixels: sizeKey(screen.width * dpr, screen.height * dpr),
		cssPixels: sizeKey(screen.width, screen.height)
	};
}

function readStored(): StoredCalibration | null {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as StoredCalibration;
		return Number.isFinite(parsed.devicePxPerMm) && parsed.devicePxPerMm > 0 ? parsed : null;
	} catch {
		return null;
	}
}

function refresh() {
	const stored = readStored();
	const now = currentScreen();
	screenCalibration.pinchZoom = window.visualViewport?.scale ?? 1;

	if (!stored) {
		screenCalibration.pxPerMm = null;
		screenCalibration.status = 'none';
		return;
	}

	// Either signature can survive a browser-zoom change depending on the engine.
	const sameScreen =
		stored.devicePixels === now.devicePixels || stored.cssPixels === now.cssPixels;
	screenCalibration.pxPerMm = stored.devicePxPerMm / now.dpr;
	screenCalibration.status = sameScreen ? 'calibrated' : 'other-screen';
}

export function saveCalibration(cssPxPerMm: number) {
	if (!browser) return;
	const now = currentScreen();
	const data: StoredCalibration = {
		devicePxPerMm: cssPxPerMm * now.dpr,
		devicePixels: now.devicePixels,
		cssPixels: now.cssPixels
	};
	localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
	refresh();
}

export function clearCalibration() {
	if (!browser) return;
	localStorage.removeItem(STORAGE_KEY);
	refresh();
}

let listeners = 0;
let teardown: (() => void) | null = null;

/** Starts tracking zoom / screen changes. Returns a cleanup; safe to call from several components. */
export function watchScreenCalibration(): () => void {
	if (!browser) return () => {};
	listeners += 1;

	if (listeners === 1) {
		refresh();

		let dprQuery: MediaQueryList | null = null;
		const onDprChange = () => {
			refresh();
			bindDpr();
		};
		// A resolution media query fires once when devicePixelRatio leaves its current value.
		const bindDpr = () => {
			dprQuery?.removeEventListener('change', onDprChange);
			dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
			dprQuery.addEventListener('change', onDprChange);
		};
		bindDpr();

		const onStorage = (e: StorageEvent) => {
			if (e.key === STORAGE_KEY) refresh();
		};
		window.addEventListener('resize', refresh);
		window.addEventListener('storage', onStorage);
		window.visualViewport?.addEventListener('resize', refresh);

		teardown = () => {
			dprQuery?.removeEventListener('change', onDprChange);
			window.removeEventListener('resize', refresh);
			window.removeEventListener('storage', onStorage);
			window.visualViewport?.removeEventListener('resize', refresh);
		};
	}

	return () => {
		listeners -= 1;
		if (listeners === 0) {
			teardown?.();
			teardown = null;
		}
	};
}
