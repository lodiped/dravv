import ScrollTrigger from 'gsap/ScrollTrigger';

/**
 * Refreshes ScrollTrigger whenever the page height changes after load.
 *
 * ScrollTrigger measures start/end once (and on window resize). Content that grows later
 * (lazy images without reserved space, async blocks, fonts) shifts everything below it, so pins
 * further down start or end early: the section snaps into place mid-viewport on entry, or lets
 * go mid-animation on exit. Watching the body height and refreshing keeps those positions true.
 *
 * Call from `onMount` and return the cleanup.
 */
export function refreshScrollTriggersOnResize(target: HTMLElement = document.body): () => void {
	let lastHeight = target.offsetHeight;
	let timer: ReturnType<typeof setTimeout> | null = null;

	const ro = new ResizeObserver(() => {
		const height = target.offsetHeight;
		if (Math.abs(height - lastHeight) < 1) return;
		lastHeight = height;
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => {
			timer = null;
			requestAnimationFrame(() => {
				ScrollTrigger.sort();
				ScrollTrigger.refresh();
				lastHeight = target.offsetHeight;
			});
		}, 150);
	});
	ro.observe(target);

	return () => {
		if (timer) clearTimeout(timer);
		ro.disconnect();
	};
}
