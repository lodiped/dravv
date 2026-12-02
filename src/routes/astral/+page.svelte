<script lang="ts">
	import { onMount } from 'svelte';
	import { asset, resolve } from '$app/paths';
	import gsap from 'gsap';
	import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import Header from '$lib/components/Header.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import Colors from '$lib/components/brand/Colors.svelte';
	import Typography from '$lib/components/brand/Typography.svelte';
	import Logos from '$lib/components/brand/Logos.svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import { checkLang, lang } from '$lib/lang.svelte';
	import brand from '$lib/brands/astral.json';
	import dravvLogoRaw from '$lib/assets/dravvlogo.svg?raw';

	gsap.registerPlugin(MorphSVGPlugin, ScrollTrigger);

	let isPt = $derived(lang.value !== 'en');

	let mainEl: HTMLElement;
	let stageEl: HTMLElement;
	let svgEl: SVGSVGElement;
	let morphed = $state(false);
	let ready = $state(false);
	let tl: gsap.core.Timeline | null = null;

	const ASTRAL_VIEWBOX = { width: 233.39, height: 298.73 };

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

	function toggleMorph() {
		if (!tl || !ready) return;
		if (morphed) {
			tl.reverse();
			morphed = false;
		} else {
			tl.play();
			morphed = true;
		}
	}

	onMount(() => {
		checkLang();
		cursorText.value = 'DRAVV';

		let ctx: gsap.Context | null = null;
		let cancelled = false;

		(async () => {
			const res = await fetch(asset('/brand/astral/logo.svg'));
			if (!res.ok || cancelled) return;
			const astralSvgText = await res.text();
			if (cancelled || !svgEl) return;

			const dravvData = extractPaths(dravvLogoRaw, '#ffffff');
			const astralData = extractPaths(astralSvgText, '#cfc9bb');

			if (dravvData.paths.length === 0 || astralData.paths.length === 0 || cancelled) return;

			const defsEl = svgEl.querySelector('#morph-defs') as SVGDefsElement | null;
			const sourceGroup = svgEl.querySelector('#dravv-source') as SVGGElement | null;
			const extraGroup = svgEl.querySelector('#astral-extra') as SVGGElement | null;
			if (!sourceGroup || !extraGroup) return;

			if (defsEl) {
				defsEl.innerHTML = '';
				for (const grad of [...dravvData.gradients, ...astralData.gradients]) {
					defsEl.appendChild(document.importNode(grad, true));
				}
			}

			sourceGroup.innerHTML = '';
			extraGroup.innerHTML = '';

			// Center and scale DRAVV paths inside Astral's 233.39 x 298.73 viewBox (overflow-visible allows wider horizontal presence)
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
				.map((ap, idx) => ({ idx, len: ap.d.length }))
				.sort((a, b) => b.len - a.len);

			const pairedIndices: Record<number, true> = {};
			const pairedTargets = dravvNodes.map((_, i) => {
				const chosen = rankedIndices[Math.min(i, rankedIndices.length - 1)].idx;
				pairedIndices[chosen] = true;
				return astralData.paths[chosen];
			});

			const extraNodes: SVGPathElement[] = [];
			astralData.paths.forEach((ap, idx) => {
				if (pairedIndices[idx]) return;
				const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
				path.setAttribute('d', ap.d);
				path.setAttribute('fill', ap.fill);
				path.style.opacity = '0';
				extraGroup.appendChild(path);
				extraNodes.push(path);
			});

			const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			const dur = reducedMotion ? 0.01 : 1.15;

			ctx = gsap.context(() => {
				gsap.set(dravvNodes, {
					x: initialX,
					y: initialY,
					scale: initialScale,
					transformOrigin: '0 0'
				});

				tl = gsap.timeline({
					paused: true,
					defaults: { ease: 'power3.inOut' }
				});

				tl.to(
					mainEl,
					{
						backgroundColor: '#0D0C0A',
						duration: dur
					},
					0
				);

				ScrollTrigger.create({
					trigger: stageEl,
					start: 'bottom 55%',
					onEnter: () => gsap.to(mainEl, { backgroundColor: '#0D0C0A', duration: 0.6 }),
					onLeaveBack: () => {
						if (!morphed) gsap.to(mainEl, { backgroundColor: '#ebebeb', duration: 0.6 });
					}
				});

				dravvNodes.forEach((node, i) => {
					const target = pairedTargets[i];
					const offset = i * (reducedMotion ? 0 : 0.04);
					const currentFill = node.getAttribute('fill') ?? '';
					const gradMatch = currentFill.match(/^url\(#([^)]+)\)$/);

					tl?.to(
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
							tl?.to(
								stops,
								{
									stopColor: target.fill,
									duration: dur
								},
								offset
							);
						}
					} else {
						tl?.to(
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
					tl.fromTo(
						extraNodes,
						{ opacity: 0, scale: 0.72, transformOrigin: '116.7px 149px' },
						{
							opacity: 1,
							scale: 1,
							duration: dur * 0.75,
							stagger: reducedMotion ? 0 : { amount: 0.35, from: 'center' }
						},
						dur * 0.25
					);
				}

				ready = true;
			}, stageEl);
		})();

		return () => {
			cancelled = true;
			ctx?.revert();
			cursorText.value = 'DRAVV';
		};
	});
</script>

<svelte:head>
	<title>{brand.name}</title>
</svelte:head>

<Header />

<div class="fixed top-4 right-4 z-10 lg:top-10 lg:right-10">
	<a
		href={resolve('/brand')}
		onmouseenter={() => (cursorText.value = 'ARCHIVE')}
		onmouseleave={() => (cursorText.value = 'DRAVV')}
		class="text-xs tracking-wider text-neutral-500 uppercase transition hover:text-white lg:cursor-none"
	>
		← {isPt ? 'Manuais' : 'Archive'}
	</a>
</div>

<main bind:this={mainEl} class="relative min-h-dvh w-full bg-[#ebebeb] px-6 pb-32 text-white">
	<div class="mx-auto flex max-w-5xl flex-col gap-24">
		<!-- Hero + GSAP MorphSVG Test Stage -->
		<section
			bind:this={stageEl}
			class="flex min-h-[90dvh] flex-col items-center justify-center gap-10 pt-20"
		>
			<span class="text-[11px] tracking-[0.2em] text-[#c89d65] uppercase">
				{morphed ? `${brand.name} · ${brand.year}` : 'DRAVV → ASTRAL · MORPHSVG'}
			</span>

			<svg
				bind:this={svgEl}
				viewBox="0 0 233.39 298.73"
				class="h-72 w-auto max-w-full overflow-visible sm:h-96"
				aria-label={morphed ? brand.name : 'DRAVV'}
			>
				<defs id="morph-defs"></defs>
				<g id="astral-extra"></g>
				<g id="dravv-source"></g>
			</svg>

			<button
				type="button"
				disabled={!ready}
				onclick={toggleMorph}
				onmouseenter={() => (cursorText.value = 'MORPH')}
				onmouseleave={() => (cursorText.value = 'DRAVV')}
				class="bg-neutral-950 px-6 py-3 text-xs font-medium tracking-[0.2em] text-white uppercase transition hover:bg-[#c89d65] hover:text-black disabled:opacity-40 lg:cursor-none"
			>
				{morphed
					? isPt
						? '← Voltar para DRAVV'
						: '← Morph to DRAVV'
					: isPt
						? 'Morph para Astral →'
						: 'Morph to Astral →'}
			</button>
		</section>

		<Logos logos={brand.logos} accent={brand.accent} />

		<Colors colors={brand.colors} />

		<Typography fonts={brand.typography} accent={brand.accent} />
	</div>
</main>

<Footer />
