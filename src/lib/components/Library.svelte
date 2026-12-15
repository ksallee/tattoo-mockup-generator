<script>
	import { goto } from '$app/navigation';
	import { studio } from '$lib/client/studio.svelte.js';
	import { loadImage } from '$lib/client/image.js';

	let busy = $state(false);

	/** @param {string} id */
	function place(id) {
		studio.select('design', id);
		goto('/place');
	}

	/** All starred designs on one white sheet, three across, downloaded as a PNG. */
	async function flashSheet() {
		busy = true;
		try {
			const imgs = await Promise.all(studio.library.map((d) => loadImage(d.src)));
			const cell = 600;
			const gap = 40;
			const cols = Math.min(3, imgs.length);
			const rows = Math.ceil(imgs.length / cols);
			const c = Object.assign(document.createElement('canvas'), { width: cols * cell + (cols + 1) * gap, height: rows * cell + (rows + 1) * gap });
			const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
			g.fillStyle = '#fff';
			g.fillRect(0, 0, c.width, c.height);
			imgs.forEach((img, i) => {
				const k = Math.min(cell / img.naturalWidth, cell / img.naturalHeight);
				const w = img.naturalWidth * k;
				const h = img.naturalHeight * k;
				const x = gap + (i % cols) * (cell + gap) + (cell - w) / 2;
				const y = gap + Math.floor(i / cols) * (cell + gap) + (cell - h) / 2;
				g.drawImage(img, x, y, w, h);
			});
			const a = Object.assign(document.createElement('a'), { href: c.toDataURL('image/png'), download: 'flash-sheet.png' });
			a.click();
		} finally {
			busy = false;
		}
	}
</script>

<aside id="library" class="panel lib" aria-labelledby="lib-h">
	<h2 id="lib-h">Library</h2>
	{#if studio.library.length}
		<p class="hint">Starred designs. Click one to place it.</p>
		<div class="grid">
			{#each studio.library as d (d.id)}
				<button type="button" class="thumb" aria-label="Place this design" onclick={() => place(d.id)}><img src={d.src} alt="" /></button>
			{/each}
		</div>
		<button type="button" class="btn" disabled={busy} onclick={flashSheet}>{busy ? 'Making the sheet…' : 'Download as a flash sheet'}</button>
	{:else}
		<p class="hint">Star a design to keep it here, ready to place. Your own flash goes here too: add it from "My art".</p>
	{/if}
</aside>

<style>
	.lib {
		padding: 12px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	h2 {
		font-family: var(--display);
		font-size: 15px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 6px;
	}
	.thumb {
		padding: 0;
		border: 1px solid var(--line);
		border-radius: 6px;
		background: #fff;
		overflow: hidden;
	}
	.thumb:hover {
		border-color: var(--acc);
	}
	.thumb img {
		width: 100%;
		aspect-ratio: 1;
		object-fit: contain;
	}
</style>
