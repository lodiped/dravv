<script lang="ts">
	import { sectionEntrance } from '$lib/sectionEntrance';
	import ClearSpaceDiagram from './ClearSpaceDiagram.svelte';
	import { lang } from '$lib/lang.svelte';
	import { sectionTheme } from '$lib/brands/palette';
	import type { BrandClearSpace, BrandColor } from '$lib/brands/types';

	let {
		clearspace = [],
		accent,
		colors = [],
		background
	}: {
		clearspace?: BrandClearSpace[];
		accent: string;
		colors?: BrandColor[];
		/** Section background (hex). Optional: without it the section keeps the page background; with it, the items inside take this color too. */
		background?: string;
	} = $props();

	let isPt = $derived(lang.value !== 'en');
	let theme = $derived(sectionTheme(colors, accent, background));
</script>

{#if clearspace.length > 0}
	<div class="overflow-x-clip">
		<section
	data-ruler={isPt ? 'Área de Respiro' : 'Clear Space'}
			use:sectionEntrance={'left'}
			class="w-full py-28 md:py-40"
			style:background-color={theme.bg}
		>
			<div class="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 md:px-12">
				<h2 class="text-2xl font-semibold tracking-tight sm:text-3xl" style:color={theme.fg}>
					{isPt ? 'Área de Respiro' : 'Clear Space'}
				</h2>

				<div class="grid grid-cols-1 gap-8 {clearspace.length > 1 ? 'lg:grid-cols-2 lg:items-center' : ''}">
					{#each clearspace as item (item.id)}
						<ClearSpaceDiagram {item} {accent} {colors} {background} />
					{/each}
				</div>
			</div>
		</section>
	</div>
{/if}
