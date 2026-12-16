/**
 * Shared trigger for the section ruler (`SectionRuler.svelte`).
 *
 * The ruler shows up at the same moment the brand footer blurs in: both use `FOOTER_REVEAL` with
 * `animateOnScroll`, and the footer calls `revealSectionRuler` from `onEnter`. Once shown, the
 * ruler stays for the rest of the visit, so the reader can jump back to any section.
 *
 * Reaching the footer is also saved in localStorage, per page: on a later visit to the same brand
 * page the ruler is there from the start. localStorage (not a cookie) because only the browser
 * needs it: the site is static, and a cookie would be sent along with every request for nothing.
 */
export const FOOTER_REVEAL = { once: true, threshold: 0.75 } as const;

export const sectionRuler = $state({ revealed: false });

const storageKey = (path: string) => `dravv:ruler-seen:${path.replace(/\/$/, '') || '/'}`;

function readSeen(path: string): boolean {
	try {
		return localStorage.getItem(storageKey(path)) === '1';
	} catch {
		// Storage blocked (private mode, settings): behave like a first visit.
		return false;
	}
}

function saveSeen(path: string) {
	try {
		localStorage.setItem(storageKey(path), '1');
	} catch {
		// Storage blocked: the ruler still shows for this visit.
	}
}

export function revealSectionRuler() {
	sectionRuler.revealed = true;
	saveSeen(location.pathname);
}

/** On mount: show the ruler right away if this page's footer was reached on an earlier visit. */
export function restoreSectionRuler() {
	sectionRuler.revealed = readSeen(location.pathname);
}

export function resetSectionRuler() {
	sectionRuler.revealed = false;
}
