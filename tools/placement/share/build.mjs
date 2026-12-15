// Builds the page Kevin shares with a French tattoo artist friend (issue #1): every painted-zone case, judged blind.
//   node tools/placement/share/build.mjs   → ref/placement/share/ (index.html + img/), published with publish_files.
// The A–D ink styles stay off the page; ref/placement/share-key.json maps each result to its style for reading the answers.
import fs from 'node:fs';
import sharp from 'sharp';

const OUT = 'ref/placement/share';
const pairs = JSON.parse(fs.readFileSync('tools/placement/pairs.json', 'utf8'));
const log = JSON.parse(fs.readFileSync('ref/placement/log.json', 'utf8')).filter((x) => x.state === 'success' && x.variant === 'paint');
const tpl = fs.readFileSync('tools/placement/share/page.html', 'utf8');

const PLACES = { wrist: 'Poignet', forearm: 'Avant-bras', upperarm: 'Bras', shoulder: 'Épaule', hand: 'Main', calf: 'Mollet', upperback: 'Haut du dos', ribs: 'Côtes' };
const DESIGNS = {
	hummingbird: ['Colibri néon', 'pureum_tattoo'], swallow: ['Hirondelle', 'mikestockings'], axolotl: ['Axolotl sticker', 'mr.sticker.tattoo'],
	snake: ['Serpent chromé', 'kaplan.tattoo'], collage: ['Collage jaguar', 'ta2pawel']
};

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(`${OUT}/img`, { recursive: true });
const jpg = (src, dest, w, h) => sharp(src).resize(w, h, { fit: h ? 'fill' : 'inside' }).jpeg({ quality: 82, mozjpeg: true }).toFile(`${OUT}/img/${dest}`);

const cases = [];
const key = {};
const done = new Set();
for (const p of pairs) {
	const takes = log.filter((x) => x.pair === p.id).sort((a, b) => a.take - b.take);
	if (!takes.length) continue;
	const [place, design] = p.id.split('-');
	if (!done.has(design)) { done.add(design); await jpg(p.design, `${design}.jpg`, 700); }
	await jpg(`ref/placement/runs/${p.id}/painted.png`, `${p.id}-zone.jpg`, 1200, 1600);
	for (const t of takes) {
		await jpg(t.file, `${p.id}-${t.take}.jpg`, 1200, 1600);
		key[`${p.id}-${t.take}`] = t.style;
	}
	cases.push({ id: p.id, title: `${PLACES[place]}, ${DESIGNS[design][0].toLowerCase()}`, zone: `img/${p.id}-zone.jpg`, flash: `img/${design}.jpg`, takes: takes.map((t) => ({ n: t.take, src: `img/${p.id}-${t.take}.jpg` })) });
}

const artists = [...new Set(cases.map((c) => DESIGNS[c.id.split('-')[1]][1]))];
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
fs.writeFileSync(`${OUT}/index.html`, tpl.replace('/*DATA*/', `const CASES=${json(cases)};const ARTISTS=${json(artists)};`));
fs.writeFileSync('ref/placement/share-key.json', JSON.stringify(key, null, 1)); // outside OUT: never published
console.log(`${cases.length} cases, ${Object.keys(key).length} results → ${OUT}`);
