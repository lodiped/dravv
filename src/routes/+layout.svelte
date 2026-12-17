<script lang="ts">
	import './layout.css';
	import Mouse from '$lib/components/Mouse.svelte';

	let { children } = $props();
</script>

<svelte:head><link rel="icon" href="/favicon.ico" sizes="any" /></svelte:head>
<Mouse />
{@render children()}
