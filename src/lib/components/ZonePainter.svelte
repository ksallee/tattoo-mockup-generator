<script>
	import { onMount } from 'svelte';
	import { loadImage } from '$lib/client/image.js';
	import { maskFromAlpha, centroid, dragAngle } from '$lib/placement/zone.js';

	/**
	 * The photo with a paint layer on top. Brush, rectangle and eraser paint the zone; the arrow says where the
	 * top of the design goes. `paint` is the layer itself, for the caller to composite; `angle` is null when the
	 * arrow is off.
	 * @type {{src: string, paint?: HTMLCanvasElement|null, angle?: number|null, hasPaint?: boolean}}
	 */
	let { src, paint = $bindable(null), angle = $bindable(null), hasPaint = $bindable(false) } = $props();

	const LAYER_MAX = 1200; // paint layer resolution, long side
	let tool = $state(/** @type {'brush'|'rect'|'eraser'} */ ('brush'));
	let size = $state(48);
	let arrowOn = $state(false);
	let centre = $state(/** @type {{x:number,y:number}|null} */ (null)); // in % of the photo
	let ratio = $state(0.75);
	/** @type {HTMLCanvasElement} */ let layer;
	/** @type {HTMLCanvasElement} */ let ghost;
	/** @type {HTMLDivElement} */ let stage;
	/** @type {ImageData[]} */ let undo = [];
	let undoCount = $state(0);
	/** @type {{x:number,y:number}|null} */ let from = null;
	let rotating = false;

	const tools = [
		{ value: 'brush', label: 'Brush' },
		{ value: 'rect', label: 'Rectangle' },
		{ value: 'eraser', label: 'Eraser' }
	];

	$effect(() => {
		const s = src;
		loadImage(s).then((img) => {
			const k = Math.min(1, LAYER_MAX / Math.max(img.naturalWidth, img.naturalHeight));
			ratio = img.naturalWidth / img.naturalHeight;
			for (const c of [layer, ghost]) {
				c.width = Math.round(img.naturalWidth * k);
				c.height = Math.round(img.naturalHeight * k);
			}
			undo = [];
			undoCount = 0;
			measure();
		});
	});

	onMount(() => {
		paint = layer;
		angle = null;
	});

	const ctx = (/** @type {HTMLCanvasElement} */ c) => /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true }));

	/** @param {PointerEvent} e */
	function point(e) {
		const r = layer.getBoundingClientRect();
		return { x: ((e.clientX - r.left) / r.width) * layer.width, y: ((e.clientY - r.top) / r.height) * layer.height };
	}
	const scale = () => layer.width / layer.getBoundingClientRect().width;

	function measure() {
		const d = ctx(layer).getImageData(0, 0, layer.width, layer.height);
		const m = maskFromAlpha(d.data, layer.width, layer.height);
		const c = centroid(m, layer.width, layer.height);
		hasPaint = !!c;
		centre = c ? { x: (c.x / layer.width) * 100, y: (c.y / layer.height) * 100 } : null;
	}

	/** @param {PointerEvent} e */
	function down(e) {
		if (e.button !== 0) return;
		layer.setPointerCapture(e.pointerId);
		undo.push(ctx(layer).getImageData(0, 0, layer.width, layer.height));
		if (undo.length > 30) undo.shift();
		undoCount = undo.length;
		from = point(e);
		if (tool !== 'rect') stroke(from, from);
	}

	/** @param {PointerEvent} e */
	function move(e) {
		if (!from) return;
		const p = point(e);
		if (tool === 'rect') {
			const g = ctx(ghost);
			g.clearRect(0, 0, ghost.width, ghost.height);
			g.fillStyle = '#ff00ff';
			g.fillRect(from.x, from.y, p.x - from.x, p.y - from.y);
			return;
		}
		stroke(from, p);
		from = p;
	}

	/** @param {PointerEvent} e */
	function up(e) {
		if (!from) return;
		if (tool === 'rect') {
			const p = point(e);
			ctx(ghost).clearRect(0, 0, ghost.width, ghost.height);
			const g = ctx(layer);
			g.globalCompositeOperation = 'source-over';
			g.fillStyle = '#ff00ff';
			g.fillRect(from.x, from.y, p.x - from.x, p.y - from.y);
		}
		from = null;
		measure();
	}

	/** @param {{x:number,y:number}} a @param {{x:number,y:number}} b */
	function stroke(a, b) {
		const g = ctx(layer);
		g.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
		g.strokeStyle = '#ff00ff';
		g.lineWidth = size * scale();
		g.lineCap = 'round';
		g.lineJoin = 'round';
		g.beginPath();
		g.moveTo(a.x, a.y);
		g.lineTo(b.x, b.y);
		g.stroke();
	}

	function back() {
		const d = undo.pop();
		undoCount = undo.length;
		if (d) ctx(layer).putImageData(d, 0, 0);
		measure();
	}

	function clear() {
		undo.push(ctx(layer).getImageData(0, 0, layer.width, layer.height));
		undoCount = undo.length;
		ctx(layer).clearRect(0, 0, layer.width, layer.height);
		measure();
	}

	function toggleArrow() {
		arrowOn = !arrowOn;
		angle = arrowOn ? (angle ?? 0) : null;
	}

	/** @param {PointerEvent} e */
	function turn(e) {
		if (!rotating || !centre) return;
		const r = stage.getBoundingClientRect();
		angle = Math.round(dragAngle({ x: r.left + (centre.x / 100) * r.width, y: r.top + (centre.y / 100) * r.height }, { x: e.clientX, y: e.clientY }));
	}

	/** @param {KeyboardEvent} e */
	function nudge(e) {
		if (angle === null) return;
		if (e.key === 'ArrowLeft') angle -= 15;
		else if (e.key === 'ArrowRight') angle += 15;
		else return;
		e.preventDefault();
	}
</script>

<div class="painter">
	<div class="tools" role="toolbar" aria-label="Zone tools">
		<div class="seg" role="group" aria-label="Tool">
			{#each tools as t (t.value)}
				<button type="button" aria-pressed={tool === t.value} onclick={() => (tool = /** @type {any} */ (t.value))}>{t.label}</button>
			{/each}
		</div>
		<label class="size">Brush <input type="range" min="8" max="140" bind:value={size} disabled={tool === 'rect'} /></label>
		<button type="button" class="btn" class:dark={arrowOn} aria-pressed={arrowOn} onclick={toggleArrow}>Top of the design</button>
		<div class="end">
			<button type="button" class="btn" disabled={!undoCount} onclick={back}>Undo</button>
			<button type="button" class="btn" disabled={!hasPaint} onclick={clear}>Clear</button>
		</div>
	</div>

	<div class="well">
		<div class="stage" bind:this={stage} style:aspect-ratio={ratio} style:width="min(100%, 960px, {Math.round(78 * ratio)}vh)">
			<img {src} alt="The skin to tattoo" draggable="false" />
			<canvas
				bind:this={layer}
				class="layer"
				class:erase={tool === 'eraser'}
				aria-label="Paint the zone where the tattoo goes"
				onpointerdown={down}
				onpointermove={move}
				onpointerup={up}
				onpointercancel={up}
			></canvas>
			<canvas bind:this={ghost} class="ghost"></canvas>
			{#if arrowOn && centre && angle !== null}
				<button
					type="button"
					class="arrow"
					style:left="{centre.x}%"
					style:top="{centre.y}%"
					style:transform="translate(-50%, -50%) rotate({angle}deg)"
					aria-label="Top of the design: drag around to turn, or use the left and right arrow keys"
					onpointerdown={(e) => {
						rotating = true;
						/** @type {HTMLElement} */ (e.currentTarget).setPointerCapture(e.pointerId);
					}}
					onpointermove={turn}
					onpointerup={() => (rotating = false)}
					onkeydown={nudge}
				>
					<svg width="96" height="96" viewBox="0 0 96 96" fill="none" aria-hidden="true"
						><circle cx="48" cy="48" r="42" stroke="#fff" stroke-width="3" stroke-dasharray="6 6" /><path
							d="M48 74V20M31 37l17-17 17 17"
							stroke="#151515"
							stroke-width="10"
							stroke-linecap="round"
							stroke-linejoin="round"
						/><path d="M48 74V20M31 37l17-17 17 17" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" /></svg
					>
				</button>
			{/if}
		</div>
	</div>
	<p class="hint">
		{#if arrowOn && !hasPaint}Paint the zone first, then turn the arrow.{:else if arrowOn}Turn the arrow to point at the top of the design.{:else}Paint where the tattoo goes. Turn on "Top of the design" to set which way is up.{/if}
	</p>
</div>

<style>
	.painter {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 12px;
	}
	.seg {
		display: flex;
		gap: 2px;
		background: var(--bg);
		padding: 2px;
		border-radius: var(--r);
	}
	.seg button {
		border: 0;
		border-radius: 5px;
		min-height: 26px;
		padding: 0 10px;
		font-size: 12.5px;
		font-weight: 500;
		background: transparent;
	}
	.seg button[aria-pressed='true'] {
		background: #fff;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
	}
	.size {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 12px;
		font-weight: 500;
	}
	.size input {
		width: 110px;
		accent-color: var(--acc);
	}
	.end {
		margin-left: auto;
		display: flex;
		gap: 6px;
	}
	.well {
		display: flex;
		justify-content: center;
		background: var(--stage);
		border-radius: 8px;
		padding: 10px;
	}
	.stage {
		position: relative;
		touch-action: none;
		user-select: none;
	}
	.stage img,
	.stage canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border-radius: 6px;
	}
	.stage img {
		object-fit: cover;
		pointer-events: none;
	}
	.layer {
		opacity: 0.55;
		cursor: crosshair;
	}
	.layer.erase {
		cursor: cell;
	}
	.ghost {
		opacity: 0.4;
		pointer-events: none;
	}
	.arrow {
		position: absolute;
		width: 96px;
		height: 96px;
		padding: 0;
		border: 0;
		background: none;
		cursor: grab;
		touch-action: none;
		border-radius: 999px;
	}
	.arrow:active {
		cursor: grabbing;
	}
</style>
