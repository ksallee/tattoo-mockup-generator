// Prompts for the Body step: a placement reference photo, the chosen spot bare and facing the camera. Worded as a
// photographer's brief, by the rules in vocab.json's promptGuide. Pure.
import { PLACEMENTS, PEOPLE, SKIN_TONES, AGES, BUILDS, EXISTING, FRAMINGS, LIGHTING, BACKGROUNDS, LOOKS, DETAILS, find, words } from './vocab.js';

/** @typedef {{part:string, person:string, tone:string, age:string, build:string, existing:string, framing:string, lighting:string, background:string, look:string, details:string[], notes:string, aspect:string}} BodyChoices */

/** @type {BodyChoices} */
export const BODY_DEFAULTS = {
	part: PLACEMENTS[0].value,
	person: 'woman',
	tone: 'auto',
	age: 'auto',
	build: 'auto',
	existing: 'none',
	framing: 'auto',
	lighting: 'auto',
	background: 'auto',
	look: 'auto',
	details: [],
	notes: '',
	aspect: '3:4'
};

/** A clause as a sentence: capitalised, one closing full stop. @param {string} s */
const sentence = (s) => (s ? `${s[0].toUpperCase()}${s.slice(1).replace(/[.\s]+$/, '')}.` : '');

/** @param {BodyChoices} s */
export function bodyPrompt(s) {
	const place = find(PLACEMENTS, s.part) ?? PLACEMENTS[0];
	const spot = place.label.toLowerCase();
	const who = [words(AGES, s.age), words(BUILDS, s.build), words(SKIN_TONES, s.tone)].filter(Boolean).join(', ');
	const details = s.details.map((d) => words(DETAILS, d)).filter(Boolean);
	return [
		`A placement reference photo for a tattoo consultation, of ${words(PEOPLE, s.person) || 'a person'} showing the bare ${place.phrase}.`,
		sentence(who),
		sentence(place.pose),
		`The ${spot} itself is bare skin, in sharp focus, with clear room for a tattoo.`,
		sentence(words(EXISTING, s.existing)),
		sentence(words(FRAMINGS, s.framing)),
		sentence(words(LIGHTING, s.lighting)),
		sentence(words(BACKGROUNDS, s.background)),
		sentence(words(LOOKS, s.look)),
		sentence(details.join(', ')),
		sentence(s.notes.trim()),
		'Real skin texture: visible pores, fine hairs and natural unevenness, with the light falling naturally across it.',
		`Avoid: a tattoo on the ${spot}, retouched plastic-looking skin, text, a watermark.`
	]
		.filter(Boolean)
		.join(' ');
}
