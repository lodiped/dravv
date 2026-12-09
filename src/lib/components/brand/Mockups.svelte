<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { asset } from '$app/paths';
	import gsap from 'gsap';
	import ScrollTrigger from 'gsap/ScrollTrigger';
	import { cursorText } from '$lib/cursor.svelte';
	import { lang } from '$lib/lang.svelte';
	import type { BrandMockup } from '$lib/brands/types';

	gsap.registerPlugin(ScrollTrigger);

	let {
		mockups = [],
		accent = '#10B981'
	}: {
		mockups?: BrandMockup[];
		accent?: string;
	} = $props();

	let isPt = $derived(lang.value !== 'en');
	let sectionEl = $state<HTMLElement | null>(null);
	let trackEl = $state<HTMLElement | null>(null);
	let activeIndex = $state(0);
	let reducedMotion = $state(false);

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

		let refreshTimer: ReturnType<typeof setTimeout> | null = null;
		const scheduleRefresh = () => {
			if (refreshTimer) clearTimeout(refreshTimer);
			refreshTimer = setTimeout(() => {
				requestAnimationFrame(() => {
					ScrollTrigger.sort();
					ScrollTrigger.refresh();
				});
			}, 120);
		};

		const ctx = gsap.context(() => {
			const slides = Array.from(trackEl!.querySelectorAll<HTMLElement>('.mockup-slide'));
			const getScrollDist = () => Math.max(0, trackEl!.scrollWidth - sectionEl!.clientWidth);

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

			gsap.to(trackEl, {
				x: () => -getScrollDist(),
				ease: 'none',
				scrollTrigger: {
					trigger: sectionEl,
					start: 'top top',
					end: () => `+=${Math.max(1200, getScrollDist())}`,
					pin: true,
					scrub: true,
					anticipatePin: 1,
					invalidateOnRefresh: true,
					onUpdate: (self) => updateFocus(self.progress),
					onRefresh: (self) => updateFocus(self.progress)
				}
			});
		}, sectionEl);

		const ro = new ResizeObserver(() => scheduleRefresh());
		ro.observe(sectionEl);
		ro.observe(trackEl);

		ScrollTrigger.sort();
		ScrollTrigger.refresh();

		return () => {
			if (refreshTimer) clearTimeout(refreshTimer);
			ro.disconnect();
			ctx.revert();
		};
	});
</script>

{#if mockups.length > 0}
	<section
		bind:this={sectionEl}
		class="relative flex w-full flex-col justify-center overflow-hidden {reducedMotion ||
		mockups.length <= 1
			? 'min-h-dvh gap-6 py-4'
			: 'h-dvh'}"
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
				class="flex w-max flex-nowrap items-center px-[3vw] will-change-transform sm:px-[7vw] lg:px-[9vw]"
			>
				{#each mockups as item, idx (item.id)}
					<button
						type="button"
						onclick={() => openModal(idx)}
						onmouseenter={() => (cursorText.value = isPt ? 'ABRIR' : 'OPEN')}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						class="mockup-slide group relative flex w-auto max-w-[94vw] shrink-0 flex-col items-center text-left sm:max-w-[86vw] lg:max-w-[82vw] lg:cursor-none"
					>
						<div
							class="w-fit max-w-full overflow-hidden shadow-[0_28px_70px_-22px_rgba(0,0,0,0.6)]"
						>
							<img
								src={asset(item.src)}
								alt={item.caption
									? isPt
										? item.caption.pt
										: item.caption.en
									: `Mockup ${idx + 1}`}
								loading={idx < 2 ? 'eager' : 'lazy'}
								onload={() => ScrollTrigger.refresh()}
								class="block max-h-[88dvh] w-auto max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.02] sm:max-h-[92dvh]"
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
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-2 backdrop-blur-md sm:p-4 lg:cursor-none"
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
				class="flex items-center justify-between font-mono text-xs tracking-[0.2em] text-white/70 uppercase"
			>
				<span>
					<span style="color: {accent};">{String(selectedIndex + 1).padStart(2, '0')}</span>
					<span> / {String(mockups.length).padStart(2, '0')}</span>
				</span>

				<button
					type="button"
					aria-label={isPt ? 'Fechar' : 'Close'}
					onclick={closeModal}
					class="px-2 py-1 text-xl leading-none text-white/80 transition hover:text-white lg:cursor-none"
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
				class="flex items-center justify-between font-mono text-xs tracking-wider text-white/70 uppercase"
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
							class="px-2 py-1 text-white/80 transition hover:text-white lg:cursor-none"
						>
							←
						</button>
						<button
							type="button"
							aria-label={isPt ? 'Próximo' : 'Next'}
							onclick={() => stepModal(1)}
							class="px-2 py-1 text-white/80 transition hover:text-white lg:cursor-none"
						>
							→
						</button>
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}
