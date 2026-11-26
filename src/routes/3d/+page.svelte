<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Header from '$lib/components/Header.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import Mouse from '$lib/components/Mouse.svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import { checkLang, lang } from '$lib/lang.svelte';
	import type { ProjectConfig } from '$lib/three/projectConfig';

	let isPt = $derived(lang.value !== 'en');

	type ProjectMeta = Pick<ProjectConfig, 'id' | 'name' | 'subtitle' | 'eyebrow'>;

	let projects = $state<ProjectMeta[]>([]);
	let loadError = $state<string | null>(null);
	let loading = $state(true);

	onMount(async () => {
		checkLang();
		cursorText.value = 'DRAVV';

		try {
			const indexRes = await fetch('/3d/projects/index.json');
			if (!indexRes.ok) throw new Error('index not found');
			const slugs = (await indexRes.json()) as string[];

			const results = await Promise.allSettled(
				slugs.map(async (slug) => {
					const r = await fetch(`/3d/projects/${slug}.json`);
					if (!r.ok) throw new Error(`${slug} not found`);
					const cfg = (await r.json()) as ProjectConfig;
					return { id: cfg.id, name: cfg.name, subtitle: cfg.subtitle, eyebrow: cfg.eyebrow };
				})
			);

			projects = results
				.filter((r): r is PromiseFulfilledResult<ProjectMeta> => r.status === 'fulfilled')
				.map((r) => r.value);
		} catch {
			loadError = isPt ? 'Não foi possível carregar os projetos.' : 'Could not load projects.';
		} finally {
			loading = false;
		}
	});
</script>

<Mouse />

<svelte:head>
	<title>{isPt ? 'Visualizador 3D · Estúdio DRAVV' : '3D Viewer · Estúdio DRAVV'}</title>
</svelte:head>

<Header />

<main class="min-h-dvh w-full bg-black px-6 pt-32 pb-32 lg:pt-40">
	<div class="mx-auto max-w-4xl">
		<!-- Page heading -->
		<div class="mb-12">
			<p class="mb-3 text-[11px] font-medium tracking-[0.2em] text-emerald-500 uppercase">
				{isPt ? 'ESTÚDIO DRAVV · VISUALIZADOR' : 'ESTÚDIO DRAVV · VIEWER'}
			</p>
			<h1 class="text-4xl font-semibold tracking-tight text-white lg:text-5xl">
				{isPt ? 'Calendários 3D' : '3D Calendars'}
			</h1>
			<p class="mt-3 max-w-md text-sm leading-relaxed text-neutral-400">
				{isPt
					? 'Selecione um projeto para visualizar o calendário em 3D interativo.'
					: 'Select a project to view its interactive 3D calendar.'}
			</p>
		</div>

		<!-- Loading -->
		{#if loading}
			<div class="flex items-center gap-3 text-sm text-neutral-400">
				<span class="h-2 w-2 animate-pulse rounded-full bg-emerald-500"></span>
				{isPt ? 'Carregando projetos...' : 'Loading projects...'}
			</div>
		{/if}

		<!-- Error -->
		{#if loadError}
			<div
				class="max-w-sm rounded-2xl border border-red-500/20 bg-neutral-950 p-5 text-sm text-neutral-300"
			>
				{loadError}
			</div>
		{/if}

		<!-- Project grid -->
		{#if !loading && projects.length > 0}
			<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{#each projects as project (project.id)}
					<li>
						<a
							href={resolve(`/3d/${project.id}`)}
							onmouseenter={() => (cursorText.value = '3D')}
							onmouseleave={() => (cursorText.value = 'DRAVV')}
							class="group flex h-full flex-col gap-3 rounded-2xl border border-white/10 bg-neutral-950 p-5 transition hover:border-emerald-500/40 hover:bg-neutral-900 lg:cursor-none"
						>
							<!-- Thumbnail placeholder -->
							<div
								class="flex h-32 items-center justify-center rounded-xl border border-white/5 bg-[radial-gradient(ellipse_at_50%_40%,#161c18_0%,#080a08_100%)]"
							>
								<span class="text-3xl opacity-40">📅</span>
							</div>

							<div class="flex-1">
								<p
									class="mb-1 text-[10px] font-medium tracking-[0.18em] text-emerald-500 uppercase"
								>
									{project.eyebrow}
								</p>
								<h2 class="text-sm font-semibold text-white">{project.name}</h2>
								<p class="mt-0.5 text-xs text-neutral-400">{project.subtitle}</p>
							</div>

							<span
								class="text-[11px] font-medium tracking-wider text-neutral-500 uppercase transition group-hover:text-emerald-400"
							>
								{isPt ? 'Ver em 3D →' : 'View in 3D →'}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}

		<!-- Empty state -->
		{#if !loading && !loadError && projects.length === 0}
			<p class="text-sm text-neutral-500">
				{isPt ? 'Nenhum projeto disponível.' : 'No projects available.'}
			</p>
		{/if}
	</div>
</main>

<Footer />
