// Prompts for the Design step: flash from an idea, from the user's own drawing, or in another artist's style;
// then edits and variations of one result. Worded by the rules in vocab.json's promptGuide (Google's Nano Banana
// guide): a stated purpose, one plain brief, positive description, one short Avoid line. Pure.
import { STYLES, INKS, PAPERS, find, words } from './vocab.js';

/** @typedef {{mode:'idea'|'art'|'style', text:string, notes:string, faithfulness:number, ink:string, style:string, paper:string, perSheet:number, aspect:string}} DesignChoices */

/** @type {DesignChoices} */
export const DESIGN_DEFAULTS = { mode: 'idea', text: '', notes: '', faithfulness: 4, ink: 'auto', style: '', paper: '#ffffff', perSheet: 1, aspect: '1:1' };

/** How close to stay to the user's drawing, 1 (wild) to 5 (exact). */
export const FAITHFULNESS = [
	{ value: 1, label: 'Wild', phrase: 'Use it as loose inspiration: keep only its subject or motif and reinterpret everything else boldly.' },
	{ value: 2, label: 'Free', phrase: 'Recompose it freely: the same subject and theme, with a new layout and new complementary elements.' },
	{ value: 3, label: 'Balanced', phrase: 'Make a clear variation of it: the same subject and overall composition, with new rendering, line treatment and ornamental details.' },
	{ value: 4, label: 'Faithful', phrase: 'Redraw it as finished flash: keep its composition and every key element, and refine only the linework and small details.' },
	{ value: 5, label: 'Exact', phrase: 'Redraw it exactly: keep every shape, line, proportion and element in place; only the finish of the rendering changes.' }
];

/** A clause as a sentence: capitalised, one closing full stop. @param {string} s */
const sentence = (s) => (s ? `${s[0].toUpperCase()}${s.slice(1).replace(/[.\s]+$/, '')}.` : '');

/** @param {DesignChoices} s @param {string} intent */
function flash(s, intent) {
	const n = Math.max(1, Math.min(12, Math.round(s.perSheet) || 1));
	const paper = find(PAPERS, s.paper) ?? PAPERS[0];
	const ink = find(INKS, s.ink);
	const what = n === 1 ? 'one tattoo design' : `exactly ${n} separate tattoo designs laid out in a tidy grid, each with clear space around it`;
	return [
		`A scanned page of tattoo flash: ${what}, drawn as flat 2D artwork on plain ${paper.name} paper (${paper.value}), seen straight on.`,
		intent,
		n > 1 ? 'Each design is a different take on it, and they stay separate.' : '',
		sentence(words(STYLES, s.style) && `Style: ${words(STYLES, s.style)}`),
		sentence(ink?.phrase ? `Ink: ${ink.phrase}` : ''),
		`${n === 1 ? 'The design is' : 'Each design is'} isolated on the paper with a generous margin on all sides, crisp edges and no cast shadow; the paper is one even colour from edge to edge.`,
		s.aspect && s.aspect !== '1:1' ? `The page is ${s.aspect}.` : '',
		sentence(s.notes.trim() && `Notes: ${s.notes.trim()}`),
		'Avoid: skin, a body, a photo of paper, a frame, captions, a signature or a watermark; lettering only where it is part of the design.'
	]
		.filter(Boolean)
		.join(' ');
}

/** @param {DesignChoices} s */
export function designPrompt(s) {
	const subject = s.text.trim();
	if (s.mode === 'art') {
		const f = FAITHFULNESS.find((x) => x.value === s.faithfulness) ?? FAITHFULNESS[3];
		return flash(s, `Image 1 is my own tattoo drawing. ${f.phrase}`);
	}
	if (!subject) throw new Error('describe the design first');
	if (s.mode === 'style')
		return flash(
			s,
			`Image 1 is a tattoo by another artist, shown only for its style: take its linework, shading, colour handling and finish, not its subject, characters or composition. ${sentence(`Draw this new subject in that style: ${subject}`)}`
		);
	return flash(s, sentence(`The design: ${subject}`));
}

/** @param {string} instruction */
export function editPrompt(instruction) {
	return `Image 1 is a tattoo flash design. ${sentence(`Change only this: ${instruction.trim()}`)} Keep the lines, colours, composition, style and paper exactly as they are. Change nothing else.`;
}

export function morePrompt() {
	return 'Image 1 is a tattoo flash design. Draw a new variation of it on the same paper: the same subject, style and colours, with a different pose or composition and new small details.';
}
