<script>
	/** Aspect ratios, each drawn as a small box of that shape over its label. */
	/** @type {{options: string[], value: string, label: string}} */
	let { options, value = $bindable(), label } = $props();
	const BOX = 16;
	/** @param {string} r */
	function size(r) {
		const [w, h] = r.split(':').map(Number);
		const k = BOX / Math.max(w, h);
		return { w: Math.round(w * k), h: Math.round(h * k) };
	}
</script>

<div class="fmt" role="group" aria-label={label}>
	{#each options as r (r)}
		{@const s = size(r)}
		<button type="button" aria-pressed={value === r} aria-label={r} onclick={() => (value = r)}>
			<span class="box"><i style:width="{s.w}px" style:height="{s.h}px"></i></span>
			<span class="t">{r}</span>
		</button>
	{/each}
</div>

<style>
	.fmt {
		display: flex;
		gap: 2px;
		background: var(--bg);
		padding: 2px;
		border-radius: var(--r);
	}
	button {
		flex: 1;
		border: 0;
		border-radius: 5px;
		background: transparent;
		padding: 3px 4px 2px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1px;
	}
	button[aria-pressed='true'] {
		background: #fff;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.16);
	}
	.box {
		height: 18px;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	i {
		display: block;
		border: 1.5px solid var(--soft);
		border-radius: 2px;
	}
	button[aria-pressed='true'] i {
		border-color: var(--ink);
		background: var(--acc-soft);
	}
	.t {
		font-size: 10.5px;
		color: var(--soft);
	}
	button[aria-pressed='true'] .t {
		color: var(--ink);
		font-weight: 600;
	}
</style>
