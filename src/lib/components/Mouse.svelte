<script>
	import { cursorText } from '$lib/cursor.svelte';
	import Play from 'virtual:icons/mdi/play';
	let x = $state(0);
	let y = $state(0);

	function handleMouseMove(e) {
		x = e.clientX;
		y = e.clientY;
	}
</script>

<svelte:window onmousemove={handleMouseMove} />

<div
	class="pointer-events-none fixed z-9999 hidden text-xs font-bold whitespace-nowrap text-white lg:flex"
	style="left: {x - 4}px; top: {y - 4}px;"
>
	<Play /><span class="translate-y-1.25">[ {cursorText.value} ]</span>
</div>
