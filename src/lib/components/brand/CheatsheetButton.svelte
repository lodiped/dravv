<script lang="ts">
	import { downloadBrandCheatsheet } from '$lib/brands/cheatsheet';
	import type { BrandData } from '$lib/brands/types';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';

	let { brand }: { brand: BrandData } = $props();

	let isPt = $derived(lang.value !== 'en');
	let generating = $state(false);

	async function handleDownload() {
		if (generating) return;
		generating = true;
		try {
			await downloadBrandCheatsheet(brand, isPt);
		} finally {
			generating = false;
		}
	}
</script>

<button
	type="button"
	disabled={generating}
	onclick={handleDownload}
	onmouseenter={() => (cursorText.value = 'PDF')}
	onmouseleave={() => (cursorText.value = 'DRAVV')}
	class="border border-white/15 bg-neutral-950 px-6 py-3 text-xs font-medium tracking-[0.2em] text-white uppercase transition hover:border-white/40 hover:bg-white hover:text-black disabled:opacity-40 lg:cursor-none"
>
	{#if generating}
		{isPt ? 'Gerando PDF...' : 'Generating PDF...'}
	{:else}
		↓ {isPt ? 'Cheatsheet (PDF)' : 'Cheatsheet (PDF)'}
	{/if}
</button>
