import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp';
const jobs = JSON.parse(fs.readFileSync('tools/placement/higgsfield-style.json', 'utf8')).setups;
const abs = (f) => path.resolve(f);
const fig = (f, label) => fs.existsSync(f) ? `<figure><a href="${abs(f)}" target=_blank><img src="${abs(f)}"></a><figcaption>${label}<br><span>${abs(f)}</span></figcaption></figure>` : `<figure class=missing><figcaption>${label}: not yet</figcaption></figure>`;
let html = `<!doctype html><meta charset=utf-8><title>Designs round 2</title><style>body{font:15px system-ui;margin:24px;background:#111;color:#eee}section{margin:0 0 32px}h2{font-size:17px;margin:0 0 8px}.row{display:flex;gap:12px}figure{margin:0;width:340px}img{width:340px;display:block;border-radius:4px;background:#fff}figcaption{font-size:12px;color:#bbb;margin-top:4px}figcaption span{color:#777;word-break:break-all;font-size:11px}.missing{height:120px;border:1px dashed #444;display:flex;align-items:center;justify-content:center}</style><h1>Round 2 designs beside their reference</h1>`;
const tiles = []; const S = 340;
for (const [r, j] of jobs.entries()) {
	const takes = [1, 2].map((n) => `ref/placement/designs/${j.id}_${n}.png`);
	html += `<section><h2>${j.id}</h2><div class=row>${fig(j.ref, 'reference')}${takes.map((t, i) => fig(t, `take ${i + 1}`)).join('')}</div></section>`;
	for (const [c, f] of [j.ref, ...takes].entries()) if (fs.existsSync(f)) tiles.push({ input: await sharp(f).resize(S, S, { fit: 'contain', background: '#fff' }).toBuffer(), left: c * S, top: r * S });
}
fs.writeFileSync('ref/placement/designs.html', html);
await sharp({ create: { width: 3 * S, height: jobs.length * S, channels: 3, background: '#000' } }).composite(tiles).jpeg({ quality: 80 }).toFile(process.argv[2]);
console.log('ok');
