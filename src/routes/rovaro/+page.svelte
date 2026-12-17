<script lang="ts">
	import SafariToolbarTint from '$lib/components/SafariToolbarTint.svelte';
	import { onMount } from 'svelte';
	import { asset } from '$app/paths';
	import gsap from 'gsap';
	import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import Applications from '$lib/components/brand/Applications.svelte';
	import Mockups from '$lib/components/brand/Mockups.svelte';
	import ClearSpace from '$lib/components/brand/ClearSpace.svelte';
	import MinimumSize from '$lib/components/brand/MinimumSize.svelte';
	import Misuse from '$lib/components/brand/Misuse.svelte';
	import Colors from '$lib/components/brand/Colors.svelte';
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
	import brand from '$lib/brands/rovaro.json';
	import dravvLogoRaw from '$lib/assets/dravvlogo.svg?raw';

	gsap.registerPlugin(MorphSVGPlugin, ScrollTrigger);

	let isPt = $derived(lang.value !== 'en');
	/** Background for the Clear Space and Misuse sections. */
	const terracota = brand.colors.find((c) => c.name.pt === 'Terracota')?.value;

	let mainEl: HTMLElement;
	let stageEl: HTMLElement;
	let svgEl: SVGSVGElement;
	let storySvgEl: SVGSVGElement;

	const ROVARO_VIEWBOX = { width: 111.04, height: 53.01 };
	const ROVARO_DARK_BG = '#292624';

	type ExtractedPath = { d: string; fill: string; part: 'knife' | 'burger' | 'other' };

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

		// Tag Rovaro's knife and "hamburger" O + buns before converting rects to paths
		for (const rect of tempHost.querySelectorAll('rect')) {
			if (rect.getAttribute('x') === '94.9') {
				rect.setAttribute('data-part', 'burger');
			}
		}
		for (const p of tempHost.querySelectorAll('path')) {
			const dAttr = p.getAttribute('d') ?? '';
			if (dAttr.startsWith('M19.7,38.33')) {
				p.setAttribute('data-part', 'knife');
			} else if (dAttr.startsWith('M111.04,27.15')) {
				p.setAttribute('data-part', 'burger');
			}
		}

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
			const partAttr = p.getAttribute('data-part');
			const part: ExtractedPath['part'] =
				partAttr === 'knife' || partAttr === 'burger' ? partAttr : 'other';
			return {
				d: p.getAttribute('d') ?? '',
				fill: fill || defaultFill,
				part
			};
		});

		tempHost.remove();
		return { paths, gradients, width, height };
	}

	onMount(() => {
		checkLang();
		cursorText.value = 'DRAVV';
		const stopScrollRefresh = refreshScrollTriggersOnResize();
		const stopFontRepaint = repaintWhenBrandFontsLoad(mainEl, brand.typography);

		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let morphCtx: gsap.Context | null = null;
		let storyCtx: gsap.Context | null = null;
		let cancelled = false;

		(async () => {
			const res = await fetch(asset('/brand/rovaro/Logo 1.svg'));
			if (!res.ok || cancelled) return;
			const rovaroSvgText = await res.text();
			if (cancelled || !svgEl) return;

			const dravvData = extractPaths(dravvLogoRaw, '#ffffff');
			const rovaroData = extractPaths(rovaroSvgText, '#f0e1c9');

			if (dravvData.paths.length === 0 || rovaroData.paths.length === 0 || cancelled) return;

			const defsEl = svgEl.querySelector('#morph-defs') as SVGDefsElement | null;
			const sourceGroup = svgEl.querySelector('#dravv-source') as SVGGElement | null;
			const extraGroup = svgEl.querySelector('#rovaro-extra') as SVGGElement | null;
			if (!sourceGroup || !extraGroup) return;

			if (defsEl) {
				defsEl.innerHTML = '';
				for (const grad of [...dravvData.gradients, ...rovaroData.gradients]) {
					defsEl.appendChild(document.importNode(grad, true));
				}
			}

			sourceGroup.innerHTML = '';
			extraGroup.innerHTML = '';

			// Center and scale DRAVV inside Rovaro's 111.04 x 53.01 viewBox
			const initialScale = (ROVARO_VIEWBOX.width * 1.02) / dravvData.width;
			const initialX = (ROVARO_VIEWBOX.width - dravvData.width * initialScale) / 2;
			const initialY = (ROVARO_VIEWBOX.height - dravvData.height * initialScale) / 2;

			const dravvNodes = dravvData.paths.map((dp) => {
				const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
				path.setAttribute('d', dp.d);
				path.setAttribute('fill', dp.fill);
				sourceGroup.appendChild(path);
				return path;
			});

			// Use the knife path (under ROVARO, starting at M19.7,38.33) as the morph target for DRAVV
			const knifeIdx = rovaroData.paths.findIndex((rp) => rp.part === 'knife');
			const targetIdx = knifeIdx !== -1 ? knifeIdx : rovaroData.paths.length - 1;

			const pairedIndices: Record<number, true> = { [targetIdx]: true };
			const pairedTargets = dravvNodes.map(() => rovaroData.paths[targetIdx]);

			const extraNodes: SVGPathElement[] = [];
			rovaroData.paths.forEach((rp, idx) => {
				if (pairedIndices[idx]) return;
				const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
				path.setAttribute('d', rp.d);
				path.setAttribute('fill', rp.fill);
				path.style.opacity = '0';
				extraGroup.appendChild(path);
				extraNodes.push(path);
			});

			const dur = 1.15;

			morphCtx = gsap.context(() => {
				if (reducedMotion) {
					gsap.set(mainEl, { backgroundColor: ROVARO_DARK_BG });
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
						trigger: stageEl,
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

				// 1. Transition page background from #ebebeb to Rovaro's charcoal black #292624 as logo morphs
				morphTl.to(
					mainEl,
					{
						backgroundColor: ROVARO_DARK_BG,
						duration: dur
					},
					0
				);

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
							morphTl.to(
								stops,
								{
									stopColor: target.fill,
									duration: dur
								},
								offset
							);
						}
					} else {
						morphTl.to(
							node,
							{
								fill: target.fill,
								duration: dur
							},
							offset
						);
					}
				});

				if (extraNodes.length > 0) {
					morphTl.fromTo(
						extraNodes,
						{ opacity: 0, scale: 0.72, transformOrigin: '55.52px 26.5px' },
						{
							opacity: 1,
							scale: 1,
							duration: dur * 0.75,
							stagger: { amount: 0.35, from: 'center' }
						},
						dur * 0.25
					);
				}

				morphTl.to({}, { duration: 0.5 });
			}, stageEl);

			// Populate the inline story logo and dim non-knife/burger paths past viewport midpoint
			if (storySvgEl) {
				storySvgEl.innerHTML = '';
				const storyOtherNodes: SVGPathElement[] = [];

				rovaroData.paths.forEach((rp) => {
					const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
					path.setAttribute('d', rp.d);
					path.setAttribute('fill', rp.fill);
					storySvgEl.appendChild(path);
					if (rp.part === 'other') {
						storyOtherNodes.push(path);
					}
				});

				storyCtx = gsap.context(() => {
					if (reducedMotion) {
						gsap.set(storyOtherNodes, { opacity: 0.14 });
						return;
					}

					gsap.to(storyOtherNodes, {
						opacity: 0.14,
						duration: 0.5,
						ease: 'power2.out',
						scrollTrigger: {
							trigger: storySvgEl,
							start: 'center 50%',
							toggleActions: 'play none none reverse'
						}
					});
				}, storySvgEl);
			}

			ScrollTrigger.sort();
			ScrollTrigger.refresh();
		})();

		return () => {
			cancelled = true;
			morphCtx?.revert();
			storyCtx?.revert();
			stopScrollRefresh();
			stopFontRepaint();
			cursorText.value = 'DRAVV';
		};
	});
</script>

<SeoMeta
	title={`${brand.name} · Manual de Marca`}
	description={`Manual de marca de ${brand.name} por Estúdio DRAVV. ${brand.tagline.pt}.`}
	path="/rovaro"
	image="rovaro"
/>

<svelte:head>
	<!-- Preconnect so the CDN font files start downloading sooner on a first visit. -->
	<link rel="preconnect" href="https://use.typekit.net" crossorigin="anonymous" />
	<link rel="preconnect" href="https://p.typekit.net" crossorigin="anonymous" />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link rel="stylesheet" href="https://use.typekit.net/mnz2hhy.css" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap"
	/>
</svelte:head>

<main
	bind:this={mainEl}
	style="font-family: {brand.typography[0]?.fontFamily};"
	class="relative min-h-dvh w-full overflow-x-clip bg-[#ebebeb] text-white"
>
	<SafariToolbarTint />
	<SectionRuler />

	<!-- Hero + GSAP Scroll-Scrubbed MorphSVG Stage -->
	<!-- Both Rovaro logos are at most 80vw wide: the manual's clear space is x = A/4 (A = logo
	     height ≈ 0.477 × width), so each side needs ≥ 0.12 × width; 80vw leaves 0.125. -->
	<section bind:this={stageEl} data-ruler={isPt ? 'Início' : 'Intro'} class="flex h-dvh w-full flex-col items-center justify-center px-6">
		<svg
			bind:this={svgEl}
			viewBox="0 0 111.04 53.01"
			class="h-auto w-[80vw] max-w-3xl overflow-visible"
			aria-label={brand.name}
		>
			<defs id="morph-defs"></defs>
			<g id="rovaro-extra"></g>
			<g id="dravv-source"></g>
		</svg>
	</section>

	<!-- Brand Story -->
	<section data-ruler={isPt ? 'A Marca' : 'The Brand'} class="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-24 text-[#F0E1C9]">
		<header class="flex flex-col gap-3">
			<span class="text-[11px] font-medium tracking-[0.22em] text-[#E68044] uppercase">
				Rovaro Steak &amp; Burger
			</span>
			<h2
				class="text-2xl leading-tight font-semibold tracking-tight sm:text-4xl"
				style="font-family: {brand.typography[0]?.fontFamily};"
			>
				Onde a sua experiência é o que conta!
			</h2>
		</header>

		<div
			class="flex flex-col gap-6 text-base leading-relaxed text-[#F0E1C9]/80 sm:text-lg"
			style="font-family: {brand.typography[1]?.fontFamily ?? "'Inter', sans-serif"};"
		>
			<p>
				A Rovaro nasce de um desejo de Cintia e Júnior: proporcionar a Colombo um espaço
				gastronômico que reúna boa comida, um ambiente familiar e experiências agradáveis. Um lugar
				onde pratos e lanches de qualidade sejam também um convite para reunir pessoas e
				compartilhar bons momentos.
			</p>

			<p>
				A construção da marca partiu justamente desse propósito. Apesar de trazer um nome
				diferenciado, a identidade visual precisava traduzir o acolhimento, a qualidade e a proposta
				de preço justo que nortearam nossas conversas desde o início.
			</p>

			<p>
				Chegamos, então, a uma identidade com uma tipografia marcante, capaz de transmitir
				credibilidade, personalidade e qualidade, sem perder a proximidade com o consumidor. Uma
				marca com presença, mas que não intimida. Pelo contrário, convida todos a se sentirem em
				casa.
			</p>
		</div>

		<div class="my-6 flex justify-center py-4">
			<svg
				bind:this={storySvgEl}
				viewBox="0 0 111.04 53.01"
				class="h-auto w-[80vw] max-w-md overflow-visible"
				aria-label="Rovaro — Faca e Pão"
			></svg>
		</div>

		<div
			class="flex flex-col gap-6 text-base leading-relaxed text-[#F0E1C9]/80 sm:text-lg"
			style="font-family: {brand.typography[1]?.fontFamily ?? "'Inter', sans-serif"};"
		>
			<p>
				Em sua construção visual, incorporamos elementos que fazem referência aos dois principais
				universos gastronômicos da Rovaro. A faca remete à
				qualidade dos cortes de carne, enquanto a construção da letra “O”, que faz alusão a um
				hambúrguer entre duas fatias de pão, representa os lanches e resgata a qualidade que o
				público já conhece da trajetória da Comendador Burguer.
			</p>

			<p>
				Cada detalhe foi pensado para traduzir visualmente aquilo que a Rovaro se propõe a entregar:
				qualidade, acolhimento e bons momentos à mesa.
			</p>
		</div>

		<p class="pt-4 text-xl leading-snug font-semibold tracking-tight text-[#E68044] sm:text-2xl">
			Uma experiência que começa no olhar e se completa no paladar.
		</p>
	</section>

	<!-- Colors -->
	<Colors colors={brand.colors} accent={brand.accent} />

	<!-- Applications -->
	<Applications
		applications={brand.applications}
		colors={brand.colors}
		accent={brand.accent}
		downloadAllHref={brand.downloads?.zip}
	/>

	<!-- Clear Space -->
	<ClearSpace
		clearspace={brand.clearspace}
		accent={brand.accent}
		colors={brand.colors}
		background={terracota}
	/>

	<!-- Minimum Size -->
	<MinimumSize items={brand.minimumSize} accent={brand.accent} colors={brand.colors} />

	<!-- Misuse -->
	<Misuse items={brand.misuse} accent={brand.accent} colors={brand.colors} background={terracota}
		effectsBackground="#000000"
	/>
	<!-- Mockups -->
	<Mockups mockups={brand.mockups} accent={brand.accent} colors={brand.colors} />

	<!-- Archetypes -->
	<Archetypes archetypes={brand.archetypes} accent={brand.accent} colors={brand.colors} />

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


	<img
		src={asset('/brand/rovaro/footer.png')}
		alt="Rovaro"
		loading="lazy"
		class="block h-auto w-full"
	/>

	<BrandFooter
		logoSrc={brand.logos[0]?.src}
		brandName={brand.name}
		accent={brand.accent}
		colors={brand.colors}
		downloads={brand.downloads}
	/>
</main>
