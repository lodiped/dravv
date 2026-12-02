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
	import type { BrandArchetypeEntry } from '$lib/brands/types';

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
		accent = '#10B981'
	}: {
		archetypes: BrandArchetypeEntry[];
		accent?: string;
	} = $props();

	let isPt = $derived(lang.value !== 'en');

	const CX = 320;
	const CY = 280;
	const R_IN = 115;
	const R_OUT = 245;
	const R_MID = (R_IN + R_OUT) / 2;
	const GAP_DEG = 2.6;

	// Target rectangular card bounds inside viewBox="0 0 640 560"
	const TARGET_CARDS_DESKTOP = [
		{ x: 48, y: 155, w: 252, h: 250, d: 'M48,155 H300 V405 H48 Z' },
		{ x: 340, y: 155, w: 252, h: 250, d: 'M340,155 H592 V405 H340 Z' }
	] as const;

	const TARGET_CARDS_MOBILE = [
		{ x: 70, y: 24, w: 500, h: 242, d: 'M70,24 H570 V266 H70 Z' },
		{ x: 70, y: 294, w: 500, h: 242, d: 'M70,294 H570 V536 H70 Z' }
	] as const;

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
	let isMobileView = $state(false);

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
	let targetCards = $derived(isMobileView ? TARGET_CARDS_MOBILE : TARGET_CARDS_DESKTOP);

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
				isMobileView = isMobile;
				const targets = isMobile ? TARGET_CARDS_MOBILE : TARGET_CARDS_DESKTOP;

				const allGroups = Array.from(svgEl.querySelectorAll<SVGGElement>('.slice-group'));
				const inactiveGroups = allGroups.filter((g) => g.dataset.active !== 'true');
				const activeGroups = activeIds
					.map((id) => allGroups.find((g) => g.dataset.id === id))
					.filter((g): g is SVGGElement => Boolean(g));
				const cardContents = Array.from(
					svgEl.querySelectorAll<SVGForeignObjectElement>('.card-content')
				);

				const hasPercentages =
					activeSlices.length === 2 && activeSlices.every((s) => s.percentage != null);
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
					gsap.set(inactiveGroups, { opacity: 0 });
					activeGroups.forEach((g, i) => {
						const target = targets[i];
						if (!target) return;
						const wedge = g.querySelector<SVGPathElement>('.slice-wedge');
						const label = g.querySelector<SVGGElement>('.slice-label');
						gsap.set(g, { opacity: 1 });
						if (wedge) {
							wedge.setAttribute('d', target.d);
							gsap.set(wedge, { stroke: accent, strokeWidth: 1.5 });
						}
						if (label) gsap.set(label, { opacity: 0 });
					});
					gsap.set(cardContents, { opacity: 1 });
					return;
				}

				gsap.set(allGroups, {
					opacity: 0,
					scale: 0.92,
					svgOrigin: `${CX} ${CY}`
				});
				gsap.set(titleEl, { opacity: 0, y: 20, scale: 0.96 });
				gsap.set(cardContents, { opacity: 0, y: 8 });
				gsap.set(pctLabels, { opacity: 0 });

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

				// 4. Active slices morph into rectangular cards
				activeGroups.forEach((g, i) => {
					const target = targets[i];
					if (!target) return;
					const wedge = g.querySelector<SVGPathElement>('.slice-wedge');
					const label = g.querySelector<SVGGElement>('.slice-label');
					const lx = Number(g.dataset.lx ?? CX);
					const ly = Number(g.dataset.ly ?? CY);

					if (!proportionalArcs) {
						tl.to(
							g,
							{
								opacity: 1,
								duration: 0.55,
								ease: 'power2.out'
							},
							'cards'
						);
					}

					if (wedge) {
						tl.to(
							wedge,
							{
								morphSVG: { shape: target.d, shapeIndex: 'auto' },
								stroke: accent,
								strokeWidth: 1.5,
								duration: 1.05,
								ease: 'power3.inOut'
							},
							proportionalArcs ? 'cards' : 'cards+=0.15'
						);
					}

					// Glide slice label toward the top area of its card and crossfade into the full card layout
					if (label) {
						tl.to(
							label,
							{
								x: target.x + target.w / 2 - lx,
								y: target.y + 42 - ly,
								opacity: 0,
								svgOrigin: `${lx} ${ly}`,
								duration: 0.7,
								ease: 'power2.inOut'
							},
							proportionalArcs ? 'cards' : 'cards+=0.15'
						);
					}
				});

				// Reveal top-aligned card header (number + title) and archetype summary inside morphed cards
				tl.to(
					cardContents,
					{
						opacity: 1,
						y: 0,
						duration: 0.55,
						ease: 'power2.out'
					},
					proportionalArcs ? 'cards+=0.55' : 'cards+=0.7'
				);

				// 5. Hold on the two cards before releasing scroll
				tl.to({}, { duration: 0.65 });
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
	class="relative flex h-dvh w-full items-center justify-center overflow-hidden bg-transparent px-4 sm:px-10"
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
		class="h-auto max-h-[88dvh] w-full max-w-3xl overflow-visible"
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

		<!-- Top-aligned card header + summary inside each morphed rectangular card -->
		<g id="card-content-layer" class="pointer-events-none">
			{#each activeSlices as item, i (item.id)}
				{@const card = targetCards[i]}
				{@const Icon = ARCHETYPE_ICONS[item.id]}
				{#if card}
					<foreignObject x={card.x} y={card.y} width={card.w} height={card.h} class="card-content">
						<div class="flex h-full w-full flex-col justify-between p-7 sm:p-6">
							<div class="flex items-start justify-between gap-3">
								<div class="flex flex-col gap-2">
									<span
										class="font-mono text-[18px] tracking-widest uppercase sm:text-[11px]"
										style="color: {accent};"
									>
										{item.num}{item.percentage != null ? ` · ${item.percentage}%` : ''}
									</span>
									<h3 class="text-[30px] leading-tight font-semibold tracking-tight text-white sm:text-[21px]">
										{isPt ? item.pt : item.en}
									</h3>
								</div>

								{#if Icon}
									<div class="shrink-0 pt-1" style="color: {accent};">
										<Icon class="h-9 w-9 sm:h-6 sm:w-6" strokeWidth={1.6} />
									</div>
								{/if}
							</div>

							<div class="flex flex-col gap-3">
								{#if item.percentage != null}
									{@const pct = Math.max(0, Math.min(100, item.percentage))}
									<div class="h-0.5 w-full bg-white/10">
										<div class="h-full" style="width: {pct}%; background-color: {accent};"></div>
									</div>
								{/if}

								<p class="text-[22px] leading-relaxed text-neutral-400 sm:text-[13px]">
									{isPt ? item.summaryPt : item.summaryEn}
								</p>
							</div>
						</div>
					</foreignObject>
				{/if}
			{/each}
		</g>
	</svg>
</section>
