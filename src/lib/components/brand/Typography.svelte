<script lang="ts">
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import type { BrandTypeface } from '$lib/brands/types';

	let {
		fonts,
		title
	}: {
		fonts: BrandTypeface[];
		title?: string;
	} = $props();

	let isPt = $derived(lang.value !== 'en');
	let activeWeights = $state<Record<string, number>>({});
	let customTexts = $state<Record<string, string>>({});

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

<section class="flex flex-col gap-8">
	<div class="flex items-baseline justify-between">
		<h2 class="text-xs font-medium tracking-[0.2em] text-neutral-500 uppercase">
			{title ?? (isPt ? 'Tipografia' : 'Typography')}
		</h2>
		<span class="text-[11px] text-neutral-600 uppercase">
			{isPt ? 'Clique no texto para testar' : 'Click specimen to type'}
		</span>
	</div>

	<div class="flex flex-col gap-10">
		{#each fonts as font (font.name)}
			{@const weight = getWeight(font)}
			<div class="flex flex-col gap-5">
				<div class="flex flex-wrap items-baseline justify-between gap-4">
					<div>
						<p class="mb-1 text-[11px] tracking-[0.16em] text-emerald-500 uppercase">
							{isPt ? font.role.pt : font.role.en}
						</p>
						<h3 class="text-2xl font-semibold tracking-tight text-white">{font.name}</h3>
						{#if font.classification || font.source}
							<p class="mt-0.5 text-xs text-neutral-600">
								{[font.classification, font.source].filter(Boolean).join(' · ')}
							</p>
						{/if}
					</div>

					<div class="flex flex-wrap gap-4">
						{#each font.weights as w (w.value)}
							<button
								type="button"
								onclick={() => (activeWeights[font.name] = w.value)}
								onmouseenter={() => (cursorText.value = String(w.value))}
								onmouseleave={() => (cursorText.value = 'DRAVV')}
								class="text-xs uppercase transition lg:cursor-none {weight === w.value
									? 'font-semibold text-emerald-400'
									: 'text-neutral-500 hover:text-white'}"
							>
								{w.label}
								{w.value}
							</button>
						{/each}
					</div>
				</div>

				<input
					type="text"
					aria-label={font.name}
					value={getText(font)}
					oninput={(e) => (customTexts[font.name] = e.currentTarget.value)}
					style="font-family: {font.fontFamily}; font-weight: {weight};"
					class="w-full border-0 bg-transparent p-0 text-3xl leading-tight tracking-tight text-white focus:ring-0 sm:text-4xl"
				/>

				<p
					class="text-sm tracking-widest text-neutral-600"
					style="font-family: {font.fontFamily}; font-weight: {weight};"
				>
					ABCDEFGHIJKLMNOPQRSTUVWXYZ · abcdefghijklmnopqrstuvwxyz · 0123456789
				</p>
			</div>
		{/each}
	</div>
</section>
