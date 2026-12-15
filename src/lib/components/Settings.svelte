<script>
	import { untrack } from 'svelte';
	import { settings, key } from '$lib/client/settings.svelte.js';
	import { studio } from '$lib/client/studio.svelte.js';
	import { PROVIDERS, formatUsd } from '$lib/providers/models.js';
	import Seg from './Seg.svelte';

	/** The user's own key: pick Kie or Google, paste the key, check it. Opened from the top bar, or by a generation that needs one. */
	/** @type {{open: boolean}} */
	let { open = $bindable(false) } = $props();

	/** @type {HTMLDialogElement} */ let dialog;
	let shown = $state(false);
	let checking = $state(false);
	let provider = $derived(PROVIDERS.find((p) => p.id === settings.provider) ?? PROVIDERS[0]);

	$effect(() => {
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});

	// Switching provider: the status shown was for the other key; check this one if there is one.
	$effect(() => {
		settings.provider;
		untrack(() => {
			if (studio.fake) return;
			studio.account = null;
			if (key()) check();
		});
	});

	async function check() {
		checking = true;
		await studio.refreshAccount();
		checking = false;
	}
</script>

<dialog bind:this={dialog} class="panel settings" onclose={() => (open = false)} aria-labelledby="settings-h">
	<form
		method="dialog"
		class="body"
		onsubmit={(e) => {
			e.preventDefault();
			open = false;
		}}
	>
		<h2 id="settings-h">Your API key</h2>
		<p class="hint">The app runs on your own key, so you pay the provider directly for what you generate.</p>

		<div class="f">
			<span class="lab">Provider</span>
			<Seg options={PROVIDERS.map((p) => ({ value: p.id, label: p.label }))} bind:value={settings.provider} label="Provider" />
			<p class="hint">{provider.about}</p>
		</div>

		<div class="f">
			<label class="lab" for="api-key">{provider.label} key</label>
			<div class="keyrow">
				<input
					id="api-key"
					class="input"
					type={shown ? 'text' : 'password'}
					autocomplete="off"
					spellcheck="false"
					placeholder={provider.placeholder}
					bind:value={settings.keys[settings.provider]}
					oninput={() => (studio.account = null)}
				/>
				<button type="button" class="btn" onclick={() => (shown = !shown)}>{shown ? 'Hide' : 'Show'}</button>
				<a class="btn" href={provider.keyUrl} target="_blank" rel="noopener noreferrer">Get a key ↗</a>
			</div>
			<p class="hint">Kept in this browser only. Each request carries it to our server, which passes it to {provider.label} and keeps nothing.</p>
		</div>

		<div class="row status">
			<button type="button" class="btn" disabled={!key() || checking} onclick={check}>{checking ? 'Checking…' : 'Check key'}</button>
			<span aria-live="polite">
				{#if studio.fake}
					<span class="ok">Fake mode: nothing is sent or spent.</span>
				{:else if !key()}
					<span class="hint">No key yet.</span>
				{:else if studio.account?.ok}
					<span class="ok">Works{studio.account.credits !== null ? ` · ${Math.round(studio.account.credits).toLocaleString()} credits (${formatUsd(studio.account.credits * 0.005)})` : ''}</span>
				{:else if studio.account?.error}
					<span class="bad">Refused: {studio.account.error}</span>
				{/if}
			</span>
		</div>

		<div class="row end">
			{#if key()}<button type="button" class="btn ghost" onclick={() => ((settings.keys[settings.provider] = ''), (studio.account = null))}>Remove this key</button>{/if}
			<button type="submit" class="btn dark">Done</button>
		</div>
	</form>
</dialog>

<style>
	.settings {
		width: min(560px, calc(100vw - 32px));
		padding: 0;
		border: 1px solid var(--line);
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.25);
	}
	.settings::backdrop {
		background: rgba(21, 21, 21, 0.45);
	}
	.body {
		padding: 18px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	h2 {
		font-family: var(--display);
		font-size: 18px;
	}
	.keyrow {
		display: flex;
		gap: 6px;
	}
	.keyrow .input {
		flex: 1;
		font-family: var(--mono);
		font-size: 12px;
	}
	.status {
		align-items: center;
		font-size: 12.5px;
	}
	.ok {
		color: #1d6b35;
		font-weight: 600;
	}
	.bad {
		color: #a1121a;
	}
	.end {
		justify-content: flex-end;
	}
</style>
