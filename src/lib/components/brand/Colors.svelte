<script lang="ts">
	import { onMount } from 'svelte';
	import gsap from 'gsap';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import type { BrandColor } from '$lib/brands/types';

	gsap.registerPlugin(ScrollTrigger);

	let { colors }: { colors: BrandColor[] } = $props();

	let isPt = $derived(lang.value !== 'en');
	let copiedValue = $state<string | null>(null);
	let colorSectionEl: HTMLElement;

	function isLightHex(hex: string): boolean {
		const clean = hex.replace('#', '');
		if (clean.length !== 6) return false;
		const r = parseInt(clean.slice(0, 2), 16);
		const g = parseInt(clean.slice(2, 4), 16);
		const b = parseInt(clean.slice(4, 6), 16);
		const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
		return luminance > 0.6;
	}

	async function copyText(text: string) {
		try {
			await navigator.clipboard.writeText(text);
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

				// Initial state: off-screen right on desktop, off-screen bottom on mobile
				bars.forEach((bar, i) => {
					gsap.set(
						bar,
						isMobile
							? {
									position: 'absolute',
									left: 0,
									right: 0,
									top: '100%',
									width: '100%',
									height: `${100 / (i + 1)}%`,
									zIndex: i + 1
								}
							: {
									position: 'absolute',
									top: 0,
									bottom: 0,
									left: '100%',
									width: `${100 / (i + 1)}%`,
									height: '100%',
									zIndex: i + 1
								}
					);
				});
				gsap.set(texts, { opacity: 0, y: 16 });

				const colorTl = gsap.timeline({
					scrollTrigger: {
						trigger: colorSectionEl,
						start: 'top top',
						end: `+=${(count + 1) * 65}%`,
						pin: true,
						scrub: 0.5,
						anticipatePin: 1
					}
				});

				// Step by step: color 0 fills the screen, each next color enters from right (desktop) or bottom (mobile)
				for (let k = 0; k < count; k++) {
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
	bind:this={colorSectionEl}
	class="relative flex h-dvh w-full flex-col overflow-hidden bg-transparent sm:flex-row"
>
	{#each colors as color (color.value + color.role)}
		{@const light = isLightHex(color.value)}
		{@const isCopied =
			copiedValue === color.value || (color.pantone && copiedValue === color.pantone)}
		<div
			role="button"
			tabindex="0"
			onclick={() => copyText(color.value)}
			onkeydown={(e) => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					copyText(color.value);
				}
			}}
			onmouseenter={() => (cursorText.value = isPt ? 'COPIAR' : 'COPY')}
			onmouseleave={() => (cursorText.value = 'DRAVV')}
			style="background-color: {color.value};"
			class="color-stripe relative flex flex-1 flex-row items-center justify-between px-5 py-3 text-left sm:h-full sm:flex-col sm:items-stretch sm:justify-between sm:p-6 lg:cursor-none {light
				? 'text-black'
				: 'text-white'}"
		>
			<div class="color-stripe-text flex items-center gap-2 sm:items-start sm:justify-between">
				<span class="font-mono text-xs tracking-wider uppercase opacity-80 sm:text-sm">
					{color.value}
				</span>
				{#if isCopied}
					<span
						class="px-1.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase {light
							? 'bg-black text-white'
							: 'bg-white text-black'}"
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
						class="w-fit font-mono text-[10px] tracking-wider uppercase underline decoration-current/30 underline-offset-2 opacity-75 transition hover:opacity-100 sm:text-xs lg:cursor-none"
					>
						{color.pantone}
					</button>
				{/if}

				{#if color.rgb || color.cmyk}
					<dl class="flex flex-col gap-0.5 font-mono text-[10px] opacity-65 sm:text-xs">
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
