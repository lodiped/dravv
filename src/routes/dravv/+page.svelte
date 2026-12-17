<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import gsap from 'gsap';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import Header from '$lib/components/Header.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import Logos from '$lib/components/brand/Logos.svelte';
	import Typography from '$lib/components/brand/Typography.svelte';
	import SectionRuler from '$lib/components/brand/SectionRuler.svelte';
	import SeoMeta from '$lib/components/SeoMeta.svelte';
	import { FOOTER_REVEAL, revealSectionRuler } from '$lib/sectionRuler.svelte';
	import { animateOnScroll } from '$lib/animate.svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import { checkLang, lang } from '$lib/lang.svelte';
	import brand from '$lib/brands/dravv.json';
	import dravvLogo from '$lib/assets/dravvlogo.svg';

	gsap.registerPlugin(ScrollTrigger);

	let isPt = $derived(lang.value !== 'en');
	let customCursorLabel = $state('EXPLORAR');

	let mainEl: HTMLElement;
	let logosSectionEl: HTMLElement;
	let colorSectionEl: HTMLElement;

	function isLightHex(hex: string): boolean {
		const clean = hex.replace('#', '');
		if (clean.length !== 6) return false;
		const r = parseInt(clean.slice(0, 2), 16);
		const g = parseInt(clean.slice(2, 4), 16);
		const b = parseInt(clean.slice(4, 6), 16);
		return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
	}

	let copiedHex = $state<string | null>(null);
	async function copyColor(hex: string) {
		try {
			await navigator.clipboard.writeText(hex);
			copiedHex = hex;
			cursorText.value = isPt ? 'COPIADO!' : 'COPIED!';
			setTimeout(() => { if (copiedHex === hex) copiedHex = null; }, 1400);
		} catch { /* clipboard unavailable */ }
	}

	onMount(() => {
		checkLang();
		cursorText.value = 'DRAVV';

		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		const ctx = gsap.context(() => {
			if (!reducedMotion) {
				// Transition page background from semi-light #ebebeb to DRAVV's Pure Black as user scrolls past hero
				gsap.to(mainEl, {
					backgroundColor: '#000000',
					duration: 0.7,
					ease: 'power2.out',
					scrollTrigger: {
						trigger: logosSectionEl,
						start: 'top 70%',
						toggleActions: 'play none none reverse'
					}
				});

				// Color bars: stagger clipPath reveal from bottom (curtain rise) near viewport center
				const bars = colorSectionEl.querySelectorAll<HTMLElement>('.color-bar');
				gsap.fromTo(
					bars,
					{ clipPath: 'inset(100% 0 0 0)' },
					{
						clipPath: 'inset(0% 0 0 0)',
						scrollTrigger: {
							trigger: colorSectionEl,
							start: 'top 60%',
							toggleActions: 'play none none reverse'
						},
						duration: 1.1,
						ease: 'power3.out',
						stagger: 0.14
					}
				);

				// Color bar text: fade in after bars finish revealing
				const texts = colorSectionEl.querySelectorAll<HTMLElement>('.color-bar-text');
				gsap.from(texts, {
					scrollTrigger: {
						trigger: colorSectionEl,
						start: 'top 60%',
						toggleActions: 'play none none reverse'
					},
					opacity: 0,
					y: 12,
					duration: 0.6,
					ease: 'power2.out',
					stagger: 0.14,
					delay: 0.55
				});
			}
		}, mainEl);

		return () => {
			ctx.revert();
			cursorText.value = 'DRAVV';
		};
	});
</script>

<SeoMeta
	title={`${brand.name} · Manual de Marca`}
	description={`Manual de marca do ${brand.name}. ${brand.tagline.pt}.`}
	path="/dravv"
	image="dravv"
/>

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

<main bind:this={mainEl} class="relative min-h-dvh w-full bg-[#ebebeb] px-6 pb-32">
	<img
		src="/brand/dravv/dravv-mascot.png"
		alt=""
		aria-hidden="true"
		class="pointer-events-none fixed top-10 right-10 z-0 w-64 opacity-10 blur-xs select-none"
	/>

	<div class="relative z-1 mx-auto flex max-w-5xl flex-col gap-24">
		<!-- Hero -->
		<header
			data-ruler={isPt ? 'Início' : 'Intro'}
			class="scroll-hidden flex min-h-[85dvh] flex-col justify-center gap-5"
			use:animateOnScroll={{ visibleClass: 'is-visible', once: true, rootMargin: '0px' }}
		>
			<span class="text-[11px] tracking-[0.2em] text-emerald-700 uppercase">
				{brand.name} · {brand.year}
			</span>

			<img
				src={dravvLogo}
				alt={brand.name}
				class="h-14 w-fit object-contain sm:h-20"
			/>

			<p class="max-w-xl text-lg text-neutral-600">
				{isPt ? brand.tagline.pt : brand.tagline.en}
			</p>
		</header>

		<!-- Logos -->
		<div
			bind:this={logosSectionEl}
			class="scroll-hidden"
			use:animateOnScroll={{
				visibleClass: 'is-visible',
				once: true,
				rootMargin: '0px 0px -25% 0px',
				threshold: 0.2
			}}
		>
			<Logos logos={brand.logos} accent={brand.accent} colors={brand.colors} />
		</div>

		<!-- Colors — GSAP controlled, bar rise animation -->
		<section bind:this={colorSectionEl} data-ruler={isPt ? 'Cores' : 'Colors'} class="flex min-h-[80dvh] flex-col justify-center">
			<div class="flex w-full flex-col sm:flex-row">
				{#each brand.colors as color (color.value + color.role)}
					{@const light = isLightHex(color.value)}
					<button
						type="button"
						onclick={() => copyColor(color.value)}
						onmouseenter={() => (cursorText.value = isPt ? 'COPIAR' : 'COPY')}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						style="background-color: {color.value};"
						class="color-bar group relative flex min-h-40 flex-1 flex-col justify-between p-5 text-left transition-all duration-300 sm:min-h-[60dvh] sm:hover:flex-[1.3] lg:cursor-none {light ? 'text-black' : 'text-white'}"
					>
						<div class="color-bar-text flex items-start justify-between gap-2">
							<span class="font-mono text-xs tracking-wider uppercase opacity-80">
								{color.value}
							</span>
							{#if copiedHex === color.value}
								<span class="px-1.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase {light ? 'bg-black text-white' : 'bg-white text-black'}">
									{isPt ? 'Copiado' : 'Copied'}
								</span>
							{/if}
						</div>

						<div class="color-bar-text flex flex-col gap-1.5">
							<h3 class="text-sm font-medium">
								{isPt ? color.name.pt : color.name.en}
							</h3>
							{#if color.rgb || color.cmyk}
								<dl class="flex flex-col gap-0.5 font-mono text-[10px] opacity-60">
									{#if color.rgb}<div><dt class="inline">RGB </dt><dd class="inline">{color.rgb}</dd></div>{/if}
									{#if color.cmyk}<div><dt class="inline">CMYK </dt><dd class="inline">{color.cmyk}</dd></div>{/if}
								</dl>
							{/if}
						</div>
					</button>
				{/each}
			</div>
		</section>

		<!-- Typography -->
		<div
			class="scroll-hidden"
			use:animateOnScroll={{
				visibleClass: 'is-visible',
				once: true,
				rootMargin: '0px 0px -25% 0px',
				threshold: 0.2
			}}
		>
			<Typography fonts={brand.typography} accent={brand.accent} colors={brand.colors} />
		</div>

		<!-- Cursor demo -->
		<section
			data-ruler="Cursor"
			class="scroll-hidden flex min-h-[70dvh] flex-col justify-center"
			use:animateOnScroll={{
				visibleClass: 'is-visible',
				once: true,
				rootMargin: '0px 0px -25% 0px',
				threshold: 0.2
			}}
		>
			<div class="grid gap-4 sm:grid-cols-2">
				<input
					type="text"
					maxlength="16"
					aria-label="Cursor"
					bind:value={customCursorLabel}
					class="border-0 bg-neutral-950 px-5 py-6 text-xs text-white uppercase focus:ring-0"
				/>

				<div
					role="region"
					aria-label="Cursor"
					onmouseenter={() => (cursorText.value = customCursorLabel.toUpperCase() || 'DRAVV')}
					onmouseleave={() => (cursorText.value = 'DRAVV')}
					class="flex items-center justify-center bg-neutral-950 px-5 py-6 font-mono text-xs text-emerald-400 lg:cursor-none"
				>
					▶ [ {customCursorLabel.toUpperCase() || 'DRAVV'} ]
				</div>
			</div>
		</section>
	</div>
	<!-- This page has no BrandFooter (its site footer is fixed and doesn't animate): this marker
	     after the last section reveals the ruler, with the footer's settings. -->
	<div aria-hidden="true" class="h-px" use:animateOnScroll={{ ...FOOTER_REVEAL, onEnter: revealSectionRuler }}></div>

	<SectionRuler />
</main>

<Footer />
