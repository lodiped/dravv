<script lang="ts">
	import { sectionEntrance } from '$lib/sectionEntrance';
	import ClearSpaceDiagram from './ClearSpaceDiagram.svelte';
	import { lang } from '$lib/lang.svelte';
	import { brandTones, toHex } from '$lib/brands/palette';
	import type { BrandClearSpace, BrandColor } from '$lib/brands/types';

	let {
		clearspace = [],
		accent,
		colors = []
	}: {
		clearspace?: BrandClearSpace[];
		accent: string;
		colors?: BrandColor[];
	} = $props();

	let isPt = $derived(lang.value !== 'en');
	let ink = $derived(toHex(brandTones(colors, accent).ink));
</script>

{#if clearspace.length > 0}
	<div class="overflow-x-clip">
		<section use:sectionEntrance={'left'} class="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-28 md:py-40 md:px-12">
			<div class="flex flex-col gap-2">
				<h2 class="text-2xl font-semibold tracking-tight sm:text-3xl" style:color={ink}>
					{isPt ? 'Área de Respiro' : 'Clear Space'}
				</h2>
			</div>

			<div class="grid grid-cols-1 gap-8 {clearspace.length > 1 ? 'lg:grid-cols-2' : ''}">
				{#each clearspace as item (item.id)}
					<ClearSpaceDiagram {item} {accent} {colors} />
				{/each}
			</div>
		</section>
	</div>
{/if}
