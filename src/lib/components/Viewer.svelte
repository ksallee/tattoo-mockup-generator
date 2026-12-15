<script>
	import { goto } from '$app/navigation';
	import { studio } from '$lib/client/studio.svelte.js';
	import { detectDesigns, cropImage } from '$lib/client/image.js';
	import { rectFrom } from '$lib/placement/sheet.js';
	import Star from './Star.svelte';

	/**
	 * Designs full screen, one at a time, with arrows between them. "Cut out" finds the separate designs on a
	 * sheet; click one, or drag a box, to add it to the library on its own and place it.
	 * @type {{ids: string[], openId: string|null, cut?: boolean, onmore?: (it: import('$lib/client/studio.svelte.js').Item) => void, moreLabel?: string}}
	 */
	let { ids, openId = $bindable(null), cut = $bindable(false), onmore, moreLabel = 'More like this' } = $props();

	/** @type {HTMLDialogElement} */ let dialog;
	let frame = $state(/** @type {HTMLDivElement|null} */ (null));
	let index = $derived(openId ? ids.indexOf(openId) : -1);
	let item = $derived(studio.item(openId));
	let found = $state(/** @type {{width:number,height:number,boxes:{x:number,y:number,w:number,h:number}[]}|null} */ (null));
	let chosen = $state(/** @type {{x:number,y:number,w:number,h:number}|null} */ (null));
	let drag = $state(/** @type {{a:{x:number,y:number}, b:{x:number,y:number}}|null} */ (null));
	let busy = $state(false);
	let note = $state('');

	$effect(() => {
		if (openId && !dialog.open) dialog.showModal();
		if (!openId && dialog.open) dialog.close();
	});

	// A new image, or cut mode switched on: find its designs again.
	$effect(() => {
		const src = item?.src;
		const on = cut;
		found = null;
		chosen = null;
		note = '';
		if (!src || !on) return;
		detectDesigns(src).then((f) => {
			if (item?.src === src) found = f;
		});
	});

	/** @param {number} step */
	function go(step) {
		if (!ids.length || index < 0) return;
		openId = ids[(index + step + ids.length) % ids.length];
	}

	/** @param {KeyboardEvent} e */
	function keys(e) {
		if (e.target instanceof HTMLInputElement) return;
		if (e.key === 'ArrowRight') go(1);
		else if (e.key === 'ArrowLeft') go(-1);
		else if (e.key.toLowerCase() === 'c') cut = !cut;
	}

	/** A point on the image, in its own pixels. @param {PointerEvent} e */
	function at(e) {
		if (!frame) return { x: 0, y: 0 };
		const r = frame.getBoundingClientRect();
		const W = found?.width ?? 1;
		const H = found?.height ?? 1;
		return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
	}

	/** @param {{x:number,y:number,w:number,h:number}} b */
	const pct = (b) => (found ? { left: `${(b.x / found.width) * 100}%`, top: `${(b.y / found.height) * 100}%`, width: `${(b.w / found.width) * 100}%`, height: `${(b.h / found.height) * 100}%` } : {});

	/** Add the chosen part to the library; optionally go place it. @param {boolean} placeIt */
	async function take(placeIt) {
		if (!item || !chosen) return;
		busy = true;
		try {
			const it = await studio.addUpload('design', await cropImage(item.src, chosen), 'Cut from a sheet');
			if (placeIt) {
				studio.select('design', it.id);
				openId = null;
				goto('/place');
			} else {
				note = 'Added to the library.';
				chosen = null;
			}
		} finally {
			busy = false;
		}
	}

	function placeWhole() {
		if (!item) return;
		studio.select('design', item.id);
		openId = null;
		goto('/place');
	}
</script>

<dialog bind:this={dialog} class="viewer" onclose={() => ((openId = null), (cut = false))} onkeydown={keys} aria-label="Design, full screen">
	{#if item}
		<header>
			<span class="count">{index + 1} / {ids.length}</span>
			<span class="title">{studio.rounds.find((r) => r.id === item.roundId)?.title ?? item.label ?? ''}</span>
			<button type="button" class="x" aria-label="Close" onclick={() => (openId = null)}>✕</button>
		</header>

		<div class="stage">
			<button type="button" class="nav" aria-label="Previous" onclick={() => go(-1)} disabled={ids.length < 2}>‹</button>
			<div class="frame">
				<div class="pic" bind:this={frame}>
				<img src={item.src} alt="Design" draggable="false" />
				{#if cut && found}
					<div
						class="layer"
						role="presentation"
						onpointerdown={(e) => {
							if (e.target !== e.currentTarget) return;
							e.currentTarget.setPointerCapture(e.pointerId);
							drag = { a: at(e), b: at(e) };
						}}
						onpointermove={(e) => drag && (drag = { ...drag, b: at(e) })}
						onpointerup={() => {
							if (drag && found) {
								const r = rectFrom(drag.a, drag.b, found.width, found.height);
								if (r.w > 8 && r.h > 8) chosen = r;
							}
							drag = null;
						}}
					>
						{#each found.boxes as b, i (i)}
							<button type="button" class="box" class:on={chosen === b} style={Object.entries(pct(b)).map(([k, v]) => `${k}:${v}`).join(';')} aria-label="Design {i + 1}" onclick={() => (chosen = b)}>
								<span>{i + 1}</span>
							</button>
						{/each}
						{#if chosen && !found.boxes.includes(chosen)}
							<div class="box on own" style={Object.entries(pct(chosen)).map(([k, v]) => `${k}:${v}`).join(';')}></div>
						{/if}
						{#if drag && found}
							<div class="box own" style={Object.entries(pct(rectFrom(drag.a, drag.b, found.width, found.height))).map(([k, v]) => `${k}:${v}`).join(';')}></div>
						{/if}
					</div>
				{/if}
				</div>
			</div>
			<button type="button" class="nav" aria-label="Next" onclick={() => go(1)} disabled={ids.length < 2}>›</button>
		</div>

		<footer>
			<Star on={item.starred} onclick={() => studio.toggleStar(item.id)} />
			{#if onmore}<button type="button" class="btn ghost" onclick={() => onmore(item)}>{moreLabel}</button>{/if}
			<a class="btn ghost" href={item.src} download="tattoo-design.png">Download</a>
			<button type="button" class="btn ghost" aria-pressed={cut} onclick={() => (cut = !cut)}>{cut ? 'Stop cutting' : 'Cut out designs'}</button>
			<span class="msg" aria-live="polite">
				{#if cut && !found}Finding the designs…{:else if cut && found}{found.boxes.length} found. Click one, or drag a box around one.{/if}
				{note}
			</span>
			{#if cut && chosen}
				<button type="button" class="btn" disabled={busy} onclick={() => take(false)}>Add to library</button>
				<button type="button" class="btn go small" disabled={busy} onclick={() => take(true)}>Place this one →</button>
			{:else}
				<button type="button" class="btn go small" onclick={placeWhole}>Place →</button>
			{/if}
		</footer>
	{/if}
</dialog>

<style>
	.viewer {
		width: 100vw;
		height: 100vh;
		max-width: none;
		max-height: none;
		margin: 0;
		padding: 0;
		border: 0;
		background: #1a1918;
		color: #fff;
	}
	.viewer[open] {
		display: flex;
		flex-direction: column;
	}
	.viewer::backdrop {
		background: rgba(0, 0, 0, 0.6);
	}
	header,
	footer {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 14px;
		font-size: 12.5px;
	}
	.count {
		color: #aaa;
		font-variant-numeric: tabular-nums;
	}
	.title {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.x {
		margin-left: auto;
		width: 30px;
		height: 30px;
		border: 0;
		border-radius: 6px;
		background: #2c2a28;
		color: #fff;
	}
	.stage {
		flex: 1;
		min-height: 0;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 8px;
	}
	.nav {
		flex: none;
		width: 40px;
		height: 64px;
		border: 0;
		border-radius: 8px;
		background: #2c2a28;
		color: #fff;
		font-size: 28px;
	}
	.frame {
		position: relative;
		flex: 1;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: 0;
	}
	.frame img {
		max-width: 100%;
		max-height: calc(100vh - 110px);
		object-fit: contain;
		background: #fff;
		user-select: none;
	}
	.pic {
		position: relative;
		line-height: 0;
	}
	.layer {
		position: absolute;
		inset: 0;
		cursor: crosshair;
		touch-action: none;
	}
	.box {
		position: absolute;
		padding: 0;
		border: 2px dashed var(--acc);
		background: rgba(194, 24, 122, 0.06);
		border-radius: 4px;
		cursor: pointer;
	}
	.box:hover,
	.box.on {
		border-style: solid;
		background: rgba(194, 24, 122, 0.16);
	}
	.box.own {
		pointer-events: none;
		border-color: #fff;
		box-shadow: 0 0 0 1px var(--acc);
	}
	.box span {
		position: absolute;
		top: -1px;
		left: -1px;
		background: var(--acc);
		color: #fff;
		font-size: 11px;
		line-height: 1.5;
		font-weight: 700;
		padding: 1px 6px;
		border-radius: 3px 0 4px 0;
	}
	footer .btn.ghost {
		color: #fff;
	}
	footer .btn.ghost:hover:not(:disabled),
	footer .btn.ghost[aria-pressed='true'] {
		color: #fff;
		background: #2c2a28;
		border-color: #444;
	}
	footer :global(.star) {
		color: #bbb;
	}
	footer :global(.star[aria-pressed='true']) {
		color: #ff5fb0;
	}
	.msg {
		flex: 1;
		color: #bbb;
	}
	.btn.go.small {
		min-height: 32px;
		font-size: 13px;
	}
</style>
