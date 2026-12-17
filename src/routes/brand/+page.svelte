<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Header from '$lib/components/Header.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import { checkLang, lang } from '$lib/lang.svelte';
	import { brands } from '$lib/brands';
	import SeoMeta from '$lib/components/SeoMeta.svelte';

	let isPt = $derived(lang.value !== 'en');

	onMount(() => {
		checkLang();
		cursorText.value = 'DRAVV';
	});
</script>

<SeoMeta
	title={isPt ? 'Manuais de Marca · Estúdio DRAVV' : 'Brand Guidelines · Estúdio DRAVV'}
	description="Manuais de marca criados pelo Estúdio DRAVV."
	path="/brand"
	image="home"
/>

<Header />

<main class="min-h-dvh w-full bg-[#ebebeb] px-6 pt-32 pb-32 lg:pt-40">
	<div class="mx-auto max-w-4xl">
		<div class="mb-12">
			<h1 class="text-4xl font-semibold tracking-tight text-[#111111] lg:text-5xl">
				{isPt ? 'Manuais de Marca' : 'Brand Guidelines'}
			</h1>
			<p class="mt-3 max-w-md text-sm leading-relaxed text-neutral-600">
				{isPt
					? 'Diretrizes visuais, sistemas tipográficos, paletas e arquivos oficiais em formato web.'
					: 'Visual systems, typography, color palettes, and official assets built as living web pages.'}
			</p>
		</div>

		<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each brands as brand (brand.slug)}
				<li>
					<a
						href={resolve(`/${brand.slug}`)}
						onmouseenter={() => (cursorText.value = isPt ? 'ABRIR' : 'OPEN')}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						class="group flex h-full flex-col gap-4 bg-white/70 p-5 transition hover:border-emerald-600/40 hover:bg-white lg:cursor-none"
					>
						<div class="flex h-32 items-center justify-center p-6">
							{#if brand.logos[0]}
								<img
									src={brand.logos[0].src}
									alt={brand.name}
									class="max-h-14 max-w-full object-contain transition duration-300 group-hover:scale-105"
								/>
							{/if}
						</div>

						<div class="flex flex-1 flex-col gap-1.5">
							<div
								class="flex items-center justify-between text-[10px] tracking-[0.18em] uppercase"
							>
								<span class="font-medium text-emerald-700">{brand.year}</span>
								<div class="flex gap-1">
									{#each brand.colors.slice(0, 4) as c (c.value)}
										<span class="h-2.5 w-2.5" style="background-color: {c.value};"></span>
									{/each}
								</div>
							</div>

							<h2 class="text-base font-semibold text-[#111111]">{brand.name}</h2>
							<p class="text-xs leading-relaxed text-neutral-600">
								{isPt ? brand.summary.pt : brand.summary.en}
							</p>
						</div>
					</a>
				</li>
			{/each}
		</ul>
	</div>
</main>

<Footer />
