<script>
	import { saveLang, lang } from '$lib/lang.svelte';
	import { cursorText } from '$lib/cursor.svelte';
</script>

<header class="fixed top-0 z-20 flex w-full justify-between p-4 lg:p-10">
	<div class="flex gap-2">
		<button
			onmouseenter={() => (cursorText.value = 'PORTUGUÊS')}
			onmouseleave={() => (cursorText.value = 'DRAVV')}
			onclick={() => saveLang('pt')}
			class="cursor-none {lang.value === 'pt'
				? 'font-medium text-[#111111]'
				: 'text-neutral-500 hover:text-[#111111]'}"
			>PT</button
		>
		<span class="text-neutral-400">ǀ</span>
		<button
			onmouseenter={() => (cursorText.value = 'ENGLISH')}
			onmouseleave={() => (cursorText.value = 'DRAVV')}
			onclick={() => saveLang('en')}
			class="cursor-none {lang.value === 'en'
				? 'font-medium text-[#111111]'
				: 'text-neutral-500 hover:text-[#111111]'}"
			>EN</button
		>
	</div>
</header>
