<script lang="ts">
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import type { BrandColor } from '$lib/brands/types';

	let {
		colors,
		title
	}: {
		colors: BrandColor[];
		title?: string;
	} = $props();

	let isPt = $derived(lang.value !== 'en');
	let copiedHex = $state<string | null>(null);

	async function copyColor(hex: string) {
		try {
			await navigator.clipboard.writeText(hex);
			copiedHex = hex;
			cursorText.value = isPt ? 'COPIADO!' : 'COPIED!';
			setTimeout(() => {
				if (copiedHex === hex) copiedHex = null;
			}, 1400);
		} catch {
			// Clipboard unavailable in restricted contexts
		}
	}
</script>

<section class="flex flex-col gap-8">
	<div class="flex items-baseline justify-between">
		<h2 class="text-xs font-medium tracking-[0.2em] text-neutral-500 uppercase">
			{title ?? (isPt ? 'Paleta Cromática' : 'Color Palette')}
		</h2>
		<span class="text-[11px] text-neutral-600 uppercase">
			{isPt ? 'Clique para copiar' : 'Click to copy'}
		</span>
	</div>

	<div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
		{#each colors as color (color.value + color.role)}
			<button
				type="button"
				onclick={() => copyColor(color.value)}
				onmouseenter={() => (cursorText.value = isPt ? 'COPIAR' : 'COPY')}
				onmouseleave={() => (cursorText.value = 'DRAVV')}
				class="group flex flex-col text-left lg:cursor-none"
			>
				<div class="relative h-28 w-full" style="background-color: {color.value};">
					<span
						class="absolute top-2.5 left-2.5 bg-black/75 px-2 py-0.5 text-[10px] tracking-widest text-white uppercase"
					>
						{color.role}
					</span>
					{#if copiedHex === color.value}
						<span
							class="absolute right-2.5 bottom-2.5 bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-black uppercase"
						>
							{isPt ? 'Copiado' : 'Copied'}
						</span>
					{/if}
				</div>

				<div class="flex flex-col gap-1.5 pt-3">
					<div class="flex items-baseline justify-between gap-2">
						<h3 class="text-sm font-medium text-white">
							{isPt ? color.name.pt : color.name.en}
						</h3>
						<span class="font-mono text-xs text-neutral-400 uppercase">{color.value}</span>
					</div>

					{#if color.usage}
						<p class="text-xs leading-relaxed text-neutral-500">
							{isPt ? color.usage.pt : color.usage.en}
						</p>
					{/if}

					{#if color.rgb || color.cmyk}
						<dl class="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] text-neutral-600">
							{#if color.rgb}
								<div>
									<dt class="inline">RGB</dt>
									<dd class="inline text-neutral-400">{color.rgb}</dd>
								</div>
							{/if}
							{#if color.cmyk}
								<div>
									<dt class="inline">CMYK</dt>
									<dd class="inline text-neutral-400">{color.cmyk}</dd>
								</div>
							{/if}
						</dl>
					{/if}
				</div>
			</button>
		{/each}
	</div>
</section>
