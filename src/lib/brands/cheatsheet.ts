import { asset } from '$app/paths';
import { JUNG_ARCHETYPES } from './archetypes';
import type { BrandData, BrandLogo, BrandTypeface } from './types';

function hexToRgb(hex: string): [number, number, number] {
	const clean = hex.replace('#', '').trim();
	if (clean.length === 3) {
		return [
			parseInt(clean[0] + clean[0], 16),
			parseInt(clean[1] + clean[1], 16),
			parseInt(clean[2] + clean[2], 16)
		];
	}
	if (clean.length === 6) {
		return [
			parseInt(clean.slice(0, 2), 16),
			parseInt(clean.slice(2, 4), 16),
			parseInt(clean.slice(4, 6), 16)
		];
	}
	return [17, 17, 17];
}

function isLightRgb(r: number, g: number, b: number): boolean {
	return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.58;
}

async function rasterizeLogo(
	logo: BrandLogo,
	boxWidthMm: number,
	boxHeightMm: number
): Promise<{ dataUrl: string; w: number; h: number } | null> {
	try {
		const img = new Image();
		img.crossOrigin = 'anonymous';
		const src = asset(logo.src);

		await new Promise<void>((resolve, reject) => {
			img.onload = () => resolve();
			img.onerror = () => reject(new Error('Failed to load logo image'));
			img.src = src;
		});

		const natW = img.naturalWidth || 400;
		const natH = img.naturalHeight || 200;
		const aspect = natW / natH;

		const pad = 8;
		const maxW = boxWidthMm - pad * 2;
		const maxH = boxHeightMm - pad * 2;
		let drawW = maxW;
		let drawH = drawW / aspect;
		if (drawH > maxH) {
			drawH = maxH;
			drawW = drawH * aspect;
		}

		const pxScale = 14;
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(drawW * pxScale));
		canvas.height = Math.max(1, Math.round(drawH * pxScale));

		const ctx = canvas.getContext('2d');
		if (!ctx) return null;

		ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
		return {
			dataUrl: canvas.toDataURL('image/png'),
			w: drawW,
			h: drawH
		};
	} catch {
		return null;
	}
}

async function rasterizeFontSpecimen(
	font: BrandTypeface,
	text: string
): Promise<{ dataUrl: string; w: number; h: number } | null> {
	try {
		await document.fonts.ready;

		const weight = font.weights[0]?.value ?? 400;
		const fontSizePx = 44;
		const canvas = document.createElement('canvas');
		const ctx = canvas.getContext('2d');
		if (!ctx) return null;

		ctx.font = `${weight} ${fontSizePx}px ${font.fontFamily}`;
		const measured = ctx.measureText(text);
		const widthPx = Math.min(Math.max(Math.ceil(measured.width) + 24, 240), 1600);
		const heightPx = 68;

		canvas.width = widthPx;
		canvas.height = heightPx;

		ctx.font = `${weight} ${fontSizePx}px ${font.fontFamily}`;
		ctx.fillStyle = '#111111';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(text, widthPx / 2, heightPx / 2, widthPx - 16);

		const pxPerMm = 9.5;
		return {
			dataUrl: canvas.toDataURL('image/png'),
			w: widthPx / pxPerMm,
			h: heightPx / pxPerMm
		};
	} catch {
		return null;
	}
}

export async function downloadBrandCheatsheet(brand: BrandData, isPt: boolean): Promise<void> {
	const { jsPDF } = await import('jspdf');
	const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

	const pageW = 297;
	const pageH = 210;
	const centerX = pageW / 2;
	const margin = 24;
	const contentW = pageW - margin * 2;
	const rightX = pageW - margin;

	const paintPageBg = () => {
		doc.setFillColor(246, 244, 238);
		doc.rect(0, 0, pageW, pageH, 'F');
	};

	let hasPreviousSlide = false;
	const startSlide = (withBg = true) => {
		if (hasPreviousSlide) {
			doc.addPage();
		}
		hasPreviousSlide = true;
		if (withBg) paintPageBg();
	};

	// SLIDE 1 — Logo centered
	const primaryLogo = brand.logos[0];
	if (primaryLogo) {
		startSlide(true);
		const boxW = 190;
		const boxH = 82;
		const boxX = (pageW - boxW) / 2;
		const boxY = (pageH - boxH) / 2;

		const isLightBg = primaryLogo.surface === 'light';
		doc.setFillColor(isLightBg ? 255 : 14, isLightBg ? 255 : 14, isLightBg ? 255 : 14);
		doc.rect(boxX, boxY, boxW, boxH, 'F');

		const logoRaster = await rasterizeLogo(primaryLogo, boxW, boxH);
		if (logoRaster) {
			const imgX = boxX + (boxW - logoRaster.w) / 2;
			const imgY = boxY + (boxH - logoRaster.h) / 2;
			doc.addImage(logoRaster.dataUrl, 'PNG', imgX, imgY, logoRaster.w, logoRaster.h);
		}
	}

	// SLIDE 2 — Full-width stacked color bands with text on top
	if (brand.colors.length > 0) {
		startSlide(false);
		const bandH = pageH / brand.colors.length;

		brand.colors.forEach((c, idx) => {
			const y = idx * bandH;
			const [r, g, b] = hexToRgb(c.value);
			const light = isLightRgb(r, g, b);

			doc.setFillColor(r, g, b);
			doc.rect(0, y, pageW, bandH + 0.2, 'F');

			const fgMain = light ? 17 : 246;
			const fgMuted = light ? 75 : 210;
			const midY = y + bandH / 2;

			// Left: Color name + role
			doc.setFont('helvetica', 'bold');
			doc.setFontSize(14);
			doc.setTextColor(fgMain, fgMain, fgMain);
			doc.text((isPt ? c.name.pt : c.name.en).toUpperCase(), margin, midY - 0.5);

			doc.setFont('helvetica', 'normal');
			doc.setFontSize(7.5);
			doc.setTextColor(fgMuted, fgMuted, fgMuted);
			doc.text(c.role.toUpperCase(), margin, midY + 4.8);

			// Right: HEX, Pantone, optional RGB/CMYK
			doc.setFont('helvetica', 'bold');
			doc.setFontSize(12);
			doc.setTextColor(fgMain, fgMain, fgMain);
			doc.text(c.value.toUpperCase(), rightX, midY - (c.pantone ? 1.5 : 0), { align: 'right' });

			if (c.pantone) {
				doc.setFont('helvetica', 'normal');
				doc.setFontSize(8.5);
				doc.setTextColor(fgMuted, fgMuted, fgMuted);
				doc.text(c.pantone.toUpperCase(), rightX, midY + 4, { align: 'right' });
			}

			if (c.rgb || c.cmyk) {
				doc.setFont('helvetica', 'normal');
				doc.setFontSize(7);
				doc.setTextColor(fgMuted, fgMuted, fgMuted);
				const extra = [c.rgb ? `RGB ${c.rgb}` : '', c.cmyk ? `CMYK ${c.cmyk}` : '']
					.filter(Boolean)
					.join('  |  ');
				doc.text(extra, rightX, midY + (c.pantone ? 8.5 : 4.5), { align: 'right' });
			}
		});
	}

	// SLIDE 3 — Typography centered
	if (brand.typography.length > 0) {
		startSlide(true);

		const specimens = await Promise.all(
			brand.typography.map((font) => {
				const sampleStr = font.sample
					? isPt
						? font.sample.pt
						: font.sample.en
					: 'Aa Bb Cc Dd Ee Ff Gg 0123456789';
				return rasterizeFontSpecimen(font, sampleStr);
			})
		);

		const blockHeights = brand.typography.map((_, i) => {
			const spec = specimens[i];
			const specH = spec ? (Math.min(spec.w, contentW - 12) / spec.w) * spec.h + 8 : 0;
			return 18 + specH;
		});
		const totalH = 16 + blockHeights.reduce((acc, h) => acc + h + 10, 0) - 10;
		let y = Math.max(22, (pageH - totalH) / 2);

		doc.setFont('helvetica', 'bold');
		doc.setFontSize(18);
		doc.setTextColor(17, 17, 17);
		doc.text(isPt ? 'TIPOGRAFIA' : 'TYPOGRAPHY', centerX, y, { align: 'center' });
		y += 16;

		brand.typography.forEach((font, idx) => {
			doc.setFont('helvetica', 'bold');
			doc.setFontSize(14);
			doc.setTextColor(17, 17, 17);
			doc.text(font.name.toUpperCase(), centerX, y, { align: 'center' });
			y += 6;

			const weights = font.weights.map((w) => `${w.label} (${w.value})`).join('  /  ');
			const meta = [isPt ? font.role.pt : font.role.en, font.classification, weights]
				.filter(Boolean)
				.join('  //  ');
			const metaLines = doc.splitTextToSize(meta.toUpperCase(), contentW);
			doc.setFont('helvetica', 'normal');
			doc.setFontSize(7.5);
			doc.setTextColor(105, 105, 100);
			doc.text(metaLines, centerX, y, { align: 'center' });
			y += metaLines.length * 3.8 + 4;

			const specimen = specimens[idx];
			if (specimen) {
				const maxSpecW = Math.min(specimen.w, contentW - 12);
				const scale = maxSpecW / specimen.w;
				const specH = specimen.h * scale;
				doc.setFillColor(236, 234, 226);
				doc.rect(margin, y, contentW, specH + 8, 'F');
				doc.addImage(
					specimen.dataUrl,
					'PNG',
					centerX - maxSpecW / 2,
					y + 4,
					maxSpecW,
					specH
				);
				y += specH + 16;
			}
		});
	}

	// SLIDE 4 — Archetypes centered side-by-side
	const matchedArchetypes = (brand.archetypes ?? [])
		.map((entry) => {
			const id = typeof entry === 'string' ? entry : entry.id;
			const percentage = typeof entry === 'string' ? undefined : entry.percentage;
			const arch = JUNG_ARCHETYPES.find((a) => a.id === id);
			return arch ? { ...arch, percentage } : null;
		})
		.filter((a): a is NonNullable<typeof a> => Boolean(a));

	if (matchedArchetypes.length > 0) {
		startSlide(true);

		const gap = 14;
		const cols = Math.min(matchedArchetypes.length, 2);
		const colW = (contentW - gap * (cols - 1)) / cols;

		const archBlocks = matchedArchetypes.slice(0, 2).map((arch) => {
			const summary = isPt ? arch.summaryPt : arch.summaryEn;
			const lines = doc.splitTextToSize(summary, colW - 12);
			return { arch, lines, h: 16 + lines.length * 4.4 };
		});

		const maxCardH = Math.max(...archBlocks.map((b) => b.h)) + 16;
		const totalH = 20 + maxCardH;
		let y = Math.max(24, (pageH - totalH) / 2);

		doc.setFont('helvetica', 'bold');
		doc.setFontSize(18);
		doc.setTextColor(17, 17, 17);
		doc.text(isPt ? 'ARQUÉTIPOS' : 'ARCHETYPES', centerX, y, { align: 'center' });
		y += 18;

		archBlocks.forEach(({ arch, lines }, idx) => {
			const cardX = margin + idx * (colW + gap);
			const cardCenterX = cardX + colW / 2;

			doc.setFillColor(236, 234, 226);
			doc.rect(cardX, y, colW, maxCardH, 'F');

			let cy = y + 12;
			doc.setFont('helvetica', 'bold');
			doc.setFontSize(8.5);
			doc.setTextColor(115, 115, 110);
			doc.text(
				arch.percentage != null ? `${arch.num} · ${arch.percentage}%` : arch.num,
				cardCenterX,
				cy,
				{ align: 'center' }
			);
			cy += 7;

			doc.setFont('helvetica', 'bold');
			doc.setFontSize(16);
			doc.setTextColor(17, 17, 17);
			doc.text((isPt ? arch.pt : arch.en).toUpperCase(), cardCenterX, cy, { align: 'center' });
			cy += 7;

			doc.setFont('helvetica', 'normal');
			doc.setFontSize(9.5);
			doc.setTextColor(75, 75, 70);
			doc.text(lines, cardCenterX, cy, { align: 'center' });
		});
	}

	doc.save(`${brand.slug}-cheatsheet.pdf`);
}
