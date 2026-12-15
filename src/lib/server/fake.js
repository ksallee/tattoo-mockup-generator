// KIE_FAKE=1: tasks finish after a moment with a stand-in image, so the app runs with no key and no spend.
// A task with input images returns its first one; a text-only task returns a drawn placeholder.

/** @type {Map<string, {at:number, image:string}>} */
const tasks = new Map();
let n = 0;

const placeholder = (/** @type {number} */ i) =>
	'data:image/svg+xml;base64,' +
	Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#fff"/><circle cx="512" cy="480" r="${220 + (i % 4) * 30}" fill="none" stroke="#151515" stroke-width="28"/><path d="M372 520 L512 300 L652 520 Z" fill="#C2187A"/><text x="512" y="900" font-family="sans-serif" font-size="64" text-anchor="middle" fill="#151515">fake design ${i}</text></svg>`
	).toString('base64');

/** A sheet of `count` stand-in designs in a grid, as the Design step asks for. @param {number} count */
const sheet = (count) => {
	const cols = Math.ceil(Math.sqrt(count));
	const rows = Math.ceil(count / cols);
	const cell = 1024 / Math.max(cols, rows);
	let body = '';
	for (let i = 0; i < count; i++) {
		const cx = (i % cols) * cell + cell / 2;
		const cy = Math.floor(i / cols) * cell + cell / 2;
		body += `<circle cx="${cx}" cy="${cy}" r="${cell * 0.28}" fill="none" stroke="#151515" stroke-width="${cell * 0.04}"/><path d="M${cx - cell * 0.12} ${cy + cell * 0.08} L${cx} ${cy - cell * 0.14} L${cx + cell * 0.12} ${cy + cell * 0.08} Z" fill="#C2187A"/>`;
	}
	return 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#fff"/>${body}</svg>`).toString('base64');
};

/** @param {string[]} images @param {string} [prompt] */
export function create(images, prompt = '') {
	const id = `fake-${++n}`;
	const many = Number(/exactly (\d+) separate tattoo designs/.exec(prompt)?.[1] ?? 0);
	tasks.set(id, { at: Date.now(), image: images[0] ?? (many > 1 ? sheet(many) : placeholder(n)) });
	return id;
}

/** @param {string} id @returns {{state:'pending'|'success'|'fail', image?:string, error?:string}} */
export function read(id) {
	const t = tasks.get(id);
	if (!t) return { state: 'fail', error: 'unknown task' };
	return Date.now() - t.at < 1200 ? { state: 'pending' } : { state: 'success', image: t.image };
}
