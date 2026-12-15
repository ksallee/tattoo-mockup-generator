<script>
	// Pills to toggle: one on (bind value) or several (multi, bind selected). Options may carry a swatch
	// (a colour, or several shown as a gradient) and a group, shown as a small heading.
	/**
	 * @type {{options: {value: string, label: string, swatch?: string|string[], group?: string, phrase?: string}[], value?: string, selected?: string[], multi?: boolean, label: string, swatchOnly?: boolean, maxHeight?: number, allowNone?: boolean}}
	 */
	let { options, value = $bindable(''), selected = $bindable([]), multi = false, label, swatchOnly = false, maxHeight, allowNone = false } = $props();

	/** @param {string} v */
	const on = (v) => (multi ? selected.includes(v) : value === v);
	/** @param {string} v */
	function toggle(v) {
		if (!multi) value = allowNone && value === v ? '' : v;
		else selected = selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v];
	}
	/** @param {string|string[]} s */
	const paint = (s) => (Array.isArray(s) ? (s.length > 1 ? `linear-gradient(90deg, ${s.join(', ')})` : s[0]) : s);

	let groups = $derived.by(() => {
		/** @type {{name: string, items: typeof options}[]} */
		const out = [];
		for (const o of options) {
			const name = o.group ?? '';
			const last = out.at(-1);
			if (last && last.name === name) last.items.push(o);
			else out.push({ name, items: [o] });
		}
		return out;
	});
</script>

<div class="chips" role="group" aria-label={label} style:max-height={maxHeight ? `${maxHeight}px` : undefined} class:scroll={!!maxHeight}>
	{#each groups as g, gi (gi)}
		{#if g.name}<span class="group">{g.name}</span>{/if}
		{#each g.items as o (o.value)}
			{#if swatchOnly && o.swatch}
				<button type="button" class="sw" title={o.label} aria-label={o.label} aria-pressed={on(o.value)} style:background={paint(o.swatch)} onclick={() => toggle(o.value)}></button>
			{:else}
				<button type="button" title={o.phrase || undefined} aria-pressed={on(o.value)} onclick={() => toggle(o.value)}
					>{#if o.swatch}<i style:background={paint(o.swatch)}></i>{/if}{o.label}</button
				>
			{/if}
		{/each}
	{/each}
</div>

<style>
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		align-items: center;
	}
	.scroll {
		overflow-y: auto;
		padding: 2px;
		border: 1px solid var(--line);
		border-radius: var(--r);
		padding: 6px;
	}
	.group {
		flex-basis: 100%;
		font-size: 10.5px;
		font-weight: 600;
		color: var(--soft);
		margin-top: 4px;
	}
	.group:first-child {
		margin-top: 0;
	}
	button {
		min-height: 24px;
		padding: 0 9px;
		border-radius: 999px;
		font-size: 12px;
		border: 1px solid var(--line-2);
		background: #fff;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		white-space: nowrap;
	}
	button:hover {
		border-color: var(--ink);
	}
	button[aria-pressed='true'] {
		background: var(--ink);
		border-color: var(--ink);
		color: #fff;
	}
	i {
		width: 10px;
		height: 10px;
		border-radius: 999px;
		box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.15);
	}
	.sw {
		width: 24px;
		padding: 0;
		border: 2px solid #fff;
		box-shadow: 0 0 0 1px var(--line-2);
	}
	.sw[aria-pressed='true'] {
		border-color: #fff;
		box-shadow: 0 0 0 2px var(--ink);
	}
</style>
