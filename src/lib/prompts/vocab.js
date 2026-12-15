// The quick choices: every chip the Design and Body steps offer, each with the words it adds to the prompt. Pure.
// The lists live in vocab.json, with the prompt-wording rules and sources they were researched from.
import data from './vocab.json';

/** @typedef {{value: string, label: string, phrase: string, group?: string, swatch?: string|string[]}} Choice */

/** @type {Choice[]} */
export const STYLES = data.styles;

/** kind decides the ink rule: black only, black and grey, or colour. Auto adds nothing. @type {(Choice & {kind: 'auto'|'black'|'grey'|'colour'})[]} */
export const INKS = data.inks.map((i) => ({
	...i,
	kind: i.value === 'auto' ? 'auto' : i.value === 'black' ? 'black' : i.value === 'black-grey' ? 'grey' : 'colour'
}));

/** @type {(Choice & {name: string})[]} */
export const PAPERS = data.papers.filter((p) => p.value !== 'auto').map((p) => ({ ...p, phrase: p.name, swatch: p.value }));

/** @type {(Choice & {pose: string, group: string})[]} */
export const PLACEMENTS = data.placements;

/** @type {Choice[]} */
export const PEOPLE = [
	{ value: 'woman', label: 'Woman', phrase: 'a woman' },
	{ value: 'man', label: 'Man', phrase: 'a man' },
	{ value: 'either', label: 'Either', phrase: 'a person' }
];

/** Monk Skin Tone scale, 10 tones (CC BY 4.0), plus Auto. @type {Choice[]} */
export const SKIN_TONES = data.people.skinTones;
/** @type {Choice[]} */ export const AGES = data.people.ages;
/** @type {Choice[]} */ export const BUILDS = data.people.builds;
/** @type {Choice[]} */ export const EXISTING = data.existingTattoos;
/** @type {Choice[]} */ export const FRAMINGS = data.photo.framings;
/** @type {Choice[]} */ export const LIGHTING = data.photo.lighting;
/** @type {Choice[]} */ export const BACKGROUNDS = data.photo.backgrounds;
/** @type {Choice[]} */ export const LOOKS = data.photo.looks;
/** @type {Choice[]} */ export const DETAILS = data.photo.details.filter((d) => d.value !== 'auto');

/** @template {{value: string}} T @param {T[]} list @param {string} value @returns {T|undefined} */
export const find = (list, value) => list.find((o) => o.value === value);
/** The words a choice adds; '' for auto or an unknown value. @param {Choice[]} list @param {string} value */
export const words = (list, value) => find(list, value)?.phrase ?? '';
