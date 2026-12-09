<script lang="ts">
	import { onMount } from 'svelte';
	import { asset } from '$app/paths';
	import gsap from 'gsap';
	import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import Typography from '$lib/components/brand/Typography.svelte';
	import Logos from '$lib/components/brand/Logos.svelte';
	import Patterns from '$lib/components/brand/Patterns.svelte';
	import Colors from '$lib/components/brand/Colors.svelte';
	import Archetypes from '$lib/components/brand/Archetypes.svelte';
	import CheatsheetButton from '$lib/components/brand/CheatsheetButton.svelte';
	import { animateOnScroll } from '$lib/animate.svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import { checkLang, lang } from '$lib/lang.svelte';
	import brand from '$lib/brands/fistel.json';
	import dravvLogoRaw from '$lib/assets/dravvlogo.svg?raw';
	import './fonts.css';

	gsap.registerPlugin(MorphSVGPlugin, ScrollTrigger);

	let isPt = $derived(lang.value !== 'en');

	let mainEl: HTMLElement;
	let stageEl: HTMLElement;
	let svgEl: SVGSVGElement;

	const FISTEL_VIEWBOX = { width: 619.43, height: 130.21 };

	function extractPaths(svgMarkup: string, defaultFill: string) {
		const doc = new DOMParser().parseFromString(svgMarkup, 'image/svg+xml');
		const rootSvg = doc.querySelector('svg');
		if (!rootSvg) {
			return {
				paths: [] as { d: string; fill: string }[],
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

		const gradients = Array.from(
			rootSvg.querySelectorAll('linearGradient, radialGradient')
		).map((g) => g.cloneNode(true) as Element);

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

		const paths = Array.from(tempHost.querySelectorAll('path')).map((p) => {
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

		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let morphCtx: gsap.Context | null = null;
		let cancelled = false;

		(async () => {
			const res = await fetch(asset('/brand/fistel/logo.svg'));
			if (!res.ok || cancelled) return;
			const fistelSvgText = await res.text();
			if (cancelled || !svgEl) return;

			const dravvData = extractPaths(dravvLogoRaw, '#ffffff');
			const fistelData = extractPaths(fistelSvgText, '#e9e7e7');

			if (dravvData.paths.length === 0 || fistelData.paths.length === 0 || cancelled) return;

			const defsEl = svgEl.querySelector('#morph-defs') as SVGDefsElement | null;
			const sourceGroup = svgEl.querySelector('#dravv-source') as SVGGElement | null;
			const extraGroup = svgEl.querySelector('#fistel-extra') as SVGGElement | null;
			if (!sourceGroup || !extraGroup) return;

			if (defsEl) {
				defsEl.innerHTML = '';
				for (const grad of [...dravvData.gradients, ...fistelData.gradients]) {
					defsEl.appendChild(document.importNode(grad, true));
				}
			}

			sourceGroup.innerHTML = '';
			extraGroup.innerHTML = '';

			// Center and scale DRAVV inside Fistel's 619.43 x 130.21 horizontal viewBox
			const initialScale = (FISTEL_VIEWBOX.height * 0.95) / dravvData.height;
			const initialX = (FISTEL_VIEWBOX.width - dravvData.width * initialScale) / 2;
			const initialY = (FISTEL_VIEWBOX.height - dravvData.height * initialScale) / 2;

			const dravvNodes = dravvData.paths.map((dp) => {
				const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
				path.setAttribute('d', dp.d);
				path.setAttribute('fill', dp.fill);
				sourceGroup.appendChild(path);
				return path;
			});

			// Pick the most detailed Fistel path(s) (longest `d`) as morph targets for DRAVV
			const rankedIndices = fistelData.paths
				.map((fp, idx) => ({ idx, len: fp.d.length }))
				.sort((a, b) => b.len - a.len);

			const pairedIndices: Record<number, true> = {};
			const pairedTargets = dravvNodes.map((_, i) => {
				const chosen = rankedIndices[Math.min(i, rankedIndices.length - 1)].idx;
				pairedIndices[chosen] = true;
				return fistelData.paths[chosen];
			});

			const extraNodes: SVGPathElement[] = [];
			fistelData.paths.forEach((fp, idx) => {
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
					// Reduced motion: display target Fistel paths and dark brand background immediately
					gsap.set(mainEl, { backgroundColor: '#0C2340' });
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
						anticipatePin: 1
					},
					defaults: { ease: 'power3.inOut' }
				});

				// Transition page background from semi-light #ebebeb to Fistel's dark navy #0C2340 as logo morphs
				morphTl.to(
					mainEl,
					{
						backgroundColor: '#0C2340',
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
						{ opacity: 0, scale: 0.72, transformOrigin: '309.7px 65.1px' },
						{
							opacity: 1,
							scale: 1,
							duration: dur * 0.75,
							stagger: { amount: 0.35, from: 'center' }
						},
						dur * 0.25
					);
				}

				// Hold briefly with the revealed Fistel logo before scrolling into the next section
				morphTl.to({}, { duration: 0.5 });
			}, stageEl);

			ScrollTrigger.sort();
			ScrollTrigger.refresh();
		})();

		return () => {
			cancelled = true;
			morphCtx?.revert();
			cursorText.value = 'DRAVV';
		};
	});
</script>

<svelte:head>
	<title>{brand.name}</title>
	<link rel="stylesheet" href="https://use.typekit.net/wqe2zew.css" />
</svelte:head>

<main
	bind:this={mainEl}
	style="font-family: {brand.typography[2]?.fontFamily ?? brand.typography[0]?.fontFamily};"
	class="relative min-h-dvh w-full overflow-x-clip bg-[#ebebeb] text-white"
>
	<!-- Hero + GSAP Scroll-Scrubbed MorphSVG Stage -->
	<section
		bind:this={stageEl}
		class="flex h-dvh w-full flex-col items-center justify-center px-6"
	>
		<svg
			bind:this={svgEl}
			viewBox="0 0 619.43 130.21"
			class="h-auto w-full max-w-4xl overflow-visible"
			aria-label={brand.name}
		>
			<defs id="morph-defs"></defs>
			<g id="fistel-extra"></g>
			<g id="dravv-source"></g>
		</svg>
	</section>

	<!-- Brand Story -->
	{#if brand.story}
		<section
			class="scroll-hidden flex min-h-[75dvh] w-full items-center justify-center px-6 py-24 md:px-12"
			use:animateOnScroll={{
				visibleClass: 'is-visible',
				once: true,
				rootMargin: '0px 0px -20% 0px',
				threshold: 0.2
			}}
		>
			<div class="mx-auto flex max-w-3xl flex-col gap-6 text-center">
				<h2
					class="text-2xl leading-tight font-bold tracking-tight text-white sm:text-4xl"
					style="font-family: {brand.typography[0]?.fontFamily};"
				>
					{isPt ? brand.story.heading.pt : brand.story.heading.en}
				</h2>
				<p
					class="text-base leading-relaxed text-white/75 sm:text-xl"
					style="font-family: {brand.typography[2]?.fontFamily ?? brand.typography[0]?.fontFamily};"
				>
					{isPt ? brand.story.text.pt : brand.story.text.en}
				</p>
			</div>
		</section>
	{/if}

	<!-- Logos -->
	<div
		class="scroll-hidden w-full px-6 md:px-12"
		use:animateOnScroll={{
			visibleClass: 'is-visible',
			once: true,
			rootMargin: '0px 0px -20% 0px',
			threshold: 0.15
		}}
	>
		<Logos logos={brand.logos} accent={brand.accent} />
	</div>

	<!-- Patterns — Full-width pinned meet-in-the-middle scroll choreography -->
	<Patterns patterns={brand.patterns} accent={brand.accent} />

	<!-- Colors -->
	<Colors colors={brand.colors} />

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
		<Typography fonts={brand.typography} accent={brand.accent} />
	</div>

	<div class="flex w-full justify-center pb-24">
		<CheatsheetButton {brand} />
	</div>
</main>
