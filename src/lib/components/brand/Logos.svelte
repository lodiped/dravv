<script lang="ts">
	import { asset } from '$app/paths';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import { brandTones, rgba, toHex } from '$lib/brands/palette';
	import type { BrandColor, BrandLogo } from '$lib/brands/types';

	let {
		logos,
		accent,
		colors = []
	}: {
		logos: BrandLogo[];
		accent: string;
		colors?: BrandColor[];
	} = $props();

	let isPt = $derived(lang.value !== 'en');
	let tones = $derived(brandTones(colors, accent));

	/** Card background from the brand: lightest tone for "light", darkest otherwise ("grid" adds a dot grid). */
	function surfaceStyle(surface: BrandLogo['surface']): string {
		if (surface === 'light') return `background-color: ${toHex(tones.ink)};`;
		const base = `background-color: ${toHex(tones.surface)};`;
		if (surface === 'grid') {
			return `${base} background-image: radial-gradient(${rgba(tones.ink, 0.08)} 1px, transparent 1px); background-size: 16px 16px;`;
		}
		return base;
	}
</script>

<section
	data-ruler="Logos" class="flex min-h-[80dvh] flex-col justify-center">
	<div class="grid gap-10 md:grid-cols-2">
		{#each logos as logo (logo.id)}
			<article class="flex flex-col">
				<div class="flex h-72 items-center justify-center p-10" style={surfaceStyle(logo.surface)}>
					<img
						src={asset(logo.src)}
						alt={isPt ? logo.name.pt : logo.name.en}
						class="max-h-36 max-w-full object-contain"
					/>
				</div>

				<div class="flex items-baseline justify-between gap-4 pt-4">
					<h3 class="text-sm font-medium" style:color={toHex(tones.ink)}>
						{isPt ? logo.name.pt : logo.name.en}
					</h3>

					{#if logo.downloads && logo.downloads.length > 0}
						<div class="flex flex-wrap gap-3">
							{#each logo.downloads as file (file.href + file.label)}
								<a
									href={asset(file.href)}
									download
									onmouseenter={() => (cursorText.value = isPt ? 'BAIXAR' : 'DOWNLOAD')}
									onmouseleave={() => (cursorText.value = 'DRAVV')}
									style:color={toHex(tones.accent)}
									class="text-[11px] font-medium tracking-wider uppercase transition hover:opacity-75 lg:cursor-none"
								>
									↓ {file.label}
								</a>
							{/each}
						</div>
					{/if}
				</div>
			</article>
		{/each}
	</div>
</section>
