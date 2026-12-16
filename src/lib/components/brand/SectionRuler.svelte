<script lang="ts">
	import { onMount } from 'svelte';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import { INVERT_INK } from '$lib/brands/palette';
	import { resetSectionRuler, restoreSectionRuler, sectionRuler } from '$lib/sectionRuler.svelte';

	/**
	 * Fixed ruler on the left edge: one line per section marked with `data-ruler="<label>"`.
	 * Hovering the ruler expands the lines into the section names; clicking one scrolls there.
	 * It appears together with the footer's blur-in, or on load if that page's footer was reached on
	 * an earlier visit (see `$lib/sectionRuler.svelte.ts`).
	 *
	 * No background: lines and labels are painted in `INVERT_INK` with `mix-blend-mode: difference`,
	 * so they invert against whatever is behind them and read on any section.
	 */

	type Mark = { label: string; el: HTMLElement };

	let isPt = $derived(lang.value !== 'en');

	let marks = $state<Mark[]>([]);
	let activeIndex = $state(-1);
	let open = $state(false);
	let hovered = $state(-1);

	/** Pinned sections live inside a GSAP pin-spacer: scroll to the spacer, where the pin starts. */
	function anchorOf(el: HTMLElement): HTMLElement {
		return el.closest<HTMLElement>('.pin-spacer') ?? el;
	}

	function collect() {
		marks = Array.from(document.querySelectorAll<HTMLElement>('[data-ruler]'))
			.map((el) => ({ label: el.dataset.ruler ?? '', el }))
			.filter((m) => m.label);
	}

	function updateActive() {
		const line = window.innerHeight * 0.4;
		let current = -1;
		marks.forEach((m, i) => {
			if (anchorOf(m.el).getBoundingClientRect().top <= line) current = i;
		});
		activeIndex = current;
	}

	/**
	 * Where a click lands. By default the start of the section (for a pin, where it starts).
	 * `data-ruler-target="end"` lands where the pinned animation ends instead, so the reader goes
	 * straight to the finished state (all the colors, the two archetype cards).
	 */
	function targetTop(el: HTMLElement): number {
		const anchor = anchorOf(el);
		const start = anchor.getBoundingClientRect().top + window.scrollY;
		if (el.dataset.rulerTarget !== 'end') return start;

		// Only the trigger that pins this section: others on it (entrances, fades) end elsewhere.
		const pin = ScrollTrigger.getAll().find((st) => st.pin === el);
		if (pin) return pin.end;
		// No ScrollTrigger found: the end of the pin spacer, minus one screen.
		return Math.max(start, start + anchor.offsetHeight - window.innerHeight);
	}

	function goTo(mark: Mark) {
		const top = targetTop(mark.el);
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
	}

	function enterMark(i: number) {
		hovered = i;
		cursorText.value = marks[i].label.toUpperCase();
	}

	function leaveRuler() {
		open = false;
		hovered = -1;
		cursorText.value = 'DRAVV';
	}

	onMount(() => {
		restoreSectionRuler();

		let frame = 0;
		const schedule = () => {
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				collect();
				updateActive();
			});
		};

		// Sections render in stages (async blocks, language switch): watch for new or renamed marks.
		const observer = new MutationObserver(schedule);
		observer.observe(document.body, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: ['data-ruler']
		});

		const onScroll = () => {
			if (!frame) frame = requestAnimationFrame(() => ((frame = 0), updateActive()));
		};
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll);
		schedule();

		return () => {
			observer.disconnect();
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
			if (frame) cancelAnimationFrame(frame);
			resetSectionRuler();
		};
	});
</script>

{#if marks.length > 1}
	<!-- The blend mode sits on the <nav> itself: on a child it would only blend inside the nav's
	     own layer (the reveal uses opacity/filter, which isolates its children). -->
	<nav
		aria-label={isPt ? 'Seções da página' : 'Page sections'}
		aria-hidden={!sectionRuler.revealed}
		inert={!sectionRuler.revealed}
		onmouseenter={() => (open = true)}
		onmouseleave={leaveRuler}
		onfocusin={() => (open = true)}
		onfocusout={(e) => {
			if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) leaveRuler();
		}}
		style:color={INVERT_INK}
		class="fixed top-1/2 left-4 z-40 hidden -translate-y-1/2 flex-col py-3 pr-4 mix-blend-difference transition-all duration-1500 ease-out md:flex lg:left-6
			{sectionRuler.revealed ? 'scale-100 opacity-100 blur-none' : 'pointer-events-none scale-95 opacity-0 blur-md'}"
	>
		{#each marks as mark, i (mark.el)}
			{@const active = i === activeIndex}
			{@const lit = active || i === hovered}
			<button
				type="button"
				onclick={() => goTo(mark)}
				onmouseenter={() => enterMark(i)}
				onmouseleave={() => (hovered = -1)}
				aria-current={active ? 'true' : undefined}
				class="flex h-6 items-center gap-3 text-left transition-opacity duration-300 lg:cursor-none {lit
					? 'opacity-100'
					: 'opacity-80'}"
			>
				<span
					aria-hidden="true"
					style:background-color={INVERT_INK}
					class="block shrink-0 transition-all duration-300 ease-out {active
						? 'h-0.5 w-9'
						: lit
							? 'h-px w-7'
							: 'h-px w-4'}"
				></span>
				<span
					style:transition-delay={open ? `${i * 30}ms` : '0ms'}
					class="overflow-hidden text-[11px] tracking-[0.18em] whitespace-nowrap uppercase transition-all duration-300 ease-out {active
						? 'font-semibold'
						: 'font-medium'} {open ? 'max-w-64 opacity-100' : 'max-w-0 opacity-0'}"
				>
					{mark.label}
				</span>
			</button>
		{/each}
	</nav>
{/if}
