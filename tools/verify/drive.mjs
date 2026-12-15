// End-to-end drive of the real app: Design → Body → Place → Adjust, in Chrome at 1920 × 1080.
// Default: its own dev server with VITE_FAKE=1, nothing spent. --real: Kie with the key in KIE_API_KEY, put into the
// app's Settings the way a user would; one image per step, about $0.13; run it only with Kevin's go.
// Prints what it read back as JSON; exits 1 if any check failed. Screenshots go to ref/verify/<time>/.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const REAL = process.argv.includes('--real');
const PORT = 5193;
const BASE = `http://localhost:${PORT}`;
const N = REAL ? 1 : 2; // images per step
const SHOTS = `ref/verify/${new Date().toISOString().replace(/[:.]/g, '-')}${REAL ? '-real' : ''}`;
const WAIT = REAL ? 5 * 60_000 : 30_000;
mkdirSync(SHOTS, { recursive: true });

const read = {};
const failed = [];
/** @param {string} what @param {boolean} ok @param {unknown} [got] */
function check(what, ok, got) {
	read[what] = got ?? ok;
	if (!ok) failed.push(what);
}

const env = { ...process.env };
const KEY = process.env.KIE_API_KEY ?? '';
if (REAL && !KEY) throw new Error('--real needs KIE_API_KEY in the environment');
delete env.KIE_API_KEY; // the app has no server key: the browser sends the user's own straight to the provider
if (REAL) delete env.VITE_FAKE;
else env.VITE_FAKE = '1';
// Vite itself, in its own process group, so stopping the drive stops the server and frees the port.
env.SVELTEKIT_OUT_DIR = '.svelte-kit-verify'; // its own build folder: a drive never reloads the dev server Kevin has open
const server = spawn('node_modules/.bin/vite', ['dev', '--port', String(PORT), '--strictPort'], { env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const stopServer = () => {
	try {
		if (server.pid) process.kill(-server.pid, 'SIGTERM');
	} catch {
		/* already gone */
	}
};
process.on('exit', stopServer);
await new Promise((resolve, reject) => {
	let log = '';
	const seen = (/** @type {Buffer} */ b) => {
		log += b.toString();
		if (log.includes(`localhost:${PORT}`)) resolve(undefined);
	};
	server.stdout.on('data', seen);
	server.stderr.on('data', seen);
	server.on('exit', (code) => reject(new Error(`dev server exited (${code}):\n${log}`)));
});

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
if (REAL) await page.addInitScript((k) => localStorage.setItem('tattoo-studio.settings', JSON.stringify({ provider: 'kie', keys: { kie: k, google: '' } })), KEY);
const errors = [];
// The drive throws one error on purpose, to see the app show it; that one is not a page error.
const planted = (/** @type {string} */ t) => t.includes('drive check: planted');
page.on('pageerror', (e) => planted(String(e)) || errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && !planted(m.text()) && errors.push(m.text()));
const shot = (/** @type {string} */ name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
const cards = (/** @type {number} */ n) => page.waitForFunction((n) => document.querySelectorAll('.card img').length >= n, n, { timeout: WAIT });

try {
	// 1 Design: an idea, a style chip, one image or two; the prompt must carry both; star the first result.
	await page.goto(BASE);
	if (!REAL) {
		await page.getByText('Fake Kie').waitFor();
		check('fake banner shown', true);
	}
	// Settings: Google offers its key page and only Nano Banana 3; back to Kie.
	await page.getByRole('button', { name: /^Settings|Add your API key/ }).click();
	const settingsBox = page.getByRole('dialog', { name: 'Your API key' });
	await settingsBox.waitFor();
	await settingsBox.getByRole('button', { name: 'Google AI Studio' }).click();
	check('Google key link', (await settingsBox.getByRole('link', { name: /Get a key/ }).getAttribute('href')) === 'https://aistudio.google.com/apikey');
	await settingsBox.getByRole('button', { name: 'Done' }).click();
	const googleModels = await page.locator('#design-model option').allInnerTexts();
	check('Google runs only Nano Banana 3', googleModels.every((o) => o.startsWith('Nano Banana 3')), googleModels);
	await page.getByRole('button', { name: /^Settings|Add your API key/ }).click();
	await settingsBox.getByRole('button', { name: 'Kie.ai' }).click();
	check('Kie key link', (await settingsBox.getByRole('link', { name: /Get a key/ }).getAttribute('href')) === 'https://kie.ai/api-key');
	await settingsBox.getByRole('button', { name: 'Done' }).click();
	check('Kie offers Seedream too', (await page.locator('#design-model option').allInnerTexts()).some((o) => o.startsWith('Seedream')));

	// A missing description is said next to Generate, on screen, not below the fold.
	await page.getByRole('button', { name: /^Generate \d/ }).click();
	const missing = page.locator('.go-bar .error');
	await missing.waitFor();
	const missingBox = await missing.boundingBox();
	check('missing description said on screen', !!missingBox && missingBox.y >= 0 && missingBox.y + missingBox.height <= 1080, `${await missing.innerText()} at y=${Math.round(missingBox?.y ?? -1)}`);
	await page.getByRole('textbox', { name: 'The design' }).fill('a swallow carrying a dagger');
	check('typing clears it', (await missing.count()) === 0);
	// An error no handler catches still shows.
	await page.evaluate(() => void setTimeout(() => Promise.reject(new Error('drive check: planted'))));
	const notice = page.getByRole('alert').filter({ hasText: 'drive check: planted' });
	await notice.waitFor();
	check('an uncaught error shows a notice', await notice.isVisible());
	await notice.getByRole('button', { name: 'Dismiss' }).click();
	// Style by search: a word from the description finds it; Enter picks the first match.
	const styleSearch = page.getByRole('searchbox', { name: 'Search style' });
	await styleSearch.fill('waves');
	const styleFound = await page.getByRole('group', { name: 'Style' }).getByRole('button').allInnerTexts();
	check('style search "waves" finds Japanese', styleFound.includes('Japanese'), styleFound);
	await styleSearch.fill('japan');
	const style = page.getByRole('group', { name: 'Style' }).getByRole('button').first();
	const stylePhrase = (await style.getAttribute('title')) ?? '';
	await styleSearch.press('Enter');
	check('Enter picks the first match', (await style.getAttribute('aria-pressed')) === 'true', await style.innerText());
	await styleSearch.fill('zzzz');
	check('no match says so', await page.getByText('Nothing matches “zzzz”').isVisible());
	await styleSearch.press('Escape');
	check('Esc brings the whole list back', (await page.getByRole('group', { name: 'Style' }).getByRole('button').count()) > 40);
	await page.getByRole('group', { name: 'How many images' }).getByRole('button', { name: String(N), exact: true }).click();
	const prompt = await page.getByRole('textbox', { name: 'Prompt' }).inputValue();
	check('design prompt has the idea', prompt.includes('a swallow carrying a dagger'));
	check('design prompt has the style phrase', !!stylePhrase && prompt.includes(stylePhrase), stylePhrase);
	await page.getByRole('button', { name: /^Generate \d/ }).click();
	await cards(N);
	check('design cards', (await page.locator('.card img').count()) === N, await page.locator('.card img').count());
	await page.locator('.card').first().getByRole('button', { name: 'Star' }).click();
	await page.getByRole('link', { name: 'Library · 1' }).waitFor();
	check('library count after star', true, 'Library · 1');
	await shot('1-design');

	// Full screen: open the first design, step to the next with the arrow key, close.
	await page.locator('.card .open').first().click();
	const viewer = page.getByRole('dialog', { name: 'Design, full screen' });
	await viewer.waitFor();
	const big = await viewer.locator('img').boundingBox();
	check('full-screen image height (px)', !!big && big.height > 700, Math.round(big?.height ?? 0));
	await page.keyboard.press('ArrowRight');
	check('viewer steps with the arrow key', (await viewer.locator('.count').innerText()) === `2 / ${N}`, await viewer.locator('.count').innerText());
	await page.keyboard.press('Escape');
	await viewer.waitFor({ state: 'hidden' });

	// A sheet of 4: Cut & place opens the cutter, which finds 4 designs; take the second.
	await page.getByRole('group', { name: 'Designs per image' }).getByRole('button', { name: '4', exact: true }).click();
	await page.getByRole('group', { name: 'How many images' }).getByRole('button', { name: '1', exact: true }).click();
	check('sheet prompt asks for 4', (await page.getByRole('textbox', { name: 'Prompt' }).inputValue()).includes('exactly 4 separate tattoo designs'));
	await page.getByRole('button', { name: /^Generate \d/ }).click();
	await page.getByText('Sheet of 4').waitFor({ timeout: WAIT });
	await page.getByRole('button', { name: 'Cut & place →' }).first().click();
	await viewer.waitFor();
	await viewer.getByText(/\d+ found/).waitFor({ timeout: 15_000 });
	const boxes = await viewer.getByRole('button', { name: /^Design \d+$/ }).count();
	if (REAL) read['designs found on the real sheet'] = boxes;
	else check('designs found on the sheet', boxes === 4, boxes);
	await viewer.getByRole('button', { name: boxes > 1 ? 'Design 2' : 'Design 1' }).click();
	await shot('1b-cut');
	await viewer.getByRole('button', { name: 'Place this one →' }).click();
	await page.waitForURL(`${BASE}/place`);
	await page.getByRole('link', { name: 'Library · 2' }).waitFor();
	check('cut design in the library', true, 'Library · 2');
	const cutSize = await page.evaluate(async () => {
		const img = /** @type {HTMLImageElement} */ (document.querySelector('.pick button[aria-pressed="true"] img'));
		await img.decode();
		return { w: img.naturalWidth, h: img.naturalHeight };
	});
	check('cut design is one cell of the sheet, not the whole page', cutSize.w < 800 && cutSize.h < 800, cutSize);

	// 2 Body: generate N photos of the default placement, use the first.
	await page.getByRole('navigation', { name: 'Steps' }).getByRole('link', { name: /Body/ }).click();
	await page.getByRole('searchbox', { name: 'Search placement' }).fill('ankle');
	await page.getByRole('searchbox', { name: 'Search placement' }).press('Enter');
	await page.getByRole('searchbox', { name: 'Search placement' }).fill('');
	check('placement picked by search', /ankle/i.test(await page.getByRole('textbox', { name: 'Prompt' }).inputValue()));
	await page.getByRole('group', { name: 'How many images' }).getByRole('button', { name: String(N), exact: true }).click();
	const bodyPrompt = await page.getByRole('textbox', { name: 'Prompt' }).inputValue();
	check('body prompt asks for the spot bare', /itself is bare skin/.test(bodyPrompt) && /Avoid: a tattoo on the/.test(bodyPrompt));
	await page.getByRole('button', { name: /^Generate \d/ }).click();
	await cards(N);
	check('photo cards', (await page.locator('.card img').count()) === N, await page.locator('.card img').count());
	await shot('2-body');
	await page.locator('.card').first().getByRole('button', { name: /Use this/ }).click();
	await page.waitForURL(`${BASE}/place`);

	// 3 Place: draw a rectangle zone, place N tries, compare.
	await page.getByRole('group', { name: 'How many tries' }).getByRole('button', { name: String(N), exact: true }).click();
	await page.getByRole('button', { name: 'Rectangle' }).click();
	const box = await page.locator('canvas.layer').boundingBox();
	if (!box) throw new Error('no zone canvas');
	await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.35);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.6, { steps: 8 });
	await page.mouse.up();
	const placeBtn = page.getByRole('button', { name: /^Place it/ });
	check('place enabled after painting', await placeBtn.isEnabled());
	check('place prompt is the tested one', (await page.getByRole('textbox', { name: 'Prompt' }).inputValue()).includes('translucent magenta'));
	await shot('3-zone');
	await placeBtn.click();
	await page.locator('.cmp').waitFor({ timeout: WAIT });
	await page.waitForFunction((n) => document.querySelectorAll('.tries button').length >= n, N, { timeout: WAIT });
	check('tries', (await page.locator('.tries button').count()) === N, await page.locator('.tries button').count());
	// In fake mode the result is the first image sent: the photo with the zone painted on it.
	const magenta = await page.evaluate(async () => {
		const img = /** @type {HTMLImageElement} */ (document.querySelector('.cmp .after img'));
		await img.decode();
		const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
		const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
		g.drawImage(img, 0, 0);
		const d = g.getImageData(0, 0, c.width, c.height).data;
		let n = 0;
		for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] < 40 && d[i + 2] > 230) n++;
		return n / (d.length / 4);
	});
	if (!REAL) check('zone painted on the photo sent (share of magenta outline pixels)', magenta > 0.001, Number(magenta.toFixed(4)));
	else read['magenta left in the result'] = Number(magenta.toFixed(4));
	await shot('4-result');

	// 4 Adjust: pick changes, read the prompt, then generate.
	const changes = page.getByRole('group', { name: 'Changes' });
	await changes.getByRole('button', { name: 'Bigger' }).click();
	await changes.getByRole('button', { name: 'More healed' }).click();
	await changes.getByRole('button', { name: 'Smaller' }).click();
	check('Smaller turns Bigger off', (await changes.getByRole('button', { name: 'Bigger' }).getAttribute('aria-pressed')) === 'false');
	const adjustText = await page.getByRole('textbox', { name: 'Prompt' }).inputValue();
	check('adjust prompt has both changes', /20% smaller/.test(adjustText) && /healed tattoo a few years old/.test(adjustText));
	check('nothing generated before the button', (await page.locator('.strip button').count()) === 1, await page.locator('.strip button').count());
	await shot('4b-changes-picked');
	await page.getByRole('button', { name: /^Generate 1/ }).click();
	await page.getByRole('heading', { name: /^Adjusted/ }).waitFor();
	await page.waitForFunction(() => document.querySelectorAll('.tries button').length >= 1 && !!document.querySelector('.cmp'), null, { timeout: WAIT });
	check('adjusted result', (await page.locator('.tries button').count()) === 1, await page.locator('.tries button').count());
	check('earlier placements', (await page.locator('.strip button').count()) >= 2, await page.locator('.strip button').count());
	await shot('5-adjusted');

	// 5 Reload while a generation runs: the saved task id is polled again and the image still arrives.
	await page.getByRole('navigation', { name: 'Steps' }).getByRole('link', { name: /Design/ }).click();
	await page.getByRole('textbox', { name: 'The design' }).fill('resume check');
	await page.getByRole('group', { name: 'How many images' }).getByRole('button', { name: '1', exact: true }).click();
	await page.getByRole('button', { name: /^Generate \d/ }).click();
	await page.waitForFunction(async () => {
		const db = await new Promise((ok, no) => Object.assign(indexedDB.open('tattoo-studio'), { onsuccess: (/** @type {any} */ e) => ok(e.target.result), onerror: no }));
		const rounds = await new Promise((ok) => Object.assign(db.transaction('rounds').objectStore('rounds').getAll(), { onsuccess: (/** @type {any} */ e) => ok(e.target.result) }));
		db.close();
		return rounds.some((/** @type {any} */ r) => r.title === 'resume check' && r.tasks?.length && !r.itemIds.length);
	}, null, { timeout: WAIT });
	await page.reload();
	const resumed = page.locator('article.round', { has: page.getByRole('heading', { name: 'resume check', exact: true }) });
	await resumed.locator('.card img').first().waitFor({ timeout: WAIT });
	check('a reload mid-generation still gets the image', (await resumed.locator('.card img').count()) === 1);
	check('nothing marked stopped', (await resumed.getByText(/stopped when the page closed/).count()) === 0);
	await shot('6-resumed');
	read.spent = await page.locator('.meta span').first().innerText();
} catch (e) {
	failed.push(`drive stopped: ${e instanceof Error ? e.message.split('\n')[0] : e}`);
	await shot('x-failure').catch(() => {});
} finally {
	check('no page errors', errors.length === 0, errors.length ? errors : 'none');
	await browser.close();
	stopServer();
}

console.log(JSON.stringify({ mode: REAL ? 'real Kie' : 'fake Kie', screenshots: SHOTS, read, failed }, null, 2));
process.exit(failed.length ? 1 : 0);
