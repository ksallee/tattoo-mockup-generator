<script>
	/** One choice from a few, as a segmented control. */
	/** @type {{options: {value: any, label: string, title?: string}[], value: any, label: string}} */
	let { options, value = $bindable(), label } = $props();
</script>

<div class="seg" role="group" aria-label={label} style:grid-template-columns="repeat({options.length}, minmax(0, 1fr))">
	{#each options as o (o.value)}
		<button type="button" title={o.title} aria-pressed={value === o.value} onclick={() => (value = o.value)}>{o.label}</button>
	{/each}
</div>

<style>
	.seg {
		display: grid;
		gap: 2px;
		background: var(--bg);
		padding: 2px;
		border-radius: var(--r);
	}
	button {
		border: 0;
		border-radius: 5px;
		min-height: 26px;
		padding: 0 6px;
		font-size: 12.5px;
		font-weight: 500;
		background: transparent;
		white-space: nowrap;
	}
	button[aria-pressed='true'] {
		background: #fff;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.16);
		font-weight: 600;
	}
</style>
