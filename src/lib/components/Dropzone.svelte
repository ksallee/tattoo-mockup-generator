<script>
	import { fileToDataUrl, shrink } from '$lib/client/image.js';

	/** An image picked or dropped, shrunk to at most 2400 px, handed over as a data URL. */
	/** @type {{label: string, onimage: (src: string, name: string) => void, height?: number, preview?: string|null}} */
	let { label, onimage, height = 84, preview = null } = $props();
	let over = $state(false);
	let error = $state('');
	/** @type {HTMLInputElement} */
	let input;

	/** @param {File|undefined|null} file */
	async function take(file) {
		error = '';
		if (!file) return;
		if (!file.type.startsWith('image/')) return void (error = 'That is not an image.');
		try {
			onimage(await shrink(await fileToDataUrl(file)), file.name);
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}
</script>

<button
	type="button"
	class="drop"
	class:over
	style:min-height="{height}px"
	onclick={() => input.click()}
	ondragover={(e) => {
		e.preventDefault();
		over = true;
	}}
	ondragleave={() => (over = false)}
	ondrop={(e) => {
		e.preventDefault();
		over = false;
		take(e.dataTransfer?.files[0]);
	}}
>
	{#if preview}<img src={preview} alt="" />{/if}
	<span>{label}</span>
</button>
<input bind:this={input} type="file" accept="image/*" hidden onchange={(e) => take(e.currentTarget.files?.[0])} />
{#if error}<p class="error">{error}</p>{/if}

<style>
	.drop {
		width: 100%;
		border: 1.5px dashed var(--line-2);
		border-radius: var(--r);
		font-size: 12px;
		background: #fafaf8;
		color: var(--soft);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		padding: 8px;
	}
	.drop.over {
		border-color: var(--acc);
		background: var(--acc-soft);
	}
	img {
		max-height: 120px;
		border-radius: 5px;
	}
</style>
