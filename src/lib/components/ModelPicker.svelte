<script>
	import { modelsFor, formatUsd } from '$lib/providers/models.js';
	import { settings, usable } from '$lib/client/settings.svelte.js';

	/** Model and resolution in one menu, each with its price per image on the chosen provider. */
	/** @type {{model: string, res: '1K'|'2K', resolutions?: ('1K'|'2K')[], id: string}} */
	let { model = $bindable(), res = $bindable(), resolutions = ['1K', '2K'], id } = $props();
	let options = $derived(
		modelsFor(settings.provider).flatMap((m) => resolutions.map((r) => ({ key: `${m.id}|${r}`, label: `${m.label} · ${r} · ${formatUsd(m.prices[settings.provider]?.[r] ?? 0)}` })))
	);
	let key = $derived(`${model}|${res}`);

	// A model the provider does not run (Seedream on Google) falls back to the default.
	$effect(() => {
		const u = usable(model);
		if (u !== model) model = u;
	});
</script>

<label class="f" for={id}>
	<span class="lab">Model</span>
	<select
		{id}
		value={key}
		onchange={(e) => {
			const [m, r] = e.currentTarget.value.split('|');
			model = m;
			res = /** @type {'1K'|'2K'} */ (r);
		}}
	>
		{#each options as o (o.key)}<option value={o.key}>{o.label}</option>{/each}
	</select>
</label>
