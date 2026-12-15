<script>
	import { studio } from '$lib/client/studio.svelte.js';

	/** One round of results: its title, what made it, the images as they arrive, and what failed. */
	/** @type {{round: import('$lib/client/studio.svelte.js').Round, min?: number, aspect?: string, card: import('svelte').Snippet<[import('$lib/client/studio.svelte.js').Item]>}} */
	let { round, min = 200, aspect = '1', card } = $props();

	let items = $derived(round.itemIds.map((id) => studio.item(id)).filter((x) => !!x));

	/** @param {number} t */
	function ago(t) {
		const m = Math.round((Date.now() - t) / 60000);
		if (m < 1) return 'just now';
		if (m < 60) return `${m} min ago`;
		const h = Math.round(m / 60);
		return h < 24 ? `${h} h ago` : new Date(t).toLocaleDateString();
	}
</script>

<article class="round">
	<header>
		<h2>{round.title}</h2>
		<p class="hint">{round.meta} · {ago(round.createdAt)}</p>
	</header>
	<div class="grid" style:grid-template-columns="repeat(auto-fill, minmax({min}px, 1fr))">
		{#each items as it (it.id)}
			{@render card(it)}
		{/each}
		{#each Array(round.pending) as _, i (i)}
			<div class="wait" style:aspect-ratio={aspect.replace(':', ' / ')} aria-label="Generating">
				<span>Generating…</span>
			</div>
		{/each}
	</div>
	{#each round.errors as e, i (i)}
		<p class="error">One image failed: {e}</p>
	{/each}
</article>

<style>
	.round {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 2px 12px;
	}
	h2 {
		font-size: 13.5px;
		font-weight: 600;
		line-height: 1.35;
	}
	.grid {
		display: grid;
		gap: 10px;
	}
	.wait {
		border-radius: 8px;
		border: 1px dashed var(--line-2);
		background: linear-gradient(100deg, #f7f6f3 30%, #efede9 50%, #f7f6f3 70%) 0 0 / 300% 100%;
		animation: shine 1.6s linear infinite;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--soft);
		font-size: 12px;
	}
	@keyframes shine {
		to {
			background-position: -150% 0;
		}
	}
</style>
