<script lang="ts">
	import { sectionEntrance } from '$lib/sectionEntrance';
	import { onMount } from 'svelte';
	import { asset } from '$app/paths';
	import { lang } from '$lib/lang.svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import {
		STATUS_COLORS,
		brandTones,
		parseHex,
		pickContrast,
		rgba,
		sectionTheme,
		toHex
	} from '$lib/brands/palette';
	import {
		CSS_PX_PER_MM,
		screenCalibration,
		watchScreenCalibration
	} from '$lib/screenCalibration.svelte';
	import ScreenCalibrator from './ScreenCalibrator.svelte';
	import type { BrandColor, BrandMinimumSize } from '$lib/brands/types';

	let {
		items = [],
		accent,
		colors = [],
		background
	}: {
		items?: BrandMinimumSize[];
		accent: string;
		colors?: BrandColor[];
		/** Section background (hex). Optional: without it the section keeps the page background; with it, the items inside take this color too. */
		background?: string;
	} = $props();

	let isPt = $derived(lang.value !== 'en');
	let calibrator = $state<ScreenCalibrator | null>(null);

	onMount(() => watchScreenCalibration());

	let pxPerMm = $derived(screenCalibration.pxPerMm ?? CSS_PX_PER_MM);
	let pinched = $derived(screenCalibration.pinchZoom > 1.01);
	let isReal = $derived(screenCalibration.status === 'calibrated' && !pinched);

	// ── Palette ───────────────────────────────────────────────────────────────

	let tones = $derived(brandTones(colors, accent));
	let theme = $derived(sectionTheme(colors, accent, background));
	let surfaceHex = $derived(toHex(tones.surface));
	let ink = $derived(toHex(tones.ink));
	let soft = $derived(rgba(tones.ink, 0.65));
	let line = $derived(rgba(tones.ink, 0.16));
	let accentHex = $derived(toHex(tones.accent));
	let onAccent = $derived(toHex(pickContrast(tones.accent, tones.ink, tones.surface)));

	function panelColors(item: BrandMinimumSize) {
		const bg = (item.backgroundColor && parseHex(item.backgroundColor)) || tones.surface;
		const fg = pickContrast(bg, tones.ink, tones.surface);
		return { bg: toHex(bg), fg: toHex(fg), soft: rgba(fg, 0.65) };
	}

	const fmt = (n: number) => n.toLocaleString(isPt ? 'pt-BR' : 'en-US', { maximumFractionDigits: 2 });

	/** A calibration exists in localStorage (screenCalibration reads it on mount and on change). */
	let hasCalibration = $derived(screenCalibration.status !== 'none');
	let calibrateLabel = $derived(
		hasCalibration ? (isPt ? 'Recalibrar' : 'Recalibrate') : isPt ? 'Calibrar' : 'Calibrate'
	);

	let status = $derived.by(() => {
		if (pinched)
			return isPt
				? { title: 'Zoom de pinça ativo', body: 'Volte ao zoom normal para ver a logo no tamanho real.' }
				: { title: 'Pinch zoom is on', body: 'Zoom back out to see the logo at its real size.' };
		if (screenCalibration.status === 'calibrated')
			return isPt
				? {
						title: 'Você calibrou esta tela',
						body: 'O tamanho mostrado segue a calibração que você fez. Se a medida não bater com a régua, recalibre.'
					}
				: {
						title: 'You calibrated this screen',
						body: "The size shown follows the calibration you made. If it doesn't match a ruler, recalibrate."
					};
		if (screenCalibration.status === 'other-screen')
			return isPt
				? {
						title: 'Calibrado em outra tela',
						body: 'Esta não parece a tela que foi calibrada. Recalibre para ver o tamanho real.'
					}
				: {
						title: 'Calibrated on another screen',
						body: "This doesn't look like the calibrated screen. Recalibrate to see the real size."
					};
		return isPt
			? {
					title: 'Calibre sua tela',
					body: 'Cada tela tem uma densidade diferente, então a logo aparece em tamanho aproximado. Calibre com um cartão para ver a redução mínima em tamanho real.'
				}
			: {
					title: 'Calibrate your screen',
					body: 'Every screen has a different density, so the logo is shown at an approximate size. Calibrate with a card to see the minimum size for real.'
				};
	});
</script>

{#if items.length > 0}
	<div class="overflow-x-clip">
		<section
	data-ruler={isPt ? 'Redução Mínima' : 'Minimum Size'}
			use:sectionEntrance={'right'}
			class="w-full py-28 md:py-40"
			style:background-color={theme.bg}
		>
			<div class="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 md:px-12">
			<h2 class="text-2xl font-semibold tracking-tight sm:text-3xl" style:color={theme.fg}>
				{isPt ? 'Redução Mínima' : 'Minimum Size'}
			</h2>

			<!-- One bordered box (a dark card on the colored section): the logo display(s) with the
			     calibration bar attached to the bottom -->
			<div
				class="flex flex-col border"
				style:border-color={line}
				style:background-color={surfaceHex}
			>
				{#each items as item, i (item.id)}
					{@const c = panelColors(item)}
					{@const widthPx = item.widthMm * pxPerMm}
					<figure
						class="flex flex-col gap-5 p-6 sm:p-10 {i > 0 ? 'border-t' : ''}"
						style:background-color={c.bg}
						style:border-color={line}
					>
						<div class="flex min-h-56 items-center justify-center overflow-hidden py-6">
							<div class="flex flex-col items-stretch gap-3" style:width="{widthPx}px">
								<!-- Width dimension line -->
								<div class="relative flex flex-col items-center gap-1.5">
									<span class="text-[11px] font-bold tracking-wide" style:color={accentHex}>
										{fmt(item.widthMm)} mm
									</span>
									<div class="relative h-2 w-full">
										<span class="absolute top-1/2 right-0 left-0 h-px -translate-y-1/2" style:background-color={accentHex}></span>
										<span class="absolute top-0 left-0 h-full w-px" style:background-color={accentHex}></span>
										<span class="absolute top-0 right-0 h-full w-px" style:background-color={accentHex}></span>
									</div>
								</div>
								<img
									src={asset(item.src)}
									alt={item.name ? (isPt ? item.name.pt : item.name.en) : item.id}
									class="block h-auto w-full"
								/>
							</div>
						</div>

						<figcaption class="flex flex-col gap-1 text-xs tracking-wide">
							<span class="text-sm font-semibold tracking-tight" style:color={c.fg}>
								{item.name ? (isPt ? item.name.pt : item.name.en) : item.id}
							</span>
							<span style:color={c.soft}>
								{isPt ? 'Largura mínima' : 'Minimum width'}: {fmt(item.widthMm)} mm{#if item.widthPx}
									{' '}· {fmt(item.widthPx)} px {isPt ? 'em telas' : 'on screens'}{/if}
							</span>
							{#if item.description}
								<p class="mt-2 max-w-prose text-sm leading-relaxed tracking-normal" style:color={c.soft}>
									{isPt ? item.description.pt : item.description.en}
								</p>
							{/if}
						</figcaption>
					</figure>
				{/each}

				<!-- Calibration bar -->
				<div
					class="flex flex-col gap-4 border-t px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-10"
					style:border-color={line}
				>
					<div class="flex items-start gap-3">
						<svg
							viewBox="0 0 24 24"
							class="mt-0.5 h-5 w-5 shrink-0"
							fill="none"
							stroke={isReal ? STATUS_COLORS.ok : STATUS_COLORS.error}
							stroke-width="3"
							stroke-linecap="round"
							stroke-linejoin="round"
							role="img"
							aria-label={isReal ? (isPt ? 'Calibrada' : 'Calibrated') : isPt ? 'Não calibrada' : 'Not calibrated'}
						>
							{#if isReal}
								<path d="M4 12.5l5 5L20 6.5" />
							{:else}
								<path d="M6 6l12 12M18 6L6 18" />
							{/if}
						</svg>
						<div class="flex flex-col gap-1">
							<p class="text-base font-semibold tracking-tight" style:color={ink}>{status.title}</p>
							<p class="max-w-prose text-sm leading-relaxed" style:color={soft}>{status.body}</p>
						</div>
					</div>
					<button
						type="button"
						onclick={() => calibrator?.openCalibrator()}
						onmouseenter={() => (cursorText.value = calibrateLabel.toUpperCase())}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						class="shrink-0 self-start border px-5 py-2.5 text-[11px] tracking-[0.18em] uppercase transition hover:opacity-80 sm:self-center lg:cursor-none w-full sm:w-auto"
						style:border-color={accentHex}
						style:background-color={hasCalibration ? 'transparent' : accentHex}
						style:color={hasCalibration ? accentHex : onAccent}
					>
						{calibrateLabel}
					</button>
				</div>
			</div>
			</div>
		</section>
	</div>

	<ScreenCalibrator bind:this={calibrator} {accent} {colors} />
{/if}
