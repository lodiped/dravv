<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { asset } from '$app/paths';
	import gsap from 'gsap';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import { lang } from '$lib/lang.svelte';
	import { accentOn, brandTones, parseHex, pickContrast, rgba, toHex } from '$lib/brands/palette';
	import type {
		BrandClearSpace,
		BrandColor,
		ClearSpaceElementUnit,
		ClearSpaceFraction,
		ClearSpaceUnit
	} from '$lib/brands/types';

	gsap.registerPlugin(ScrollTrigger);

	let {
		item,
		accent,
		colors = [],
		background
	}: {
		item: BrandClearSpace;
		accent: string;
		colors?: BrandColor[];
		/** The section's background; the diagram takes it unless the item sets its own. */
		background?: string;
	} = $props();

	let isPt = $derived(lang.value !== 'en');

	type Box = { x: number; y: number; w: number; h: number };
	type Side = 'top' | 'right' | 'bottom' | 'left';

	// ── Unit helpers ──────────────────────────────────────────────────────────

	function isElementUnit(unit: ClearSpaceUnit): unit is ClearSpaceElementUnit {
		return 'selector' in unit;
	}

	/** 0.25 | "1/4" | "25%" | "0.25" → 0.25 */
	function parseFraction(value: ClearSpaceFraction): number {
		if (typeof value === 'number') return value;
		const v = value.trim();
		if (v.endsWith('%')) return parseFloat(v) / 100;
		const [num, den] = v.split('/').map(Number);
		return den ? num / den : num;
	}

	function fractionLabel(value: ClearSpaceFraction): string {
		return typeof value === 'string' ? value.trim() : `${+(value * 100).toFixed(2)}%`;
	}

	/** Writes the fraction in terms of the measured dimension: "1/4" → "A/4", "3/4" → "3A/4", 0.15 → "0,15A". */
	function dimensionFormula(value: ClearSpaceFraction, letter: string): string {
		const raw = typeof value === 'string' ? value.trim() : '';
		const frac = raw.match(/^(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)$/);
		if (frac) return `${frac[1] === '1' ? '' : frac[1]}${letter}/${frac[2]}`;
		const n = parseFraction(value);
		if (!Number.isFinite(n)) return `${raw} ${letter}`;
		return `${n.toLocaleString(isPt ? 'pt-BR' : 'en-US', { maximumFractionDigits: 4 })}${letter}`;
	}

	function multiplierLabel(n: number): string {
		return n === 1 ? 'x' : `${n.toLocaleString(isPt ? 'pt-BR' : 'en-US')}x`;
	}

	let sides = $derived<Record<Side, number>>({
		top: item.sides?.top ?? 1,
		right: item.sides?.right ?? 1,
		bottom: item.sides?.bottom ?? 1,
		left: item.sides?.left ?? 1
	});

	let uniformSides = $derived(new Set(Object.values(sides)).size === 1);

	// ── Legend ────────────────────────────────────────────────────────────────

	let formula = $derived.by(() => {
		const unit = item.unit;
		if (isElementUnit(unit)) {
			const dim = unit.dimension === 'width' ? (isPt ? 'largura' : 'width') : isPt ? 'altura' : 'height';
			const factor = unit.multiplier && unit.multiplier !== 1 ? `${unit.multiplier} × ` : '';
			const label = isPt ? unit.label.pt : unit.label.en;
			return isPt ? `x = ${factor}${dim} do elemento “${label}”` : `x = ${factor}${dim} of the “${label}” element`;
		}
		const ofWidth = unit.of === 'width';
		const frac = fractionLabel(unit.value);
		if (isPt) return `x = ${frac} da ${ofWidth ? 'largura (L)' : 'altura (A)'} da marca`;
		return `x = ${frac} of the logo ${ofWidth ? 'width (W)' : 'height (H)'}`;
	});

	let sidesNote = $derived.by(() => {
		if (uniformSides) {
			const m = multiplierLabel(sides.top);
			return isPt ? `${m} em todos os lados` : `${m} on every side`;
		}
		const names: Record<Side, [string, string]> = {
			top: ['topo', 'top'],
			right: ['direita', 'right'],
			bottom: ['base', 'bottom'],
			left: ['esquerda', 'left']
		};
		return (Object.keys(names) as Side[])
			.map((s) => `${names[s][isPt ? 0 : 1]} ${multiplierLabel(sides[s])}`)
			.join(' · ');
	});

	let dimensionLetter = $derived(
		!isElementUnit(item.unit) && item.unit.of === 'width' ? (isPt ? 'L' : 'W') : isPt ? 'A' : 'H'
	);

	// ── Palette ───────────────────────────────────────────────────────────────

	let tones = $derived(brandTones(colors, accent));
	let bg = $derived(
		(item.backgroundColor && parseHex(item.backgroundColor)) ||
			(background && parseHex(background)) ||
			tones.surface
	);
	let fg = $derived(pickContrast(bg, tones.ink, tones.surface));
	/** Marks and labels: the accent when it reads on this background, else another brand color. */
	let mark = $derived(accentOn(bg, colors, accent));

	let palette = $derived({
		bg: toHex(bg),
		fg: toHex(fg),
		fgSoft: rgba(fg, 0.7),
		guide: rgba(fg, 0.28),
		border: rgba(fg, 0.12),
		accent: toHex(mark),
		zone: rgba(mark, 0.12),
		ghost: rgba(mark, 0.35)
	});

	// ── Logo loading + measuring ──────────────────────────────────────────────

	let logoMarkup = $state<string | null>(null);
	let logoViewBox = $state('0 0 100 100');
	let failed = $state(false);

	let metrics = $state<{
		logo: Box;
		unit: number;
		element: { box: Box; markup: string; matrix: string } | null;
	} | null>(null);

	let rootEl = $state<HTMLElement | null>(null);
	let measureGroup = $state<SVGGElement | null>(null);

	/** Inlines the SVG safely: resolves class fills into attributes and drops <style>, so several logos can share a page. */
	function prepareSvg(text: string) {
		const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
		const root = doc.querySelector('svg');
		if (!root) return null;

		const classFills: Record<string, string> = {};
		const styleText = Array.from(root.querySelectorAll('style'))
			.map((s) => s.textContent ?? '')
			.join('\n');
		for (const match of styleText.matchAll(/\.([\w-]+)\s*\{[^}]*?fill:\s*([^;}\s]+)/g)) {
			classFills[match[1]] = match[2];
		}
		for (const el of root.querySelectorAll('[class]')) {
			if (el.getAttribute('fill')) continue;
			const fill = Array.from(el.classList)
				.map((c) => classFills[c])
				.find(Boolean);
			if (fill) el.setAttribute('fill', fill);
		}
		root.querySelectorAll('style').forEach((s) => s.remove());

		return { inner: root.innerHTML, viewBox: root.getAttribute('viewBox') ?? '0 0 100 100' };
	}

	/** Bounding box of `el` in the coordinate space of `space`, following any nested transforms. */
	function boxIn(el: SVGGraphicsElement, space: SVGGraphicsElement) {
		const b = el.getBBox();
		const elCtm = el.getCTM();
		const spaceCtm = space.getCTM();
		if (!elCtm || !spaceCtm) return { box: { x: b.x, y: b.y, w: b.width, h: b.height }, matrix: '' };

		const m = spaceCtm.inverse().multiply(elCtm);
		const corners = [
			[b.x, b.y],
			[b.x + b.width, b.y],
			[b.x, b.y + b.height],
			[b.x + b.width, b.y + b.height]
		].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
		const xs = corners.map((c) => c[0]);
		const ys = corners.map((c) => c[1]);
		const x = Math.min(...xs);
		const y = Math.min(...ys);
		return {
			box: { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y },
			matrix: `matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`
		};
	}

	function measure(group: SVGGElement) {
		const lb = group.getBBox();
		const logo: Box = { x: lb.x, y: lb.y, w: lb.width, h: lb.height };
		const unit = item.unit;

		if (isElementUnit(unit)) {
			const el = group.querySelector<SVGGraphicsElement>(unit.selector);
			if (!el) {
				console.warn(`[ClearSpace] "${item.id}": selector "${unit.selector}" matched nothing`);
				return null;
			}
			const { box, matrix } = boxIn(el, group);
			const size = (unit.dimension === 'width' ? box.w : box.h) * (unit.multiplier ?? 1);
			return { logo, unit: size, element: { box, markup: el.outerHTML, matrix } };
		}

		const base = unit.of === 'width' ? logo.w : logo.h;
		return { logo, unit: base * parseFraction(unit.value), element: null };
	}

	// ── Diagram geometry (all in logo SVG units) ──────────────────────────────

	let geo = $derived.by(() => {
		if (!metrics) return null;
		const { logo, unit } = metrics;
		const m = {
			top: unit * sides.top,
			right: unit * sides.right,
			bottom: unit * sides.bottom,
			left: unit * sides.left
		};
		const zone: Box = {
			x: logo.x - m.left,
			y: logo.y - m.top,
			w: logo.w + m.left + m.right,
			h: logo.h + m.top + m.bottom
		};
		const size = Math.max(zone.w, zone.h);
		const pad = size * 0.11;
		const fs = size * 0.03;
		// Extra room for the offset "x" bracket and its label next to the reference ruler.
		const ratioUnit = isElementUnit(item.unit) ? null : item.unit;
		const isRatio = ratioUnit !== null;
		const ofWidth = ratioUnit?.of === 'width';
		const padLeft = isRatio && !ofWidth ? pad + fs * 5 : pad;
		const padTop = ofWidth ? pad + fs * 1.5 : pad;
		return {
			logo,
			unit,
			m,
			zone,
			pad,
			fs,
			tick: size * 0.012,
			dash: `${size * 0.008} ${size * 0.008}`,
			viewBox: `${zone.x - padLeft} ${zone.y - padTop} ${zone.w + padLeft + pad} ${zone.h + padTop + pad}`,
			zonePath:
				`M${zone.x},${zone.y}h${zone.w}v${zone.h}h${-zone.w}Z ` +
				`M${logo.x},${logo.y}h${logo.w}v${logo.h}h${-logo.w}Z`
		};
	});

	/** One marker per side: a dimension line across the margin, centered on that side of the logo. */
	let markers = $derived.by(() => {
		if (!geo) return [];
		const { logo, m } = geo;
		const cx = logo.x + logo.w / 2;
		const cy = logo.y + logo.h / 2;
		return [
			{ side: 'top' as Side, x1: cx, y1: logo.y - m.top, x2: cx, y2: logo.y, vertical: true },
			{ side: 'bottom' as Side, x1: cx, y1: logo.y + logo.h, x2: cx, y2: logo.y + logo.h + m.bottom, vertical: true },
			{ side: 'left' as Side, x1: logo.x - m.left, y1: cy, x2: logo.x, y2: cy, vertical: false },
			{ side: 'right' as Side, x1: logo.x + logo.w, y1: cy, x2: logo.x + logo.w + m.right, y2: cy, vertical: false }
		].filter((mk) => sides[mk.side] > 0);
	});

	/** Ghost copies of the measuring element, one unit long, placed in each margin. */
	function ghostTransform(mk: (typeof markers)[number]) {
		if (!metrics?.element || !geo) return '';
		if (!isElementUnit(item.unit)) return '';
		const { box, matrix } = metrics.element;
		const scale = item.unit.multiplier ?? 1;
		// The measured side must run across the margin: upright on top/bottom for height, rotated on left/right.
		const rotated = (item.unit.dimension !== 'width') !== mk.vertical;
		const footW = (rotated ? box.h : box.w) * scale;
		const footH = (rotated ? box.w : box.h) * scale;
		// Sit beside the dimension line (label is on the other side).
		const gap = geo.tick * 2;
		const tx = (mk.x1 + mk.x2) / 2 + (mk.vertical ? gap + footW / 2 : 0);
		const ty = (mk.y1 + mk.y2) / 2 + (mk.vertical ? 0 : gap + footH / 2);
		return `translate(${tx} ${ty}) rotate(${rotated ? 90 : 0}) scale(${scale}) translate(${-(box.x + box.w / 2)} ${-(box.y + box.h / 2)}) ${matrix}`;
	}

	onMount(() => {
		let cancelled = false;
		let ctx: gsap.Context | null = null;

		(async () => {
			try {
				const res = await fetch(asset(item.src));
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const prepared = prepareSvg(await res.text());
				if (!prepared || cancelled) throw new Error('Invalid SVG');

				logoViewBox = prepared.viewBox;
				logoMarkup = prepared.inner;
				await tick();

				const group = measureGroup;
				if (!group || cancelled) return;
				metrics = measure(group);
				if (!metrics) {
					failed = true;
					return;
				}
				await tick();

				const root = rootEl;
				if (!root || cancelled) return;
				if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

				// Entrance reads like a technical drawing being laid out: the frame opens from the
				// center, construction lines are drawn out from the middle, the logo settles, the
				// clear-space zone expands around it and each margin marker grows out of the logo edge.
				const marginOrigin: Record<Side, string> = {
					top: '50% 100%',
					bottom: '50% 0%',
					left: '100% 50%',
					right: '0% 50%'
				};

				ctx = gsap.context(() => {
					const tl = gsap.timeline({
						defaults: { ease: 'power3.out' },
						scrollTrigger: { trigger: root, start: 'top 80%', once: true }
					});
					tl.from(root, {
						clipPath: 'inset(50% 50% 50% 50%)',
						duration: 0.9,
						ease: 'power3.inOut',
						clearProps: 'clipPath'
					})

					// Construction lines are drawn out from their middle by animating their end points.
					// No scale transform here: these lines use `vector-effect: non-scaling-stroke`, and
					// Safari stops painting them after a scale of 0 (a non-invertible matrix).
					const drawFromCenter = (selector: string, axis: 'x' | 'y', at: string) => {
						gsap.utils.toArray<SVGLineElement>(selector).forEach((line, i) => {
							const a = Number(line.getAttribute(`${axis}1`));
							const b = Number(line.getAttribute(`${axis}2`));
							const mid = (a + b) / 2;
							tl.from(
								line,
								{ attr: { [`${axis}1`]: mid, [`${axis}2`]: mid }, duration: 0.7 },
								i === 0 ? at : '<0.08'
							);
						});
					};
					drawFromCenter('.cs-guide-h', 'x', '-=0.35');
					drawFromCenter('.cs-guide-v', 'y', '<0.1');

					tl.from('.cs-logo', { opacity: 0, scale: 0.9, transformOrigin: '50% 50%', duration: 0.6 }, '-=0.4')
						.from('.cs-zone', { opacity: 0, scale: 0.82, transformOrigin: '50% 50%', duration: 0.7, ease: 'expo.out' }, '-=0.2');

					gsap.utils.toArray<SVGGElement>('.cs-margin').forEach((g, i) => {
						const side = (g.dataset.side ?? 'top') as Side;
						tl.from(
							g,
							{
								opacity: 0,
								// Never exactly 0 (see the note above about Safari and non-scaling strokes)
								scale: 0.25,
								transformOrigin: marginOrigin[side],
								duration: 0.5,
								ease: 'back.out(1.6)'
							},
							i === 0 ? '-=0.3' : '<0.08'
						);
					});

					tl.from('.cs-marker:not(.cs-margin)', { opacity: 0, duration: 0.5, stagger: 0.08 }, '-=0.2');
				}, root);
			} catch (err) {
				console.warn(`[ClearSpace] "${item.id}": could not load ${item.src}`, err);
				failed = true;
			}
		})();

		return () => {
			cancelled = true;
			ctx?.revert();
		};
	});
</script>

<figure
	bind:this={rootEl}
	class="flex flex-col gap-5 overflow-hidden p-6 sm:p-10"
	style:background-color={palette.bg}
	style:border-color={palette.border}
	style:color={palette.fg}
>
	{#if failed}
		<p class="py-16 text-center text-xs" style:color={palette.fgSoft}>
			{isPt ? 'Não foi possível montar o diagrama.' : 'Could not build the diagram.'}
		</p>
	{:else if !geo}
		<!-- Off-screen measuring pass: the logo is rendered once so its real bounds can be read -->
		<svg viewBox={logoViewBox} class="h-auto w-full opacity-0" aria-hidden="true">
			<g bind:this={measureGroup}>
				{#if logoMarkup}{@html logoMarkup}{/if}
			</g>
		</svg>
	{:else}
		<svg
			viewBox={geo.viewBox}
			class="h-auto w-full overflow-visible"
			role="img"
			aria-label={`${isPt ? 'Área de respiro' : 'Clear space'}: ${formula}`}
		>
			<!-- Clear-space zone -->
			<path class="cs-zone" d={geo.zonePath} fill={palette.zone} fill-rule="evenodd" />
			<rect
				class="cs-zone"
				x={geo.zone.x}
				y={geo.zone.y}
				width={geo.zone.w}
				height={geo.zone.h}
				fill="none"
				stroke={palette.accent}
				stroke-dasharray={geo.dash}
				stroke-width="1"
				vector-effect="non-scaling-stroke"
			/>

			<!-- Logo edges extended across the zone -->
			{#each [geo.logo.y, geo.logo.y + geo.logo.h] as y (y)}
				<line class="cs-guide cs-guide-h" x1={geo.zone.x - geo.pad * 0.3} x2={geo.zone.x + geo.zone.w + geo.pad * 0.3} y1={y} y2={y} stroke={palette.guide} stroke-width="1" vector-effect="non-scaling-stroke" />
			{/each}
			{#each [geo.logo.x, geo.logo.x + geo.logo.w] as x (x)}
				<line class="cs-guide cs-guide-v" y1={geo.zone.y - geo.pad * 0.3} y2={geo.zone.y + geo.zone.h + geo.pad * 0.3} x1={x} x2={x} stroke={palette.guide} stroke-width="1" vector-effect="non-scaling-stroke" />
			{/each}

			<!-- Logo -->
			<g class="cs-logo">{@html logoMarkup}</g>

			{#if metrics?.element}
				<!-- Measuring element highlighted inside the logo -->
				{@const b = metrics.element.box}
				<rect
					class="cs-marker"
					x={b.x}
					y={b.y}
					width={b.w}
					height={b.h}
					fill="none"
					stroke={palette.accent}
					stroke-width="1.5"
					vector-effect="non-scaling-stroke"
				/>
			{:else}
				<!-- Reference dimension (H or W) the ratio is taken from -->
				{@const ofWidth = dimensionLetter === 'L' || dimensionLetter === 'W'}
				{@const dx = geo.zone.x - geo.pad * 0.55}
				{@const dy = geo.zone.y - geo.pad * 0.55}
				{@const xLabel = `x = ${isElementUnit(item.unit) ? '' : dimensionFormula(item.unit.value, dimensionLetter)}`}
				{@const yCut = geo.logo.y + geo.logo.h - geo.unit}
				{@const xCut = geo.logo.x + geo.logo.w - geo.unit}
				<!-- The "x" bracket sits on a parallel line just outside the full reference ruler -->
				{@const offset = geo.fs * 1.2}
				{@const dx2 = dx - offset}
				{@const dy2 = dy - offset}
				{@const logoBottom = geo.logo.y + geo.logo.h}
				{@const logoRight = geo.logo.x + geo.logo.w}
				<g class="cs-marker" stroke={palette.fgSoft} stroke-width="1" vector-effect="non-scaling-stroke">
					{#if ofWidth}
						<line x1={geo.logo.x} x2={geo.logo.x + geo.logo.w} y1={dy} y2={dy} vector-effect="non-scaling-stroke" />
						<line x1={geo.logo.x} x2={geo.logo.x} y1={dy - geo.tick} y2={dy + geo.tick} vector-effect="non-scaling-stroke" />
						<line x1={geo.logo.x + geo.logo.w} x2={geo.logo.x + geo.logo.w} y1={dy - geo.tick} y2={dy + geo.tick} vector-effect="non-scaling-stroke" />
					{:else}
						<line x1={dx} x2={dx} y1={geo.logo.y} y2={geo.logo.y + geo.logo.h} vector-effect="non-scaling-stroke" />
						<line x1={dx - geo.tick} x2={dx + geo.tick} y1={geo.logo.y} y2={geo.logo.y} vector-effect="non-scaling-stroke" />
						<line x1={dx - geo.tick} x2={dx + geo.tick} y1={geo.logo.y + geo.logo.h} y2={geo.logo.y + geo.logo.h} vector-effect="non-scaling-stroke" />
					{/if}
				</g>
				<!-- The "x" slice at the end of the ruler (bottom for height, right for width), labelled with its value -->
				<g class="cs-marker">
					<g stroke={palette.accent} stroke-width="2">
						{#if ofWidth}
							<line x1={xCut} x2={logoRight} y1={dy2} y2={dy2} vector-effect="non-scaling-stroke" />
							<line x1={xCut} x2={xCut} y1={dy2 - geo.tick} y2={dy} vector-effect="non-scaling-stroke" />
							<line x1={logoRight} x2={logoRight} y1={dy2 - geo.tick} y2={dy} vector-effect="non-scaling-stroke" />
						{:else}
							<line x1={dx2} x2={dx2} y1={yCut} y2={logoBottom} vector-effect="non-scaling-stroke" />
							<line x1={dx2 - geo.tick} x2={dx} y1={yCut} y2={yCut} vector-effect="non-scaling-stroke" />
							<line x1={dx2 - geo.tick} x2={dx} y1={logoBottom} y2={logoBottom} vector-effect="non-scaling-stroke" />
						{/if}
					</g>
					<text
						x={ofWidth ? xCut + geo.unit / 2 : dx2 - geo.tick * 2}
						y={ofWidth ? dy2 - geo.fs * 0.9 : yCut + geo.unit / 2}
						fill={palette.accent}
						font-size={geo.fs * 0.85}
						font-weight="700"
						text-anchor={ofWidth ? 'middle' : 'end'}
						dominant-baseline="middle"
					>
						{xLabel}
					</text>
				</g>
				<text
					class="cs-marker"
					x={ofWidth ? Math.min(geo.logo.x + geo.logo.w / 2, xCut - geo.fs * 2) : dx - geo.fs * 0.9}
					y={ofWidth ? dy - geo.fs * 0.9 : Math.min(geo.logo.y + geo.logo.h / 2, yCut - geo.fs)}
					fill={palette.fgSoft}
					font-size={geo.fs}
					text-anchor="middle"
					dominant-baseline="middle"
				>
					{dimensionLetter}
				</text>
			{/if}

			<!-- "x" markers in each margin -->
			{#each markers as mk (mk.side)}
				{@const len = mk.vertical ? mk.y2 - mk.y1 : mk.x2 - mk.x1}
				<g class="cs-marker cs-margin" data-side={mk.side}>
					<g stroke={palette.accent} stroke-width="1.25">
						<line x1={mk.x1} y1={mk.y1} x2={mk.x2} y2={mk.y2} vector-effect="non-scaling-stroke" />
						{#if mk.vertical}
							<line x1={mk.x1 - geo.tick} x2={mk.x1 + geo.tick} y1={mk.y1} y2={mk.y1} vector-effect="non-scaling-stroke" />
							<line x1={mk.x2 - geo.tick} x2={mk.x2 + geo.tick} y1={mk.y2} y2={mk.y2} vector-effect="non-scaling-stroke" />
						{:else}
							<line x1={mk.x1} x2={mk.x1} y1={mk.y1 - geo.tick} y2={mk.y1 + geo.tick} vector-effect="non-scaling-stroke" />
							<line x1={mk.x2} x2={mk.x2} y1={mk.y2 - geo.tick} y2={mk.y2 + geo.tick} vector-effect="non-scaling-stroke" />
						{/if}
					</g>
					<text
						x={mk.vertical ? mk.x1 - geo.fs * 0.9 : mk.x1 + len / 2}
						y={mk.vertical ? mk.y1 + len / 2 : mk.y1 - geo.fs * 0.9}
						fill={palette.accent}
						font-size={geo.fs}
						font-weight="700"
						text-anchor="middle"
						dominant-baseline="middle"
					>
						{multiplierLabel(sides[mk.side])}
					</text>
					{#if metrics?.element}
						<g class="cs-ghost" style:--ghost={palette.ghost} transform={ghostTransform(mk)}>
							{@html metrics.element.markup}
						</g>
					{/if}
				</g>
			{/each}
		</svg>
	{/if}

	<figcaption class="flex flex-col gap-1 text-xs tracking-wide">
		<span class="text-sm font-semibold tracking-tight" style:color={palette.fg}>
			{item.name ? (isPt ? item.name.pt : item.name.en) : formula}
		</span>
		<span style:color={palette.fgSoft}>
			{item.name ? `${formula} · ${sidesNote}` : sidesNote}
		</span>
		{#if item.description}
			<p class="mt-2 max-w-prose text-sm leading-relaxed tracking-normal" style:color={palette.fgSoft}>
				{isPt ? item.description.pt : item.description.en}
			</p>
		{/if}
	</figcaption>
</figure>

<style>
	.cs-ghost :global(*) {
		fill: var(--ghost) !important;
	}
</style>
