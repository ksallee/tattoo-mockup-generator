// Search a list of options as the user types. Pure.

/** Lower case, accents off: "Tā" and "ta" match. @param {string} s */
export const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * The options holding every word of the query, in any order: first those whose name or group holds them, then
 * those that only mention them in their description, under one heading. Nothing to search: all of them, as is.
 * @template {{label: string, group?: string, phrase?: string}} O
 * @param {O[]} options
 * @param {string} query
 * @returns {O[]}
 */
export function searchOptions(options, query) {
	const words = fold(query).split(/\s+/).filter(Boolean);
	if (!words.length) return options;
	const has = (/** @type {string} */ text) => words.every((w) => fold(text).includes(w));
	const named = options.filter((o) => has(`${o.label} ${o.group ?? ''}`));
	const mentioned = options.filter((o) => !named.includes(o) && has(`${o.label} ${o.group ?? ''} ${o.phrase ?? ''}`));
	return [...named, ...mentioned.map((o) => ({ ...o, group: `Also mentions “${query.trim()}”` }))];
}
