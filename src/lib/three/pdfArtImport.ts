export interface PdfImportProgress {
	isPt: boolean;
	onStatus: (message: string) => void;
}

let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;

async function getPdfJs() {
	if (!pdfjsPromise) {
		pdfjsPromise = import('pdfjs-dist').then((mod) => {
			mod.GlobalWorkerOptions.workerSrc = new URL(
				'pdfjs-dist/build/pdf.worker.min.mjs',
				import.meta.url
			).href;
			return mod;
		});
	}
	return pdfjsPromise;
}

function cropCanvas(
	src: HTMLCanvasElement,
	x: number,
	y: number,
	w: number,
	h: number,
	rotation = 0
): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = rotation ? Math.round(h) : Math.round(w);
	c.height = rotation ? Math.round(w) : Math.round(h);
	const ctx = c.getContext('2d');
	if (!ctx) return c;
	ctx.translate(c.width / 2, c.height / 2);
	ctx.rotate(rotation);
	ctx.drawImage(src, x, y, w, h, -w / 2, -h / 2, w, h);
	return c;
}

export async function extractCalendarPdfTextures(
	file: File,
	isBase: boolean,
	marginMm: number,
	{ isPt, onStatus }: PdfImportProgress
): Promise<Array<[string, string]>> {
	onStatus(isPt ? 'Carregando leitor de PDF…' : 'Loading PDF reader…');
	const pdfjs = await getPdfJs();
	const data = new Uint8Array(await file.arrayBuffer());
	const pdf = await pdfjs.getDocument({ data }).promise;

	try {
		const count = isBase ? 1 : 26;
		if (pdf.numPages !== count) {
			throw new Error(
				isPt ? `O PDF precisa ter ${count} página(s).` : `The PDF must have ${count} page(s).`
			);
		}

		const prepared: Array<[string, string]> = [];
		const scale = 2.4;

		for (let i = 1; i <= count; i++) {
			onStatus(isPt ? `Preparando página ${i} de ${count}…` : `Preparing page ${i} of ${count}…`);
			const page = await pdf.getPage(i);
			try {
				const viewport = page.getViewport({ scale });
				const canvas = document.createElement('canvas');
				canvas.width = Math.ceil(viewport.width);
				canvas.height = Math.ceil(viewport.height);
				const ctx = canvas.getContext('2d');
				if (!ctx) throw new Error('Canvas 2D unavailable');

				await page.render({ canvas, canvasContext: ctx, viewport }).promise;

				const m = ((marginMm * 72) / 25.4) * scale;
				const w = viewport.width - 2 * m;
				const h = viewport.height - 2 * m;

				if (w <= 0 || h <= 0 || Math.abs(w / h - (isBase ? 440 / 170 : 1)) > 0.025) {
					throw new Error(
						isPt
							? 'Proporção fora do esperado. Confira o formato e a margem de corte.'
							: 'Unexpected aspect ratio. Check format and bleed margin.'
					);
				}

				if (isBase) {
					const a = (w * 170) / 440;
					const b = (w * 100) / 440;
					for (const [key, x, ww, rot] of [
						['base-front', 0, a, Math.PI / 2],
						['base-bottom', a, b, Math.PI / 2],
						['base-back', a + b, a, -Math.PI / 2]
					] as Array<[string, number, number, number]>) {
						prepared.push([
							key,
							cropCanvas(canvas, m + x, m, ww, h, rot).toDataURL('image/jpeg', 0.95)
						]);
					}
				} else {
					const key = `page-${String(i).padStart(2, '0')}`;
					prepared.push([key, cropCanvas(canvas, m, m, w, h).toDataURL('image/jpeg', 0.95)]);
				}
			} finally {
				page.cleanup();
			}
		}

		return prepared;
	} finally {
		await pdf.destroy();
	}
}
