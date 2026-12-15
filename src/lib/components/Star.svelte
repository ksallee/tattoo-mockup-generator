<script>
	/** @type {{on: boolean, onclick: () => void}} */
	let { on, onclick } = $props();
</script>

<button type="button" class="star" aria-label={on ? 'Unstar' : 'Star'} aria-pressed={on} {onclick}>
	<svg width="17" height="17" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"
		><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg
	>
</button>

<style>
	.star {
		width: 28px;
		height: 28px;
		border: 0;
		background: none;
		border-radius: 6px;
		color: var(--soft);
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}
	.star:hover {
		color: var(--ink);
	}
	.star[aria-pressed='true'] {
		color: var(--acc);
	}
</style>
