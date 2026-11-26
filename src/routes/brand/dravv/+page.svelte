<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Header from '$lib/components/Header.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import Mouse from '$lib/components/Mouse.svelte';
	import Colors from '$lib/components/brand/Colors.svelte';
	import Typography from '$lib/components/brand/Typography.svelte';
	import Logos from '$lib/components/brand/Logos.svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import { checkLang, lang } from '$lib/lang.svelte';
	import brand from '$lib/brands/dravv.json';

	let isPt = $derived(lang.value !== 'en');
	let customCursorLabel = $state('EXPLORAR');

	onMount(() => {
		checkLang();
		cursorText.value = 'DRAVV';
		return () => {
			cursorText.value = 'DRAVV';
		};
	});
</script>

<Mouse />

<svelte:head>
	<title>{brand.name} · {isPt ? 'Manual da Marca' : 'Brand Guidelines'}</title>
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

<main class="relative min-h-dvh w-full bg-black px-6 pt-32 pb-32 lg:pt-40">
	<img
		src="/brand/dravv/dravv-mascot.png"
		alt=""
		aria-hidden="true"
		class="pointer-events-none fixed top-10 right-10 z-0 w-64 opacity-10 blur-xs select-none"
	/>

	<div class="relative z-1 mx-auto flex max-w-4xl flex-col gap-24">
		<!-- Hero -->
		<header class="flex flex-col gap-6">
			<span class="text-[11px] tracking-[0.2em] text-emerald-500 uppercase">
				{brand.name} · {brand.year}
			</span>

			<img
				src="/brand/dravv/dravv-logo.png"
				alt={brand.name}
				class="h-14 w-fit object-contain sm:h-16"
			/>

			<p class="max-w-xl text-xl font-medium tracking-tight text-white sm:text-2xl">
				{isPt ? brand.tagline.pt : brand.tagline.en}
			</p>

			<p class="max-w-lg text-sm leading-relaxed text-neutral-400">
				{isPt ? brand.summary.pt : brand.summary.en}
			</p>
		</header>

		<!-- Componentes padronizados -->
		<Logos logos={brand.logos} />

		<Colors colors={brand.colors} />

		<Typography fonts={brand.typography} />

		<!-- Seção customizada exclusiva desta rota -->
		<section class="flex flex-col gap-8">
			<div class="flex items-baseline justify-between">
				<h2 class="text-xs font-medium tracking-[0.2em] text-neutral-500 uppercase">
					{isPt ? 'Sistema Interativo · Cursor' : 'Interactive System · Cursor'}
				</h2>
				<span class="text-[11px] text-emerald-500 uppercase">
					{isPt ? 'Seção exclusiva DRAVV' : 'Bespoke DRAVV section'}
				</span>
			</div>

			<div class="grid gap-8 sm:grid-cols-2">
				<div class="flex flex-col justify-between gap-6">
					<div>
						<h3 class="text-base font-medium text-white">
							{isPt ? 'Cursor Contextual [ LABEL ]' : 'Contextual Cursor [ LABEL ]'}
						</h3>
						<p class="mt-2 text-xs leading-relaxed text-neutral-500">
							{isPt
								? 'Em desktop, o ponteiro nativo dá lugar a um indicador tipográfico que muda conforme a ação sobre o elemento.'
								: 'On desktop, the native pointer gives way to a typographic indicator that adapts to each interactive target.'}
						</p>
					</div>

					<label class="flex flex-col gap-2 text-[11px] text-neutral-500 uppercase">
						<span>{isPt ? 'Testar rótulo' : 'Test label'}</span>
						<input
							type="text"
							maxlength="16"
							bind:value={customCursorLabel}
							class="border-0 bg-neutral-950 px-3 py-2.5 text-xs text-white uppercase focus:ring-0"
						/>
					</label>
				</div>

				<div
					role="region"
					aria-label={isPt ? 'Área de teste do cursor' : 'Cursor test area'}
					onmouseenter={() => (cursorText.value = customCursorLabel.toUpperCase() || 'DRAVV')}
					onmouseleave={() => (cursorText.value = 'DRAVV')}
					class="flex min-h-40 flex-col items-center justify-center bg-neutral-950 p-6 text-center lg:cursor-none"
				>
					<span class="text-[11px] tracking-[0.2em] text-neutral-500 uppercase">
						{isPt ? 'Passe o mouse aqui' : 'Hover this area'}
					</span>
					<span class="mt-2 font-mono text-sm text-emerald-400">
						▶ [ {customCursorLabel.toUpperCase() || 'DRAVV'} ]
					</span>
				</div>
			</div>
		</section>
	</div>
</main>

<Footer />
