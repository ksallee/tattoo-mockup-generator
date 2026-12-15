<script>
	import { studio } from '$lib/client/studio.svelte.js';
	import { cost } from '$lib/client/settings.svelte.js';
	import { saved } from '$lib/client/saved.svelte.js';
	import { paintedPhoto } from '$lib/client/image.js';
	import { placePrompt, adjustPrompt, toggleChange, ADJUSTS } from '$lib/prompts/place.js';
	import { DEFAULT_MODEL, formatUsd, modelById } from '$lib/providers/models.js';
	import Seg from '$lib/components/Seg.svelte';
	import Dropzone from '$lib/components/Dropzone.svelte';
	import ModelPicker from '$lib/components/ModelPicker.svelte';
	import PromptBox from '$lib/components/PromptBox.svelte';
	import ZonePainter from '$lib/components/ZonePainter.svelte';
	import Compare from '$lib/components/Compare.svelte';

	const COUNTS = [1, 2, 3].map((n) => ({ value: n, label: `${n}` }));
	const c = saved('tattoo-studio.place', { size: /** @type {'fill'|'fit'} */ ('fill'), ink: /** @type {'healed'|'fresh'} */ ('healed'), count: 2, model: DEFAULT_MODEL, res: /** @type {'1K'|'2K'} */ ('2K') });
	/** @type {HTMLCanvasElement|null} */
	let paint = $state(null);
	let angle = $state(/** @type {number|null} */ (null));
	let hasPaint = $state(false);
	let custom = $state(/** @type {string|null} */ (null));
	let error = $state('');
	let busy = $state(false);
	/** The placement round on screen; null shows the zone. */
	let roundId = $state(/** @type {string|null} */ (null));
	let pickedId = $state(/** @type {string|null} */ (null));
	let change = $state('');
	let changes = $state(/** @type {string[]} */ ([]));
	let adjustCustom = $state(/** @type {string|null} */ (null));

	let photo = $derived(studio.item(studio.photoId));
	let design = $derived(studio.item(studio.designId));
	let designs = $derived(design && !studio.library.includes(design) ? [design, ...studio.library] : studio.library);
	let tested = $derived(modelById(c.model).placeTested);
	let built = $derived(placePrompt({ ink: c.ink, size: c.size, angle }));
	let round = $derived(studio.rounds.find((r) => r.id === roundId));
	let tries = $derived(round ? round.itemIds.map((id) => studio.item(id)).filter((x) => !!x) : []);
	let picked = $derived(tries.find((t) => t.id === pickedId) ?? tries[0]);
	let before = $derived(round ? studio.item(round.photoId)?.src : undefined);
	let earlier = $derived(studio.roundsOf('placement').filter((r) => r.itemIds.length));
	let asked = $derived([...ADJUSTS.filter((a) => changes.includes(a.label)).map((a) => a.phrase), change]);
	let adjustBuilt = $derived.by(() => {
		try {
			return adjustPrompt(asked);
		} catch {
			return '';
		}
	});

	async function place() {
		error = '';
		if (!photo || !design || !paint) return;
		if (!hasPaint) return void (error = 'Paint the zone first.');
		busy = true;
		try {
			const zone = await paintedPhoto(photo.src, paint);
			if (zone.area === 0) return void (error = 'Paint the zone first.');
			const job = studio.run({
				kind: 'placement',
				title: 'Placement',
				meta: [c.size === 'fill' ? 'Fill the zone' : 'Fit inside', c.ink === 'healed' ? 'Healed' : 'Fresh', angle === null ? '' : 'top set', `${modelById(c.model).label} ${c.res}`, custom !== null ? 'prompt edited' : '']
					.filter(Boolean)
					.join(' · '),
				model: c.model,
				res: c.res,
				count: c.count,
				prompt: custom ?? built,
				images: [zone.src, design.src],
				aspect: 'auto',
				extra: { designId: design.id, photoId: photo.id, zoneSrc: zone.src }
			});
			roundId = studio.rounds[0]?.id ?? null;
			pickedId = null;
			await job;
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	function adjust() {
		if (!picked || !round || !(adjustCustom ?? adjustBuilt)) return;
		const what = [...changes, change.trim()].filter(Boolean).join(', ');
		studio.run({
			kind: 'placement',
			title: `Adjusted: ${what.length > 60 ? `${what.slice(0, 57)}…` : what}`,
			meta: `${modelById(round.model).label} ${round.res}`,
			model: round.model,
			res: round.res,
			count: 1,
			prompt: adjustCustom ?? adjustBuilt,
			images: [picked.src],
			aspect: 'auto',
			extra: { designId: round.designId, photoId: round.photoId }
		});
		roundId = studio.rounds[0]?.id ?? null;
		pickedId = null;
		change = '';
		changes = [];
		adjustCustom = null;
	}
</script>

{#snippet designPicker()}
	<div class="pick">
		{#each designs as d (d.id)}
			<button type="button" aria-pressed={studio.designId === d.id} aria-label="Use this design" onclick={() => studio.select('design', d.id)}><img src={d.src} alt="" /></button>
		{/each}
	</div>
{/snippet}

{#if !photo || !design}
	<div class="page">
		<section class="panel tool need">
			<h1>Place a design</h1>
			<p class="hint">You need a photo of the skin and a design.</p>
			<div class="f">
				<span class="lab">The skin {#if photo}<span class="val">✓</span>{/if}</span>
				{#if photo}
					<img class="mini" src={photo.src} alt="The skin" />
				{:else}
					<Dropzone label="Drop a photo, or click to choose" height={120} onimage={async (src, name) => studio.select('photo', (await studio.addUpload('photo', src, name)).id)} />
					<a href="/body">Or generate one on the Body step</a>
				{/if}
			</div>
			<div class="f">
				<span class="lab">The design {#if design}<span class="val">✓</span>{/if}</span>
				{#if designs.length}
					{@render designPicker()}
				{:else}
					<Dropzone label="Drop a design, or click to choose" height={120} onimage={async (src, name) => studio.select('design', (await studio.addUpload('design', src, name)).id)} />
					<a href="/">Or make one on the Design step</a>
				{/if}
			</div>
		</section>
	</div>
{:else}
	<div class="page">
		<aside class="panel tool">
			{#if !round}
				<h1>Place it</h1>
				<div class="f"><span class="lab">Design</span>{@render designPicker()}</div>
				<div class="row">
					<div class="f grow">
						<span class="lab">Size</span>
						<Seg
							options={[
								{ value: 'fill', label: 'Fill the zone' },
								{ value: 'fit', label: 'Fit inside' }
							]}
							bind:value={c.size}
							label="Size"
						/>
					</div>
					<div class="f grow">
						<span class="lab">Ink</span>
						<Seg
							options={[
								{ value: 'healed', label: 'Healed' },
								{ value: 'fresh', label: 'Fresh' }
							]}
							bind:value={c.ink}
							label="Ink"
						/>
					</div>
				</div>
				<div class="row">
					<div class="grow"><ModelPicker bind:model={c.model} bind:res={c.res} id="place-model" /></div>
					<div class="f"><span class="lab">Tries</span><Seg options={COUNTS} bind:value={c.count} label="How many tries" /></div>
				</div>
				{#if !tested}
					<div class="warn" role="note">
						<strong>Untested for placement.</strong> Only Nano Banana 3 passed our placement test: it kept the design inside the painted zone 24 times out of 24. {modelById(c.model).label} may ignore the zone or change the photo.
					</div>
				{/if}
				<PromptBox {built} bind:custom max={modelById(c.model).maxPrompt} />
				<div class="go-bar">
					{#if error}<p class="error" role="alert">{error}</p>{:else if !hasPaint}<p class="hint">Paint the zone on the photo to start.</p>{/if}
					<button type="button" class="btn go" disabled={busy || !hasPaint} onclick={place}>
						Place it · {c.count} × {formatUsd(cost(c.model, c.res, 1))} = {formatUsd(cost(c.model, c.res, c.count))}
					</button>
				</div>
				<p class="hint"><a href="/body">Change the photo</a></p>
			{:else}
				<h1>{round.title}</h1>
				<p class="hint">{round.meta}</p>
				<div class="f">
					<span class="lab">{round.count > 1 ? `${round.count} tries` : 'Result'}</span>
					<div class="tries">
						{#each tries as t (t.id)}
							<button type="button" aria-pressed={picked?.id === t.id} aria-label="Show this try" onclick={() => (pickedId = t.id)}><img src={t.src} alt="" /></button>
						{/each}
						{#each Array(round.pending) as _, i (i)}<div class="slot">…</div>{/each}
					</div>
					{#each round.errors as e, i (i)}<p class="error">One try failed: {e}</p>{/each}
				</div>
				{#if picked}
					<div class="f">
						<span class="lab">Change <span class="val">{changes.length ? changes.join(', ') : 'pick one or more'}</span></span>
						<div class="chips" role="group" aria-label="Changes">
							{#each ADJUSTS as a (a.label)}<button type="button" aria-pressed={changes.includes(a.label)} onclick={() => (changes = toggleChange(changes, a.label))}>{a.label}</button>{/each}
						</div>
					</div>
					<label class="f"><span class="lab">And in your words</span><input class="input" bind:value={change} placeholder="Turn it a little to the left" /></label>
					{#if adjustBuilt || adjustCustom !== null}
						<PromptBox built={adjustBuilt} bind:custom={adjustCustom} max={modelById(round.model).maxPrompt} />
					{/if}
					<button type="button" class="btn go" disabled={!(adjustCustom ?? adjustBuilt)} onclick={adjust}>Generate 1 · {formatUsd(cost(round.model, round.res, 1))}</button>
					<div class="row">
						<button type="button" class="btn" aria-pressed={picked.starred} onclick={() => studio.toggleStar(picked.id)}>{picked.starred ? 'Kept ★' : 'Keep this one'}</button>
						<a class="btn" href={picked.src} download="tattoo-mockup.jpg">Download</a>
					</div>
				{/if}
				<button type="button" class="btn ghost back" onclick={() => (roundId = null)}>← Back to the zone</button>
			{/if}
		</aside>

		<main class="main">
			<div class="panel stagebox">
				<div hidden={!!round}>
					<ZonePainter src={photo.src} bind:paint bind:angle bind:hasPaint />
				</div>
				{#if round}
					{#if picked && before}
						<Compare {before} after={picked.src} />
					{:else if round.pending}
						<div class="waiting" aria-live="polite">
							<img src={round.zoneSrc ?? before} alt="The painted zone" />
							<p>Placing the design… about a minute.</p>
						</div>
					{:else}
						<p class="error">Nothing came back. {round.errors[0] ?? ''}</p>
					{/if}
				{/if}
			</div>

			{#if earlier.length}
				<section class="earlier" aria-labelledby="earlier-h">
					<h2 id="earlier-h">Earlier placements</h2>
					<div class="strip">
						{#each earlier as r (r.id)}
							<button type="button" aria-current={r.id === roundId} onclick={() => ((roundId = r.id), (pickedId = null))}>
								<img src={studio.item(r.itemIds[0])?.src} alt="" />
								<span>{r.title}</span>
							</button>
						{/each}
					</div>
				</section>
			{/if}
		</main>
	</div>
{/if}

<style>
	.need {
		margin: 0 auto;
	}
	.mini {
		max-height: 200px;
		width: auto;
		border-radius: 6px;
	}
	.stagebox {
		padding: 10px;
	}
	.pick,
	.tries {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(60px, 1fr));
		gap: 5px;
	}
	.tries {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.pick button,
	.tries button {
		padding: 0;
		border: 1px solid var(--line);
		border-radius: 6px;
		overflow: hidden;
		background: #fff;
	}
	.pick button[aria-pressed='true'],
	.tries button[aria-pressed='true'] {
		border-color: var(--acc);
		box-shadow: 0 0 0 2px var(--acc);
	}
	.pick img {
		width: 100%;
		aspect-ratio: 1;
		object-fit: contain;
	}
	.tries img {
		width: 100%;
		aspect-ratio: 3 / 4;
		object-fit: cover;
	}
	.slot {
		aspect-ratio: 3 / 4;
		border: 1px dashed var(--line-2);
		border-radius: 6px;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--soft);
	}
	.warn {
		background: var(--warn-bg);
		border-left: 3px solid var(--warn-line);
		color: var(--warn);
		border-radius: 6px;
		padding: 8px 10px;
		font-size: 12px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.chips button {
		min-height: 24px;
		padding: 0 9px;
		border-radius: 999px;
		font-size: 12px;
		border: 1px solid var(--line-2);
		background: #fff;
	}
	.chips button:hover {
		border-color: var(--ink);
	}
	.chips button[aria-pressed='true'] {
		background: var(--ink);
		border-color: var(--ink);
		color: #fff;
	}
	.back {
		align-self: flex-start;
	}
	.waiting {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		background: var(--stage);
		border-radius: 8px;
		padding: 12px;
		color: #fff;
	}
	.waiting img {
		max-height: 72vh;
		width: auto;
		border-radius: 5px;
		opacity: 0.6;
	}
	.earlier {
		display: grid;
		gap: 8px;
	}
	.earlier h2 {
		font-size: 13.5px;
	}
	.strip {
		display: flex;
		gap: 8px;
		overflow-x: auto;
		padding-bottom: 4px;
	}
	.strip button {
		flex: 0 0 110px;
		padding: 0;
		border: 1px solid var(--line);
		border-radius: 6px;
		background: #fff;
		overflow: hidden;
		text-align: left;
		font-size: 11.5px;
	}
	.strip button[aria-current='true'] {
		border-color: var(--acc);
	}
	.strip img {
		width: 100%;
		aspect-ratio: 3 / 4;
		object-fit: cover;
	}
	.strip span {
		display: block;
		padding: 4px 6px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
