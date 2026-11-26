<script>
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	let gotoText = $derived(lang.value === 'pt' ? 'VISITAR' : 'GO TO');
	let sendText = $derived(lang.value === 'pt' ? 'ENVIAR' : 'SEND');
</script>

<footer class="fixed bottom-0 flex w-full justify-between p-4 text-xs lg:p-10">
	<div class="flex gap-4 text-neutral-500 uppercase">
		<a
			onmouseenter={() => (cursorText.value = gotoText)}
			onmouseleave={() => (cursorText.value = 'DRAVV')}
			class="cursor-none hover:text-white"
			href="https://instagram.com/dravv.studio">Instagram</a
		>
		<a
			onmouseenter={() => (cursorText.value = sendText)}
			onmouseleave={() => (cursorText.value = 'DRAVV')}
			class="cursor-none hover:text-white"
			href="mailto:entregasdravv@gmail.com">E-mail</a
		>
	</div>
	<span class="text-neutral-500">Estúdio DRAVV 🇧🇷 &bullet; v0.0.1 &bullet; 2026</span>
</footer>
