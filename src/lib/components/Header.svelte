<script>
	import { saveLang, lang } from '$lib/lang.svelte';
	import { cursorText } from '$lib/cursor.svelte';
</script>

<header class="fixed top-0 flex w-full justify-between p-4 lg:p-10">
	<div class="flex gap-2">
		<button
			onmouseenter={() => (cursorText.value = 'PORTUGUÊS')}
			onmouseleave={() => (cursorText.value = 'DRAVV')}
			onclick={() => saveLang('pt')}
			class="cursor-none {lang.value === 'pt' ? 'text-white' : 'text-neutral-500 hover:text-white'}"
			>PT</button
		>
		<span class="text-neutral-500">ǀ</span>
		<button
			onmouseenter={() => (cursorText.value = 'ENGLISH')}
			onmouseleave={() => (cursorText.value = 'DRAVV')}
			onclick={() => saveLang('en')}
			class="cursor-none {lang.value === 'en' ? 'text-white' : 'text-neutral-500 hover:text-white'}"
			>EN</button
		>
	</div>
</header>
