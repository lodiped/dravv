<script lang="ts">
	import Dravv from '$lib/assets/dravv.png';
	import { onMount } from 'svelte';
	import { checkLang, lang } from '$lib/lang.svelte';
	import Sapo from '$lib/assets/sapo.png';
	import Header from '$lib/components/Header.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import Mouse from '$lib/components/Mouse.svelte';

	let catchText = $derived(lang.value === 'pt' ? 'Campanhas' : 'Campaigns');
	onMount(() => {
		checkLang();
	});
</script>

<Mouse />
<svelte:head>
	<title>Estúdio DRAVV</title>
</svelte:head>

<Header />

<div class="flex min-h-screen w-full flex-col items-center justify-center gap-10 p-10">
	<img
		class="pointer-events-none absolute top-7 right-10 z-0 w-70 opacity-10 blur-xs drop-shadow-2xl"
		src={Sapo}
		alt=""
	/>
	<img class=" pointer-events-none z-1 drop-shadow-xl" src={Dravv} alt="Logo Estúdio DRAW" />
	<p>Branding, {catchText} & Web Design</p>
</div>

<Footer />
