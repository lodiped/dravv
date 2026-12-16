<script lang="ts">
	import { onMount } from 'svelte';
	import { asset } from '$app/paths';
	import gsap from 'gsap';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import { accentOn, brandTones, parseHex, pickContrast, toHex } from '$lib/brands/palette';
	import type { BrandColor, BrandPattern } from '$lib/brands/types';

	gsap.registerPlugin(ScrollTrigger);

	let {
		patterns = [],
		accent,
		colors = [],
		tile = true
	}: {
		patterns?: BrandPattern[];
		accent: string;
		colors?: BrandColor[];
		tile?: boolean;
	} = $props();

	let isPt = $derived(lang.value !== 'en');
	let tones = $derived(brandTones(colors, accent));

	/** Pattern background: its own color, else the brand's lightest ("light") or darkest tone. */
	function patternBg(pattern: BrandPattern) {
		return (
			(pattern.backgroundColor && parseHex(pattern.backgroundColor)) ||
			(pattern.surface === 'light' ? tones.ink : tones.surface)
		);
	}
	let toggledIds = $state<Record<string, boolean>>({});
	let sectionEl = $state<HTMLElement | null>(null);

	function isTileable(pattern: BrandPattern): boolean {
		return pattern.tile ?? tile;
	}

	function surfaceStyle(pattern: BrandPattern): string {
		const bg = toHex(patternBg(pattern));
		const toggled = Boolean(toggledIds[pattern.id]);

		if (isTileable(pattern)) {
			const size = toggled ? '160px' : '260px';
			return `background-color: ${bg}; background-image: url('${asset(pattern.src)}'); background-repeat: repeat; background-size: ${size} auto;`;
		}

		const fit = toggled ? 'contain' : 'cover';
		return `background-color: ${bg}; background-image: url('${asset(pattern.src)}'); background-repeat: no-repeat; background-position: center; background-size: ${fit};`;
	}

	function hoverLabel(pattern: BrandPattern): string {
		const toggled = Boolean(toggledIds[pattern.id]);
		if (isTileable(pattern)) return toggled ? '100%' : 'ZOOM';
		return toggled ? 'FILL' : 'FIT';
	}

	function toggleView(id: string) {
		toggledIds[id] = !toggledIds[id];
	}

	onMount(() => {
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reducedMotion || !sectionEl || patterns.length === 0) return;

		const ctx = gsap.context(() => {
			const panels = Array.from(sectionEl.querySelectorAll<HTMLElement>('.pattern-panel'));
			const labels = Array.from(sectionEl.querySelectorAll<HTMLElement>('.pattern-label'));
			if (panels.length === 0) return;

			// Alternate panels entering from left (-100%) and right (+100%) to meet in the middle
			panels.forEach((panel, idx) => {
				const fromX = idx % 2 === 0 ? -100 : 100;
				gsap.set(panel, { xPercent: fromX });
			});
			gsap.set(labels, { opacity: 0, y: 14 });

			const tl = gsap.timeline({
				scrollTrigger: {
					trigger: sectionEl,
					start: 'top top',
					end: '+=190%',
					pin: true,
					scrub: 0.5,
				}
			});

			tl.to(panels, {
				xPercent: 0,
				duration: 1,
				ease: 'power2.inOut'
			})
				.to(
					labels,
					{
						opacity: 1,
						y: 0,
						duration: 0.45,
						ease: 'power2.out'
					},
					'-=0.15'
				)
				.to({}, { duration: 0.6 });
		}, sectionEl);

		return () => {
			ctx.revert();
		};
	});
</script>

{#if patterns.length > 0}
	<section
	data-ruler={isPt ? 'Padrões' : 'Patterns'}
		bind:this={sectionEl}
		class="relative flex h-dvh w-full flex-col overflow-hidden bg-transparent sm:flex-row"
	>
		{#each patterns as pattern (pattern.id)}
			{@const bgRgb = patternBg(pattern)}
			<div class="pattern-panel relative flex-1 overflow-hidden">
				<button
					type="button"
					onclick={() => toggleView(pattern.id)}
					onmouseenter={() => (cursorText.value = hoverLabel(pattern))}
					onmouseleave={() => (cursorText.value = 'DRAVV')}
					aria-label={isPt ? pattern.name.pt : pattern.name.en}
					style={surfaceStyle(pattern)}
					class="h-full w-full transition-[background-size] duration-500 ease-out lg:cursor-none"
				></button>

				<div
					class="pattern-label pointer-events-none absolute inset-x-0 bottom-0 flex items-baseline justify-between gap-4 p-6 sm:p-8"
				>
					<h3
						class="text-sm font-medium sm:text-base"
						style:color={toHex(pickContrast(bgRgb, tones.ink, tones.surface))}
					>
						{isPt ? pattern.name.pt : pattern.name.en}
					</h3>

					<a
						href={asset(pattern.src)}
						download
						onmouseenter={() => (cursorText.value = isPt ? 'BAIXAR' : 'DOWNLOAD')}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						style:color={toHex(accentOn(bgRgb, colors, accent))}
						class="pointer-events-auto text-[11px] font-medium tracking-wider uppercase transition hover:opacity-75 lg:cursor-none"
					>
						↓ PNG
					</a>
				</div>
			</div>
		{/each}
	</section>
{/if}
