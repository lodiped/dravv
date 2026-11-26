<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Header from '$lib/components/Header.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import Mouse from '$lib/components/Mouse.svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import { checkLang, lang } from '$lib/lang.svelte';
	import { brands } from '$lib/brands';

	let isPt = $derived(lang.value !== 'en');

	onMount(() => {
		checkLang();
		cursorText.value = 'DRAVV';
	});
</script>

<Mouse />

<svelte:head>
	<title>{isPt ? 'Manuais de Marca · Estúdio DRAVV' : 'Brand Guidelines · Estúdio DRAVV'}</title>
</svelte:head>

<Header />

<div class="fixed top-4 right-4 z-10 lg:top-10 lg:right-10">
	<a
		href={resolve('/')}
		onmouseenter={() => (cursorText.value = isPt ? 'INÍCIO' : 'HOME')}
		onmouseleave={() => (cursorText.value = 'DRAVV')}
		class="rounded-full border border-white/10 bg-neutral-950/70 px-3.5 py-1.5 text-xs tracking-wider text-neutral-400 uppercase backdrop-blur-md transition hover:border-white/25 hover:text-white lg:cursor-none"
	>
		← DRAVV
	</a>
</div>

<main class="min-h-dvh w-full bg-black px-6 pt-32 pb-32 lg:pt-40">
	<div class="mx-auto max-w-4xl">
		<div class="mb-12">
			<p class="mb-3 text-[11px] font-medium tracking-[0.2em] text-emerald-500 uppercase">
				{isPt ? 'ESTÚDIO DRAVV · ARCHIVE' : 'ESTÚDIO DRAVV · ARCHIVE'}
			</p>
			<h1 class="text-4xl font-semibold tracking-tight text-white lg:text-5xl">
				{isPt ? 'Manuais de Marca' : 'Brand Guidelines'}
			</h1>
			<p class="mt-3 max-w-md text-sm leading-relaxed text-neutral-400">
				{isPt
					? 'Diretrizes visuais, sistemas tipográficos, paletas e arquivos oficiais em formato web.'
					: 'Visual systems, typography, color palettes, and official assets built as living web pages.'}
			</p>
		</div>

		<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each brands as brand (brand.slug)}
				<li>
					<a
						href={resolve(`/brand/${brand.slug}`)}
						onmouseenter={() => (cursorText.value = isPt ? 'ABRIR' : 'OPEN')}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						class="group flex h-full flex-col gap-4 rounded-2xl border border-white/10 bg-neutral-950 p-5 transition hover:border-emerald-500/40 hover:bg-neutral-900 lg:cursor-none"
					>
						<div
							class="flex h-32 items-center justify-center rounded-xl border border-white/5 bg-black p-6"
						>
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
								<span class="font-medium text-emerald-500">{brand.year}</span>
								<div class="flex gap-1">
									{#each brand.colors.slice(0, 4) as c (c.value)}
										<span
											class="h-2.5 w-2.5 rounded-full border border-white/20"
											style="background-color: {c.value};"
										></span>
									{/each}
								</div>
							</div>

							<h2 class="text-base font-semibold text-white">{brand.name}</h2>
							<p class="text-xs leading-relaxed text-neutral-400">
								{isPt ? brand.summary.pt : brand.summary.en}
							</p>
						</div>

						<span
							class="text-[11px] font-medium tracking-wider text-neutral-500 uppercase transition group-hover:text-emerald-400"
						>
							{isPt ? 'Abrir manual →' : 'Open guidelines →'}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</div>
</main>

<Footer />
