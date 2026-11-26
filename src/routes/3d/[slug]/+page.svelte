<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Header from '$lib/components/Header.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import Mouse from '$lib/components/Mouse.svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import { checkLang, lang } from '$lib/lang.svelte';
	import {
		buildTextureKeys,
		createCalendar3D,
		type CalendarController,
		type CalendarState,
		type CameraView
	} from '$lib/three/calendar3d';
	import { extractCalendarPdfTextures } from '$lib/three/pdfArtImport';
	import type { ProjectConfig } from '$lib/three/projectConfig';

	const slug = $derived(page.params.slug);

	let config = $state<ProjectConfig | null>(null);
	let configError = $state<string | null>(null);

	let canvasEl = $state<HTMLCanvasElement | null>(null);
	let controller = $state<CalendarController | null>(null);
	let hoveringCanvas = $state(false);

	let isEmbed = $state(false);
	let isEdit = $state(false);
	let showControls = $state(false);
	let showEditor = $state(false);

	let selectedFace = $state<string>('base-front');
	let marginMm = $state(11.64);
	let importingPdf = $state(false);
	let exporting = $state(false);
	let editStatus = $state('');

	let calState = $state<CalendarState>({
		turned: 0,
		isFlipping: false,
		isBackView: false,
		view: 'perspective',
		zoom: 1,
		opening: 1,
		ready: false,
		error: null,
		hoverTarget: 'orbit'
	});

	let isPt = $derived(lang.value !== 'en');

	let textureKeys = $derived(config ? buildTextureKeys(config.totalSheets) : []);

	let months = $derived(config ? (isPt ? config.months.pt : config.months.en) : []);

	let pageTitle = $derived.by(() => {
		if (!config) return '';
		if (calState.isBackView) {
			if (calState.turned === 0) {
				const lbl = config.backCoverLabel;
				return lbl ? (isPt ? lbl.pt : lbl.en) : isPt ? 'Verso da base' : 'Stand back';
			}
			return isPt ? `Verso · folha ${calState.turned}` : `Back · sheet ${calState.turned}`;
		}
		return months[calState.turned] ?? '';
	});

	let viewLabel = $derived.by(() => {
		const labels: Record<CameraView, string> = isPt
			? {
					perspective: 'Perspectiva',
					front: 'Frente',
					back: 'Verso',
					side: 'Lateral',
					free: 'Livre'
				}
			: {
					perspective: 'Perspective',
					front: 'Front',
					back: 'Back',
					side: 'Side',
					free: 'Free'
				};
		return labels[calState.view];
	});

	let viewPresets = $derived<Array<{ id: Exclude<CameraView, 'free'>; label: string }>>(
		isPt
			? [
					{ id: 'perspective', label: '3/4' },
					{ id: 'front', label: 'Frente' },
					{ id: 'back', label: 'Verso' },
					{ id: 'side', label: 'Lateral' }
				]
			: [
					{ id: 'perspective', label: '3/4' },
					{ id: 'front', label: 'Front' },
					{ id: 'back', label: 'Back' },
					{ id: 'side', label: 'Side' }
				]
	);

	let faceOptions = $derived(
		textureKeys.map((key, index) => {
			if (index < 3) {
				const labelsPt = ['Base · frente', 'Base · fundo', 'Base · verso'];
				const labelsEn = ['Stand · front', 'Stand · bottom', 'Stand · back'];
				return { key, label: (isPt ? labelsPt : labelsEn)[index] };
			}
			const pageNum = index - 2;
			const isBackFace = (index - 3) % 2 === 1;
			return {
				key,
				label: isPt
					? `Miolo · página ${pageNum} (${isBackFace ? 'verso' : 'frente'})`
					: `Sheet · page ${pageNum} (${isBackFace ? 'back' : 'front'})`
			};
		})
	);

	let total = $derived(config?.totalSheets ?? 13);
	let counterText = $derived(
		`${String(calState.turned).padStart(2, '0')} / ${String(total).padStart(2, '0')}`
	);
	let progressPercent = $derived((calState.turned / total) * 100);
	let zoomPercent = $derived(Math.round(calState.zoom * 100));
	let openingPercent = $derived(Math.round(calState.opening * 100));

	let specs = $derived(config ? (isPt ? config.specs.pt : config.specs.en) : null);

	$effect(() => {
		if (hoveringCanvas && calState.ready) {
			cursorText.value =
				calState.hoverTarget === 'leaf' ? (isPt ? 'VIRAR' : 'FLIP') : isPt ? 'GIRAR' : 'ORBIT';
		}
	});

	async function handleExport() {
		if (!controller || exporting || !config) return;
		exporting = true;
		try {
			const blob = await controller.exportImage();
			if (!blob) return;
			const url = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = url;
			link.download = `${config.id}-calendario-${String(calState.turned).padStart(2, '00')}.png`;
			link.click();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
		} finally {
			exporting = false;
		}
	}

	async function handleImageUpload(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file || !controller) return;
		const url = URL.createObjectURL(file);
		try {
			await controller.replaceTexture(selectedFace, url);
			editStatus = isPt
				? 'Imagem substituída. Alteração válida nesta sessão.'
				: 'Image replaced. Change applies to this session.';
		} catch {
			editStatus = isPt ? 'Não foi possível ler a imagem.' : 'Could not read image file.';
		} finally {
			URL.revokeObjectURL(url);
			input.value = '';
		}
	}

	async function handlePdfUpload(e: Event, isBase: boolean) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file || !controller || importingPdf) return;
		importingPdf = true;
		try {
			const prepared = await extractCalendarPdfTextures(file, isBase, marginMm, {
				isPt,
				onStatus: (msg) => {
					editStatus = msg;
				}
			});
			for (const [key, url] of prepared) {
				await controller.replaceTexture(key, url);
			}
			editStatus = isPt
				? 'PDF aplicado. Alterações válidas nesta sessão.'
				: 'PDF applied. Changes valid for this session.';
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			editStatus = isPt ? `Não foi possível importar: ${message}` : `Import failed: ${message}`;
		} finally {
			importingPdf = false;
			input.value = '';
		}
	}

	function handleRestoreArt() {
		controller?.restoreOriginalTextures();
		editStatus = isPt ? 'Artes originais restauradas.' : 'Original artwork restored.';
	}

	onMount(() => {
		checkLang();
		cursorText.value = 'DRAVV';

		const params = new URLSearchParams(window.location.search);
		isEmbed = params.has('embed');
		isEdit = params.has('edit');
		if (isEdit) {
			showEditor = true;
		}

		let disposed = false;
		let instance: CalendarController | null = null;

		(async () => {
			const res = await fetch(`/3d/projects/${slug}.json`);
			if (!res.ok) {
				configError = isPt ? `Projeto "${slug}" não encontrado.` : `Project "${slug}" not found.`;
				return;
			}
			const data = (await res.json()) as ProjectConfig;
			if (disposed) return;
			config = data;

			// Wait a tick for canvas to be in the DOM after config is set
			await new Promise<void>((r) => setTimeout(r, 0));
			if (disposed || !canvasEl) return;

			instance = createCalendar3D({
				canvas: canvasEl,
				assetBasePath: data.assetBasePath,
				totalSheets: data.totalSheets,
				onStateChange: (next) => {
					calState = next;
				}
			});
			controller = instance;
		})();

		return () => {
			disposed = true;
			cursorText.value = 'DRAVV';
			instance?.dispose();
			controller = null;
		};
	});
</script>

<Mouse />

<svelte:head>
	<title>
		{config
			? isPt
				? `${config.name} · Calendário 3D · Estúdio DRAVV`
				: `${config.name} · 3D Calendar · Estúdio DRAVV`
			: isPt
				? 'Calendário 3D · Estúdio DRAVV'
				: '3D Calendar · Estúdio DRAVV'}
	</title>
</svelte:head>

{#if configError}
	<main class="flex h-dvh w-full items-center justify-center bg-black px-6">
		<div
			class="max-w-sm rounded-2xl border border-red-500/30 bg-neutral-950/90 p-6 text-center text-sm text-neutral-200 backdrop-blur-md"
		>
			<p class="mb-1 font-semibold text-red-400">
				{isPt ? 'Projeto não encontrado' : 'Project not found'}
			</p>
			<p class="text-neutral-400">{configError}</p>
			<a
				href={resolve('/3d')}
				class="mt-4 inline-block rounded-full border border-white/10 px-4 py-1.5 text-xs text-neutral-400 transition hover:border-white/25 hover:text-white"
			>
				← {isPt ? 'Ver projetos' : 'View projects'}
			</a>
		</div>
	</main>
{:else}
	<main
		class="relative h-dvh w-full overflow-hidden bg-[radial-gradient(ellipse_at_50%_40%,#161c18_0%,#080a08_55%,#000000_100%)] select-none"
	>
		{#if config}
			<canvas
				bind:this={canvasEl}
				aria-label={isPt ? 'Calendário tridimensional interativo' : 'Interactive 3D calendar'}
				tabindex="0"
				onmouseenter={() => (hoveringCanvas = true)}
				onmouseleave={() => {
					hoveringCanvas = false;
					cursorText.value = 'DRAVV';
				}}
				class="absolute inset-0 h-full w-full touch-none outline-none lg:cursor-none"
			></canvas>
		{/if}

		<!-- Top-center minimal project badge -->
		{#if !isEmbed && config}
			<div
				class="pointer-events-none fixed top-4 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-neutral-950/70 px-3.5 py-1.5 text-[11px] tracking-[0.16em] text-neutral-400 uppercase backdrop-blur-md sm:flex lg:top-10"
			>
				<span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
				<span>{config.eyebrow}</span>
				<span class="text-neutral-600">|</span>
				<span class="text-neutral-200">{viewLabel}</span>
			</div>
		{/if}

		{#if !config && !configError}
			<div class="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
				<div
					class="flex items-center gap-3 rounded-full border border-white/10 bg-neutral-950/80 px-5 py-2.5 text-xs tracking-widest text-neutral-300 uppercase backdrop-blur-md"
				>
					<span class="h-2 w-2 animate-pulse rounded-full bg-emerald-500"></span>
					{isPt ? 'Carregando projeto...' : 'Loading project...'}
				</div>
			</div>
		{/if}

		{#if config && !calState.ready && !calState.error}
			<div class="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
				<div
					class="flex items-center gap-3 rounded-full border border-white/10 bg-neutral-950/80 px-5 py-2.5 text-xs tracking-widest text-neutral-300 uppercase backdrop-blur-md"
				>
					<span class="h-2 w-2 animate-pulse rounded-full bg-emerald-500"></span>
					{isPt ? 'Carregando modelo 3D...' : 'Loading 3D model...'}
				</div>
			</div>
		{/if}

		{#if calState.error}
			<div class="absolute inset-0 z-20 flex items-center justify-center p-6">
				<div
					class="max-w-sm rounded-2xl border border-red-500/30 bg-neutral-950/90 p-5 text-center text-sm text-neutral-200 backdrop-blur-md"
				>
					{calState.error}
				</div>
			</div>
		{/if}
	</main>

	{#if !isEmbed}
		<Header />

		<!-- Top-right navigation & export -->
		<div class="fixed top-4 right-4 z-10 flex items-center gap-2 lg:top-10 lg:right-10">
			<button
				type="button"
				disabled={!calState.ready || exporting}
				onclick={handleExport}
				onmouseenter={() => (cursorText.value = isPt ? 'SALVAR PNG' : 'SAVE PNG')}
				onmouseleave={() => (cursorText.value = 'DRAVV')}
				class="hidden rounded-full border border-emerald-500/50 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-medium tracking-wider text-emerald-300 uppercase backdrop-blur-md transition hover:border-emerald-400 hover:bg-emerald-500/25 disabled:opacity-30 sm:inline-flex lg:cursor-none"
			>
				{isPt ? 'Salvar imagem' : 'Save image'}
			</button>

			<a
				href={resolve('/3d')}
				onmouseenter={() => (cursorText.value = isPt ? 'PROJETOS' : 'PROJECTS')}
				onmouseleave={() => (cursorText.value = 'DRAVV')}
				class="rounded-full border border-white/10 bg-neutral-950/70 px-3.5 py-1.5 text-xs tracking-wider text-neutral-400 uppercase backdrop-blur-md transition hover:border-white/25 hover:text-white lg:cursor-none"
			>
				← 3D
			</a>
		</div>
	{/if}

	<!-- Optional ?edit=1 artwork & spec drawer -->
	{#if isEdit && showEditor && config && specs}
		<aside
			aria-label={isPt ? 'Editor de artes' : 'Artwork editor'}
			class="fixed right-3 bottom-48 z-20 max-h-[calc(100dvh-14rem)] w-[min(calc(100vw-1.5rem),320px)] overflow-y-auto rounded-2xl border border-white/10 bg-neutral-950/90 p-4 text-xs shadow-2xl backdrop-blur-md lg:top-24 lg:right-10 lg:bottom-auto lg:max-h-[calc(100dvh-13rem)]"
		>
			<div class="mb-3 flex items-center justify-between">
				<span class="text-[11px] font-semibold tracking-[0.14em] text-neutral-300 uppercase">
					{isPt ? 'Especificações & Artes' : 'Specs & Artwork'}
				</span>
				<button
					type="button"
					onclick={() => (showEditor = false)}
					onmouseenter={() => (cursorText.value = isPt ? 'FECHAR' : 'CLOSE')}
					onmouseleave={() => (cursorText.value = 'DRAVV')}
					class="rounded-md border border-white/10 px-2 py-0.5 text-[11px] text-neutral-400 hover:border-white/25 hover:text-white lg:cursor-none"
				>
					✕
				</button>
			</div>

			<dl
				class="grid grid-cols-[90px_1fr] gap-x-2 gap-y-1.5 border-b border-white/10 pb-3 text-[11px]"
			>
				<dt class="text-neutral-500">Base</dt>
				<dd class="text-right font-medium text-neutral-200">{specs.base}</dd>
				<dt class="text-neutral-500">{isPt ? 'Revestimento' : 'Coating'}</dt>
				<dd class="text-right font-medium text-neutral-200">{specs.coating}</dd>
				<dt class="text-neutral-500">{isPt ? 'Miolo' : 'Pages'}</dt>
				<dd class="text-right font-medium text-neutral-200">{specs.pages}</dd>
				<dt class="text-neutral-500">{isPt ? 'Encadernação' : 'Binding'}</dt>
				<dd class="text-right font-medium text-neutral-200">{specs.binding}</dd>
			</dl>

			<div class="mt-3 flex flex-col gap-2.5">
				<p class="text-[11px] leading-relaxed text-neutral-400">
					{isPt
						? 'Substitua a base aberta ou o miolo completo por PDF, ou troque uma face por imagem.'
						: 'Replace the open stand or full inner sheets with PDF, or swap any single face with an image.'}
				</p>

				<label class="flex flex-col gap-1 text-[11px] font-medium text-neutral-300">
					<span>{isPt ? 'Margem de corte do PDF (mm por lado)' : 'PDF bleed margin (mm)'}</span>
					<input
						type="number"
						min="0"
						max="25"
						step="0.01"
						bind:value={marginMm}
						disabled={importingPdf}
						class="rounded-lg border border-white/10 bg-neutral-900 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:ring-0"
					/>
				</label>

				<label class="flex flex-col gap-1 text-[11px] font-medium text-neutral-300">
					<span>{isPt ? 'Base PDF (1 página)' : 'Stand PDF (1 page)'}</span>
					<input
						type="file"
						accept="application/pdf"
						disabled={importingPdf || !calState.ready}
						onchange={(e) => handlePdfUpload(e, true)}
						class="text-[11px] text-neutral-400 file:mr-2 file:rounded-md file:border file:border-white/10 file:bg-white/5 file:px-2.5 file:py-1 file:text-[11px] file:text-neutral-200 hover:file:bg-white/10"
					/>
				</label>

				<label class="flex flex-col gap-1 text-[11px] font-medium text-neutral-300">
					<span>
						{isPt
							? `Miolo PDF (${config.totalSheets * 2} páginas)`
							: `Inner PDF (${config.totalSheets * 2} pages)`}
					</span>
					<input
						type="file"
						accept="application/pdf"
						disabled={importingPdf || !calState.ready}
						onchange={(e) => handlePdfUpload(e, false)}
						class="text-[11px] text-neutral-400 file:mr-2 file:rounded-md file:border file:border-white/10 file:bg-white/5 file:px-2.5 file:py-1 file:text-[11px] file:text-neutral-200 hover:file:bg-white/10"
					/>
				</label>

				<label class="flex flex-col gap-1 text-[11px] font-medium text-neutral-300">
					<span>{isPt ? 'Face para substituir' : 'Face to replace'}</span>
					<select
						bind:value={selectedFace}
						class="rounded-lg border border-white/10 bg-neutral-900 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:ring-0"
					>
						{#each faceOptions as opt (opt.key)}
							<option value={opt.key}>{opt.label}</option>
						{/each}
					</select>
				</label>

				<label class="flex flex-col gap-1 text-[11px] font-medium text-neutral-300">
					<span>{isPt ? 'Carregar imagem já refilada' : 'Upload trimmed image'}</span>
					<input
						type="file"
						accept="image/*"
						disabled={importingPdf || !calState.ready}
						onchange={handleImageUpload}
						class="text-[11px] text-neutral-400 file:mr-2 file:rounded-md file:border file:border-white/10 file:bg-white/5 file:px-2.5 file:py-1 file:text-[11px] file:text-neutral-200 hover:file:bg-white/10"
					/>
				</label>

				<button
					type="button"
					disabled={!calState.ready || importingPdf}
					onclick={handleRestoreArt}
					onmouseenter={() => (cursorText.value = isPt ? 'RESTAURAR' : 'RESTORE')}
					onmouseleave={() => (cursorText.value = 'DRAVV')}
					class="mt-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-neutral-200 transition hover:border-white/25 hover:bg-white/10 disabled:opacity-30 lg:cursor-none"
				>
					{isPt ? 'Restaurar artes originais' : 'Restore original artwork'}
				</button>

				{#if editStatus}
					<p aria-live="polite" class="text-[11px] leading-relaxed text-emerald-300">
						{editStatus}
					</p>
				{/if}
			</div>
		</aside>
	{/if}

	<!-- Bottom floating viewer dock -->
	{#if config}
		<section
			aria-label={isPt ? 'Controles do calendário 3D' : '3D calendar controls'}
			class="fixed left-1/2 z-10 flex w-[min(calc(100vw-1.5rem),540px)] -translate-x-1/2 flex-col gap-2.5 rounded-2xl border border-white/10 bg-neutral-950/80 p-3.5 shadow-2xl backdrop-blur-md lg:p-4 {isEmbed
				? 'bottom-3'
				: 'bottom-12 lg:bottom-16'}"
		>
			{#if showControls}
				<div class="flex flex-col gap-2.5 border-b border-white/10 pb-3">
					<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<label class="flex flex-col gap-1.5 text-[11px] text-neutral-300">
							<span class="flex items-center justify-between">
								<span class="font-medium">Zoom</span>
								<span class="text-neutral-400 tabular-nums">{zoomPercent}%</span>
							</span>
							<input
								type="range"
								min="65"
								max="220"
								value={zoomPercent}
								disabled={!calState.ready}
								oninput={(e) => controller?.setZoom(Number(e.currentTarget.value) / 100)}
								class="h-1.5 w-full appearance-none rounded-full bg-white/15 accent-emerald-500"
							/>
						</label>

						<label class="flex flex-col gap-1.5 text-[11px] text-neutral-300">
							<span class="flex items-center justify-between">
								<span class="font-medium">{isPt ? 'Abertura da base' : 'Stand opening'}</span>
								<span class="text-neutral-400 tabular-nums">{openingPercent}%</span>
							</span>
							<input
								type="range"
								min="0"
								max="100"
								value={openingPercent}
								disabled={!calState.ready || calState.isFlipping}
								oninput={(e) => controller?.setOpening(Number(e.currentTarget.value) / 100)}
								class="h-1.5 w-full appearance-none rounded-full bg-white/15 accent-emerald-500"
							/>
						</label>
					</div>

					<div class="flex items-center justify-end gap-1.5">
						<button
							type="button"
							disabled={!calState.ready || calState.isFlipping}
							onclick={() => controller?.setOpening(0)}
							onmouseenter={() => (cursorText.value = isPt ? 'FECHAR' : 'CLOSE')}
							onmouseleave={() => (cursorText.value = 'DRAVV')}
							class="rounded-md border border-white/10 px-2.5 py-1 text-[11px] text-neutral-400 transition hover:border-white/25 hover:text-white disabled:opacity-30 lg:cursor-none"
						>
							{isPt ? 'Fechar base' : 'Close stand'}
						</button>
						<button
							type="button"
							disabled={!calState.ready || calState.isFlipping}
							onclick={() => controller?.setOpening(1)}
							onmouseenter={() => (cursorText.value = isPt ? 'MONTAR' : 'OPEN')}
							onmouseleave={() => (cursorText.value = 'DRAVV')}
							class="rounded-md border border-white/10 px-2.5 py-1 text-[11px] text-neutral-400 transition hover:border-white/25 hover:text-white disabled:opacity-30 lg:cursor-none"
						>
							{isPt ? 'Montar base' : 'Open stand'}
						</button>
					</div>
				</div>
			{/if}

			<div class="flex items-center justify-between gap-3">
				<div class="min-w-0">
					<h1 class="truncate text-base font-medium tracking-tight text-white sm:text-lg">
						{pageTitle}
					</h1>
					<p class="text-[11px] text-neutral-400">
						{isPt
							? 'Arraste para girar · Clique na folha para virar'
							: 'Drag to orbit · Click sheet to flip'}
					</p>
				</div>

				<div class="flex shrink-0 items-center gap-2">
					<button
						type="button"
						disabled={!calState.ready || calState.turned === 0 || calState.isFlipping}
						onclick={() => controller?.flipPrev()}
						onmouseenter={() => (cursorText.value = isPt ? 'VOLTAR' : 'PREV')}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						aria-label={isPt ? 'Voltar folha' : 'Previous sheet'}
						class="flex h-9 w-11 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-base text-white transition hover:border-white/30 hover:bg-white/10 disabled:opacity-30 lg:cursor-none"
					>
						←
					</button>
					<span class="min-w-14 text-center text-xs tracking-widest text-neutral-300 tabular-nums">
						{counterText}
					</span>
					<button
						type="button"
						disabled={!calState.ready || calState.turned === total || calState.isFlipping}
						onclick={() => controller?.flipNext()}
						onmouseenter={() => (cursorText.value = isPt ? 'VIRAR' : 'NEXT')}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						aria-label={isPt ? 'Virar folha' : 'Next sheet'}
						class="flex h-9 w-11 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-base text-white transition hover:border-white/30 hover:bg-white/10 disabled:opacity-30 lg:cursor-none"
					>
						→
					</button>
				</div>
			</div>

			<div class="h-0.5 w-full overflow-hidden rounded-full bg-white/10">
				<div
					class="h-full rounded-full bg-emerald-500 transition-[width] duration-200"
					style="width: {progressPercent}%"
				></div>
			</div>

			<div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
				<div class="flex flex-wrap items-center gap-1">
					{#each viewPresets as preset (preset.id)}
						<button
							type="button"
							disabled={!calState.ready}
							onclick={() => controller?.setView(preset.id)}
							onmouseenter={() => (cursorText.value = preset.label.toUpperCase())}
							onmouseleave={() => (cursorText.value = 'DRAVV')}
							class="rounded-md border px-2.5 py-1 text-[11px] font-medium tracking-wide transition disabled:opacity-30 lg:cursor-none {calState.view ===
							preset.id
								? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
								: 'border-white/10 bg-transparent text-neutral-400 hover:border-white/25 hover:text-white'}"
						>
							{preset.label}
						</button>
					{/each}
				</div>

				<div class="flex items-center gap-1">
					{#if isEdit}
						<button
							type="button"
							onclick={() => (showEditor = !showEditor)}
							onmouseenter={() => (cursorText.value = isPt ? 'ARTES' : 'ARTWORK')}
							onmouseleave={() => (cursorText.value = 'DRAVV')}
							class="rounded-md border px-2.5 py-1 text-[11px] font-medium transition lg:cursor-none {showEditor
								? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
								: 'border-white/10 text-neutral-400 hover:border-white/25 hover:text-white'}"
						>
							{isPt ? 'Artes' : 'Art'}
						</button>
					{/if}

					<button
						type="button"
						disabled={!calState.ready}
						onclick={() => (showControls = !showControls)}
						onmouseenter={() => (cursorText.value = isPt ? 'CONTROLES' : 'CONTROLS')}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						class="rounded-md border px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-30 lg:cursor-none {showControls
							? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
							: 'border-white/10 text-neutral-400 hover:border-white/25 hover:text-white'}"
					>
						{isPt ? 'Controles' : 'Controls'}
					</button>

					<button
						type="button"
						disabled={!calState.ready}
						onclick={() => controller?.reset()}
						onmouseenter={() => (cursorText.value = isPt ? 'RESTAURAR' : 'RESET')}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						class="rounded-md border border-white/10 px-2.5 py-1 text-[11px] font-medium text-neutral-400 transition hover:border-white/25 hover:text-white disabled:opacity-30 lg:cursor-none"
					>
						↺ {isPt ? 'Restaurar' : 'Reset'}
					</button>
				</div>
			</div>
		</section>
	{/if}

	{#if !isEmbed}
		<Footer />
	{/if}
{/if}
