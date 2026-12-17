<script lang="ts">
	import SafariToolbarTint from '$lib/components/SafariToolbarTint.svelte';
	import { onMount } from 'svelte';
	import { asset } from '$app/paths';
	import gsap from 'gsap';
	import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import Colors from '$lib/components/brand/Colors.svelte';
	import Typography from '$lib/components/brand/Typography.svelte';
	import BrandFooter from '$lib/components/brand/BrandFooter.svelte';
	import SectionRuler from '$lib/components/brand/SectionRuler.svelte';
	import SeoMeta from '$lib/components/SeoMeta.svelte';
	import { animateOnScroll } from '$lib/animate.svelte';
	import { refreshScrollTriggersOnResize } from '$lib/scrollRefresh';
	import { cursorText } from '$lib/cursor.svelte';
	import { checkLang, lang } from '$lib/lang.svelte';
	import brand from '$lib/brands/astral.json';
	import dravvLogoRaw from '$lib/assets/dravvlogo.svg?raw';

	gsap.registerPlugin(MorphSVGPlugin, ScrollTrigger);

	let isPt = $derived(lang.value !== 'en');

	let mainEl = $state<HTMLElement | null>(null);
	let stageEl = $state<HTMLElement | null>(null);
	let svgEl = $state<SVGSVGElement | null>(null);

	const ASTRAL_VIEWBOX = { width: 233.39, height: 298.73 };
	/** Page background after the morph: the brand's dark color (Obsidiana Ilha). */
	const ASTRAL_DARK_BG = brand.colors.find((c) => c.role === 'primary')?.value ?? '#0D0C0A';
	/** Default fill for logo paths without one: the brand's light color (Areia Marfim). */
	const ASTRAL_LIGHT = brand.colors.find((c) => c.role === 'secondary')?.value ?? '#CFC9BB';

	const bodyFont = brand.typography[0]?.fontFamily;

	type ExtractedPath = { d: string; fill: string };

	/** Parses an SVG string into normalized path definitions, gradients, and viewBox bounds. */
	function extractPaths(svgMarkup: string, defaultFill: string) {
		const doc = new DOMParser().parseFromString(svgMarkup, 'image/svg+xml');
		const rootSvg = doc.querySelector('svg');
		if (!rootSvg) {
			return {
				paths: [] as ExtractedPath[],
				gradients: [] as Element[],
				width: 100,
				height: 100
			};
		}

		const vb = (rootSvg.getAttribute('viewBox') ?? '0 0 100 100')
			.trim()
			.split(/[\s,]+/)
			.map(Number);
		const width = vb[2] || 100;
		const height = vb[3] || 100;

		const classFills: Record<string, string> = {};
		const styleText = Array.from(rootSvg.querySelectorAll('style'))
			.map((s) => s.textContent ?? '')
			.join('\n');
		for (const match of styleText.matchAll(/\.([\w-]+)\s*\{[^}]*?fill:\s*([^;}\s]+)/g)) {
			classFills[match[1]] = match[2];
		}

		const gradients = Array.from(rootSvg.querySelectorAll('linearGradient, radialGradient')).map(
			(g) => g.cloneNode(true) as Element
		);

		const tempHost = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		tempHost.style.position = 'absolute';
		tempHost.style.width = '0';
		tempHost.style.height = '0';
		tempHost.style.opacity = '0';
		tempHost.setAttribute('aria-hidden', 'true');
		tempHost.innerHTML = rootSvg.innerHTML;
		document.body.appendChild(tempHost);

		MorphSVGPlugin.convertToPath(
			tempHost.querySelectorAll('rect, circle, ellipse, polygon, polyline')
		);

		const paths: ExtractedPath[] = Array.from(tempHost.querySelectorAll('path')).map((p) => {
			let fill = p.getAttribute('fill') || '';
			if (!fill) {
				for (const cls of p.classList) {
					if (classFills[cls]) {
						fill = classFills[cls];
						break;
					}
				}
			}
			return {
				d: p.getAttribute('d') ?? '',
				fill: fill || defaultFill
			};
		});

		tempHost.remove();
		return { paths, gradients, width, height };
	}

	onMount(() => {
		checkLang();
		cursorText.value = 'DRAVV';
		const stopScrollRefresh = refreshScrollTriggersOnResize();

		const main = mainEl;
		const stage = stageEl;
		const svg = svgEl;
		if (!main || !stage || !svg) return;

		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let morphCtx: gsap.Context | null = null;
		let cancelled = false;

		(async () => {
			const res = await fetch(asset(brand.logos[0]?.src ?? '/brand/astral/logo.svg'));
			if (!res.ok || cancelled) return;
			const astralSvgText = await res.text();
			if (cancelled) return;

			const dravvData = extractPaths(dravvLogoRaw, '#ffffff');
			const astralData = extractPaths(astralSvgText, ASTRAL_LIGHT);

			if (dravvData.paths.length === 0 || astralData.paths.length === 0 || cancelled) return;

			const defsEl = svg.querySelector<SVGDefsElement>('#morph-defs');
			const sourceGroup = svg.querySelector<SVGGElement>('#dravv-source');
			const extraGroup = svg.querySelector<SVGGElement>('#astral-extra');
			if (!sourceGroup || !extraGroup) return;

			if (defsEl) {
				defsEl.innerHTML = '';
				for (const grad of [...dravvData.gradients, ...astralData.gradients]) {
					defsEl.appendChild(document.importNode(grad, true));
				}
			}

			sourceGroup.innerHTML = '';
			extraGroup.innerHTML = '';

			// Center and scale DRAVV inside Astral's tall 233.39 x 298.73 viewBox (the SVG is
			// overflow-visible, so the wide DRAVV logo can spill past the crest's width)
			const initialScale = (ASTRAL_VIEWBOX.width * 1.35) / dravvData.width;
			const initialX = (ASTRAL_VIEWBOX.width - dravvData.width * initialScale) / 2;
			const initialY = (ASTRAL_VIEWBOX.height - dravvData.height * initialScale) / 2;

			const dravvNodes = dravvData.paths.map((dp) => {
				const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
				path.setAttribute('d', dp.d);
				path.setAttribute('fill', dp.fill);
				sourceGroup.appendChild(path);
				return path;
			});

			// Pick the most detailed Astral path(s) (longest `d`) as morph targets for DRAVV
			const rankedIndices = astralData.paths
				.map((fp, idx) => ({ idx, len: fp.d.length }))
				.sort((a, b) => b.len - a.len);

			const pairedIndices: Record<number, true> = {};
			const pairedTargets = dravvNodes.map((_, i) => {
				const chosen = rankedIndices[Math.min(i, rankedIndices.length - 1)].idx;
				pairedIndices[chosen] = true;
				return astralData.paths[chosen];
			});

			const extraNodes: SVGPathElement[] = [];
			astralData.paths.forEach((fp, idx) => {
				if (pairedIndices[idx]) return;
				const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
				path.setAttribute('d', fp.d);
				path.setAttribute('fill', fp.fill);
				path.style.opacity = '0';
				extraGroup.appendChild(path);
				extraNodes.push(path);
			});

			const dur = 1.15;

			morphCtx = gsap.context(() => {
				if (reducedMotion) {
					gsap.set(main, { backgroundColor: ASTRAL_DARK_BG });
					dravvNodes.forEach((node, i) => {
						const target = pairedTargets[i];
						node.setAttribute('d', target.d);
						node.setAttribute('fill', target.fill);
					});
					gsap.set(extraNodes, { opacity: 1, scale: 1 });
					return;
				}

				gsap.set(dravvNodes, {
					x: initialX,
					y: initialY,
					scale: initialScale,
					transformOrigin: '0 0'
				});

				const morphTl = gsap.timeline({
					scrollTrigger: {
						trigger: stage,
						start: 'top top',
						end: '+=180%',
						pin: true,
						scrub: 0.5,
						snap: {
							snapTo: (value: number) => (value >= 0.25 && value < 0.98 ? 0.85 : value),
							duration: { min: 0.25, max: 0.5 },
							delay: 0.04,
							ease: 'power2.out'
						}
					},
					defaults: { ease: 'power3.inOut' }
				});

				// 1. Transition page background from #ebebeb to Astral's obsidian as the logo morphs
				morphTl.to(main, { backgroundColor: ASTRAL_DARK_BG, duration: dur }, 0);

				dravvNodes.forEach((node, i) => {
					const target = pairedTargets[i];
					const offset = i * 0.04;
					const currentFill = node.getAttribute('fill') ?? '';
					const gradMatch = currentFill.match(/^url\(#([^)]+)\)$/);

					morphTl.to(
						node,
						{
							morphSVG: { shape: target.d, shapeIndex: 'auto' },
							x: 0,
							y: 0,
							scale: 1,
							duration: dur
						},
						offset
					);

					if (gradMatch && defsEl) {
						const stops = defsEl.querySelectorAll(`#${CSS.escape(gradMatch[1])} stop`);
						if (stops.length > 0) {
							morphTl.to(stops, { stopColor: target.fill, duration: dur }, offset);
						}
					} else {
						morphTl.to(node, { fill: target.fill, duration: dur }, offset);
					}
				});

				if (extraNodes.length > 0) {
					morphTl.fromTo(
						extraNodes,
						{ opacity: 0, scale: 0.72, transformOrigin: '116.7px 149.4px' },
						{
							opacity: 1,
							scale: 1,
							duration: dur * 0.75,
							stagger: { amount: 0.35, from: 'center' }
						},
						dur * 0.25
					);
				}

				// Hold briefly with the revealed Astral crest before scrolling into the next section
				morphTl.to({}, { duration: 0.5 });
			}, stage);

			ScrollTrigger.sort();
			ScrollTrigger.refresh();
		})();

		return () => {
			cancelled = true;
			morphCtx?.revert();
			stopScrollRefresh();
			cursorText.value = 'DRAVV';
		};
	});
</script>

<SeoMeta
	title={`${brand.name} · Manual de Marca`}
	description={`Manual de marca de ${brand.name} por Estúdio DRAVV. ${brand.tagline.pt}.`}
	path="/astral"
	image="astral"
/>

<main
	bind:this={mainEl}
	style:font-family={bodyFont}
	class="relative min-h-dvh w-full overflow-x-clip bg-[#ebebeb] text-white"
>
	<SafariToolbarTint />
	<SectionRuler />

	<!-- Hero + GSAP Scroll-Scrubbed MorphSVG Stage -->
	<section bind:this={stageEl} data-ruler={isPt ? 'Início' : 'Intro'} class="flex h-dvh w-full flex-col items-center justify-center px-6">
		<svg
			bind:this={svgEl}
			viewBox="0 0 233.39 298.73"
			class="h-[62dvh] max-h-[640px] w-auto max-w-[80vw] overflow-visible"
			aria-label={brand.name}
		>
			<defs id="morph-defs"></defs>
			<g id="astral-extra"></g>
			<g id="dravv-source"></g>
		</svg>
	</section>

	<!-- Colors -->
	<Colors colors={brand.colors} accent={brand.accent} />

	<!-- Typography -->
	<div
		class="scroll-hidden w-full px-6 py-24 md:px-12"
		use:animateOnScroll={{
			visibleClass: 'is-visible',
			once: true,
			rootMargin: '0px 0px -20% 0px',
			threshold: 0.15
		}}
	>
		<Typography fonts={brand.typography} accent={brand.accent} colors={brand.colors} />
	</div>

	<BrandFooter
		logoSrc={brand.logos[0]?.src}
		brandName={brand.name}
		accent={brand.accent}
		colors={brand.colors}
	/>
</main>
