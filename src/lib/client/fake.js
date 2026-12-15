// The fake provider (VITE_FAKE=1): tasks finish after a moment with a stand-in image, so the app runs with no key
// and no spend. An edit gives back its first input image; a text-only task draws a placeholder, or a sheet of as
// many designs as the prompt asks for. The id carries enough to finish a text-only task after a page reload.

export const DELAY_MS = 1200;

/** First input image of tasks made in this page. @type {Map<string, string>} */
const inputs = new Map();
let n = 0;

const svgUrl = (/** @type {string} */ body) =>
	'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#fff"/>${body}</svg>`);

const placeholder = (/** @type {number} */ i) =>
	svgUrl(`<circle cx="512" cy="480" r="${220 + (i % 4) * 30}" fill="none" stroke="#151515" stroke-width="28"/><path d="M372 520 L512 300 L652 520 Z" fill="#C2187A"/><text x="512" y="900" font-family="sans-serif" font-size="64" text-anchor="middle" fill="#151515">fake design ${i}</text>`);

/** A sheet of `count` stand-in designs in a grid. @param {number} count */
function sheet(count) {
	const cols = Math.ceil(Math.sqrt(count));
	const cell = 1024 / Math.max(cols, Math.ceil(count / cols));
	let body = '';
	for (let i = 0; i < count; i++) {
		const cx = (i % cols) * cell + cell / 2;
		const cy = Math.floor(i / cols) * cell + cell / 2;
		body += `<circle cx="${cx}" cy="${cy}" r="${cell * 0.28}" fill="none" stroke="#151515" stroke-width="${cell * 0.04}"/><path d="M${cx - cell * 0.12} ${cy + cell * 0.08} L${cx} ${cy - cell * 0.14} L${cx + cell * 0.12} ${cy + cell * 0.08} Z" fill="#C2187A"/>`;
	}
	return svgUrl(body);
}

/** @param {string[]} images @param {string} prompt @param {number} [now] @returns {string} the task id */
export function create(images, prompt, now = Date.now()) {
	const many = Number(/exactly (\d+) separate tattoo designs/.exec(prompt)?.[1] ?? 0);
	const id = `fake~${now}~${many}~${++n}`;
	if (images[0]) inputs.set(id, images[0]);
	return id;
}

/**
 * @param {string} id @param {number} [now] @param {Map<string, string>} [memory] inputs still held by this page
 * @returns {{state: 'pending'} | {state: 'success', image: string} | {state: 'fail', error: string}}
 */
export function read(id, now = Date.now(), memory = inputs) {
	const m = /^fake~(\d+)~(\d+)~(\d+)$/.exec(id);
	if (!m) return { state: 'fail', error: 'unknown task' };
	if (now - Number(m[1]) < DELAY_MS) return { state: 'pending' };
	const many = Number(m[2]);
	return { state: 'success', image: memory.get(id) ?? (many > 1 ? sheet(many) : placeholder(Number(m[3]))) };
}
