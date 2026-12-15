// Builds the share image (static/og.jpg, 1200×630) from og.html, and the home-screen icon
// (static/apple-touch-icon.png, 180×180) from static/favicon.svg. Run: pnpm og. Uses the installed Chrome.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const browser = await chromium.launch({ channel: 'chrome' });
try {
	const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
	await og.goto(pathToFileURL(join(here, 'og.html')).href, { waitUntil: 'networkidle' });
	await og.evaluate(() => document.fonts.ready);
	await og.screenshot({ path: join(root, 'static/og.jpg'), type: 'jpeg', quality: 88 });

	// iOS rounds the corners itself: the icon is full-bleed on the favicon's ink.
	const svg = readFileSync(join(root, 'static/favicon.svg'), 'utf8');
	const icon = await browser.newPage({ viewport: { width: 180, height: 180 } });
	await icon.setContent(`<body style="margin:0;background:#151515"><img width="180" height="180" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body>`);
	await icon.screenshot({ path: join(root, 'static/apple-touch-icon.png') });
} finally {
	await browser.close();
}
console.log('wrote static/og.jpg and static/apple-touch-icon.png');
