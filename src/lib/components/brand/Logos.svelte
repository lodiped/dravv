<script lang="ts">
	import { asset } from '$app/paths';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import type { BrandLogo } from '$lib/brands/types';

	let {
		logos,
		accent = '#10B981'
	}: {
		logos: BrandLogo[];
		accent?: string;
	} = $props();

	let isPt = $derived(lang.value !== 'en');

	function surfaceClass(surface: BrandLogo['surface']): string {
		if (surface === 'light') return 'bg-white';
		if (surface === 'grid') {
			return 'bg-neutral-950 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:16px_16px]';
		}
		return 'bg-neutral-950';
	}
</script>

<section class="flex min-h-[80dvh] flex-col justify-center">
	<div class="grid gap-10 md:grid-cols-2">
		{#each logos as logo (logo.id)}
			<article class="flex flex-col">
				<div class="flex h-72 items-center justify-center p-10 {surfaceClass(logo.surface)}">
					<img
						src={asset(logo.src)}
						alt={isPt ? logo.name.pt : logo.name.en}
						class="max-h-36 max-w-full object-contain"
					/>
				</div>

				<div class="flex items-baseline justify-between gap-4 pt-4">
					<h3 class="text-sm font-medium text-white">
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
									style="color: {accent};"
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
