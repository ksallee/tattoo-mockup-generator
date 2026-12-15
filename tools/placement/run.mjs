// Issue #1: can nano-banana-3 put a design into a painted zone? Usage, from the repo root:
//   node tools/placement/run.mjs prep                      free: mask, flat paste and zone preview per pair
//   node --env-file=<file with KIE_API_KEY> tools/placement/run.mjs send --budget <credits> [--variant v1|v2|paint] [pair …]
//   node tools/placement/run.mjs review                    free: drift outside the mask, review page
// Pairs are in tools/placement/pairs.json. Everything lands in ref/placement/ (not in git).
// send never goes past --budget credits, counting what the log already spent; a job already done is skipped.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { zoneCorners, polygonMask, paintZone } from '../../src/lib/placement/mask.js';
import { pasteMultiply } from '../../src/lib/placement/paste.js';
import { driftOutside } from '../../src/lib/placement/drift.js';
import { kieBody, jobsFor, paintPrompt, CREDITS, RES, PROMPTS, MASKED, VARIANTS, usd } from './plan.mjs';

const ROOT = 'ref/placement';
const RUNS = `${ROOT}/runs`;
const LOG = `${ROOT}/log.json`;
const API = 'https://api.kie.ai/api/v1';
const UPLOAD = 'https://kieai.redpandaai.co/api/file-stream-upload';
const read = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pairs = read(process.env.PAIRS ?? 'tools/placement/pairs.json', []); // PAIRS: another list, for a dry run

/** @param {string} file */
async function load(file) {
	const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	return { width: info.width, height: info.height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length) };
}
/** @param {{width:number,height:number,data:Uint8ClampedArray}} img @param {string} file */
const save = (img, file) => sharp(Buffer.from(img.data.buffer, img.data.byteOffset, img.data.length), { raw: { width: img.width, height: img.height, channels: 4 } }).png().toFile(file);
/** @param {Uint8Array} mask @param {number} width @param {number} height @param {string} file */
// RGB, not one-channel grey: Kie answered a grey mask with a 500 "service is busy" after 9 s, twice (15 Dec 2026).
const saveMask = (mask, width, height, file) => {
	const rgb = Buffer.alloc(mask.length * 3);
	for (let i = 0; i < mask.length; i++) rgb.fill(mask[i], i * 3, i * 3 + 3);
	return sharp(rgb, { raw: { width, height, channels: 3 } }).png().toFile(file);
};

async function prep() {
	for (const p of pairs) {
		const dir = `${RUNS}/${p.id}`;
		fs.mkdirSync(dir, { recursive: true });
		const photo = await load(p.photo);
		const mask = polygonMask(photo.width, photo.height, zoneCorners(p.zone));
		await saveMask(mask, photo.width, photo.height, `${dir}/mask.png`);
		await save(pasteMultiply(photo, await load(p.design), p.zone), `${dir}/paste.png`);
		// The zone as a user would see it painted: a translucent red over the photo.
		const shown = { ...photo, data: new Uint8ClampedArray(photo.data) };
		for (let i = 0; i < mask.length; i++) if (mask[i]) shown.data[i * 4] = Math.round(shown.data[i * 4] * 0.5 + 127);
		await save(shown, `${dir}/zone.png`);
		// What the paint variant sends: the zone as a user would paint it, magenta with a solid edge.
		await save(paintZone(photo, mask, { color: [255, 0, 255], alpha: 0.45, edge: 6 }), `${dir}/painted.png`);
		console.log('prepared', p.id, `${photo.width}x${photo.height}`);
	}
}

const auth = () => {
	if (!process.env.KIE_API_KEY) throw new Error('KIE_API_KEY missing: run with node --env-file=<file>');
	return { Authorization: `Bearer ${process.env.KIE_API_KEY}` };
};
async function kie(url, o = {}) {
	const r = await fetch(url, { ...o, headers: { ...auth(), ...o.headers } });
	if (!r.ok) throw new Error(`${r.status} from ${new URL(url).pathname}`);
	const j = await r.json();
	if (j.code !== 200) throw new Error(`Kie ${j.code}: ${j.msg}`); // HTTP is 200 even when the request fails
	return j.data;
}
const uploaded = new Map();
async function upload(file) {
	if (uploaded.has(file)) return uploaded.get(file);
	const f = new FormData();
	f.append('file', new Blob([fs.readFileSync(file)], { type: 'image/png' }), path.basename(file));
	f.append('uploadPath', 'tattoo-placement');
	f.append('fileName', `${Date.now()}-${path.basename(file)}`);
	const url = (await kie(UPLOAD, { method: 'POST', body: f })).downloadUrl;
	uploaded.set(file, url);
	return url;
}

async function send(budget, only, variants) {
	if (!Number.isFinite(budget) || budget <= 0) throw new Error('send needs --budget <credits>, agreed with Kevin');
	const log = read(LOG, []);
	const note = (e) => fs.writeFileSync(LOG, JSON.stringify([...read(LOG, []), e], null, 1));
	const spent = log.reduce((s, x) => s + (x.credits ?? 0), 0);
	const done = new Set(log.filter((x) => x.state === 'success').map((x) => x.key));
	const chosen = pairs.map((p, index) => ({ ...p, index })).filter((p) => !only.length || only.includes(p.id));
	const jobs = jobsFor(chosen, undefined, variants).filter((j) => !done.has(j.key));
	console.log('balance before', await kie(`${API}/chat/credit`), 'credits; spent so far', spent);
	let planned = spent;
	const sent = [];
	for (const j of jobs) {
		if (planned + CREDITS[RES] > budget) { console.log(`STOP at ${j.key}: past the budget of ${budget} credits`); break; }
		const p = pairs.find((x) => x.id === j.pair);
		const dir = `${RUNS}/${p.id}`;
		const first = { v1: p.photo, v2: `${dir}/paste.png`, paint: `${dir}/painted.png` }[j.variant];
		const urls = { first: await upload(first), design: await upload(p.design), ...(MASKED.has(j.variant) ? { mask: await upload(`${dir}/mask.png`) } : {}) };
		let taskId;
		try {
			({ taskId } = await kie(`${API}/jobs/createTask`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(kieBody(j.variant, urls, j.style)) }));
		} catch (e) { console.log(`NOT SENT ${j.key}: ${e.message}`); break; } // what was sent is still collected below
		planned += CREDITS[RES];
		console.log('sent', j.key, taskId);
		sent.push({ ...j, taskId });
		await wait(600); // under 20 requests per 10 s
	}
	await Promise.all(sent.map(async (j) => {
		const t0 = Date.now();
		for (;;) {
			await wait(5000);
			let d;
			try { d = await kie(`${API}/jobs/recordInfo?taskId=${j.taskId}`); } catch { continue; } // a dropped connection: ask again
			if (d.state !== 'success' && d.state !== 'fail') {
				if (Date.now() - t0 > 540_000) { console.log('pending', j.key, j.taskId); return; }
				continue;
			}
			const e = { key: j.key, pair: j.pair, variant: j.variant, take: j.take, task: j.taskId, state: d.state, ...(j.style ? { style: j.style } : {}), prompt: j.variant === 'paint' ? paintPrompt(j.style ?? 'A') : PROMPTS[j.variant], credits: d.state === 'success' ? (d.creditsConsumed ?? CREDITS[RES]) : 0, seconds: Math.round((Date.now() - t0) / 1000) };
			if (d.state === 'success') {
				const url = JSON.parse(d.resultJson).resultUrls[0];
				e.file = `${RUNS}/${j.key}.png`;
				fs.writeFileSync(e.file, Buffer.from(await (await fetch(url)).arrayBuffer()));
			} else e.error = d.failMsg ?? d.failCode ?? 'failed';
			note(e);
			console.log(e.state, j.key, e.error ?? e.file);
			return;
		}
	}));
	const total = read(LOG, []).reduce((s, x) => s + (x.credits ?? 0), 0);
	console.log(`spent ${total} credits (${usd(total).toFixed(2)} USD) in all`);
}

async function review() {
	const log = read(LOG, []).filter((x) => x.state === 'success');
	const rows = [];
	for (const p of pairs) {
		const dir = `${RUNS}/${p.id}`;
		const photo = await load(p.photo);
		const mask = await sharp(`${dir}/mask.png`).extractChannel(0).raw().toBuffer(); // one byte per pixel, whatever the PNG holds
		const takes = [];
		for (const e of log.filter((x) => x.pair === p.id).sort((a, b) => a.key.localeCompare(b.key))) {
			const meta = await sharp(e.file).metadata();
			const same = await sharp(e.file).resize(photo.width, photo.height, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
			const d = driftOutside(photo, { width: photo.width, height: photo.height, data: new Uint8ClampedArray(same) }, new Uint8Array(mask));
			takes.push({ ...e, size: `${meta.width}x${meta.height}`, drift: d });
		}
		rows.push({ p, takes });
	}
	const abs = (f) => path.resolve(f);
	const img = (f, label) => `<figure><a href="${abs(f)}" target="_blank"><img src="${abs(f)}" loading="lazy"></a><figcaption>${label}</figcaption></figure>`;
	const html = `<!doctype html><meta charset="utf-8"><title>Placement test #1</title>
<style>body{font:15px system-ui;margin:24px;background:#111;color:#eee}section{margin:0 0 40px}h2{font-size:18px}
.row{display:flex;gap:12px;overflow-x:auto}figure{margin:0;flex:0 0 260px}img{width:260px;display:block;border-radius:4px}
figcaption{font-size:12px;color:#aaa;margin-top:4px;word-break:break-all}</style>
<h1>Can nano-banana-3 put a design into a painted zone?</h1>
<p>v1: photo + mask + design, the model places it. v2: design pasted flat first, the model makes it ink. Drift: mean change per channel outside the mask (0–255) and the share of pixels outside it that visibly changed.</p>
${rows.map(({ p, takes }) => `<section><h2>${p.id}: ${p.design.split('/').pop()} on ${p.photo.split('/').pop()}</h2><div class="row">
${img(`${RUNS}/${p.id}/zone.png`, 'zone')}${img(p.design, 'design')}${img(`${RUNS}/${p.id}/paste.png`, 'flat paste')}
${takes.map((t) => img(t.file, `${t.variant}${t.style ? ` ${t.style}` : ''} take ${t.take}, ${t.size}, drift ${t.drift.mean.toFixed(1)} / ${(t.drift.changed * 100).toFixed(1)}%<br>${abs(t.file)}`)).join('')}
</div></section>`).join('\n')}`;
	fs.writeFileSync(`${ROOT}/review.html`, html);
	console.log(`review page: ${abs(`${ROOT}/review.html`)}`);
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'prep') await prep();
else if (cmd === 'send') {
	const b = rest.indexOf('--budget');
	const budget = b >= 0 ? Number(rest[b + 1]) : NaN;
	const v = rest.indexOf('--variant');
	const variants = v >= 0 ? [rest[v + 1]] : undefined;
	if (variants && !VARIANTS.includes(variants[0])) throw new Error(`--variant is one of ${VARIANTS.join(', ')}`);
	const flags = new Set([b, b + 1, ...(v >= 0 ? [v, v + 1] : [])]);
	await send(budget, rest.filter((x, i) => !flags.has(i)), variants);
} else if (cmd === 'review') await review();
else console.log('usage: run.mjs prep | send --budget <credits> [pair …] | review');
