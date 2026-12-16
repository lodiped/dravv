<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { asset } from '$app/paths';
	import gsap from 'gsap';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import { accentOn, brandTones, rgba, toHex } from '$lib/brands/palette';
	import type { BrandColor, BrandMockup } from '$lib/brands/types';

	gsap.registerPlugin(ScrollTrigger);

	let {
		mockups = [],
		accent,
		colors = []
	}: {
		mockups?: BrandMockup[];
		accent: string;
		colors?: BrandColor[];
	} = $props();

	let isPt = $derived(lang.value !== 'en');
	let tones = $derived(brandTones(colors, accent));
	let sectionEl = $state<HTMLElement | null>(null);
	let trackEl = $state<HTMLElement | null>(null);
	let activeIndex = $state(0);
	let reducedMotion = $state(false);

	let refreshTimer: ReturnType<typeof setTimeout> | null = null;

	/** Debounced ScrollTrigger refresh, shared by image loads and resizes. */
	function scheduleRefresh(delay = 150) {
		if (refreshTimer) clearTimeout(refreshTimer);
		refreshTimer = setTimeout(() => {
			refreshTimer = null;
			requestAnimationFrame(() => {
				ScrollTrigger.sort();
				ScrollTrigger.refresh();
			});
		}, delay);
	}

	let selectedIndex = $derived(page.state.mockupIndex ?? null);
	let selectedMockup = $derived(selectedIndex !== null ? (mockups[selectedIndex] ?? null) : null);

	function openModal(idx: number) {
		goto('', {
			state: { ...page.state, mockupIndex: idx },
			shallow: true
		});
	}

	function stepModal(delta: number) {
		if (selectedIndex === null || mockups.length <= 1) return;
		const next = (selectedIndex + delta + mockups.length) % mockups.length;
		goto('', {
			state: { ...page.state, mockupIndex: next },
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

	onMount(() => {
		reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reducedMotion || !sectionEl || !trackEl || mockups.length <= 1) return;

		const section = sectionEl;
		const track = trackEl;
		const mm = gsap.matchMedia(section);
		const slides = Array.from(track.querySelectorAll<HTMLElement>('.mockup-slide'));

		// Desktop: pinned horizontal scroll, first image flush left, last flush right.
		mm.add('(min-width: 768px)', () => {
			const getScrollDist = () => Math.max(0, track.scrollWidth - section.clientWidth);

			function updateFocus(progress: number) {
				const focusPos = progress * (slides.length - 1);
				activeIndex = Math.round(focusPos);
				slides.forEach((slide, i) => {
					const dist = Math.abs(i - focusPos);
					gsap.set(slide, {
						opacity: Math.max(0.28, 1 - dist * 0.58)
					});
				});
			}

			updateFocus(0);

			gsap.to(track, {
				x: () => -getScrollDist(),
				ease: 'none',
				scrollTrigger: {
					trigger: section,
					start: 'top top',
					end: () => `+=${Math.max(1200, getScrollDist())}`,
					pin: true,
					scrub: true,
					invalidateOnRefresh: true,
					onUpdate: (self) => updateFocus(self.progress),
					onRefresh: (self) => updateFocus(self.progress)
				}
			});
		});

		// Mobile: normal vertical stack, each image slides in from alternating sides as it enters.
		mm.add('(max-width: 767px)', () => {
			slides.forEach((slide, i) => {
				gsap.fromTo(
					slide,
					{ xPercent: i % 2 === 0 ? -70 : 70, opacity: 0, rotate: i % 2 === 0 ? -4 : 4 },
					{
						xPercent: 0,
						opacity: 1,
						rotate: 0,
						ease: 'power2.out',
						scrollTrigger: {
							trigger: slide,
							start: 'top bottom',
							end: 'top 55%',
							scrub: 0.6
						}
					}
				);
			});
		});

		// Re-measure when the track's real size changes (images loading, viewport height changing
		// their max-height). Only the track is observed: the pinned section gets inline sizes from
		// ScrollTrigger itself, and observing it caused refresh loops during window resizes.
		let lastTrackSize = '';
		const ro = new ResizeObserver(([entry]) => {
			const size = `${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`;
			if (size === lastTrackSize) return;
			lastTrackSize = size;
			scheduleRefresh();
		});
		ro.observe(track);

		// Snap / maximize resizes can land in one jump; refresh once more after the layout settles.
		const onResize = () => scheduleRefresh(350);
		window.addEventListener('resize', onResize);

		ScrollTrigger.sort();
		ScrollTrigger.refresh();

		return () => {
			if (refreshTimer) clearTimeout(refreshTimer);
			window.removeEventListener('resize', onResize);
			ro.disconnect();
			mm.revert();
		};
	});
</script>

{#if mockups.length > 0}
	<section
	data-ruler="Mockups"
		bind:this={sectionEl}
		class="@container relative flex w-full flex-col justify-center overflow-clip {reducedMotion ||
		mockups.length <= 1
			? 'min-h-dvh gap-6 py-4'
			: 'py-16 md:h-dvh md:py-0'}"
	>
		<!-- Horizontal track (or static grid when reduced motion / single item) -->
		{#if reducedMotion || mockups.length <= 1}
			<div class="mx-auto grid w-full max-w-6xl gap-8 px-6 md:grid-cols-2 md:px-12">
				{#each mockups as item, idx (item.id)}
					<button
						type="button"
						onclick={() => openModal(idx)}
						onmouseenter={() => (cursorText.value = isPt ? 'ABRIR' : 'OPEN')}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						class="flex flex-col gap-3 text-left lg:cursor-none"
					>
						<div
							class="mx-auto w-fit max-w-full overflow-hidden shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)]"
						>
							<img
								src={asset(item.src)}
								alt={item.caption
									? isPt
										? item.caption.pt
										: item.caption.en
									: `Mockup ${idx + 1}`}
								loading="lazy"
								class="block max-h-[60dvh] w-auto max-w-full object-contain transition-transform duration-300 hover:scale-[1.02]"
							/>
						</div>
					</button>
				{/each}
			</div>
		{:else}
			<div
				bind:this={trackEl}
				class="flex w-full flex-col md:w-max md:flex-row md:flex-nowrap md:items-center md:will-change-transform"
			>
				{#each mockups as item, idx (item.id)}
					<button
						type="button"
						onclick={() => openModal(idx)}
						onmouseenter={() => (cursorText.value = isPt ? 'ABRIR' : 'OPEN')}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						class="mockup-slide group relative flex w-full shrink-0 flex-col items-center text-left md:w-auto md:max-w-[86vw] lg:h-dvh lg:w-[100cqw] lg:max-w-none lg:cursor-none"
					>
						<div
							class="w-full max-w-full overflow-hidden shadow-[0_28px_70px_-22px_rgba(0,0,0,0.6)] md:w-fit lg:h-full lg:w-full lg:shadow-none"
						>
							<img
								src={asset(item.src)}
								alt={item.caption
									? isPt
										? item.caption.pt
										: item.caption.en
									: `Mockup ${idx + 1}`}
								loading="eager"
								decoding="async"
								onload={() => scheduleRefresh()}
								class="block h-auto w-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.02] md:max-h-[92dvh] md:w-auto lg:h-full lg:max-h-none lg:w-full lg:object-cover"
							/>
						</div>
					</button>
				{/each}
			</div>
		{/if}
	</section>
{/if}

<svelte:window onkeydown={handleModalKey} />

{#if selectedMockup && selectedIndex !== null}
	<div
		role="dialog"
		aria-modal="true"
		aria-label={selectedMockup.caption
			? isPt
				? selectedMockup.caption.pt
				: selectedMockup.caption.en
			: `Mockup ${selectedIndex + 1}`}
		tabindex="-1"
		onclick={(e) => {
			if (e.target === e.currentTarget) closeModal();
		}}
		onkeydown={(e) => {
			if (e.key === 'Escape') closeModal();
		}}
		onmouseenter={() => (cursorText.value = isPt ? 'FECHAR' : 'CLOSE')}
		onmouseleave={() => (cursorText.value = 'DRAVV')}
		style:background-color={rgba(tones.surface, 0.92)}
		style:--fg={toHex(tones.ink)}
		class="fixed inset-0 z-50 flex items-center justify-center p-2 backdrop-blur-md sm:p-4 lg:cursor-none"
	>
		<div
			role="document"
			onmouseenter={(e) => {
				e.stopPropagation();
				cursorText.value = 'DRAVV';
			}}
			class="relative flex max-h-[96dvh] w-full max-w-7xl flex-col gap-2"
		>
			<div
				class="flex items-center justify-between text-xs tracking-[0.2em] text-(color:--fg)/70 uppercase"
			>
				<span>
					<span style:color={toHex(accentOn(tones.surface, colors, accent))}>{String(selectedIndex + 1).padStart(2, '0')}</span>
					<span> / {String(mockups.length).padStart(2, '0')}</span>
				</span>

				<button
					type="button"
					aria-label={isPt ? 'Fechar' : 'Close'}
					onclick={closeModal}
					class="px-2 py-1 text-xl leading-none text-(color:--fg)/80 transition hover:text-(--fg) lg:cursor-none"
				>
					×
				</button>
			</div>

			<div class="mx-auto w-fit max-w-full overflow-hidden shadow-2xl">
				<img
					src={asset(selectedMockup.src)}
					alt={selectedMockup.caption
						? isPt
							? selectedMockup.caption.pt
							: selectedMockup.caption.en
						: `Mockup ${selectedIndex + 1}`}
					class="block max-h-[86dvh] w-auto max-w-full object-contain"
				/>
			</div>

			<div
				class="flex items-center justify-between text-xs tracking-wider text-(color:--fg)/70 uppercase"
			>
				<span>
					{selectedMockup.caption
						? isPt
							? selectedMockup.caption.pt
							: selectedMockup.caption.en
						: `Mockup ${String(selectedIndex + 1).padStart(2, '0')}`}
				</span>

				{#if mockups.length > 1}
					<div class="flex items-center gap-4">
						<button
							type="button"
							aria-label={isPt ? 'Anterior' : 'Previous'}
							onclick={() => stepModal(-1)}
							class="px-2 py-1 text-(color:--fg)/80 transition hover:text-(--fg) lg:cursor-none"
						>
							←
						</button>
						<button
							type="button"
							aria-label={isPt ? 'Próximo' : 'Next'}
							onclick={() => stepModal(1)}
							class="px-2 py-1 text-(color:--fg)/80 transition hover:text-(--fg) lg:cursor-none"
						>
							→
						</button>
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}
