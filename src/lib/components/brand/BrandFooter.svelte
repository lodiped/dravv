<script lang="ts">
	import { onMount } from 'svelte';
	import { asset, resolve } from '$app/paths';
	import dravvLogo from '$lib/assets/dravvlogo.svg';
	import { animateOnScroll } from '$lib/animate.svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import Downloads from './Downloads.svelte';
	import { FOOTER_REVEAL, revealSectionRuler } from '$lib/sectionRuler.svelte';
	import type { BrandColor, BrandDownloads } from '$lib/brands/types';

	let {
		logoSrc,
		brandName,
		accent,
		colors = [],
		downloads
	}: {
		logoSrc?: string;
		brandName: string;
		accent: string;
		colors?: BrandColor[];
		/** ZIP / Google Drive buttons shown centered under the two logos. */
		downloads?: BrandDownloads;
	} = $props();

	let isPt = $derived(lang.value !== 'en');
	let viewportHeight = $state<number | null>(null);

	function updateViewportHeight() {
		viewportHeight = window.innerHeight;
	}

	onMount(() => {
		updateViewportHeight();
		window.addEventListener('resize', updateViewportHeight);
		return () => {
			window.removeEventListener('resize', updateViewportHeight);
		};
	});
</script>

<footer
	style={viewportHeight ? `min-height: ${viewportHeight}px;` : undefined}
	class="flex min-h-dvh w-full items-center justify-center px-6"
>
	<div
		use:animateOnScroll={{
			visibleClass: '!opacity-100 !blur-none !scale-100',
			...FOOTER_REVEAL,
			onEnter: revealSectionRuler
		}}
		class="flex scale-95 flex-col items-center gap-14 opacity-0 blur-md transition-all duration-1500 ease-out sm:gap-16"
	>
		<div class="flex flex-col items-center gap-10 sm:flex-row sm:gap-16">
		{#if logoSrc}
			<img
				src={asset(logoSrc)}
				alt={brandName}
				class="h-16 w-auto max-w-[65vw] object-contain sm:h-24 sm:max-w-[36vw]"
			/>
		{/if}

		<span
			aria-hidden="true"
			class="h-px w-16 sm:h-24 sm:w-px"
			style="background-color: {accent}; opacity: 0.45;"
		></span>

		<a
			href={resolve('/')}
			aria-label="Estúdio DRAVV"
			onmouseenter={() => (cursorText.value = isPt ? 'INÍCIO' : 'HOME')}
			onmouseleave={() => (cursorText.value = 'DRAVV')}
			class="transition-opacity duration-300 hover:opacity-80 lg:cursor-none"
		>
			<img src={dravvLogo} alt="DRAVV" class="h-12 w-auto object-contain sm:h-18" />
		</a>
		</div>

		<Downloads {downloads} {accent} {colors} />
	</div>
</footer>
