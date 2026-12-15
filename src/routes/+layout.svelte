<script>
	import '../app.css';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { studio } from '$lib/client/studio.svelte.js';
	import { formatUsd, PROVIDERS } from '$lib/providers/models.js';
	import { settings, key } from '$lib/client/settings.svelte.js';
	import Settings from '$lib/components/Settings.svelte';

	let { children } = $props();

	/** Anything no handler caught: shown, never swallowed. */
	let problems = $state(/** @type {{id: number, text: string}[]} */ ([]));
	let nextProblem = 0;
	/** @param {unknown} e */
	const say = (e) => {
		const text = e instanceof Error ? e.message : String(e ?? 'unknown error');
		problems = [...problems.slice(-2), { id: nextProblem++, text }];
	};

	onMount(() => {
		studio.load().catch(say);
		/** @param {PromiseRejectionEvent} e */
		const rejected = (e) => say(e.reason);
		/** @param {ErrorEvent} e */
		const thrown = (e) => say(e.error ?? e.message);
		addEventListener('unhandledrejection', rejected);
		addEventListener('error', thrown);
		return () => {
			removeEventListener('unhandledrejection', rejected);
			removeEventListener('error', thrown);
		};
	});

	const steps = [
		{ href: '/', label: 'Design', n: 1 },
		{ href: '/body', label: 'Body', n: 2 },
		{ href: '/place', label: 'Place', n: 3 }
	];
</script>

<svelte:head>
	<title>Tattoo mockup</title>
	<meta name="description" content="Design tattoo flash, pick the skin, paint the spot, and see the tattoo placed by Nano Banana 3." />
</svelte:head>

<header class="top">
	<a class="mark" href="/">tattoo mockup</a>
	<nav aria-label="Steps">
		{#each steps as s (s.href)}
			<a href={s.href} aria-current={page.url.pathname === s.href ? 'page' : undefined}><span>{s.n}</span>{s.label}</a>
		{/each}
	</nav>
	<div class="meta">
		{#if studio.fake}
			<span class="fake">Fake Kie: nothing is spent</span>
		{:else}
			<span>{PROVIDERS.find((p) => p.id === settings.provider)?.label} · {formatUsd(studio.spent)} this session{studio.account?.credits != null ? ` · ${Math.round(studio.account.credits).toLocaleString()} credits left` : ''}</span>
		{/if}
		<a href="/#library">Library · {studio.library.length}</a>
		{#if !studio.fake && !key()}
			<button type="button" class="btn keybtn" onclick={() => (studio.askKey = true)}>Add your API key</button>
		{:else}
			<button type="button" class="btn" onclick={() => (studio.askKey = true)}>Settings{studio.account && !studio.account.ok && !studio.fake ? ' · key refused' : ''}</button>
		{/if}
	</div>
</header>

{@render children()}

<Settings bind:open={studio.askKey} />

{#if problems.length}
	<div class="problems" role="alert">
		{#each problems as p (p.id)}
			<p>
				<span><strong>Something went wrong:</strong> {p.text}</span>
				<button type="button" aria-label="Dismiss" onclick={() => (problems = problems.filter((x) => x.id !== p.id))}>×</button>
			</p>
		{/each}
	</div>
{/if}

<style>
	.problems {
		position: fixed;
		left: 50%;
		bottom: 18px;
		transform: translateX(-50%);
		z-index: 50;
		display: flex;
		flex-direction: column;
		gap: 6px;
		width: min(640px, calc(100vw - 32px));
	}
	.problems p {
		margin: 0;
		display: flex;
		align-items: flex-start;
		gap: 10px;
		padding: 9px 12px;
		font-size: 12.5px;
		background: #fff;
		color: #a1121a;
		border: 1px solid #f1c4c4;
		border-radius: var(--r);
		box-shadow: 0 8px 30px rgba(0, 0, 0, 0.15);
	}
	.problems span {
		flex: 1;
	}
	.problems button {
		border: 0;
		background: none;
		font-size: 16px;
		line-height: 1;
		color: var(--soft);
		cursor: pointer;
	}
	.top {
		position: sticky;
		top: 0;
		z-index: 5;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 22px;
		min-height: var(--top);
		padding: 0 16px;
		background: #fff;
		border-bottom: 1px solid var(--line);
	}
	.mark {
		font-family: var(--display);
		font-weight: 700;
		font-size: 16px;
		color: var(--ink);
		text-decoration: none;
	}
	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	nav a {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 30px;
		padding: 0 13px;
		border-radius: 999px;
		color: var(--ink);
		text-decoration: none;
		font-weight: 500;
	}
	nav a span {
		font-size: 11px;
		color: var(--soft);
	}
	nav a[aria-current='page'] {
		background: var(--ink);
		color: #fff;
		font-weight: 600;
	}
	nav a[aria-current='page'] span {
		color: #c9c6c1;
	}
	.meta {
		margin-left: auto;
		display: flex;
		flex-wrap: wrap;
		gap: 6px 16px;
		align-items: center;
		font-size: 12px;
		color: var(--soft);
	}
	.meta a {
		font-weight: 600;
	}
	.keybtn {
		background: var(--acc);
		border-color: var(--acc);
		color: #fff;
	}
	.keybtn:hover:not(:disabled) {
		background: var(--acc-dark);
		color: #fff;
	}
	.fake {
		background: var(--warn-bg);
		color: var(--warn);
		padding: 2px 9px;
		border-radius: 999px;
		font-weight: 600;
	}
</style>
