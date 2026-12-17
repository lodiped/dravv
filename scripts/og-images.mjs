// Generates the link-preview images (Open Graph / Twitter cards) in static/og/.
// Run with `npm run og` after changing a brand's logo or colors, then commit the PNGs.
// Uses a locally installed Chrome or Edge in headless mode; no extra dependencies.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'static', 'og');
const WIDTH = 1200;
const HEIGHT = 630;

/**
 * One card per page. `slug` is the output file name (static/og/<slug>.png).
 * `bg` / `ink` / `accent` come from the brand's palette (src/lib/brands/<slug>.json).
 */
const CARDS = [
	{
		slug: 'home',
		logo: 'src/lib/assets/dravvlogo.svg',
		logoHeight: 170,
		bg: '#000000',
		ink: '#FFFFFF',
		accent: '#10B981',
		label: 'Branding, Campanhas & Web Design',
		url: 'dravv.studio'
	},
	{
		slug: 'dravv',
		logo: 'src/lib/assets/dravvlogo.svg',
		logoHeight: 170,
		bg: '#000000',
		ink: '#FFFFFF',
		accent: '#10B981',
		label: 'Manual de Marca',
		url: 'dravv.studio/dravv'
	},
	{
		slug: 'astral',
		logo: 'static/brand/astral/logo.svg',
		logoHeight: 360,
		bg: '#0D0C0A',
		ink: '#CFC9BB',
		accent: '#C89D65',
		label: 'Manual de Marca',
		url: 'dravv.studio/astral'
	},
	{
		slug: 'fistel',
		logo: 'static/brand/fistel/logo.svg',
		logoHeight: 150,
		bg: '#0C2340',
		ink: '#EBEBEB',
		accent: '#DC6B2F',
		label: 'Manual de Marca',
		url: 'dravv.studio/fistel'
	},
	{
		slug: 'naciopetro',
		logo: 'static/brand/naciopetro/logo.svg',
		logoHeight: 300,
		bg: '#FFFFFF',
		ink: '#006A3B',
		accent: '#FDC41F',
		label: 'Manual de Marca',
		url: 'dravv.studio/naciopetro'
	},
	{
		slug: 'rovaro',
		logo: 'static/brand/rovaro/Logo 1.svg',
		logoHeight: 300,
		bg: '#292624',
		ink: '#F0E1C9',
		accent: '#E68044',
		label: 'Manual de Marca',
		url: 'dravv.studio/rovaro'
	}
];

function findBrowser() {
	const candidates = [
		process.env.CHROME_PATH,
		'C:/Program Files/Google/Chrome/Application/chrome.exe',
		'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
		'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
		'/usr/bin/google-chrome',
		'/usr/bin/chromium'
	];
	const found = candidates.find((p) => p && existsSync(p));
	if (!found) throw new Error('No Chrome/Edge found. Set CHROME_PATH.');
	return found;
}

function inlineSvg(file) {
	return readFileSync(join(ROOT, file), 'utf8')
		.replace(/<\?xml[^>]*\?>/, '')
		.replace(/<svg\b/, '<svg class="logo"');
}

function cardHtml(card) {
	return `<!doctype html>
<html><head><meta charset="utf-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500&display=block" rel="stylesheet" />
<style>
	* { margin: 0; box-sizing: border-box; }
	html, body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; }
	body {
		background: ${card.bg};
		color: ${card.ink};
		font-family: 'Space Grotesk', system-ui, sans-serif;
		display: flex; flex-direction: column;
		padding: 56px 64px;
	}
	.stage { flex: 1; display: flex; align-items: center; justify-content: center; }
	.logo { height: ${card.logoHeight}px; width: auto; max-width: 900px; }
	.meta {
		display: flex; align-items: center; justify-content: space-between;
		font-size: 22px; letter-spacing: 0.16em; text-transform: uppercase;
	}
	.label { display: flex; align-items: center; gap: 18px; }
	.bar { width: 40px; height: 4px; background: ${card.accent}; }
	.url { opacity: 0.7; letter-spacing: 0.08em; text-transform: none; }
</style></head>
<body>
	<div class="stage">${inlineSvg(card.logo)}</div>
	<div class="meta">
		<span class="label"><span class="bar"></span>${card.label}</span>
		<span class="url">${card.url}</span>
	</div>
</body></html>`;
}

const browser = findBrowser();
const tmp = join(tmpdir(), 'dravv-og');
mkdirSync(tmp, { recursive: true });
mkdirSync(OUT, { recursive: true });

const only = process.argv.slice(2);
for (const card of CARDS) {
	if (only.length && !only.includes(card.slug)) continue;
	const html = join(tmp, `${card.slug}.html`);
	const png = join(OUT, `${card.slug}.png`);
	writeFileSync(html, cardHtml(card));
	execFileSync(browser, [
		'--headless=new',
		'--disable-gpu',
		'--hide-scrollbars',
		'--force-device-scale-factor=1',
		`--window-size=${WIDTH},${HEIGHT}`,
		'--virtual-time-budget=4000',
		`--screenshot=${png}`,
		pathToFileURL(html).href
	], { stdio: 'ignore' });
	console.log(`og: static/og/${card.slug}.png`);
}
rmSync(tmp, { recursive: true, force: true });
