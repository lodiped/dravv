<script lang="ts">
	import { asset } from '$app/paths';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import { brandTones, pickContrast, toHex } from '$lib/brands/palette';
	import type { BrandColor, BrandDownloads } from '$lib/brands/types';

	let {
		downloads,
		accent,
		colors = []
	}: {
		downloads?: BrandDownloads;
		accent: string;
		colors?: BrandColor[];
	} = $props();

	let isPt = $derived(lang.value !== 'en');

	let tones = $derived(brandTones(colors, accent));
	let accentHex = $derived(toHex(tones.accent));
	let onAccent = $derived(toHex(pickContrast(tones.accent, tones.ink, tones.surface)));

	type Item = { href: string; external: boolean; label: string; cursor: string; primary: boolean };

	let items = $derived.by((): Item[] => {
		const list: Item[] = [];
		if (downloads?.zip) {
			list.push({
				href: asset(downloads.zip),
				external: false,
				label: isPt ? '↓ Baixar todas as logos (ZIP)' : '↓ Download all logos (ZIP)',
				cursor: isPt ? 'BAIXAR ZIP' : 'DOWNLOAD ZIP',
				primary: true
			});
		}
		if (downloads?.drive) {
			list.push({
				href: downloads.drive,
				external: true,
				label: isPt ? '↗ Pasta no Google Drive' : '↗ Google Drive folder',
				cursor: isPt ? 'ABRIR DRIVE' : 'OPEN DRIVE',
				primary: !downloads.zip
			});
		}
		return list;
	});
</script>

{#if items.length > 0}
	<div class="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center">
		{#each items as item (item.href)}
			<a
				href={item.href}
				download={item.external ? undefined : ''}
				target={item.external ? '_blank' : undefined}
				rel={item.external ? 'noopener noreferrer' : undefined}
				onmouseenter={() => (cursorText.value = item.cursor)}
				onmouseleave={() => (cursorText.value = 'DRAVV')}
				class="border px-6 py-3 text-center text-xs font-medium tracking-[0.2em] uppercase transition hover:opacity-80 lg:cursor-none"
				style:border-color={accentHex}
				style:background-color={item.primary ? accentHex : 'transparent'}
				style:color={item.primary ? onAccent : accentHex}
			>
				{item.label}
			</a>
		{/each}
	</div>
{/if}
