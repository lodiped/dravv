<script lang="ts">
	import { sectionEntrance } from '$lib/sectionEntrance';
	import { onMount } from 'svelte';
	import { asset } from '$app/paths';
	import gsap from 'gsap';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import { lang } from '$lib/lang.svelte';
	import {
		STATUS_COLORS,
		brandTones,
		contrastRatio,
		parseHex,
		pickContrast,
		rgba,
		sectionTheme,
		toHex
	} from '$lib/brands/palette';
	import type { BrandColor, BrandMisuse } from '$lib/brands/types';

	gsap.registerPlugin(ScrollTrigger);

	let {
		items = [],
		accent,
		colors = [],
		background
	}: {
		items?: BrandMisuse[];
		accent: string;
		colors?: BrandColor[];
		/** Section background (hex). Optional: without it the section keeps the page background; with it, the items inside take this color too. */
		background?: string;
	} = $props();

	let isPt = $derived(lang.value !== 'en');
	let sectionEl = $state<HTMLElement | null>(null);

	// ── Palette ───────────────────────────────────────────────────────────────

	let tones = $derived(brandTones(colors, accent));
	let theme = $derived(sectionTheme(colors, accent, background));

	function cardColors(item: BrandMisuse) {
		const bg = (item.backgroundColor && parseHex(item.backgroundColor)) || theme.card;
		const fg = pickContrast(bg, tones.ink, tones.surface);
		// The red X is a fixed status color: when it doesn't read on this background, it gets a
		// disc in the card's text color behind it.
		const error = parseHex(STATUS_COLORS.error)!;
		return {
			bg: toHex(bg),
			fg: toHex(fg),
			soft: rgba(fg, 0.7),
			border: rgba(fg, theme.bg ? 0.22 : 0.14),
			badge: contrastRatio(bg, error) < 3 ? toHex(fg) : 'none'
		};
	}

	const text = (t: { pt: string; en: string }) => (isPt ? t.pt : t.en);

	// ── Entrance ──────────────────────────────────────────────────────────────

	onMount(() => {
		const section = sectionEl;
		if (!section || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		// Entrance reads as "rejected": each card drops in slightly crooked, then the red X is
		// stamped on it — the card takes the hit (shake + red border flash) and straightens up.
		const ctx = gsap.context(() => {
			const cards = gsap.utils.toArray<HTMLElement>('.misuse-card');

			cards.forEach((card, i) => {
				gsap.set(card, {
					opacity: 0,
					y: -36,
					rotate: i % 2 === 0 ? -4 : 3.5,
					scale: 1.04,
					transformOrigin: '50% 0%'
				});
			});
			gsap.set('.misuse-x', { opacity: 0, scale: 2.6, rotate: -18, transformOrigin: '50% 50%' });

			ScrollTrigger.batch(cards, {
				start: 'top 85%',
				once: true,
				onEnter: (batch) => {
					(batch as HTMLElement[]).forEach((card, i) => {
						const x = card.querySelector('.misuse-x');
						const restBorder = card.dataset.border ?? '';
						const tl = gsap.timeline({ delay: i * 0.18 });

						tl.to(card, { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'power3.out' });

						if (x) {
							tl.to(x, { opacity: 1, scale: 1, rotate: 0, duration: 0.22, ease: 'power4.in' }, '-=0.05');
						}

						// Impact: border flashes red, card shakes and straightens
						tl.addLabel('hit')
							.fromTo(
								card,
								{ borderColor: STATUS_COLORS.error },
								{ borderColor: restBorder, duration: 0.7, ease: 'power2.out' },
								'hit'
							)
							.to(card, { keyframes: { x: [-7, 6, -4, 2, 0] }, duration: 0.4, ease: 'power1.out' }, 'hit')
							.to(card, { rotate: 0, duration: 0.5, ease: 'back.out(2)' }, 'hit');
					});
				}
			});
		}, section);

		return () => ctx.revert();
	});
</script>

{#if items.length > 0}
	<div class="overflow-x-clip">
		<section
			use:sectionEntrance={'left'}
			bind:this={sectionEl}
			class="w-full py-28 md:py-40"
			style:background-color={theme.bg}
		>
			<div class="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 md:px-12">
			<div class="flex flex-col gap-2">
				<h2 class="text-2xl font-semibold tracking-tight sm:text-3xl" style:color={theme.fg}>
					{isPt ? 'Usos Incorretos' : 'Misuse'}
				</h2>
				<p class="max-w-prose text-sm leading-relaxed" style:color={theme.soft}>
					{isPt
						? 'Para manter a marca consistente, a logo nunca deve ser alterada. Estes são alguns exemplos do que não fazer.'
						: 'To keep the brand consistent, the logo must never be altered. These are some examples of what not to do.'}
				</p>
			</div>

			<div class="grid grid-cols-1 gap-6 sm:grid-cols-2">
				{#each items as item (item.id)}
					{@const c = cardColors(item)}
					<figure
						class="misuse-card flex flex-col border"
						data-border={c.border}
						style:background-color={c.bg}
						style:border-color={c.border}
					>
						<div class="relative flex aspect-[16/10] items-center justify-center p-10 sm:p-12">
							<img
								src={asset(item.src)}
								alt={text(item.label)}
								loading="lazy"
								class="max-h-full w-auto max-w-[75%] object-contain"
							/>

							<!-- "Don't" badge -->
							<svg
								viewBox="0 0 24 24"
								class="misuse-x absolute top-4 left-4 h-7 w-7"
								fill="none"
								stroke={STATUS_COLORS.error}
								stroke-width="2.5"
								stroke-linecap="round"
								aria-hidden="true"
							>
								<circle cx="12" cy="12" r="10.5" stroke-width="1.5" fill={c.badge} />
								<path d="M8 8l8 8M16 8l-8 8" />
							</svg>
						</div>

						<figcaption
							class="flex flex-col gap-1 border-t px-6 py-4"
							style:border-color={c.border}
						>
							<span class="text-sm font-semibold tracking-tight" style:color={c.fg}>
								{text(item.label)}
							</span>
							{#if item.description}
								<span class="text-xs leading-relaxed" style:color={c.soft}>
									{text(item.description)}
								</span>
							{/if}
						</figcaption>
					</figure>
				{/each}
			</div>
			</div>
		</section>
	</div>
{/if}
