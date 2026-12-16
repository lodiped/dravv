<script lang="ts">
	import { onMount, type Component } from 'svelte';
	import gsap from 'gsap';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
	import {
		Balloon,
		BicepsFlexed,
		Bird,
		Brain,
		Crown,
		GuitarElectric,
		HandHeart,
		Heart,
		Paintbrush,
		Telescope,
		UserRoundGroup,
		WandSparkles
	} from '@lucide/svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import { JUNG_ARCHETYPES } from '$lib/brands/archetypes';
	import type { BrandArchetypeEntry, BrandColor } from '$lib/brands/types';
	import {
		brandTones,
		mix,
		parseBrandColors,
		parseHex,
		pickReadable,
		rgba,
		toHex
	} from '$lib/brands/palette';

	const ARCHETYPE_ICONS: Record<
		string,
		Component<{ size?: number; strokeWidth?: number; color?: string; class?: string }>
	> = {
		innocent: Bird,
		sage: Brain,
		hero: BicepsFlexed,
		magician: WandSparkles,
		jester: Balloon,
		lover: Heart,
		explorer: Telescope,
		everyman: UserRoundGroup,
		rebel: GuitarElectric,
		creator: Paintbrush,
		caregiver: HandHeart,
		ruler: Crown
	};

	gsap.registerPlugin(ScrollTrigger, MorphSVGPlugin);

	let {
		archetypes = [],
		accent,
		background,
		colors = []
	}: {
		archetypes: BrandArchetypeEntry[];
		accent: string;
		/** Page background (hex). Set it on light pages: text and cards flip to read on it. */
		background?: string;
		colors?: BrandColor[];
	} = $props();

	let isPt = $derived(lang.value !== 'en');

	// ── Donut geometry ────────────────────────────────────────────────────────

	const CX = 320;
	const CY = 280;
	const R_IN = 126;
	const R_OUT = 272;
	const R_MID = (R_IN + R_OUT) / 2;
	const GAP_DEG = 2.6;

	/** Builds an annular sector path and its label midpoint for any degree span. */
	function buildArcGeometry(startDeg: number, endDeg: number) {
		const a1 = (startDeg * Math.PI) / 180;
		const a2 = (endDeg * Math.PI) / 180;
		const mid = (a1 + a2) / 2;
		const largeArc = endDeg - startDeg > 180 ? 1 : 0;

		const ox1 = CX + R_OUT * Math.cos(a1);
		const oy1 = CY + R_OUT * Math.sin(a1);
		const ox2 = CX + R_OUT * Math.cos(a2);
		const oy2 = CY + R_OUT * Math.sin(a2);
		const ix2 = CX + R_IN * Math.cos(a2);
		const iy2 = CY + R_IN * Math.sin(a2);
		const ix1 = CX + R_IN * Math.cos(a1);
		const iy1 = CY + R_IN * Math.sin(a1);

		const d = [
			`M${ox1.toFixed(2)},${oy1.toFixed(2)}`,
			`A${R_OUT},${R_OUT} 0 ${largeArc} 1 ${ox2.toFixed(2)},${oy2.toFixed(2)}`,
			`L${ix2.toFixed(2)},${iy2.toFixed(2)}`,
			`A${R_IN},${R_IN} 0 ${largeArc} 0 ${ix1.toFixed(2)},${iy1.toFixed(2)}`,
			'Z'
		].join(' ');

		return {
			d,
			lx: CX + R_MID * Math.cos(mid),
			ly: CY + R_MID * Math.sin(mid)
		};
	}

	const STEP_DEG = 360 / JUNG_ARCHETYPES.length;

	const SLICES = JUNG_ARCHETYPES.map((item, idx) => ({
		...item,
		...buildArcGeometry(
			-90 + idx * STEP_DEG + GAP_DEG / 2,
			-90 + (idx + 1) * STEP_DEG - GAP_DEG / 2
		)
	}));

	type Slice = (typeof SLICES)[number] & { percentage?: number; backgroundColor?: string };

	// ── Active archetypes ─────────────────────────────────────────────────────

	let activeSlices = $derived(
		archetypes.flatMap((entry): Slice[] => {
			const { id, ...rest } = typeof entry === 'string' ? { id: entry } : entry;
			const slice = SLICES.find((s) => s.id === id);
			return slice ? [{ ...slice, ...rest }] : [];
		})
	);
	let activeIds = $derived(activeSlices.map((s) => s.id));
	let inactiveSlices = $derived(SLICES.filter((s) => !activeIds.includes(s.id)));
	let hasPercentages = $derived(
		activeSlices.length === 2 && activeSlices.every((s) => s.percentage != null)
	);

	// ── Palette (derived entirely from the brand's colors + accent) ───────────

	let tones = $derived(brandTones(colors, accent, background));
	let accentRgb = $derived(tones.accent);
	let surface = $derived(tones.surface);
	let ink = $derived(tones.ink);
	let muted = $derived(tones.muted);
	let brandRgbs = $derived(parseBrandColors(colors).map((c) => c.rgb));

	let palette = $derived({
		surface: toHex(surface),
		ink: toHex(ink),
		soft: toHex(mix(ink, surface, 0.35)),
		muted: toHex(muted),
		line: rgba(ink, 0.16),
		divider: rgba(ink, 0.1),
		shadow: rgba(surface, 0.9),
		/** Donut highlight (outline, active icons, %): the accent if it reads on the page, else another brand color. */
		mark: toHex(pickReadable(surface, [accentRgb, ...brandRgbs, ink], 3))
	});

	// ── Split panels ──────────────────────────────────────────────────────────

	/**
	 * The panel background comes from the brand JSON (`backgroundColor`). Only the foreground is
	 * picked here, by contrast: text is ink or surface (4.5:1), icon / number / percentage prefer
	 * the accent, then other brand colors, and fall back to the text color (3:1).
	 */
	function panelColors(item: Slice) {
		const bg = (item.backgroundColor && parseHex(item.backgroundColor)) || surface;
		const text = pickReadable(bg, [ink, surface], 4.5);
		const highlight = pickReadable(bg, [accentRgb, ...brandRgbs, text], 3);
		return {
			bg: toHex(bg),
			text: toHex(text),
			body: rgba(text, 0.8),
			highlight: toHex(highlight)
		};
	}

	/**
	 * The smaller card never gets less than 30% of the width (so the split looks at most 70/30),
	 * otherwise its text gets cramped. The donut and the % labels still show the real numbers.
	 */
	const MIN_PANEL_PCT = 30;

	function panelBasis(index: number): number {
		if (!hasPercentages) return 50;
		const pct = activeSlices[index]?.percentage ?? 50;
		return Math.max(MIN_PANEL_PCT, Math.min(100 - MIN_PANEL_PCT, pct));
	}

	function setCursor(item: Slice) {
		cursorText.value = (isPt ? item.pt : item.en).toUpperCase();
	}

	function resetCursor() {
		cursorText.value = 'DRAVV';
	}

	// ── Scroll choreography ───────────────────────────────────────────────────

	let sectionEl = $state<HTMLElement | null>(null);
	let svgEl = $state<SVGSVGElement | null>(null);
	let titleEl = $state<HTMLElement | null>(null);

	onMount(() => {
		const section = sectionEl;
		const svg = svgEl;
		const title = titleEl;
		if (!section || !svg || !title) return;

		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const mm = gsap.matchMedia();

		mm.add(
			{
				isDesktop: '(min-width: 640px)',
				isMobile: '(max-width: 639px)'
			},
			(context) => {
				const { isMobile } = context.conditions as { isMobile: boolean };

				const allGroups = Array.from(svg.querySelectorAll<SVGGElement>('.slice-group'));
				const inactiveGroups = allGroups.filter((g) => g.dataset.active !== 'true');
				const activeGroups = activeIds
					.map((id) => allGroups.find((g) => g.dataset.id === id))
					.filter((g): g is SVGGElement => Boolean(g));
				const splitPanels = Array.from(section.querySelectorAll<HTMLElement>('.split-panel'));
				const splitContents = Array.from(section.querySelectorAll<HTMLElement>('.split-content'));
				const pctLabels = Array.from(svg.querySelectorAll<SVGTextElement>('.slice-pct'));

				if (reducedMotion) {
					gsap.set([title, svg], { opacity: 0 });
					gsap.set(splitPanels, { opacity: 1 });
					gsap.set(splitContents, { opacity: 1, x: 0, y: 0 });
					return;
				}

				const proportionalArcs = hasPercentages
					? (() => {
							const p0 = Math.max(0, Math.min(100, activeSlices[0].percentage ?? 50));
							const splitDeg = -90 + (p0 / 100) * 360;
							return [
								buildArcGeometry(-90 + GAP_DEG / 2, splitDeg - GAP_DEG / 2),
								buildArcGeometry(splitDeg + GAP_DEG / 2, 270 - GAP_DEG / 2)
							];
						})()
					: null;

				gsap.set(svg, { scale: 1, opacity: 1, transformOrigin: 'center center' });
				gsap.set(allGroups, { opacity: 0, scale: 0.92, svgOrigin: `${CX} ${CY}` });
				gsap.set(title, { opacity: 0, y: 20, scale: 0.96 });
				gsap.set(pctLabels, { opacity: 0 });
				gsap.set(splitPanels, { opacity: 0, pointerEvents: 'none' });
				splitContents.forEach((el, i) => {
					gsap.set(el, {
						opacity: 0,
						x: isMobile ? 0 : i === 0 ? -24 : 24,
						y: isMobile ? (i === 0 ? -20 : 20) : 0
					});
				});

				const tl = gsap.timeline({
					scrollTrigger: {
						trigger: section,
						start: 'top top',
						end: hasPercentages ? '+=360%' : '+=290%',
						pin: true,
						scrub: 0.5,
					}
				});

				// 1. All 12 donut slices appear at half opacity
				tl.to(allGroups, {
					opacity: 0.45,
					scale: 1,
					duration: 0.7,
					stagger: { amount: 0.25, from: 'start' },
					ease: 'power2.out'
				});

				// 2. Announcement title appears over the donut, pauses briefly, then exits
				tl.to(title, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'power2.out' })
					.to({}, { duration: 0.45 })
					.to(title, { opacity: 0, y: -16, scale: 1.03, duration: 0.45, ease: 'power2.in' });

				// 3. Inactive slices fade out; with percentages, active slices morph into their proportional split
				tl.addLabel('focus');
				tl.to(inactiveGroups, { opacity: 0, scale: 0.9, duration: 0.7, ease: 'power2.inOut' }, 'focus');

				if (proportionalArcs) {
					activeGroups.forEach((g, i) => {
						const arc = proportionalArcs[i];
						if (!arc) return;
						const wedge = g.querySelector<SVGPathElement>('.slice-wedge');
						const label = g.querySelector<SVGGElement>('.slice-label');
						const lx = Number(g.dataset.lx ?? CX);
						const ly = Number(g.dataset.ly ?? CY);

						tl.to(g, { opacity: 1, duration: 0.55, ease: 'power2.out' }, 'focus');

						if (wedge) {
							tl.to(
								wedge,
								{
									morphSVG: { shape: arc.d, shapeIndex: 'auto' },
									stroke: palette.mark,
									strokeWidth: 1.5,
									duration: 0.9,
									ease: 'power3.inOut'
								},
								'focus+=0.1'
							);
						}

						if (label) {
							tl.to(
								label,
								{ x: arc.lx - lx, y: arc.ly - ly, duration: 0.85, ease: 'power3.inOut' },
								'focus+=0.1'
							);
						}
					});

					tl.to(pctLabels, { opacity: 1, duration: 0.35, ease: 'power2.out' }, 'focus+=0.55');
					tl.to({}, { duration: 0.45 });
					tl.addLabel('cards');
				} else {
					tl.addLabel('cards', 'focus');
					tl.to(activeGroups, { opacity: 1, duration: 0.45, ease: 'power2.out' }, 'cards');
				}

				// 4. Donut expands out as full-viewport proportional split panels reveal around the center seam
				tl.to(svg, { scale: 2.3, opacity: 0, duration: 0.85, ease: 'power3.inOut' }, 'cards');
				tl.to(
					splitPanels,
					{ opacity: 1, pointerEvents: 'auto', duration: 0.65, ease: 'power2.out' },
					'cards+=0.2'
				);
				tl.to(
					splitContents,
					{ opacity: 1, x: 0, y: 0, duration: 0.65, stagger: 0.08, ease: 'power3.out' },
					'cards+=0.35'
				);

				// 5. Hold on the full-screen split before releasing scroll
				tl.to({}, { duration: 0.7 });
			},
			section
		);

		return () => mm.revert();
	});
</script>

{#snippet sliceGroup(item: Slice, active: boolean)}
	{@const Icon = ARCHETYPE_ICONS[item.id]}
	{@const label = isPt ? item.pt : item.en}
	<g
		data-id={item.id}
		data-active={active}
		data-lx={item.lx}
		data-ly={item.ly}
		role={active ? 'img' : undefined}
		aria-label={active ? label : undefined}
		onmouseenter={active ? () => setCursor(item) : undefined}
		onmouseleave={active ? resetCursor : undefined}
		class="slice-group"
	>
		<path
			d={item.d}
			fill={palette.surface}
			stroke={palette.line}
			stroke-width="1"
			class="slice-wedge"
		/>
		<g class="slice-label pointer-events-none select-none">
			{#if Icon}
				<g transform="translate({item.lx - 8}, {item.ly - 22})">
					<Icon size={16} strokeWidth={1.6} color={active ? palette.mark : palette.soft} />
				</g>
			{/if}
			<text
				x={item.lx}
				y={item.ly + 2}
				text-anchor="middle"
				dominant-baseline="middle"
				fill={active ? palette.mark : palette.muted}
				font-size="8.5"
				letter-spacing="1.5"
			>
				{item.num}
			</text>
			<text
				x={item.lx}
				y={item.ly + 15}
				text-anchor="middle"
				dominant-baseline="middle"
				fill={palette.ink}
				font-size="10.5"
				font-weight="500"
			>
				{label}
			</text>
			{#if item.percentage != null}
				<text
					x={item.lx}
					y={item.ly + 29}
					text-anchor="middle"
					dominant-baseline="middle"
					fill={palette.mark}
					font-size="10"
					font-weight="700"
					class="slice-pct"
				>
					{item.percentage}%
				</text>
			{/if}
		</g>
	</g>
{/snippet}

<section
	data-ruler={isPt ? 'Arquétipos' : 'Archetypes'}
	data-ruler-target="end"
	bind:this={sectionEl}
	class="relative flex h-dvh w-full items-center justify-center overflow-hidden bg-transparent px-2 sm:px-10"
>
	<h2
		bind:this={titleEl}
		style:color={palette.ink}
		style:filter="drop-shadow(0 4px 24px {palette.shadow})"
		class="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-6 text-center text-3xl font-semibold tracking-tight sm:text-5xl md:text-6xl"
	>
		{isPt ? 'O Arquétipo da Sua Marca' : 'Your Brand Archetype'}
	</h2>

	<svg
		bind:this={svgEl}
		viewBox="0 0 640 560"
		class="h-auto max-h-[92dvh] w-full max-w-3xl overflow-visible sm:max-h-[88dvh]"
		aria-label={isPt ? 'Arquétipos da marca' : 'Brand archetypes'}
	>
		<g id="inactive-layer">
			{#each inactiveSlices as item (item.id)}
				{@render sliceGroup(item, false)}
			{/each}
		</g>

		<g id="active-layer">
			{#each activeSlices as item (item.id)}
				{@render sliceGroup(item, true)}
			{/each}
		</g>
	</svg>

	<div class="pointer-events-none absolute inset-0 z-10 flex h-full w-full flex-col sm:flex-row">
		{#each activeSlices as item, i (item.id)}
			{@const Icon = ARCHETYPE_ICONS[item.id]}
			{@const isFirst = i === 0}
			{@const c = panelColors(item)}
			<div
				role="region"
				aria-label={isPt ? item.pt : item.en}
				onmouseenter={() => setCursor(item)}
				onmouseleave={resetCursor}
				style:flex-basis="{panelBasis(i)}%"
				style:background-color={c.bg}
				style:border-color={palette.divider}
				class="split-panel flex min-h-0 min-w-0 flex-none flex-col overflow-hidden px-6 lg:cursor-none {isFirst
					? 'items-center justify-end border-b pb-5 text-center sm:items-end sm:justify-center sm:border-r sm:border-b-0 sm:pr-12 sm:pb-0 sm:pl-8 sm:text-right md:pr-16'
					: 'items-center justify-start pt-5 text-center sm:items-start sm:justify-center sm:pt-0 sm:pr-8 sm:pl-12 sm:text-left md:pl-16'}"
			>
				<div
					class="split-content flex max-w-md flex-col gap-2 sm:gap-4 {isFirst
						? 'items-center sm:items-end'
						: 'items-center sm:items-start'}"
				>
					<div
						class="flex items-center gap-3 sm:gap-4 {isFirst ? 'flex-row sm:flex-row-reverse' : 'flex-row'}"
						style:color={c.highlight}
					>
						{#if Icon}
							<div class="shrink-0">
								<Icon class="h-10 w-10 sm:h-12 sm:w-12" strokeWidth={1.5} />
							</div>
						{/if}

						<div class="flex flex-col">
							<span class="text-xs tracking-[0.2em] uppercase">{item.num}</span>
							{#if item.percentage != null}
								<span class="text-3xl leading-none font-bold tracking-tight sm:text-5xl">
									{item.percentage}%
								</span>
							{/if}
						</div>
					</div>

					<h3
						style:color={c.text}
						class="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl md:text-4xl"
					>
						{isPt ? item.pt : item.en}
					</h3>

					<p
						style:color={c.body}
						class="max-w-sm text-sm leading-relaxed sm:text-base"
					>
						{isPt ? item.summaryPt : item.summaryEn}
					</p>
				</div>
			</div>
		{/each}
	</div>
</section>
