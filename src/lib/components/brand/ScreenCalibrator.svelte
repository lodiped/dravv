<script lang="ts">
	import { untrack } from 'svelte';
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import { lang } from '$lib/lang.svelte';
	import { cursorText } from '$lib/cursor.svelte';
	import { brandTones, pickContrast, rgba, toHex } from '$lib/brands/palette';
	import {
		CARD_MM,
		CSS_PX_PER_MM,
		PX_PER_MM_RANGE,
		clearCalibration,
		saveCalibration,
		screenCalibration
	} from '$lib/screenCalibration.svelte';
	import type { BrandColor } from '$lib/brands/types';

	let {
		accent,
		colors = []
	}: {
		accent: string;
		colors?: BrandColor[];
	} = $props();

	let isPt = $derived(lang.value !== 'en');

	// ── Shallow routing: the dialog is a history entry, so the back button closes it ──

	let open = $derived(page.state.calibratorOpen === true);

	export function openCalibrator() {
		if (open) return;
		pushState('', { ...page.state, calibratorOpen: true });
	}

	// ── Palette ───────────────────────────────────────────────────────────────

	let tones = $derived(brandTones(colors, accent));
	let palette = $derived({
		bg: toHex(tones.surface),
		backdrop: rgba(tones.surface, 0.94),
		fg: toHex(tones.ink),
		soft: rgba(tones.ink, 0.65),
		line: rgba(tones.ink, 0.16),
		accent: toHex(tones.accent),
		accentFill: rgba(tones.accent, 0.14),
		onAccent: toHex(pickContrast(tones.accent, tones.ink, tones.surface))
	});

	// ── State ─────────────────────────────────────────────────────────────────

	/** CSS px per mm being tried. */
	let value = $state(CSS_PX_PER_MM);
	/** Phones are narrower than a card lying down, so the card stands up there. */
	let portrait = $state(false);
	/** Full-screen sheet on phones: solid background instead of a translucent backdrop. */
	let isMobile = $state(false);
	let sliderEl = $state<HTMLInputElement | null>(null);

	const clamp = (v: number) => Math.min(PX_PER_MM_RANGE.max, Math.max(PX_PER_MM_RANGE.min, v));

	let cardW = $derived(portrait ? CARD_MM.h : CARD_MM.w);
	let cardH = $derived(portrait ? CARD_MM.w : CARD_MM.h);

	/** Rough screen diagonal for a sanity check ("≈ 13.3 in"). */
	let diagonalIn = $derived.by(() => {
		if (typeof screen === 'undefined') return null;
		return Math.hypot(screen.width, screen.height) / value / 25.4;
	});

	const fmt = (n: number, digits = 1) =>
		n.toLocaleString(isPt ? 'pt-BR' : 'en-US', {
			minimumFractionDigits: digits,
			maximumFractionDigits: digits
		});

	// Prepare each time the dialog opens.
	$effect(() => {
		if (!open) return;
		const coarse = window.matchMedia('(pointer: coarse)').matches;
		portrait = window.innerWidth < 640;
		isMobile = portrait;
		value = clamp(untrack(() => screenCalibration.pxPerMm) ?? (coarse ? 5.6 : CSS_PX_PER_MM));

		// Lock page scroll and paint the root with the dialog color, so mobile overscroll
		// bounce and the browser toolbar area don't flash the light page background.
		const root = document.documentElement;
		const prevRootBg = root.style.backgroundColor;
		root.style.backgroundColor = untrack(() => palette.bg);
		root.style.overflow = 'hidden';
		document.body.style.overflow = 'hidden';
		queueMicrotask(() => sliderEl?.focus());
		return () => {
			root.style.backgroundColor = prevRootBg;
			root.style.overflow = '';
			document.body.style.overflow = '';
		};
	});

	function close() {
		if (!open) return;
		cursorText.value = 'DRAVV';
		history.back();
	}

	function save() {
		saveCalibration(value);
		close();
	}

	function reset() {
		clearCalibration();
		close();
	}

	function nudge(delta: number) {
		value = clamp(value + delta);
	}

	// ── Corner drag (mouse + touch) ───────────────────────────────────────────

	let drag: { x: number; y: number; diagPx: number } | null = null;

	function onHandleDown(e: PointerEvent) {
		e.preventDefault();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		drag = { x: e.clientX, y: e.clientY, diagPx: Math.hypot(cardW, cardH) * value };
	}

	function onHandleMove(e: PointerEvent) {
		if (!drag) return;
		// Project the pointer movement onto the card's diagonal.
		const diagMm = Math.hypot(cardW, cardH);
		const along = ((e.clientX - drag.x) * cardW + (e.clientY - drag.y) * cardH) / diagMm;
		value = clamp((drag.diagPx + along) / diagMm);
	}

	function onHandleUp() {
		drag = null;
	}

	function onKey(e: KeyboardEvent) {
		if (open && e.key === 'Escape') close();
	}
</script>

<svelte:window onkeydown={onKey} />

{#snippet actionButton(label: string, onclick: () => void, primary = false)}
	<button
		type="button"
		{onclick}
		onmouseenter={() => (cursorText.value = label.toUpperCase())}
		onmouseleave={() => (cursorText.value = 'DRAVV')}
		class="border px-4 py-2.5 text-[11px] tracking-[0.18em] uppercase transition hover:opacity-80 lg:cursor-none"
		style:border-color={primary ? palette.accent : palette.line}
		style:background-color={primary ? palette.accent : 'transparent'}
		style:color={primary ? palette.onAccent : palette.fg}
	>
		{label}
	</button>
{/snippet}

{#if open}
	<div
		role="dialog"
		aria-modal="true"
		aria-labelledby="calibrator-title"
		tabindex="-1"
		class="fixed inset-x-0 top-0 z-50 flex h-dvh items-start justify-center overflow-y-auto overscroll-contain sm:items-center sm:p-6 sm:backdrop-blur-md"
		style:background-color={isMobile ? palette.bg : palette.backdrop}
		style:color={palette.fg}
		onclick={(e) => {
			if (e.target === e.currentTarget) close();
		}}
		onkeydown={() => {}}
	>
		<div
			class="flex min-h-full w-full max-w-3xl shrink-0 flex-col gap-6 border p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:my-auto sm:min-h-0 sm:p-8"
			style:background-color={palette.bg}
			style:border-color={palette.line}
		>
			<!-- Header -->
			<div class="flex items-start justify-between gap-4">
				<div class="flex flex-col gap-2">
					<h3 id="calibrator-title" class="text-xl font-semibold tracking-tight sm:text-2xl">
						{isPt ? 'Calibrar tela' : 'Calibrate screen'}
					</h3>
					<p class="max-w-prose text-sm leading-relaxed" style:color={palette.soft}>
						{#if isPt}
							Encoste um cartão no formato padrão (crédito, débito, crachá) na tela, com o canto
							alinhado ao canto superior esquerdo do retângulo. Arraste o canto inferior, use o
							controle ou os botões até as bordas coincidirem. Pode usar o verso do cartão.
						{:else}
							Hold a standard-size card (credit, debit, ID badge) against the screen, its corner on
							the rectangle's top-left corner. Drag the bottom corner, use the slider or the
							buttons until the edges match. The back of the card works fine.
						{/if}
					</p>
				</div>
				<button
					type="button"
					aria-label={isPt ? 'Fechar' : 'Close'}
					onclick={close}
					class="px-2 py-1 text-2xl leading-none transition hover:opacity-70 lg:cursor-none"
				>
					×
				</button>
			</div>

			<!-- Card stage -->
			<div class="shrink-0 overflow-x-auto pt-2 pr-6 pb-6">
				<div
					class="relative shrink-0"
					style:width="{cardW * value}px"
					style:height="{cardH * value}px"
				>
					<div
						class="absolute inset-0 border-2"
						style:border-color={palette.accent}
						style:background-color={palette.accentFill}
						style:border-radius="{CARD_MM.radius * value}px"
					>
						<!-- Chip, to read as a card -->
						<div
							class="absolute border"
							style:border-color={palette.accent}
							style:left="{(portrait ? 21 : 10) * value}px"
							style:top="{(portrait ? 10 : 19) * value}px"
							style:width="{(portrait ? 9 : 11) * value}px"
							style:height="{(portrait ? 11 : 9) * value}px"
							style:border-radius="{1.5 * value}px"
						></div>
						<span
							class="absolute text-[10px] tracking-[0.2em] uppercase"
							style:left="{4 * value}px"
							style:bottom="{4 * value}px"
							style:color={palette.soft}
						>
							85,6 × 54 mm
						</span>
					</div>

					<!-- Resize handle -->
					<button
						type="button"
						aria-label={isPt ? 'Arrastar para ajustar o tamanho' : 'Drag to adjust the size'}
						onpointerdown={onHandleDown}
						onpointermove={onHandleMove}
						onpointerup={onHandleUp}
						onpointercancel={onHandleUp}
						onmouseenter={() => (cursorText.value = isPt ? 'ARRASTAR' : 'DRAG')}
						onmouseleave={() => (cursorText.value = 'DRAVV')}
						class="absolute -right-4 -bottom-4 flex h-9 w-9 touch-none items-center justify-center rounded-full text-sm select-none lg:cursor-none"
						style:background-color={palette.accent}
						style:color={palette.onAccent}
					>
						↘
					</button>
				</div>
			</div>

			<!-- Fine controls -->
			<div class="flex items-center gap-3 pt-2">
				{@render actionButton('−', () => nudge(-0.02))}
				<input
					bind:this={sliderEl}
					type="range"
					min={PX_PER_MM_RANGE.min}
					max={PX_PER_MM_RANGE.max}
					step="0.005"
					bind:value
					aria-label={isPt ? 'Tamanho do cartão' : 'Card size'}
					class="h-1 w-full lg:cursor-none"
					style:accent-color={palette.accent}
				/>
				{@render actionButton('+', () => nudge(0.02))}
			</div>

			<p class="text-[11px] tracking-wide" style:color={palette.soft}>
				{fmt(value, 2)} px/mm
				{#if diagonalIn}
					· {isPt ? 'tela de' : 'screen of'} ≈ {fmt(diagonalIn)}″
				{/if}
			</p>

			<!-- Actions -->
			<div class="flex flex-wrap items-center justify-between gap-3 border-t pt-5" style:border-color={palette.line}>
				<div>
					{#if screenCalibration.status !== 'none'}
						{@render actionButton(isPt ? 'Resetar' : 'Reset', reset)}
					{/if}
				</div>
				<div class="flex gap-3">
					{@render actionButton(isPt ? 'Cancelar' : 'Cancel', close)}
					{@render actionButton(isPt ? 'Salvar' : 'Save', save, true)}
				</div>
			</div>
		</div>
	</div>
{/if}
