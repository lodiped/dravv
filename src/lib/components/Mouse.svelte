<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { cursorText } from '$lib/cursor.svelte';
	import Play from 'virtual:icons/mdi/play';

	let x = $state(0);
	let y = $state(0);
	let visible = $state(false);

	function handleMouseMove(e: MouseEvent) {
		x = e.clientX;
		y = e.clientY;
		visible = true;
	}

	afterNavigate(() => {
		cursorText.value = 'DRAVV';
		cursorText.hidden = false;
	});
</script>

<svelte:window onmousemove={handleMouseMove} />

{#if visible && !cursorText.hidden}
	<div
		class="pointer-events-none fixed z-9999 hidden text-xs font-bold whitespace-nowrap text-white mix-blend-difference drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)] lg:flex"
		style="left: {x - 4}px; top: {y - 4}px;"
	>
		<Play /><span class="translate-y-1.25">[ {cursorText.value} ]</span>
	</div>
{/if}
