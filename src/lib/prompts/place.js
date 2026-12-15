// The Place prompt: image 1 is the photo with the zone painted on it, image 2 the design on white. Pure.
// The wording is the one that placed 24 of 24 designs in issue #1 (tools/placement/plan.mjs, paint),
// with the ink sentence picked by the user: healed is style B, fresh is style C of that test.

export const INKS = {
	healed: "It is a healed tattoo a few years old: the ink has settled into the skin, its edges are very slightly soft, the colours a little muted by the skin, and the skin's pores, fine creases and hairs show through and over the ink.",
	fresh: 'It is a fresh tattoo photographed right after the session: the lines are crisp, the skin around them is slightly red and raised, and a thin sheen of ointment catches the light across the tattoo.'
};

export const SIZES = {
	fill: 'sized to fill the area with its longer side along the longer side of the area',
	fit: 'sized to fit inside the area with a little skin around it, keeping its proportions'
};

/** Zone colour and look, as painted in issue #1. */
export const PAINT = { color: /** @type {[number,number,number]} */ ([255, 0, 255]), alpha: 0.45, edge: 6 };

const WAYS = ['the top of the photo', 'the top right corner of the photo', 'the right edge of the photo', 'the bottom right corner of the photo', 'the bottom of the photo', 'the bottom left corner of the photo', 'the left edge of the photo', 'the top left corner of the photo'];

/** Where the top of the design points, in words. @param {number} angle degrees clockwise from straight up */
export function directionPhrase(angle) {
	const i = ((Math.round(angle / 45) % 8) + 8) % 8;
	return `The top of the design points toward ${WAYS[i]}.`;
}

/** @param {{ink:keyof typeof INKS, size:keyof typeof SIZES, angle:number|null}} s */
export function placePrompt({ ink, size, angle }) {
	return [
		'Image 1 is a photo of a person. The area painted in translucent magenta with a solid magenta outline marks where a tattoo goes. Image 2 is a tattoo design on white paper.',
		`Put the design from image 2 inside the painted area as a real tattoo: copy its lines, shapes, lettering and colours exactly, ${SIZES[size]}, wrapping around the curve of the body.`,
		angle === null ? '' : directionPhrase(angle),
		INKS[ink],
		'Remove all the magenta paint and its outline: the skin around the tattoo looks natural. Leave the white paper out. Change nothing else in the photo.'
	]
		.filter(Boolean)
		.join(' ');
}

/** Changes to a finished placement, picked as chips; `excludes` names the ones that contradict it. */
export const ADJUSTS = [
	{ label: 'Bigger', phrase: 'make the tattoo about 20% bigger around the same centre', excludes: ['Smaller'] },
	{ label: 'Smaller', phrase: 'make the tattoo about 20% smaller around the same centre', excludes: ['Bigger'] },
	{ label: 'More healed', phrase: 'make it look like a healed tattoo a few years old, the ink settled into the skin and slightly soft at the edges', excludes: ['Fresher'] },
	{ label: 'Fresher', phrase: 'make it look freshly tattooed, crisp lines with the skin slightly red around them', excludes: ['More healed'] },
	{ label: 'Fewer colours', phrase: 'use fewer colours: keep the black linework and only the main colour' },
	{ label: 'Follow the body', phrase: 'wrap it more closely around the curve of the body, following the muscles and creases' }
];

/** Turn a chip on or off; turning one on turns off the ones it contradicts. @param {string[]} on @param {string} label */
export function toggleChange(on, label) {
	if (on.includes(label)) return on.filter((x) => x !== label);
	const off = ADJUSTS.find((a) => a.label === label)?.excludes ?? [];
	return [...on.filter((x) => !off.includes(x)), label];
}

/** Image 1 is a finished placement; every change asked for at once. @param {string[]} changes */
export function adjustPrompt(changes) {
	const asked = changes.map((c) => c.trim().replace(/\.+$/, '')).filter(Boolean);
	if (!asked.length) throw new Error('say what to change');
	return `Image 1 is a photo of a person with a tattoo. Change only this about the tattoo: ${asked.join('; ')}. Keep the design, its place on the body, the skin and everything else in the photo exactly as it is. Change nothing else.`;
}
