<script>
	import { goto } from '$app/navigation';
	import { studio } from '$lib/client/studio.svelte.js';
	import { cost } from '$lib/client/settings.svelte.js';
	import { saved } from '$lib/client/saved.svelte.js';
	import { bodyPrompt, BODY_DEFAULTS } from '$lib/prompts/body.js';
	import { PLACEMENTS, PEOPLE, SKIN_TONES, AGES, BUILDS, EXISTING, FRAMINGS, LIGHTING, BACKGROUNDS, LOOKS, DETAILS, find } from '$lib/prompts/vocab.js';
	import { DEFAULT_MODEL, formatUsd, modelById } from '$lib/providers/models.js';
	import Seg from '$lib/components/Seg.svelte';
	import Formats from '$lib/components/Formats.svelte';
	import Chips from '$lib/components/Chips.svelte';
	import ChipField from '$lib/components/ChipField.svelte';
	import Dropzone from '$lib/components/Dropzone.svelte';
	import ModelPicker from '$lib/components/ModelPicker.svelte';
	import PromptBox from '$lib/components/PromptBox.svelte';

	const FORMATS = ['3:4', '4:5', '2:3', '9:16', '1:1', '4:3'];
	const COUNTS = [1, 2, 4].map((n) => ({ value: n, label: `${n}` }));
	const c = saved('tattoo-studio.body.v2', { ...BODY_DEFAULTS, source: 'gen', count: 2, model: DEFAULT_MODEL, res: /** @type {'1K'|'2K'} */ ('2K') });
	let custom = $state(/** @type {string|null} */ (null));

	let built = $derived(bodyPrompt(c));
	let photos = $derived(studio.itemsOf('photo'));
	let busy = $derived(studio.roundsOf('photo').filter((r) => r.pending || r.errors.length).slice(0, 3));

	function generate() {
		studio.run({
			kind: 'photo',
			title: `${find(PLACEMENTS, c.part)?.label} · ${find(PEOPLE, c.person)?.label}`,
			meta: [find(SKIN_TONES, c.tone)?.label, find(LIGHTING, c.lighting)?.label, find(BACKGROUNDS, c.background)?.label, `${modelById(c.model).label} ${c.res}`]
				.filter((x) => x && x !== 'Auto')
				.join(' · '),
			model: c.model,
			res: c.res,
			count: c.count,
			prompt: custom ?? built,
			aspect: c.aspect
		});
	}

	/** @param {string} id */
	function use(id) {
		studio.select('photo', id);
		goto('/place');
	}
</script>

<div class="page">
	<section class="panel tool" aria-labelledby="skin-h">
		<div class="row head">
			<h1 id="skin-h">The skin</h1>
			<div class="grow">
				<Seg
					options={[
						{ value: 'gen', label: 'Make one' },
						{ value: 'upload', label: 'Upload one' }
					]}
					bind:value={c.source}
					label="Photo from"
				/>
			</div>
		</div>
		{#if c.source === 'upload'}
			<Dropzone label="Drop your client's photo, or click to choose" height={160} onimage={(src, name) => studio.addUpload('photo', src, name)} />
			<p class="hint">Bare skin, even light, the spot facing the camera. The photo stays in this browser; it goes to the model only when you place a design.</p>
		{:else}
			<ChipField title="Placement" shown={find(PLACEMENTS, c.part)?.label} options={PLACEMENTS} bind:value={c.part} maxHeight={150} />
			<div class="row">
				<div class="f"><span class="lab">Person</span><Seg options={PEOPLE} bind:value={c.person} label="Person" /></div>
				<div class="f grow">
					<span class="lab">Skin <span class="val">{find(SKIN_TONES, c.tone)?.swatch ? find(SKIN_TONES, c.tone)?.label : 'Auto · click a tone, again to clear'}</span></span>
					<Chips options={SKIN_TONES.filter((t) => t.swatch)} bind:value={c.tone} allowNone swatchOnly label="Skin tone" />
				</div>
			</div>
			<div class="two">
				<div class="f"><span class="lab">Age <span class="val">{find(AGES, c.age)?.label}</span></span><Chips options={AGES} bind:value={c.age} label="Age" /></div>
				<div class="f"><span class="lab">Build <span class="val">{find(BUILDS, c.build)?.label}</span></span><Chips options={BUILDS} bind:value={c.build} label="Build" /></div>
			</div>
			<div class="f"><span class="lab">Framing <span class="val">{find(FRAMINGS, c.framing)?.label}</span></span><Chips options={FRAMINGS} bind:value={c.framing} label="Framing" /></div>
			<ChipField title="Light" shown={find(LIGHTING, c.lighting)?.label} options={LIGHTING} bind:value={c.lighting} maxHeight={86} />
			<ChipField title="Background" shown={find(BACKGROUNDS, c.background)?.label} options={BACKGROUNDS} bind:value={c.background} maxHeight={86} />
			<ChipField title="Photo look" shown={find(LOOKS, c.look)?.label} options={LOOKS} bind:value={c.look} maxHeight={86} />
			<ChipField title="Other tattoos" shown={find(EXISTING, c.existing)?.label} options={EXISTING} bind:value={c.existing} maxHeight={86} />
			<ChipField title="Details" shown={c.details.length ? `${c.details.length} picked` : ''} options={DETAILS} bind:selected={c.details} multi maxHeight={86} />
			<label class="f"><span class="lab">Notes</span><input class="input" bind:value={c.notes} placeholder="Sitting on a sofa, sleeve rolled up" /></label>
			<div class="row">
				<div class="f grow"><span class="lab">Format</span><Formats options={FORMATS} bind:value={c.aspect} label="Format" /></div>
				<div class="f"><span class="lab">Images</span><Seg options={COUNTS} bind:value={c.count} label="How many images" /></div>
			</div>
			<ModelPicker bind:model={c.model} bind:res={c.res} id="body-model" />
			<PromptBox {built} bind:custom max={modelById(c.model).maxPrompt} />
			<button type="button" class="btn go" onclick={generate}>Generate {c.count} · {formatUsd(cost(c.model, c.res, c.count))}</button>
		{/if}
	</section>

	<main class="main">
		<div>
			<h2>Your photos</h2>
			<p class="hint">Pick one to tattoo. Generated and uploaded photos sit together.</p>
		</div>
		{#each busy as r (r.id)}
			<p class="hint">{r.title}: {r.pending ? `${r.pending} generating…` : ''} {r.errors.length ? `${r.errors.length} failed: ${r.errors[0]}` : ''}</p>
		{/each}
		<div class="grid">
			{#each busy.filter((r) => r.pending) as r (r.id)}
				{#each Array(r.pending) as _, i (i)}<div class="wait" style:aspect-ratio={c.aspect.replace(':', ' / ')}>Generating…</div>{/each}
			{/each}
			{#each photos as p (p.id)}
				<div class="card" class:picked={studio.photoId === p.id}>
					<img src={p.src} alt={p.label ?? 'Generated skin'} />
					<div class="acts">
						<span>{p.label ?? studio.rounds.find((r) => r.id === p.roundId)?.title ?? 'Photo'}</span>
						<button type="button" class="btn ghost use" onclick={() => use(p.id)}>{studio.photoId === p.id ? 'Picked · place →' : 'Use this →'}</button>
					</div>
				</div>
			{:else}
				<div class="empty panel"><p class="hint">No photos yet. Generate one or upload a client's photo.</p></div>
			{/each}
		</div>
	</main>
</div>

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
	h2 {
		font-size: 14px;
		font-weight: 600;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
		gap: 10px;
	}
	.card {
		background: #fff;
		border: 1px solid var(--line);
		border-radius: 8px;
		overflow: hidden;
	}
	.card.picked {
		outline: 2px solid var(--acc);
		outline-offset: -1px;
	}
	.card img {
		width: 100%;
		aspect-ratio: 3 / 4;
		object-fit: cover;
	}
	.acts {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 2px 4px 2px 9px;
		font-size: 12px;
	}
	.acts span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.use {
		margin-left: auto;
		min-height: 26px;
		color: var(--acc);
		font-weight: 600;
	}
	.wait {
		border-radius: 8px;
		border: 1px dashed var(--line-2);
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--soft);
		font-size: 12px;
		background: #f7f6f3;
	}
	.empty {
		padding: 18px;
		grid-column: 1 / -1;
	}
</style>
