<script>
	/**
	 * The prompt the choices build, shown as it will be sent. Typing in it overrides the built one until reset.
	 * @type {{built: string, custom: string|null, max?: number}}
	 */
	let { built, custom = $bindable(null), max } = $props();
	let text = $derived(custom ?? built);
	let over = $derived(!!max && text.length > max);
</script>

<details class="pb" open>
	<summary>
		<span class="lab">Prompt <span class="val">{custom === null ? 'built from your choices' : 'edited by hand'}</span></span>
		<span class="n" class:over>{text.length.toLocaleString()}{max ? ` / ${max.toLocaleString()}` : ''}</span>
	</summary>
	<textarea aria-label="Prompt" rows="7" value={text} oninput={(e) => (custom = e.currentTarget.value)}></textarea>
	{#if custom !== null}
		<div class="row">
			<span class="hint">Your choices no longer change it.</span>
			<button type="button" class="btn" onclick={() => (custom = null)}>Back to the built prompt</button>
		</div>
	{/if}
</details>

<style>
	.pb {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	summary {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		cursor: pointer;
		list-style: none;
		margin-bottom: 5px;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.n {
		font-size: 11px;
		color: var(--soft);
	}
	.n.over {
		color: #a1121a;
		font-weight: 600;
	}
	textarea {
		width: 100%;
		font: 11.5px/1.5 var(--mono);
		border: 1px solid var(--line-2);
		border-radius: var(--r);
		padding: 7px 9px;
		background: #fafaf8;
		resize: vertical;
	}
	.row {
		margin-top: 6px;
		justify-content: space-between;
		align-items: center;
	}
</style>
