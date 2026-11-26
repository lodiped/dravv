<script lang="ts">
	import { asset } from '$app/paths';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import type { BrandLogo } from '$lib/brands/types';

	let {
		logos,
		title
	}: {
		logos: BrandLogo[];
		title?: string;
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

<section class="flex flex-col gap-8">
	<div class="flex items-baseline justify-between">
		<h2 class="text-xs font-medium tracking-[0.2em] text-neutral-500 uppercase">
			{title ?? (isPt ? 'Logotipo & Símbolos' : 'Logo & Marks')}
		</h2>
		<span class="text-[11px] text-neutral-600 uppercase">
			{isPt ? 'Arquivos oficiais' : 'Official assets'}
		</span>
	</div>

	<div class="grid gap-8 md:grid-cols-2">
		{#each logos as logo (logo.id)}
			<article class="flex flex-col">
				<div class="flex h-52 items-center justify-center p-8 {surfaceClass(logo.surface)}">
					<img
						src={asset(logo.src)}
						alt={isPt ? logo.name.pt : logo.name.en}
						class="max-h-28 max-w-full object-contain"
					/>
				</div>

				<div class="flex flex-1 flex-col gap-1.5 pt-4">
					<div class="flex items-baseline justify-between gap-4">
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
										class="text-[11px] font-medium tracking-wider text-emerald-400 uppercase transition hover:text-white lg:cursor-none"
									>
										↓ {file.label}
									</a>
								{/each}
							</div>
						{/if}
					</div>

					{#if logo.description}
						<p class="text-xs leading-relaxed text-neutral-500">
							{isPt ? logo.description.pt : logo.description.en}
						</p>
					{/if}

					{#if logo.clearspace}
						<p class="text-[11px] text-neutral-600">
							{isPt ? logo.clearspace.pt : logo.clearspace.en}
						</p>
					{/if}
				</div>
			</article>
		{/each}
	</div>
</section>
