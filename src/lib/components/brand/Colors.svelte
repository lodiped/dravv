<script lang="ts">
	import { onMount } from 'svelte';
	import gsap from 'gsap';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import type { BrandColor } from '$lib/brands/types';
	import { brandTones, parseHex, pickContrast, toHex } from '$lib/brands/palette';

	gsap.registerPlugin(ScrollTrigger);

	let { colors, accent }: { colors: BrandColor[]; accent: string } = $props();

	let tones = $derived(brandTones(colors, accent));
	/** Text on a stripe: the brand's lightest or darkest tone, whichever reads on it. */
	const fgOn = (hex: string) =>
		toHex(pickContrast(parseHex(hex) ?? tones.surface, tones.ink, tones.surface));

	let isPt = $derived(lang.value !== 'en');
	let copiedValue = $state<string | null>(null);
	let colorSectionEl: HTMLElement;
	let titleEl = $state<HTMLElement | null>(null);

	/** Title over the first color, readable on it. */
	let titleColor = $derived.by(() => {
		const first = colors[0] && parseHex(colors[0].value);
		if (!first) return null;
		return toHex(pickContrast(first, tones.ink, tones.surface));
	});

	/** `clip` is what lands on the clipboard; `text` keys the "copied" state. */
	async function copyText(text: string, clip = text) {
		try {
			await navigator.clipboard.writeText(clip);
			copiedValue = text;
			cursorText.value = isPt ? 'COPIADO!' : 'COPIED!';
			setTimeout(() => {
				if (copiedValue === text) copiedValue = null;
			}, 1400);
		} catch {
			// Clipboard unavailable in restricted contexts
		}
	}

	onMount(() => {
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reducedMotion || !colorSectionEl || colors.length === 0) return;

		const mm = gsap.matchMedia();

		mm.add(
			{
				isDesktop: '(min-width: 640px)',
				isMobile: '(max-width: 639px)'
			},
			(context) => {
				const { isMobile } = context.conditions as { isDesktop: boolean; isMobile: boolean };
				const bars = Array.from(colorSectionEl.querySelectorAll<HTMLElement>('.color-stripe'));
				const texts = Array.from(
					colorSectionEl.querySelectorAll<HTMLElement>('.color-stripe-text')
				);
				const count = bars.length;
				if (count === 0) return;

				// Initial state: the first color already fills the section (it scrolls in like a normal
				// section, with the title on it); the others wait off-screen right (desktop) or bottom
				// (mobile). Layers: first color < title < every other color, so they pass over the title.
				bars.forEach((bar, i) => {
					const first = i === 0;
					gsap.set(
						bar,
						isMobile
							? {
									position: 'absolute',
									left: 0,
									right: 0,
									top: first ? 0 : '100%',
									width: '100%',
									height: first ? '100%' : `${100 / (i + 1)}%`,
									zIndex: first ? 0 : i + 1
								}
							: {
									position: 'absolute',
									top: 0,
									bottom: 0,
									left: first ? 0 : '100%',
									width: first ? '100%' : `${100 / (i + 1)}%`,
									height: '100%',
									zIndex: first ? 0 : i + 1
								}
					);
				});
				gsap.set(texts, { opacity: 0, y: 16 });
				if (titleEl) gsap.set(titleEl, { autoAlpha: 1 });

				const colorTl = gsap.timeline({
					scrollTrigger: {
						trigger: colorSectionEl,
						start: 'top top',
						end: `+=${Math.max(2, count) * 65}%`,
						pin: true,
						// GSAP turns pin spacing off when the parent is flex (e.g. Astral); always reserve the scroll.
						pinSpacing: true,
						scrub: 0.5,
					}
				});

				// Step by step from the second color: each enters from the right (desktop) or bottom
				// (mobile) while the ones already in shrink to share the space, the first one included.
				for (let k = 1; k < count; k++) {
					const slicePct = 100 / (k + 1);
					const stepLabel = `color-${k}`;
					colorTl.addLabel(stepLabel);

					for (let i = 0; i <= k; i++) {
						colorTl.to(
							bars[i],
							isMobile
								? {
										top: `${i * slicePct}%`,
										height: `${slicePct}%`,
										duration: 1,
										ease: 'power2.inOut'
									}
								: {
										left: `${i * slicePct}%`,
										width: `${slicePct}%`,
										duration: 1,
										ease: 'power2.inOut'
									},
							stepLabel
						);
					}
				}

				// The title sits above the first color, so with few colors a piece of it would stay
				// visible on that slice: fade it out as the last color lands.
				if (titleEl) colorTl.to(titleEl, { autoAlpha: 0, duration: 0.4, ease: 'power1.out' }, '-=0.4');

				// Once all colors fill the screen, reveal all text information at the same time
				colorTl.to(texts, {
					opacity: 1,
					y: 0,
					duration: 0.5,
					ease: 'power2.out'
				});

				// Hold pinned with colors + text visible before releasing to scroll to the next section
				colorTl.to({}, { duration: 0.6 });
			},
			colorSectionEl
		);

		let refreshTimer: ReturnType<typeof setTimeout> | null = null;
		const ro = new ResizeObserver(() => {
			if (refreshTimer) clearTimeout(refreshTimer);
			refreshTimer = setTimeout(() => {
				requestAnimationFrame(() => {
					ScrollTrigger.sort();
					ScrollTrigger.refresh();
				});
			}, 120);
		});
		ro.observe(colorSectionEl);

		ScrollTrigger.sort();
		ScrollTrigger.refresh();

		return () => {
			if (refreshTimer) clearTimeout(refreshTimer);
			ro.disconnect();
			mm.revert();
		};
	});
</script>

<section
	data-ruler={isPt ? 'Cores' : 'Colors'}
	data-ruler-target="end"
	bind:this={colorSectionEl}
	class="relative flex h-dvh w-full flex-col overflow-hidden bg-transparent sm:flex-row"
>
	<!-- Section title on the first color; only shown when the scroll animation runs (GSAP reveals it). -->
	{#if colors.length > 0}
		<div
			bind:this={titleEl}
			class="pointer-events-none invisible absolute inset-0 z-[1] flex items-center justify-center px-6 text-center opacity-0"
			style:color={titleColor}
		>
			<h2 class="text-4xl font-semibold tracking-tight sm:text-6xl md:text-7xl">
				{isPt ? 'Paleta de Cores' : 'Color Palette'}
			</h2>
		</div>
	{/if}
	{#each colors as color (color.value + color.role)}
		{@const fg = fgOn(color.value)}
		{@const isCopied =
			copiedValue === color.value || (color.pantone && copiedValue === color.pantone)}
		<div
			role="button"
			tabindex="0"
			onclick={() => copyText(color.value, color.value.replace(/^#/, ''))}
			onkeydown={(e) => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					copyText(color.value, color.value.replace(/^#/, ''));
				}
			}}
			onmouseenter={() => (cursorText.value = isPt ? 'COPIAR' : 'COPY')}
			onmouseleave={() => (cursorText.value = 'DRAVV')}
			style="background-color: {color.value}; color: {fg};"
			class="color-stripe relative flex flex-1 flex-row items-center justify-between px-5 py-3 text-left sm:h-full sm:flex-col sm:items-stretch sm:justify-between sm:p-6 lg:cursor-none"
		>
			<div class="color-stripe-text flex items-center gap-2 sm:items-start sm:justify-between">
				<span class="text-xs tracking-wider uppercase opacity-80 sm:text-sm">
					{color.value}
				</span>
				{#if isCopied}
					<span
						class="px-1.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase"
						style:background-color={fg}
						style:color={color.value}
					>
						{isPt ? 'Copiado' : 'Copied'}
					</span>
				{/if}
			</div>

			<div class="color-stripe-text flex flex-col items-end gap-0.5 sm:items-start sm:gap-1.5">
				<h3 class="text-sm font-medium sm:text-lg">
					{isPt ? color.name.pt : color.name.en}
				</h3>

				{#if color.pantone}
					<button
						type="button"
						onclick={(e) => {
							e.stopPropagation();
							copyText(color.pantone!);
						}}
						onmouseenter={(e) => {
							e.stopPropagation();
							cursorText.value = 'PANTONE';
						}}
						onmouseleave={(e) => {
							e.stopPropagation();
							cursorText.value = isPt ? 'COPIAR' : 'COPY';
						}}
						class="w-fit text-[10px] tracking-wider uppercase underline decoration-current/30 underline-offset-2 opacity-75 transition hover:opacity-100 sm:text-xs lg:cursor-none"
					>
						{color.pantone}
					</button>
				{/if}

				{#if color.rgb || color.cmyk}
					<dl class="flex flex-col gap-0.5 text-[10px] opacity-65 sm:text-xs">
						{#if color.rgb}
							<div>
								<dt class="inline">RGB </dt>
								<dd class="inline">{color.rgb}</dd>
							</div>
						{/if}
						{#if color.cmyk}
							<div>
								<dt class="inline">CMYK </dt>
								<dd class="inline">{color.cmyk}</dd>
							</div>
						{/if}
					</dl>
				{/if}
			</div>
		</div>
	{/each}
</section>
