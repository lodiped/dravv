<script lang="ts">
	import { Pencil } from '@lucide/svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import { brandTones, pickContrast, rgba, toHex } from '$lib/brands/palette';
	import type { BrandColor, BrandTypeface } from '$lib/brands/types';

	const SPECIMEN_ROWS = [
		'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
		'abcdefghijklmnopqrstuvwxyz',
		'0123456789'
	] as const;

	let {
		fonts,
		accent,
		background,
		colors = []
	}: {
		fonts: BrandTypeface[];
		accent: string;
		/** Page background (hex). Set it on light pages: text and cards flip to read on it. */
		background?: string;
		colors?: BrandColor[];
	} = $props();

	// Text sits on the page's dark background: everything is a shade of the brand's lightest tone.
	let tones = $derived(brandTones(colors, accent, background));
	let vars = $derived(
		[
			`--t-ink: ${toHex(tones.ink)}`,
			`--t-soft: ${rgba(tones.ink, 0.8)}`,
			`--t-dim: ${rgba(tones.ink, 0.6)}`,
			`--t-faint: ${rgba(tones.ink, 0.35)}`,
			`--t-line: ${rgba(tones.ink, 0.1)}`,
			`--t-line-mid: ${rgba(tones.ink, 0.25)}`,
			`--t-line-strong: ${rgba(tones.ink, 0.45)}`,
			`--t-chip: ${rgba(tones.ink, 0.03)}`,
			`--t-chip-line: ${rgba(tones.ink, 0.15)}`,
			`--t-loupe: ${rgba(tones.surface, 0.95)}`
		].join('; ')
	);
	let accentHex = $derived(toHex(tones.accent));
	let onAccent = $derived(toHex(pickContrast(tones.accent, tones.ink, tones.surface)));

	const LOUPE_SIZE = 136;
	const LOUPE_HALF = LOUPE_SIZE / 2;
	const LOUPE_ZOOM = 4.5;

	let isPt = $derived(lang.value !== 'en');
	let activeWeights = $state<Record<string, number>>({});
	let customTexts = $state<Record<string, string>>({});
	let loupe = $state<{ font: string; x: number; y: number; width: number } | null>(null);

	function handleGridMove(fontName: string, e: MouseEvent) {
		const el = e.currentTarget as HTMLElement;
		const rect = el.getBoundingClientRect();
		loupe = {
			font: fontName,
			x: e.clientX - rect.left,
			y: e.clientY - rect.top,
			width: rect.width
		};
	}

	function getWeight(font: BrandTypeface): number {
		return activeWeights[font.name] ?? font.weights[0]?.value ?? 400;
	}

	function getText(font: BrandTypeface): string {
		const fallback = font.sample
			? isPt
				? font.sample.pt
				: font.sample.en
			: 'Aa Bb Cc Dd Ee Ff Gg 0123456789';
		return customTexts[font.name] ?? fallback;
	}
</script>

<section
	data-ruler={isPt ? 'Tipografia' : 'Typography'}
	style={vars}
	class="mx-auto flex min-h-[80dvh] w-full max-w-5xl flex-col justify-center gap-30 sm:gap-36"
>
	{#each fonts as font (font.name)}
		{@const weight = getWeight(font)}
		<div class="flex flex-col gap-7">
			<div class="flex flex-wrap items-baseline justify-between gap-4">
				<h3
					class="text-xl font-semibold tracking-tight text-(--t-ink)"
					style="font-family: {font.fontFamily};"
				>
					{font.name}
				</h3>

				<div class="flex flex-wrap gap-2">
					{#each font.weights as w (w.value)}
						{@const active = weight === w.value}
						<button
							type="button"
							onclick={() => (activeWeights[font.name] = w.value)}
							onmouseenter={() => (cursorText.value = String(w.value))}
							onmouseleave={() => (cursorText.value = 'DRAVV')}
							style="font-family: {font.fontFamily}; font-weight: {w.value}; {active
								? `background-color: ${accentHex}; border-color: ${accentHex}; color: ${onAccent};`
								: ''}"
							class="border px-3 py-1.5 text-xs tracking-wider uppercase transition lg:cursor-none {active
								? ''
								: 'border-(--t-chip-line) bg-(--t-chip) text-(--t-soft) hover:border-(--t-line-strong) hover:text-(--t-ink)'}"
						>
							{w.label}
							{w.value}
						</button>
					{/each}
				</div>
			</div>

			<div
				class="group/input relative flex items-center border-b border-(--t-line) pb-2 transition-colors focus-within:border-(--t-line-strong) hover:border-(--t-line-mid)"
			>
				<input
					type="text"
					aria-label={font.name}
					value={getText(font)}
					oninput={(e) => (customTexts[font.name] = e.currentTarget.value)}
					onmouseenter={() => (cursorText.value = isPt ? 'EDITAR' : 'EDIT')}
					onmouseleave={() => (cursorText.value = 'DRAVV')}
					style="font-family: {font.fontFamily}; font-weight: {weight};"
					class="w-full border-0 bg-transparent p-0 pr-8 text-4xl leading-tight tracking-tight text-(--t-ink) focus:ring-0 sm:text-5xl lg:cursor-none"
				/>
				<Pencil
					size={14}
					strokeWidth={1.6}
					class="pointer-events-none shrink-0 text-(--t-faint) transition-colors group-focus-within/input:text-(--t-ink) group-hover/input:text-(--t-dim)"
				/>
			</div>

			{#snippet specimenGrid(textClass: string)}
				<div class="flex flex-col gap-1.5">
					{#each SPECIMEN_ROWS as chars (chars)}
						<div class="grid grid-cols-13 gap-y-1 sm:grid-cols-[repeat(26,minmax(0,1fr))]">
							{#each chars.split('') as char, i (`${chars}-${i}`)}
								<span class="flex h-7 items-center justify-center text-sm sm:text-base {textClass}">
									{char}
								</span>
							{/each}
						</div>
					{/each}
				</div>
			{/snippet}

			<div
				role="presentation"
				onmousemove={(e) => handleGridMove(font.name, e)}
				onmouseenter={() => (cursorText.hidden = true)}
				onmouseleave={() => {
					if (loupe?.font === font.name) loupe = null;
					cursorText.hidden = false;
				}}
				class="relative lg:cursor-none"
				style="font-family: {font.fontFamily}; font-weight: {weight};"
			>
				{@render specimenGrid('text-(--t-dim)')}

				{#if loupe?.font === font.name}
					<div
						aria-hidden="true"
						class="pointer-events-none absolute z-20 hidden -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border bg-(--t-loupe) shadow-[0_18px_45px_rgba(0,0,0,0.8)] sm:block"
						style="width: {LOUPE_SIZE}px; height: {LOUPE_SIZE}px; left: {loupe.x}px; top: {loupe.y}px; border-color: {rgba(tones.accent, 0.33)};"
					>
						<div
							style="width: {loupe.width}px; transform: translate({LOUPE_HALF -
								loupe.x * LOUPE_ZOOM}px, {LOUPE_HALF -
								loupe.y * LOUPE_ZOOM}px) scale({LOUPE_ZOOM}); transform-origin: 0 0;"
						>
							{@render specimenGrid('text-(--t-ink)')}
						</div>
					</div>
				{/if}
			</div>
		</div>
	{/each}
</section>
