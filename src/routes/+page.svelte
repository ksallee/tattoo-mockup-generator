<script>
	import { goto } from '$app/navigation';
	import { studio } from '$lib/client/studio.svelte.js';
	import { cost } from '$lib/client/settings.svelte.js';
	import { saved } from '$lib/client/saved.svelte.js';
	import { designPrompt, editPrompt, morePrompt, DESIGN_DEFAULTS, FAITHFULNESS } from '$lib/prompts/design.js';
	import { STYLES, INKS, PAPERS, find } from '$lib/prompts/vocab.js';
	import { DEFAULT_MODEL, formatUsd, modelById } from '$lib/providers/models.js';
	import Seg from '$lib/components/Seg.svelte';
	import Formats from '$lib/components/Formats.svelte';
	import Chips from '$lib/components/Chips.svelte';
	import ChipField from '$lib/components/ChipField.svelte';
	import Dropzone from '$lib/components/Dropzone.svelte';
	import ModelPicker from '$lib/components/ModelPicker.svelte';
	import PromptBox from '$lib/components/PromptBox.svelte';
	import Star from '$lib/components/Star.svelte';
	import Round from '$lib/components/Round.svelte';
	import Library from '$lib/components/Library.svelte';
	import Viewer from '$lib/components/Viewer.svelte';

	const MODES = [
		{ value: 'idea', label: 'Idea' },
		{ value: 'art', label: 'My art' },
		{ value: 'style', label: 'Artist style' }
	];
	const SHEET = [1, 2, 4, 6, 9].map((n) => ({ value: n, label: `${n}` }));
	const FORMATS = ['1:1', '4:5', '3:4', '2:3', '9:16', '16:9'];
	const COUNTS = [1, 2, 4].map((n) => ({ value: n, label: `${n}` }));
	const START = { ...DESIGN_DEFAULTS, count: 2, model: DEFAULT_MODEL, res: /** @type {'1K'|'2K'} */ ('1K') };

	const c = saved('tattoo-studio.design.v2', START);
	let art = $state(/** @type {string|null} */ (null));
	let ref = $state(/** @type {string|null} */ (null));
	let custom = $state(/** @type {string|null} */ (null));
	let error = $state('');
	let editing = $state(/** @type {string|null} */ (null));
	let change = $state('');
	let viewing = $state(/** @type {string|null} */ (null));
	let cutting = $state(false);

	let built = $derived.by(() => {
		try {
			return designPrompt(c);
		} catch {
			return '';
		}
	});
	let rounds = $derived(studio.roundsOf('design'));
	let feedIds = $derived(rounds.flatMap((r) => r.itemIds));
	let faith = $derived(FAITHFULNESS.find((f) => f.value === c.faithfulness));

	function meta() {
		return [
			MODES.find((m) => m.value === c.mode)?.label,
			find(STYLES, c.style)?.label,
			find(INKS, c.ink)?.label,
			find(PAPERS, c.paper)?.label,
			c.perSheet > 1 ? `sheet of ${c.perSheet}` : '',
			c.aspect,
			`${modelById(c.model).label} ${c.res}`,
			custom !== null ? 'prompt edited' : ''
		]
			.filter(Boolean)
			.join(' · ');
	}

	function generate() {
		error = '';
		const input = c.mode === 'art' ? art : c.mode === 'style' ? ref : null;
		if (c.mode !== 'idea' && !input) return need(c.mode === 'art' ? 'Add your drawing first.' : 'Add the tattoo whose style you want first.', 'design-input');
		const prompt = custom ?? built;
		if (!prompt.trim()) return need('Describe the design first.', 'design-text');
		const words = c.text.trim();
		const title = c.mode === 'idea' ? words : c.mode === 'art' ? `From my art · ${faith?.label}` : `In that style: ${words}`;
		studio.run({ kind: 'design', title, meta: meta(), model: c.model, res: c.res, count: c.count, prompt, images: input ? [input] : [], aspect: c.aspect, extra: { perSheet: c.perSheet } });
	}

	/** Say what is missing where Generate is, and bring the field into view. @param {string} message @param {string} id */
	function need(message, id) {
		error = message;
		const el = document.getElementById(id);
		el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
		if (el instanceof HTMLTextAreaElement) el.focus({ preventScroll: true });
	}

	// A fix clears the message.
	$effect(() => {
		c.mode, c.text, art, ref;
		error = '';
	});

	/** @param {import('$lib/client/studio.svelte.js').Item} it */
	function more(it) {
		studio.run({ kind: 'design', title: 'More like this one', meta: `Variations · ${modelById(c.model).label} ${c.res}`, model: c.model, res: c.res, count: 2, prompt: morePrompt(), images: [it.src], aspect: c.aspect });
	}

	/** @param {import('$lib/client/studio.svelte.js').Item} it */
	function applyEdit(it) {
		const what = change.trim();
		if (!what) return;
		studio.run({ kind: 'design', title: `Edit: ${what}`, meta: `Edit · ${modelById(c.model).label} ${c.res}`, model: c.model, res: c.res, count: 1, prompt: editPrompt(what), images: [it.src], aspect: c.aspect });
		editing = null;
		change = '';
	}

	/** A sheet opens full screen to cut one design out; a single design goes straight to Place. @param {string} id @param {number} [perSheet] */
	function place(id, perSheet = 1) {
		if (perSheet > 1) {
			viewing = id;
			cutting = true;
			return;
		}
		studio.select('design', id);
		goto('/place');
	}

	async function keepArt() {
		if (!art) return;
		await studio.addUpload('design', art, 'My art');
		art = null;
	}
</script>

<div class="page">
	<section class="panel tool" aria-labelledby="new-h">
		<div class="row head">
			<h1 id="new-h">New designs</h1>
			<div class="grow"><Seg options={MODES} bind:value={c.mode} label="Start from" /></div>
		</div>

		{#if c.mode === 'idea'}
			<label class="f"><span class="lab">The design</span><textarea id="design-text" rows="2" bind:value={c.text} placeholder="Swallow with a dagger in its beak, red neon glow around it"></textarea></label>
		{:else if c.mode === 'art'}
			<div class="two">
				<div class="f" id="design-input">
					<span class="lab">Your drawing</span>
					<Dropzone label={art ? 'Change' : 'Drop or click'} preview={art} onimage={(src) => (art = src)} />
					{#if art}<button type="button" class="btn" onclick={keepArt}>Add to library as is</button>{/if}
				</div>
				<div class="f">
					<span class="lab">Stay <span class="val">{faith?.label}</span></span>
					<Seg options={FAITHFULNESS} bind:value={c.faithfulness} label="How close to stay" />
					<p class="hint">{faith?.phrase}</p>
				</div>
			</div>
		{:else}
			<div class="two">
				<div class="f" id="design-input">
					<span class="lab">A tattoo whose style you like</span>
					<Dropzone label={ref ? 'Change' : 'Drop or click'} preview={ref} onimage={(src) => (ref = src)} />
				</div>
				<label class="f"><span class="lab">New subject</span><textarea id="design-text" rows="4" bind:value={c.text} placeholder="A moth with a skull on its back"></textarea></label>
			</div>
		{/if}

		<ChipField title="Style" shown={find(STYLES, c.style)?.label ?? 'none, the model picks'} options={STYLES} bind:value={c.style} allowNone maxHeight={176} />
		<div class="f">
			<span class="lab">Ink <span class="val">{find(INKS, c.ink)?.label}</span></span>
			<Chips options={INKS} bind:value={c.ink} label="Ink" />
		</div>
		<div class="f">
			<span class="lab">Paper <span class="val">{find(PAPERS, c.paper)?.label}</span></span>
			<Chips options={PAPERS} bind:value={c.paper} swatchOnly label="Paper" />
		</div>
		<div class="row">
			<div class="f grow"><span class="lab">Designs per image</span><Seg options={SHEET} bind:value={c.perSheet} label="Designs per image" /></div>
			<div class="f grow"><span class="lab">Format</span><Formats options={FORMATS} bind:value={c.aspect} label="Format" /></div>
		</div>
		<label class="f"><span class="lab">Notes</span><input class="input" bind:value={c.notes} placeholder="Bolder outlines, no lettering" /></label>
		<div class="row">
			<div class="grow"><ModelPicker bind:model={c.model} bind:res={c.res} id="design-model" /></div>
			<div class="f"><span class="lab">Images</span><Seg options={COUNTS} bind:value={c.count} label="How many images" /></div>
		</div>
		{#if built || custom !== null}
			<PromptBox {built} bind:custom max={modelById(c.model).maxPrompt} />
		{:else}
			<p class="hint">Describe the design and the prompt builds here as you choose.</p>
		{/if}
		<div class="go-bar">
			{#if error}<p class="error" role="alert">{error}</p>{/if}
			<button type="button" class="btn go" onclick={generate}>Generate {c.count} · {formatUsd(cost(c.model, c.res, c.count))}</button>
		</div>
	</section>

	<main class="main">
		{#each rounds as r (r.id)}
			<Round round={r} aspect={c.aspect}>
				{#snippet card(it)}
					<div class="card">
						<button type="button" class="open" aria-label="Open full screen" onclick={() => ((viewing = it.id), (cutting = false))}>
							<img src={it.src} alt={r.title} />
							{#if (r.perSheet ?? 1) > 1}<span class="badge">Sheet of {r.perSheet}</span>{/if}
						</button>
						<div class="acts">
							<Star on={it.starred} onclick={() => studio.toggleStar(it.id)} />
							<button type="button" class="btn ghost" title="Two variations of this design" onclick={() => more(it)}>More ×2 · {formatUsd(cost(c.model, c.res, 2))}</button>
							<button type="button" class="btn ghost" aria-expanded={editing === it.id} onclick={() => ((editing = editing === it.id ? null : it.id), (change = ''))}>Edit</button>
							<button type="button" class="btn ghost place" onclick={() => place(it.id, r.perSheet)}>{(r.perSheet ?? 1) > 1 ? 'Cut & place →' : 'Place →'}</button>
						</div>
						{#if editing === it.id}
							<form
								class="edit"
								onsubmit={(e) => {
									e.preventDefault();
									applyEdit(it);
								}}
							>
								<input class="input" aria-label="What to change" bind:value={change} placeholder="Remove the second dagger" />
								<button class="btn dark" type="submit">{formatUsd(cost(c.model, c.res, 1))}</button>
							</form>
						{/if}
					</div>
				{/snippet}
			</Round>
		{:else}
			<div class="empty panel">
				<h2>Your designs show up here</h2>
				<p class="hint">Describe an idea, start from your own drawing, or borrow the style of a tattoo you like. Each round keeps its settings.</p>
			</div>
		{/each}
	</main>

	<div class="side"><Library /></div>
</div>

<Viewer ids={feedIds} bind:openId={viewing} bind:cut={cutting} onmore={more} moreLabel="2 more like this · {formatUsd(cost(c.model, c.res, 2))}" />

<style>
	.head {
		align-items: center;
		gap: 12px;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.side {
		flex: 0 0 clamp(150px, 11vw, 210px);
		position: sticky;
		top: calc(var(--top) + 14px);
	}
	.card {
		background: #fff;
		border: 1px solid var(--line);
		border-radius: 8px;
		overflow: hidden;
		display: flex;
		flex-direction: column;
	}
	.open {
		position: relative;
		padding: 0;
		border: 0;
		background: #fff;
		cursor: zoom-in;
	}
	.open img {
		width: 100%;
		object-fit: contain;
	}
	.badge {
		position: absolute;
		left: 6px;
		top: 6px;
		background: rgba(21, 21, 21, 0.8);
		color: #fff;
		font-size: 11px;
		font-weight: 600;
		padding: 1px 7px;
		border-radius: 999px;
	}
	.acts {
		display: flex;
		align-items: center;
		padding: 2px 4px;
		border-top: 1px solid #efede9;
	}
	.acts .btn {
		min-height: 26px;
		font-size: 12px;
	}
	.place {
		margin-left: auto;
		color: var(--acc);
		font-weight: 600;
	}
	.edit {
		display: flex;
		gap: 6px;
		padding: 0 6px 6px;
	}
	.edit .input {
		flex: 1;
	}
	.empty {
		padding: 20px;
		display: grid;
		gap: 6px;
	}
	.empty h2 {
		font-family: var(--display);
		font-size: 16px;
	}
</style>
