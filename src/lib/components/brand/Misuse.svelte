<script lang="ts">
	import { sectionEntrance } from '$lib/sectionEntrance';
	import { onMount } from 'svelte';
	import { asset } from '$app/paths';
	import gsap from 'gsap';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import { lang } from '$lib/lang.svelte';
	import { Info } from '@lucide/svelte';
	import {
		STATUS_COLORS,
		accentOn,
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
		background,
		effectsSrc = '',
		effectsBackground
	}: {
		items?: BrandMisuse[];
		accent: string;
		colors?: BrandColor[];
		/** "Effects" example (glow, metal, bevel…). Defaults to `chatgpt.png` in the misuse folder. */
		effectsSrc?: string;
		/** Background behind the effects example (hex). Defaults to the brand's darkest tone. */
		effectsBackground?: string;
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

	// ── Effects example (misuse/chatgpt.png by convention) ────────────────────

	let effectsCandidate = $derived(
		effectsSrc || (items[0] ? items[0].src.replace(/[^/]+$/, 'chatgpt.png') : '')
	);
	/** Set once the image is confirmed to exist, so brands without one show nothing. */
	let effectsUrl = $state<string | null>(null);
	let effectsEl = $state<HTMLElement | null>(null);

	$effect(() => {
		const candidate = effectsCandidate;
		if (!candidate) return;
		let cancelled = false;
		fetch(asset(candidate), { method: 'HEAD' })
			.then((res) => {
				if (res.ok && !cancelled) effectsUrl = asset(candidate);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	});

	/** The effects image has a transparent background and glows: it sits on the brand's darkest tone. */
	let effects = $derived.by(() => {
		const bg = (effectsBackground && parseHex(effectsBackground)) || tones.surface;
		const fg = pickContrast(bg, tones.ink, tones.surface);
		const error = parseHex(STATUS_COLORS.error)!;
		return {
			bg: toHex(bg),
			border: rgba(fg, 0.14),
			badge: contrastRatio(bg, error) < 3 ? toHex(fg) : 'none',
			icon: toHex(accentOn(theme.card, colors, accent))
		};
	});

	// Mounts after the HEAD check, so its entrance lives here: same "stamp" as the cards.
	$effect(() => {
		const el = effectsEl;
		if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const ctx = gsap.context(() => {
			const frame = el.querySelector<HTMLElement>('.misuse-effects-frame');
			const x = el.querySelector<SVGElement>('.misuse-x');
			const caption = el.querySelector<HTMLElement>('figcaption');
			const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
			if (frame) {
				tl.from(frame, {
					opacity: 0,
					y: -36,
					rotate: -2,
					scale: 1.03,
					transformOrigin: '50% 0%',
					duration: 0.6,
					ease: 'power3.out'
				});
			}
			if (x) {
				tl.from(
					x,
					{ opacity: 0, scale: 2.6, rotate: -18, transformOrigin: '50% 50%', duration: 0.22, ease: 'power4.in' },
					'-=0.05'
				);
			}
			if (frame) {
				tl.addLabel('hit')
					.fromTo(
						frame,
						{ borderColor: STATUS_COLORS.error },
						{ borderColor: effects.border, duration: 0.7, ease: 'power2.out' },
						'hit'
					)
					.to(frame, { keyframes: { x: [-7, 6, -4, 2, 0] }, duration: 0.4, ease: 'power1.out' }, 'hit');
			}
			if (caption) tl.from(caption, { opacity: 0, x: 24, duration: 0.6, ease: 'power3.out' }, '-=0.4');
		}, el);
		return () => ctx.revert();
	});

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
	data-ruler={isPt ? 'Usos Incorretos' : 'Misuse'}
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

			{#if effectsUrl}
				<!-- Effects example (e.g. an AI-generated "upgrade"): what not to do, with a note -->
				<figure bind:this={effectsEl} class="flex flex-col gap-6">
					<div
						class="misuse-effects-frame relative flex items-center justify-center border px-8 py-14 sm:px-16 sm:py-20"
						style:background-color={effects.bg}
						style:border-color={effects.border}
					>
						<img
							src={effectsUrl}
							alt={isPt
								? 'Logo com brilhos, reflexos e efeito metálico'
								: 'Logo with glows, reflections and a metallic effect'}
							loading="lazy"
							class="block h-auto w-full max-w-3xl"
						/>
						<svg
							viewBox="0 0 24 24"
							class="misuse-x absolute top-4 left-4 h-7 w-7"
							fill="none"
							stroke={STATUS_COLORS.error}
							stroke-width="2.5"
							stroke-linecap="round"
							aria-hidden="true"
						>
							<circle cx="12" cy="12" r="10.5" stroke-width="1.5" fill={effects.badge} />
							<path d="M8 8l8 8M16 8l-8 8" />
						</svg>
					</div>
					<figcaption class="flex items-start gap-3">
						<Info
							class="mt-0.5 h-8 w-8 shrink-0 opacity-70"
							strokeWidth={2}
							color={effects.icon}
							aria-hidden="true"
						/>
						<span class="block w-full text-sm leading-relaxed" style:color={theme.soft}>
							{#if isPt}
								Não aplique efeitos na logo: brilhos, reflexos, texturas metálicas, chanfros, sombras
								ou degradês. Ferramentas de IA costumam "embelezar" a marca assim (este exemplo foi
								gerado no ChatGPT), mas o resultado deixa de ser a marca. A logo é sempre aplicada
								chapada, nas cores oficiais.
							{:else}
								Don't add effects to the logo: glows, reflections, metallic textures, bevels,
								shadows or gradients. AI tools often "dress up" a brand this way (this example was
								made with ChatGPT), but the result is no longer the brand. The logo is always applied
								flat, in the official colors.
							{/if}
						</span>
					</figcaption>
				</figure>
			{/if}
			</div>
		</section>
	</div>
{/if}
