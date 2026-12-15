// Choices that survive a reload: a $state object read from and written back to localStorage.

/**
 * @template {Record<string, any>} T
 * @param {string} key
 * @param {T} defaults
 * @returns {T}
 */
export function saved(key, defaults) {
	let start = defaults;
	try {
		const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
		if (raw) start = { ...defaults, ...JSON.parse(raw) };
	} catch {
		/* unreadable: start fresh */
	}
	const state = $state(start);
	$effect.root(() => {
		$effect(() => {
			const json = JSON.stringify(state);
			try {
				localStorage.setItem(key, json);
			} catch {
				/* private mode or full */
			}
		});
	});
	return state;
}
