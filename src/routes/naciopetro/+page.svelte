<script lang="ts">
	import SafariToolbarTint from '$lib/components/SafariToolbarTint.svelte';
	import { onMount } from 'svelte';
	import { asset } from '$app/paths';
	import gsap from 'gsap';
	import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import Colors from '$lib/components/brand/Colors.svelte';
	import Applications from '$lib/components/brand/Applications.svelte';
	import ClearSpace from '$lib/components/brand/ClearSpace.svelte';
	import MinimumSize from '$lib/components/brand/MinimumSize.svelte';
	import Misuse from '$lib/components/brand/Misuse.svelte';
	import Archetypes from '$lib/components/brand/Archetypes.svelte';
	import Typography from '$lib/components/brand/Typography.svelte';
	import BrandFooter from '$lib/components/brand/BrandFooter.svelte';
	import SectionRuler from '$lib/components/brand/SectionRuler.svelte';
	import SeoMeta from '$lib/components/SeoMeta.svelte';
	import { animateOnScroll } from '$lib/animate.svelte';
	import { refreshScrollTriggersOnResize } from '$lib/scrollRefresh';
	import { repaintWhenBrandFontsLoad } from '$lib/brandFonts';
	import { cursorText } from '$lib/cursor.svelte';
	import { checkLang, lang } from '$lib/lang.svelte';
	import brand from '$lib/brands/naciopetro.json';
	import dravvLogoRaw from '$lib/assets/dravvlogo.svg?raw';

	gsap.registerPlugin(MorphSVGPlugin, ScrollTrigger);

	let isPt = $derived(lang.value !== 'en');

	let mainEl = $state<HTMLElement | null>(null);
	let stageEl = $state<HTMLElement | null>(null);
	let svgEl = $state<SVGSVGElement | null>(null);

	const NACIO_VIEWBOX = { width: 164.57, height: 108.13 };
	/** Page background: white is the brand's main background. */
	const NACIO_PAGE_BG = brand.colors.find((c) => c.name.pt === 'Branco')?.value ?? '#FFFFFF';
	/** Text on the white page: Verde Naciopetro. */
	const NACIO_INK = brand.colors.find((c) => c.role === 'primary')?.value ?? '#006A3B';
	/** Green + yellow vertical version: the one made for the white background. */
	const NACIO_LOGO = '/brand/naciopetro/aplic/Vertical 1.svg';
	/** Start of the symbol's diagonal slash in `Vertical 1.svg`: the DRAVV morph target. */
	const NACIO_SLASH_START = 'M89.84,49.7';

	/** Niveau Grotesk: the page font (titles, labels, components). */
	const headingFont = brand.typography[0]?.fontFamily;
	/** Plus Jakarta Sans: running text (the story paragraphs). */
	const bodyFont = brand.typography.find((t) => t.name === 'Plus Jakarta Sans')?.fontFamily ?? headingFont;
	const storyParagraphs = (text: string) => text.split(/\n\s*\n/);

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
		const stopFontRepaint = repaintWhenBrandFontsLoad(main, brand.typography);

		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let morphCtx: gsap.Context | null = null;
		let cancelled = false;

		(async () => {
			const res = await fetch(asset(NACIO_LOGO));
			if (!res.ok || cancelled) return;
			const nacioSvgText = await res.text();
			if (cancelled) return;

			const dravvData = extractPaths(dravvLogoRaw, '#ffffff');
			const nacioData = extractPaths(nacioSvgText, NACIO_INK);

			if (dravvData.paths.length === 0 || nacioData.paths.length === 0 || cancelled) return;

			const defsEl = svg.querySelector<SVGDefsElement>('#morph-defs');
			const sourceGroup = svg.querySelector<SVGGElement>('#dravv-source');
			const extraGroup = svg.querySelector<SVGGElement>('#nacio-extra');
			if (!sourceGroup || !extraGroup) return;

			if (defsEl) {
				defsEl.innerHTML = '';
				for (const grad of [...dravvData.gradients, ...nacioData.gradients]) {
					defsEl.appendChild(document.importNode(grad, true));
				}
			}

			sourceGroup.innerHTML = '';
			extraGroup.innerHTML = '';

			// Center and scale DRAVV inside the vertical logo's 164.57 x 108.13 viewBox
			const initialScale = (NACIO_VIEWBOX.width * 0.9) / dravvData.width;
			const initialX = (NACIO_VIEWBOX.width - dravvData.width * initialScale) / 2;
			const initialY = (NACIO_VIEWBOX.height - dravvData.height * initialScale) / 2;

			const dravvNodes = dravvData.paths.map((dp) => {
				const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
				path.setAttribute('d', dp.d);
				path.setAttribute('fill', dp.fill);
				sourceGroup.appendChild(path);
				return path;
			});

			// Every DRAVV path morphs into the symbol's diagonal slash; the rest of the logo
			// (the two drops, the wordmark and the rules) fades in around it.
			let slashIdx = nacioData.paths.findIndex((fp) => fp.d.startsWith(NACIO_SLASH_START));
			if (slashIdx < 0) {
				// Fallback: the longest path
				slashIdx = nacioData.paths.reduce(
					(best, fp, idx, all) => (fp.d.length > all[best].d.length ? idx : best),
					0
				);
			}
			const pairedIndices: Record<number, true> = { [slashIdx]: true };
			const pairedTargets = dravvNodes.map(() => nacioData.paths[slashIdx]);

			const extraNodes: SVGPathElement[] = [];
			nacioData.paths.forEach((fp, idx) => {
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
					gsap.set(main, { backgroundColor: NACIO_PAGE_BG });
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

				// 1. Transition page background from #ebebeb to white as the logo morphs
				morphTl.to(main, { backgroundColor: NACIO_PAGE_BG, duration: dur }, 0);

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
						{ opacity: 0, scale: 0.72, transformOrigin: '82.3px 54.1px' },
						{
							opacity: 1,
							scale: 1,
							duration: dur * 0.75,
							stagger: { amount: 0.35, from: 'center' }
						},
						dur * 0.25
					);
				}

				// Hold briefly with the revealed Naciopetro logo before scrolling into the next section
				morphTl.to({}, { duration: 0.5 });
			}, stage);

			ScrollTrigger.sort();
			ScrollTrigger.refresh();
		})();

		return () => {
			cancelled = true;
			morphCtx?.revert();
			stopScrollRefresh();
			stopFontRepaint();
			cursorText.value = 'DRAVV';
		};
	});
</script>

<SeoMeta
	title={`${brand.name} · Manual de Marca`}
	description={`Manual de marca de ${brand.name} por Estúdio DRAVV. ${brand.tagline.pt}.`}
	path="/naciopetro"
	image="naciopetro"
/>

<svelte:head>
	<!-- Niveau Grotesk (Adobe Fonts) + Plus Jakarta Sans (Google Fonts). Preconnect so the font
	     files start downloading sooner on a first visit. -->
	<link rel="preconnect" href="https://use.typekit.net" crossorigin="anonymous" />
	<link rel="preconnect" href="https://p.typekit.net" crossorigin="anonymous" />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link rel="stylesheet" href="https://use.typekit.net/mnz2hhy.css" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,200..800;1,200..800&display=swap"
	/>
</svelte:head>

<main
	bind:this={mainEl}
	style:font-family={headingFont}
	class="relative min-h-dvh w-full overflow-x-clip bg-[#ebebeb]"
>
	<SafariToolbarTint />
	<SectionRuler />

	<!-- Hero + GSAP Scroll-Scrubbed MorphSVG Stage -->
	<section bind:this={stageEl} data-ruler={isPt ? 'Início' : 'Intro'} class="flex h-dvh w-full flex-col items-center justify-center px-6">
		<svg
			bind:this={svgEl}
			viewBox="0 0 164.57 108.13"
			class="h-auto w-[80vw] max-w-2xl overflow-visible"
			aria-label={brand.name}
		>
			<defs id="morph-defs"></defs>
			<g id="nacio-extra"></g>
			<g id="dravv-source"></g>
		</svg>
	</section>

	<!-- Brand Story -->
	{#if brand.story}
		<section
			data-ruler={isPt ? 'A Marca' : 'The Brand'}
			class="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-24"
			style:color={NACIO_INK}
		>
			<header class="flex flex-col gap-3">
				<span class="text-[11px] font-medium tracking-[0.22em] uppercase opacity-60">
					{brand.name}
				</span>
				<h2 class="text-2xl leading-tight font-semibold tracking-tight sm:text-4xl">
					{isPt ? brand.story.heading.pt : brand.story.heading.en}
				</h2>
			</header>

			<div
				class="flex flex-col gap-6 text-base leading-relaxed opacity-80 sm:text-lg"
				style:font-family={bodyFont}
			>
				{#each storyParagraphs(isPt ? brand.story.text.pt : brand.story.text.en) as paragraph, i (i)}
					<p>{paragraph}</p>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Colors -->
	<Colors colors={brand.colors} accent={brand.accent} />

	<!-- Applications (tabs: horizontal / vertical / symbol) -->
	<Applications
		applications={brand.applications}
		variants={brand.applicationVariants}
		colors={brand.colors}
		accent={brand.accent}
		background={NACIO_PAGE_BG}
	/>

	<!-- Clear Space -->
	<ClearSpace
		clearspace={brand.clearspace}
		accent={brand.accent}
		colors={brand.colors}
		background={NACIO_PAGE_BG}
	/>

	<!-- Minimum Size -->
	<MinimumSize
		items={brand.minimumSize}
		accent={brand.accent}
		colors={brand.colors}
		background={NACIO_INK}
	/>

	<!-- Misuse -->
	<Misuse
		items={brand.misuse}
		accent={brand.accent}
		colors={brand.colors}
		background={NACIO_PAGE_BG}
		effectsSrc="/brand/naciopetro/misuse/chatGPT.png"
		effectsBackground="#000000"
	/>

	<!-- Archetypes -->
	<Archetypes
		archetypes={brand.archetypes}
		accent={brand.accent}
		colors={brand.colors}
		background={NACIO_PAGE_BG}
	/>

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
		<Typography
			fonts={brand.typography}
			accent={brand.accent}
			colors={brand.colors}
			background={NACIO_PAGE_BG}
		/>
	</div>

	<BrandFooter
		logoSrc={NACIO_LOGO}
		brandName={brand.name}
		accent={brand.accent}
		colors={brand.colors}
	/>
</main>
