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

	const ARCHETYPE_ICONS: Record<string, Component<{ size?: number; strokeWidth?: number; color?: string; class?: string }>> = {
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
		accent = '#10B981',
		colors = []
	}: {
		archetypes: BrandArchetypeEntry[];
		accent?: string;
		colors?: BrandColor[];
	} = $props();

	let isPt = $derived(lang.value !== 'en');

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

	function buildSliceGeometry(index: number) {
		const step = 360 / JUNG_ARCHETYPES.length;
		return buildArcGeometry(-90 + index * step + GAP_DEG / 2, -90 + (index + 1) * step - GAP_DEG / 2);
	}

	const SLICES = JUNG_ARCHETYPES.map((item, idx) => ({
		...item,
		...buildSliceGeometry(idx)
	}));

	let sectionEl: HTMLElement;
	let svgEl: SVGSVGElement;
	let titleEl: HTMLElement;

	let normalizedArchetypes = $derived(
		archetypes.map((entry) =>
			typeof entry === 'string' ? { id: entry, percentage: undefined } : entry
		)
	);
	let activeIds = $derived(normalizedArchetypes.map((a) => a.id));
	let activeSlices = $derived(
		normalizedArchetypes
			.map((entry) => {
				const slice = SLICES.find((s) => s.id === entry.id);
				return slice ? { ...slice, percentage: entry.percentage } : null;
			})
			.filter((s): s is (typeof SLICES)[number] & { percentage?: number } => Boolean(s))
	);
	let hasPercentages = $derived(
		activeSlices.length === 2 && activeSlices.every((s) => s.percentage != null)
	);

	function parseHex(hex: string): [number, number, number] | null {
		const clean = hex.trim().replace('#', '');
		if (clean.length !== 6) return null;
		const r = parseInt(clean.slice(0, 2), 16);
		const g = parseInt(clean.slice(2, 4), 16);
		const b = parseInt(clean.slice(4, 6), 16);
		return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : [r, g, b];
	}

	function isLightHex(hex: string): boolean {
		const rgb = parseHex(hex);
		if (!rgb) return false;
		return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255 > 0.58;
	}

	/** Picks the strongest non-neutral brand color (preferring primary, then accent). */
	let dominantBg = $derived.by(() => {
		const candidates = colors.filter((c) => {
			const rgb = parseHex(c.value);
			if (!rgb) return false;
			const chroma = Math.max(...rgb) - Math.min(...rgb);
			const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
			return chroma > 25 && lum > 0.04 && lum < 0.82;
		});
		const primary = candidates.find((c) => c.role === 'primary');
		if (primary) return primary.value;
		const accentMatch = candidates.find((c) => c.role === 'accent');
		return accentMatch?.value ?? candidates[0]?.value ?? accent;
	});

	let dominantIsLight = $derived(isLightHex(dominantBg));

	let dominantIndex = $derived.by(() => {
		if (!hasPercentages || activeSlices.length < 2) return 0;
		return (activeSlices[1]?.percentage ?? 0) > (activeSlices[0]?.percentage ?? 0) ? 1 : 0;
	});

	function panelBasis(index: number): number {
		if (!hasPercentages) return 50;
		const pct = activeSlices[index]?.percentage ?? 50;
		return Math.max(15, Math.min(85, pct));
	}

	onMount(() => {
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (!sectionEl || !svgEl) return;

		const mm = gsap.matchMedia();

		mm.add(
			{
				isDesktop: '(min-width: 640px)',
				isMobile: '(max-width: 639px)'
			},
			(context) => {
				const { isMobile } = context.conditions as { isDesktop: boolean; isMobile: boolean };

				const allGroups = Array.from(svgEl.querySelectorAll<SVGGElement>('.slice-group'));
				const inactiveGroups = allGroups.filter((g) => g.dataset.active !== 'true');
				const activeGroups = activeIds
					.map((id) => allGroups.find((g) => g.dataset.id === id))
					.filter((g): g is SVGGElement => Boolean(g));
				const splitPanels = Array.from(
					sectionEl.querySelectorAll<HTMLElement>('.split-panel')
				);
				const splitContents = Array.from(
					sectionEl.querySelectorAll<HTMLElement>('.split-content')
				);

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
				const pctLabels = Array.from(svgEl.querySelectorAll<SVGTextElement>('.slice-pct'));

				if (reducedMotion) {
					gsap.set(titleEl, { opacity: 0 });
					gsap.set(svgEl, { opacity: 0 });
					gsap.set(splitPanels, { opacity: 1 });
					gsap.set(splitContents, { opacity: 1, x: 0, y: 0 });
					return;
				}

				gsap.set(svgEl, {
					scale: 1,
					opacity: 1,
					transformOrigin: 'center center'
				});
				gsap.set(allGroups, {
					opacity: 0,
					scale: 0.92,
					svgOrigin: `${CX} ${CY}`
				});
				gsap.set(titleEl, { opacity: 0, y: 20, scale: 0.96 });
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
						trigger: sectionEl,
						start: 'top top',
						end: hasPercentages ? '+=360%' : '+=290%',
						pin: true,
						scrub: 0.5,
						anticipatePin: 1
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
				tl.to(titleEl, {
					opacity: 1,
					y: 0,
					scale: 1,
					duration: 0.5,
					ease: 'power2.out'
				})
					.to({}, { duration: 0.45 })
					.to(titleEl, {
						opacity: 0,
						y: -16,
						scale: 1.03,
						duration: 0.45,
						ease: 'power2.in'
					});

				// 3. Inactive slices fade out; if percentages exist, active slices first expand into their 100% donut split
				tl.addLabel('focus');

				tl.to(
					inactiveGroups,
					{
						opacity: 0,
						scale: 0.9,
						duration: 0.7,
						ease: 'power2.inOut'
					},
					'focus'
				);

				if (proportionalArcs) {
					activeGroups.forEach((g, i) => {
						const arc = proportionalArcs[i];
						if (!arc) return;
						const wedge = g.querySelector<SVGPathElement>('.slice-wedge');
						const label = g.querySelector<SVGGElement>('.slice-label');
						const lx = Number(g.dataset.lx ?? CX);
						const ly = Number(g.dataset.ly ?? CY);

						tl.to(
							g,
							{
								opacity: 1,
								duration: 0.55,
								ease: 'power2.out'
							},
							'focus'
						);

						if (wedge) {
							tl.to(
								wedge,
								{
									morphSVG: { shape: arc.d, shapeIndex: 'auto' },
									stroke: accent,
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
								{
									x: arc.lx - lx,
									y: arc.ly - ly,
									duration: 0.85,
									ease: 'power3.inOut'
								},
								'focus+=0.1'
							);
						}
					});

					if (pctLabels.length > 0) {
						tl.to(
							pctLabels,
							{
								opacity: 1,
								duration: 0.35,
								ease: 'power2.out'
							},
							'focus+=0.55'
						);
					}

					tl.to({}, { duration: 0.45 });
					tl.addLabel('cards');
				} else {
					tl.addLabel('cards', 'focus');
				}

				// 4. Donut expands out as full-viewport proportional split panels reveal around the center seam
				if (!proportionalArcs) {
					tl.to(
						activeGroups,
						{
							opacity: 1,
							duration: 0.45,
							ease: 'power2.out'
						},
						'cards'
					);
				}

				tl.to(
					svgEl,
					{
						scale: 2.3,
						opacity: 0,
						duration: 0.85,
						ease: 'power3.inOut'
					},
					'cards'
				);

				tl.to(
					splitPanels,
					{
						opacity: 1,
						pointerEvents: 'auto',
						duration: 0.65,
						ease: 'power2.out'
					},
					'cards+=0.2'
				);

				tl.to(
					splitContents,
					{
						opacity: 1,
						x: 0,
						y: 0,
						duration: 0.65,
						stagger: 0.08,
						ease: 'power3.out'
					},
					'cards+=0.35'
				);

				// 5. Hold on the full-screen split before releasing scroll
				tl.to({}, { duration: 0.7 });
			},
			sectionEl
		);

		return () => {
			mm.revert();
		};
	});
</script>

<section
	bind:this={sectionEl}
	class="relative flex h-dvh w-full items-center justify-center overflow-hidden bg-transparent px-2 sm:px-10"
>
	<h2
		bind:this={titleEl}
		class="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-6 text-center text-3xl font-semibold tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)] sm:text-5xl md:text-6xl"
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
			{#each SLICES.filter((s) => activeIds.indexOf(s.id) === -1) as item (item.id)}
				{@const Icon = ARCHETYPE_ICONS[item.id]}
				<g
					data-id={item.id}
					data-active="false"
					data-lx={item.lx}
					data-ly={item.ly}
					class="slice-group"
				>
					<path
						d={item.d}
						fill="#0a0a0a"
						stroke="rgba(255,255,255,0.16)"
						stroke-width="1"
						class="slice-wedge"
					/>
					<g class="slice-label pointer-events-none select-none">
						{#if Icon}
							<g transform="translate({item.lx - 8}, {item.ly - 22})">
								<Icon size={16} strokeWidth={1.6} color="#a3a3a3" />
							</g>
						{/if}
						<text
							x={item.lx}
							y={item.ly + 2}
							text-anchor="middle"
							dominant-baseline="middle"
							fill="#737373"
							font-size="8.5"
							font-family="monospace"
							letter-spacing="1.5"
						>
							{item.num}
						</text>
						<text
							x={item.lx}
							y={item.ly + 15}
							text-anchor="middle"
							dominant-baseline="middle"
							fill="#ffffff"
							font-size="10.5"
							font-weight="500"
						>
							{isPt ? item.pt : item.en}
						</text>
						{#if item.percentage != null}
							<text
								x={item.lx}
								y={item.ly + 29}
								text-anchor="middle"
								dominant-baseline="middle"
								fill={accent}
								font-size="10"
								font-family="monospace"
								font-weight="700"
								class="slice-pct"
							>
								{item.percentage}%
							</text>
						{/if}
					</g>
				</g>
			{/each}
		</g>

		<g id="active-layer">
			{#each activeSlices as item (item.id)}
				{@const Icon = ARCHETYPE_ICONS[item.id]}
				<g
					data-id={item.id}
					data-active="true"
					data-lx={item.lx}
					data-ly={item.ly}
					role="img"
					onmouseenter={() => (cursorText.value = (isPt ? item.pt : item.en).toUpperCase())}
					onmouseleave={() => (cursorText.value = 'DRAVV')}
					class="slice-group"
				>
					<path
						d={item.d}
						fill="#0a0a0a"
						stroke="rgba(255,255,255,0.16)"
						stroke-width="1"
						class="slice-wedge"
					/>
					<g class="slice-label pointer-events-none select-none">
						{#if Icon}
							<g transform="translate({item.lx - 8}, {item.ly - 22})">
								<Icon size={16} strokeWidth={1.6} color={accent} />
							</g>
						{/if}
						<text
							x={item.lx}
							y={item.ly + 2}
							text-anchor="middle"
							dominant-baseline="middle"
							fill={accent}
							font-size="8.5"
							font-family="monospace"
							letter-spacing="1.5"
						>
							{item.num}
						</text>
						<text
							x={item.lx}
							y={item.ly + 15}
							text-anchor="middle"
							dominant-baseline="middle"
							fill="#ffffff"
							font-size="10.5"
							font-weight="500"
						>
							{isPt ? item.pt : item.en}
						</text>
						{#if item.percentage != null}
							<text
								x={item.lx}
								y={item.ly + 29}
								text-anchor="middle"
								dominant-baseline="middle"
								fill={accent}
								font-size="10"
								font-family="monospace"
								font-weight="700"
								class="slice-pct"
							>
								{item.percentage}%
							</text>
						{/if}
					</g>
				</g>
			{/each}
		</g>

		<!-- Full-viewport proportional split panels anchored to the center seam -->
	</svg>

	<div class="pointer-events-none absolute inset-0 z-10 flex h-full w-full flex-col sm:flex-row">
		{#each activeSlices as item, i (item.id)}
			{@const Icon = ARCHETYPE_ICONS[item.id]}
			{@const basis = panelBasis(i)}
			{@const isFirst = i === 0}
			{@const isDominant = i === dominantIndex}
			{@const fgAccent = isDominant ? (dominantIsLight ? '#111111' : '#ffffff') : accent}
			<div
				role="region"
				aria-label={isPt ? item.pt : item.en}
				onmouseenter={() => (cursorText.value = (isPt ? item.pt : item.en).toUpperCase())}
				onmouseleave={() => (cursorText.value = 'DRAVV')}
				style="flex-basis: {basis}%; {isDominant ? `background-color: ${dominantBg};` : ''}"
				class="split-panel flex min-h-0 min-w-0 flex-none flex-col overflow-hidden px-6 lg:cursor-none {isDominant
					? ''
					: 'bg-[#0f0f0f]'} {isFirst
					? 'items-center justify-end border-b border-white/10 pb-5 text-center sm:items-end sm:justify-center sm:border-r sm:border-b-0 sm:pr-12 sm:pb-0 sm:pl-8 sm:text-right md:pr-16'
					: 'items-center justify-start pt-5 text-center sm:items-start sm:justify-center sm:pt-0 sm:pr-8 sm:pl-12 sm:text-left md:pl-16'}"
			>
				<div
					class="split-content flex max-w-md flex-col gap-2 sm:gap-4 {isFirst
						? 'items-center sm:items-end'
						: 'items-center sm:items-start'}"
				>
					<div
						class="flex items-center gap-3 sm:gap-4 {isFirst
							? 'flex-row sm:flex-row-reverse'
							: 'flex-row'}"
					>
						{#if Icon}
							<div class="shrink-0" style="color: {fgAccent};">
								<Icon class="h-10 w-10 sm:h-12 sm:w-12" strokeWidth={1.5} />
							</div>
						{/if}

						<div class="flex flex-col">
							<span
								class="font-mono text-xs tracking-[0.2em] uppercase"
								style="color: {fgAccent};"
							>
								{item.num}
							</span>
							{#if item.percentage != null}
								<span
									class="font-mono text-3xl leading-none font-bold tracking-tight sm:text-5xl"
									style="color: {fgAccent};"
								>
									{item.percentage}%
								</span>
							{/if}
						</div>
					</div>

					<h3
						class="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl md:text-4xl {isDominant
							? dominantIsLight
								? 'text-black'
								: 'text-white'
							: 'text-white'}"
					>
						{isPt ? item.pt : item.en}
					</h3>

					<p
						class="max-w-sm text-sm leading-relaxed sm:text-base {isDominant
							? dominantIsLight
								? 'text-black/75'
								: 'text-white/80'
							: 'text-neutral-400'}"
					>
						{isPt ? item.summaryPt : item.summaryEn}
					</p>
				</div>
			</div>
		{/each}
	</div>
</section>
