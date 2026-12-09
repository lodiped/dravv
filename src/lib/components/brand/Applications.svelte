<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { asset } from '$app/paths';
	import gsap from 'gsap';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import type { BrandApplication, BrandColor } from '$lib/brands/types';

	gsap.registerPlugin(ScrollTrigger);

	let {
		applications = [],
		colors = [],
		accent = '#10B981',
		downloadAllHref = ''
	}: {
		applications?: BrandApplication[];
		colors: BrandColor[];
		accent?: string;
		downloadAllHref?: string;
	} = $props();

	let isPt = $derived(lang.value !== 'en');
	let sectionEl = $state<HTMLElement | null>(null);
	let resolvedBgs = $state<Record<string, string>>({});
	let resolvedSrcs = $state<Record<string, string>>({});
	let resolvedPngs = $state<Record<string, string>>({});

	let selectedIndex = $derived(page.state.applicationIndex ?? null);
	let selectedApp = $derived(selectedIndex !== null ? (applications[selectedIndex] ?? null) : null);

	function openModal(idx: number) {
		goto('', {
			state: { ...page.state, applicationIndex: idx },
			shallow: true
		});
	}

	function stepModal(delta: number) {
		if (selectedIndex === null || applications.length <= 1) return;
		const next = (selectedIndex + delta + applications.length) % applications.length;
		goto('', {
			state: { ...page.state, applicationIndex: next },
			shallow: true,
			replace: true
		});
	}

	function closeModal() {
		if (selectedIndex === null) return;
		cursorText.value = 'DRAVV';
		history.back();
	}

	$effect(() => {
		if (selectedIndex !== null) {
			document.body.style.overflow = 'hidden';
			return () => {
				document.body.style.overflow = '';
			};
		}
	});

	function downloadApplication(app: BrandApplication) {
		const recoloredDataUri = resolvedSrcs[app.id];
		const a = document.createElement('a');
		a.download = `${app.id}.svg`;

		if (recoloredDataUri) {
			const prefix = 'data:image/svg+xml;utf8,';
			const svgText = decodeURIComponent(recoloredDataUri.slice(prefix.length));
			const blob = new Blob([svgText], { type: 'image/svg+xml' });
			const url = URL.createObjectURL(blob);
			a.href = url;
			a.click();
			URL.revokeObjectURL(url);
			return;
		}

		a.href = asset(app.src);
		a.click();
	}

	async function downloadPng(app: BrandApplication) {
		const pngSrc = resolvedPngs[app.id];
		if (pngSrc) {
			const a = document.createElement('a');
			a.download = `${app.id}.png`;
			a.href = asset(pngSrc);
			a.click();
			return;
		}

		const recoloredDataUri = resolvedSrcs[app.id];
		if (!recoloredDataUri) return;

		const img = new Image();
		await new Promise<void>((resolve, reject) => {
			img.onload = () => resolve();
			img.onerror = () => reject(new Error('Failed to load SVG for PNG export'));
			img.src = recoloredDataUri;
		});

		const targetW = 2000;
		const aspect = (img.naturalWidth || 2) / (img.naturalHeight || 1);
		const canvas = document.createElement('canvas');
		canvas.width = targetW;
		canvas.height = Math.max(1, Math.round(targetW / aspect));
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
		canvas.toBlob((blob) => {
			if (!blob) return;
			const url = URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.download = `${app.id}.png`;
			a.href = url;
			a.click();
			URL.revokeObjectURL(url);
		}, 'image/png');
	}

	function handleModalKey(e: KeyboardEvent) {
		if (selectedIndex === null) return;
		if (e.key === 'Escape') {
			closeModal();
		} else if (e.key === 'ArrowRight') {
			stepModal(1);
		} else if (e.key === 'ArrowLeft') {
			stepModal(-1);
		}
	}

	function parseHex(hex: string): [number, number, number] | null {
		const clean = hex.trim().replace('#', '');
		if (clean.length === 3) {
			return [
				parseInt(clean[0] + clean[0], 16),
				parseInt(clean[1] + clean[1], 16),
				parseInt(clean[2] + clean[2], 16)
			];
		}
		if (clean.length === 6) {
			const r = parseInt(clean.slice(0, 2), 16);
			const g = parseInt(clean.slice(2, 4), 16);
			const b = parseInt(clean.slice(4, 6), 16);
			if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
			return [r, g, b];
		}
		return null;
	}

	function isLightHex(hex: string): boolean {
		const rgb = parseHex(hex);
		if (!rgb) return false;
		return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255 > 0.6;
	}

	function cardSpanClass(index: number, total: number): string {
		if (total <= 1) return 'col-span-6 max-w-xl mx-auto w-full';
		if (total === 2 || total === 4) return 'col-span-6 sm:col-span-3';
		if (total === 5 && index >= 3) return 'col-span-6 sm:col-span-3';
		return 'col-span-6 sm:col-span-3 lg:col-span-2';
	}

	function recolorSvg(svgText: string, logoColor?: string, subtextColor?: string): string {
		let result = svgText;
		if (logoColor) {
			result = result.replace(/(\.cls-1\s*\{[^}]*?fill:\s*)([^;}\s]+)/g, `$1${logoColor}`);
		}
		if (subtextColor) {
			result = result.replace(/(\.cls-2\s*\{[^}]*?fill:\s*)([^;}\s]+)/g, `$1${subtextColor}`);
		}
		return `data:image/svg+xml;utf8,${encodeURIComponent(result)}`;
	}

	onMount(() => {
		if (!sectionEl || applications.length === 0) return;

		let cancelled = false;
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		(async () => {
			const bgResults: Array<readonly [string, string]> = [];
			const srcResults: Array<readonly [string, string]> = [];
			const pngResults: Array<readonly [string, string]> = [];

			await Promise.all(
				applications.map(async (app) => {
					const needsRecolor = Boolean(app.logoColor || app.subtextColor);
					const needsBg = !app.backgroundColor;
					const isSvg = app.src.toLowerCase().endsWith('.svg');

					if (isSvg && !needsRecolor) {
						const pngCandidate = app.src.replace(/\.svg$/i, '.png');
						try {
							const headRes = await fetch(asset(pngCandidate), { method: 'HEAD' });
							if (headRes.ok) {
								pngResults.push([app.id, pngCandidate]);
							}
						} catch {
							// No sibling PNG available
						}
					}

					if (!needsRecolor && !needsBg) {
						bgResults.push([app.id, app.backgroundColor!]);
						return;
					}

					if (!isSvg) {
						bgResults.push([app.id, app.backgroundColor ?? colors[0]?.value ?? '#111111']);
						return;
					}

					try {
						const res = await fetch(asset(app.src));
						if (!res.ok) {
							bgResults.push([app.id, app.backgroundColor ?? colors[0]?.value ?? '#111111']);
							return;
						}
						const svgText = await res.text();
						if (needsRecolor) {
							srcResults.push([app.id, recolorSvg(svgText, app.logoColor, app.subtextColor)]);
						}
						if (needsBg) {
							const svgColors = extractSvgHexColors(svgText);
							bgResults.push([app.id, pickBestBackground(svgColors)]);
						} else {
							bgResults.push([app.id, app.backgroundColor!]);
						}
					} catch {
						bgResults.push([app.id, app.backgroundColor ?? colors[0]?.value ?? '#111111']);
					}
				})
			);

			if (!cancelled) {
				resolvedBgs = Object.fromEntries(bgResults);
				resolvedSrcs = Object.fromEntries(srcResults);
				resolvedPngs = Object.fromEntries(pngResults);
			}
		})();

		const ctx = gsap.context(() => {
			const cards = Array.from(sectionEl?.querySelectorAll<HTMLElement>('.aplic-card') ?? []);
			if (cards.length === 0 || reducedMotion) return;

			cards.forEach((card) => {
				const logo = card.querySelector<HTMLElement>('.aplic-logo');
				const meta = card.querySelectorAll<HTMLElement>('.aplic-meta');

				gsap.set(card, {
					clipPath: 'inset(100% 0% 0% 0%)',
					y: 52,
					rotateX: 8,
					scale: 0.94,
					transformPerspective: 900,
					transformOrigin: 'center bottom'
				});
				if (logo) gsap.set(logo, { opacity: 0, scale: 0.82, y: 18 });
				if (meta.length > 0) gsap.set(meta, { opacity: 0, y: 10 });
			});

			ScrollTrigger.batch(cards, {
				start: 'top 84%',
				once: true,
				onEnter: (batch) => {
					(batch as HTMLElement[]).forEach((card, i) => {
						const logo = card.querySelector<HTMLElement>('.aplic-logo');
						const meta = card.querySelectorAll<HTMLElement>('.aplic-meta');

						const tl = gsap.timeline({ delay: i * 0.14 });

						tl.to(card, {
							clipPath: 'inset(0% 0% 0% 0%)',
							y: 0,
							rotateX: 0,
							scale: 1,
							duration: 0.85,
							ease: 'power4.out'
						});

						if (logo) {
							tl.to(
								logo,
								{
									opacity: 1,
									scale: 1,
									y: 0,
									duration: 0.65,
									ease: 'back.out(1.45)'
								},
								'-=0.55'
							);
						}

						if (meta.length > 0) {
							tl.to(
								meta,
								{
									opacity: 1,
									y: 0,
									duration: 0.45,
									stagger: 0.05,
									ease: 'power2.out'
								},
								'-=0.4'
							);
						}
					});
				}
			});
		}, sectionEl);

		return () => {
			cancelled = true;
			ctx.revert();
		};
	});
</script>

{#if applications.length > 0}
	<section
		bind:this={sectionEl}
		class="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-24 md:px-12"
	>
		<div class="flex flex-col gap-2">
			<h2 class="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
				{isPt ? 'Aplicações da Marca' : 'Brand Applications'}
			</h2>
		</div>

		<div class="grid grid-cols-6 gap-8 sm:gap-10 lg:gap-12">
			{#each applications as app, idx (app.id)}
				{@const bg = app.backgroundColor ?? resolvedBgs[app.id] ?? '#171717'}
				{@const light = isLightHex(bg)}
				{@const matchedColor = colors.find((c) => c.value.toUpperCase() === bg.toUpperCase())}
				<div
					role="button"
					tabindex="0"
					onclick={() => openModal(idx)}
					onkeydown={(e) => {
						if (e.key === 'Enter' || e.key === ' ') {
							e.preventDefault();
							openModal(idx);
						}
					}}
					onmouseenter={() => (cursorText.value = bg.toUpperCase())}
					onmouseleave={() => (cursorText.value = 'DRAVV')}
					style="background-color: {bg};"
					class="aplic-card group relative flex min-h-72 flex-col justify-between p-8 text-left shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)] sm:min-h-80 sm:p-10 lg:cursor-none {cardSpanClass(
						idx,
						applications.length
					)}"
				>
					<div
						class="aplic-meta flex items-center justify-between font-mono text-[10px] tracking-[0.22em] uppercase {light
							? 'text-black/45'
							: 'text-white/45'}"
					>
						<span>{String(idx + 1).padStart(2, '0')}</span>

						<div class="flex items-center gap-1.5 opacity-100 transition duration-200 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
							{#if resolvedPngs[app.id] || resolvedSrcs[app.id]}
								<button
									type="button"
									aria-label={isPt
										? `Baixar PNG da variação ${idx + 1}`
										: `Download PNG variation ${idx + 1}`}
									onclick={(e) => {
										e.stopPropagation();
										downloadPng(app);
									}}
									onmouseenter={(e) => {
										e.stopPropagation();
										cursorText.value = isPt ? 'BAIXAR PNG' : 'DOWNLOAD PNG';
									}}
									onmouseleave={(e) => {
										e.stopPropagation();
										cursorText.value = bg.toUpperCase();
									}}
									class="border border-current/25 px-2.5 py-1 transition hover:border-current lg:cursor-none {light
										? 'text-black/80'
										: 'text-white/80'}"
								>
									↓ PNG
								</button>
							{/if}

							<button
								type="button"
								aria-label={isPt ? `Baixar variação ${idx + 1}` : `Download variation ${idx + 1}`}
								onclick={(e) => {
									e.stopPropagation();
									downloadApplication(app);
								}}
								onmouseenter={(e) => {
									e.stopPropagation();
									cursorText.value = isPt ? 'BAIXAR SVG' : 'DOWNLOAD SVG';
								}}
								onmouseleave={(e) => {
									e.stopPropagation();
									cursorText.value = bg.toUpperCase();
								}}
								class="border border-current/25 px-2.5 py-1 transition hover:border-current lg:cursor-none {light
									? 'text-black/80'
									: 'text-white/80'}"
							>
								↓ SVG
							</button>
						</div>
					</div>

					<div class="flex flex-1 items-center justify-center py-6">
						<img
							src={resolvedSrcs[app.id] ?? asset(app.src)}
							alt={app.name ? (isPt ? app.name.pt : app.name.en) : app.id}
							class="aplic-logo max-h-32 max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.06]"
						/>
					</div>

					<div
						class="aplic-meta flex items-center justify-between gap-2 pt-4 font-mono text-[10px] tracking-wider uppercase {light
							? 'text-black/65'
							: 'text-white/65'}"
					>
						<span>
							{app.name
								? isPt
									? app.name.pt
									: app.name.en
								: matchedColor
									? isPt
										? matchedColor.name.pt
										: matchedColor.name.en
									: bg}
						</span>
						<span>{bg}</span>
					</div>
				</div>
			{/each}
		</div>

		{#if downloadAllHref}
			<div class="flex justify-center pt-4">
				<a
					href={asset(downloadAllHref)}
					download
					onmouseenter={() => (cursorText.value = isPt ? 'BAIXAR ZIP' : 'DOWNLOAD ZIP')}
					onmouseleave={() => (cursorText.value = 'DRAVV')}
					class="border border-white/15 bg-neutral-950 px-6 py-3 font-mono text-xs font-medium tracking-[0.2em] text-white uppercase transition hover:border-white/40 hover:bg-white hover:text-black lg:cursor-none"
				>
					↓ {isPt ? 'Baixar todas as logos (ZIP)' : 'Download all logos (ZIP)'}
				</a>
			</div>
		{/if}
	</section>
{/if}

<svelte:window onkeydown={handleModalKey} />

{#if selectedApp && selectedIndex !== null}
	{@const modalBg = selectedApp.backgroundColor ?? resolvedBgs[selectedApp.id] ?? '#171717'}
	{@const modalLight = isLightHex(modalBg)}
	{@const modalColor = colors.find((c) => c.value.toUpperCase() === modalBg.toUpperCase())}
	<div
		role="dialog"
		aria-modal="true"
		aria-label={selectedApp.name
			? isPt
				? selectedApp.name.pt
				: selectedApp.name.en
			: selectedApp.id}
		tabindex="-1"
		onclick={(e) => {
			if (e.target === e.currentTarget) closeModal();
		}}
		onkeydown={(e) => {
			if (e.key === 'Escape') closeModal();
		}}
		onmouseenter={() => (cursorText.value = isPt ? 'FECHAR' : 'CLOSE')}
		onmouseleave={() => (cursorText.value = 'DRAVV')}
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 backdrop-blur-md sm:p-6 lg:cursor-none"
	>
		<div
			role="document"
			onmouseenter={(e) => {
				e.stopPropagation();
				cursorText.value = modalBg.toUpperCase();
			}}
			style="background-color: {modalBg};"
			class="relative flex h-[86dvh] w-full max-w-5xl flex-col justify-between p-6 shadow-2xl sm:p-8"
		>
			<div
				class="flex items-center justify-between font-mono text-xs tracking-[0.2em] uppercase {modalLight
					? 'text-black/65'
					: 'text-white/65'}"
			>
				<span>
					{String(selectedIndex + 1).padStart(2, '0')} / {String(applications.length).padStart(
						2,
						'0'
					)}
				</span>

				<button
					type="button"
					aria-label={isPt ? 'Fechar' : 'Close'}
					onclick={closeModal}
					class="px-2 py-1 text-lg leading-none transition hover:opacity-100 lg:cursor-none"
				>
					×
				</button>
			</div>

			<div class="flex flex-1 items-center justify-center py-4">
				<img
					src={resolvedSrcs[selectedApp.id] ?? asset(selectedApp.src)}
					alt={selectedApp.name
						? isPt
							? selectedApp.name.pt
							: selectedApp.name.en
						: selectedApp.id}
					class="max-h-[56dvh] w-[78%] max-w-full object-contain"
				/>
			</div>

			<div
				class="flex items-center justify-between gap-4 font-mono text-xs tracking-wider uppercase {modalLight
					? 'text-black/75'
					: 'text-white/75'}"
			>
				<span>
					{selectedApp.name
						? isPt
							? selectedApp.name.pt
							: selectedApp.name.en
						: modalColor
							? isPt
								? modalColor.name.pt
								: modalColor.name.en
							: modalBg}
				</span>
				<div class="flex flex-wrap items-center gap-3 sm:gap-4">
					{#if resolvedPngs[selectedApp.id] || resolvedSrcs[selectedApp.id]}
						<button
							type="button"
							onclick={() => downloadPng(selectedApp)}
							onmouseenter={(e) => {
								e.stopPropagation();
								cursorText.value = isPt ? 'BAIXAR PNG' : 'DOWNLOAD PNG';
							}}
							onmouseleave={(e) => {
								e.stopPropagation();
								cursorText.value = modalBg.toUpperCase();
							}}
							class="border border-current/25 px-3 py-1.5 transition hover:border-current lg:cursor-none"
						>
							↓ {isPt ? 'Baixar PNG' : 'Download PNG'}
						</button>
					{/if}
					<button
						type="button"
						onclick={() => downloadApplication(selectedApp)}
						onmouseenter={(e) => {
							e.stopPropagation();
							cursorText.value = isPt ? 'BAIXAR SVG' : 'DOWNLOAD SVG';
						}}
						onmouseleave={(e) => {
							e.stopPropagation();
							cursorText.value = modalBg.toUpperCase();
						}}
						class="border border-current/25 px-3 py-1.5 transition hover:border-current lg:cursor-none"
					>
						↓ {isPt ? 'Baixar SVG' : 'Download SVG'}
					</button>
					{#if applications.length > 1}
						<button
							type="button"
							aria-label={isPt ? 'Anterior' : 'Previous'}
							onclick={() => stepModal(-1)}
							class="px-2 py-1 transition hover:opacity-100 lg:cursor-none"
						>
							←
						</button>
						<button
							type="button"
							aria-label={isPt ? 'Próxima' : 'Next'}
							onclick={() => stepModal(1)}
							class="px-2 py-1 transition hover:opacity-100 lg:cursor-none"
						>
							→
						</button>
					{/if}
					<span>{modalBg}</span>
				</div>
			</div>
		</div>
	</div>
{/if}
