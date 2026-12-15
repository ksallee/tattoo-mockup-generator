<script>
	import Chips from './Chips.svelte';
	import { searchOptions } from '$lib/search.js';

	// A labelled chip list. A list long enough to scroll (maxHeight) gets a search box next to its label:
	// Enter picks the first match, Esc clears.
	/**
	 * @type {{title: string, shown?: string, options: {value: string, label: string, swatch?: string|string[], group?: string, phrase?: string}[], value?: string, selected?: string[], multi?: boolean, maxHeight?: number, allowNone?: boolean, swatchOnly?: boolean}}
	 */
	let { title, shown = '', options, value = $bindable(''), selected = $bindable([]), multi = false, maxHeight, allowNone = false, swatchOnly = false } = $props();

	let query = $state('');
	let found = $derived(searchOptions(options, query));

	function pickFirst() {
		const o = found[0];
		if (!o) return;
		if (!multi) value = o.value;
		else selected = selected.includes(o.value) ? selected.filter((x) => x !== o.value) : [...selected, o.value];
	}
</script>

<div class="f">
	<div class="head">
		<span class="lab">{title}{#if shown}<span class="val">{shown}</span>{/if}</span>
		{#if maxHeight}
			<input
				class="search"
				type="search"
				bind:value={query}
				placeholder="Search {options.length}"
				aria-label="Search {title.toLowerCase()}"
				autocomplete="off"
				spellcheck="false"
				onkeydown={(e) => {
					if (e.key === 'Enter') {
						e.preventDefault();
						pickFirst();
					} else if (e.key === 'Escape' && query) {
						e.preventDefault();
						query = '';
					}
				}}
			/>
		{/if}
	</div>
	{#if found.length}
		<Chips options={found} bind:value bind:selected {multi} {maxHeight} {allowNone} {swatchOnly} label={title} />
	{:else}
		<p class="hint none">Nothing matches “{query.trim()}”. <button type="button" class="clear" onclick={() => (query = '')}>Clear</button></p>
	{/if}
</div>

<style>
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		min-height: 22px;
	}
	.search {
		width: min(170px, 50%);
		height: 22px;
		padding: 0 9px;
		font-size: 12px;
		border: 1px solid var(--line-2);
		border-radius: 999px;
		background: #fff;
	}
	.search:focus {
		outline: none;
		border-color: var(--ink);
	}
	.none {
		padding: 6px 2px;
	}
	.clear {
		border: 0;
		background: none;
		padding: 0;
		font: inherit;
		color: var(--acc);
		text-decoration: underline;
		cursor: pointer;
	}
</style>
