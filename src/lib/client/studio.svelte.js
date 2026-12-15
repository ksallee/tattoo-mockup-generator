// The studio's shared state: every design, photo and placement made in this browser, grouped in rounds.
import { all, put } from './db.js';
import { runTask, pollTask, checkAccount } from './tasks.js';
import { settings, key } from './settings.svelte.js';
import { resumable } from './resume.js';
import { costUsd } from '$lib/providers/models.js';

/**
 * @typedef {'design'|'photo'|'placement'} Kind
 * @typedef {{id:string, kind:Kind, src:string, starred:boolean, roundId:string|null, createdAt:number, label?:string}} Item
 * @typedef {{id:string, kind:Kind, title:string, meta:string, model:string, res:'1K'|'2K', count:number,
 *   itemIds:string[], pending:number, errors:string[], createdAt:number, provider?:'kie'|'google', tasks?:string[],
 *   designId?:string, photoId?:string, zoneSrc?:string, perSheet?:number}} Round
 * `tasks`: the Kie task ids still running, saved so a reload can pick them up again.
 */

const SELECTION = 'tattoo-studio.selection';
const newId = () => crypto.randomUUID();
/** @param {number} ms */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

class Studio {
	/** @type {Item[]} */ items = $state([]);
	/** @type {Round[]} */ rounds = $state([]);
	loaded = $state(false);
	/** USD charged for what finished in this session. */
	spent = $state(0);
	/** What the server said about the key: works or not, Kie credits left, fake mode. */
	account = $state(/** @type {{ok:boolean, fake:boolean, credits:number|null, error?:string}|null} */ (null));
	fake = $derived(!!this.account?.fake);
	/** Opens Settings: set when a generation needs a key the user has not given yet. */
	askKey = $state(false);
	/** @type {string|null} */ designId = $state(null);
	/** @type {string|null} */ photoId = $state(null);

	library = $derived(this.items.filter((i) => i.kind === 'design' && i.starred));

	async load() {
		if (this.loaded) return;
		const [items, rounds] = /** @type {[Item[], Round[]]} */ (await Promise.all([all('items'), all('rounds')]));
		this.items = items.sort((a, b) => b.createdAt - a.createdAt);
		this.rounds = rounds.sort((a, b) => b.createdAt - a.createdAt);
		// A round still waiting when the page closed: poll its Kie tasks again; the rest never got an id and is lost.
		for (const r of this.rounds.filter((r) => r.pending > 0)) {
			const { resume, lost } = resumable(r);
			r.errors.push(...Array(lost).fill('stopped when the page closed before the job got an id'));
			r.pending = resume.length;
			r.tasks = resume;
			put('rounds', $state.snapshot(r));
			for (const id of resume) this.#settle(r, pollTask(id), { id });
		}
		try {
			const s = JSON.parse(localStorage.getItem(SELECTION) || '{}');
			this.designId = s.designId ?? null;
			this.photoId = s.photoId ?? null;
		} catch {
			/* no saved selection */
		}
		this.loaded = true;
		this.refreshAccount();
	}

	async refreshAccount() {
		this.account = await checkAccount();
	}

	/** @param {string|null|undefined} id */
	item(id) {
		return id ? this.items.find((i) => i.id === id) : undefined;
	}

	/** @param {Kind} kind */
	roundsOf(kind) {
		return this.rounds.filter((r) => r.kind === kind);
	}

	/** @param {Kind} kind */
	itemsOf(kind) {
		return this.items.filter((i) => i.kind === kind);
	}

	/** An image the user brought: their art (starred, so it can be placed) or a client photo. @param {Kind} kind @param {string} src @param {string} [label] */
	async addUpload(kind, src, label) {
		/** @type {Item} */
		const it = { id: newId(), kind, src, starred: kind === 'design', roundId: null, createdAt: Date.now(), label };
		this.items.unshift(it);
		await put('items', it);
		return it;
	}

	/** @param {string} id */
	async toggleStar(id) {
		const it = this.item(id);
		if (!it) return;
		it.starred = !it.starred;
		await put('items', $state.snapshot(it));
	}

	/** @param {'design'|'photo'} kind @param {string} id */
	select(kind, id) {
		if (kind === 'design') this.designId = id;
		else this.photoId = id;
		try {
			localStorage.setItem(SELECTION, JSON.stringify({ designId: this.designId, photoId: this.photoId }));
		} catch {
			/* private mode */
		}
	}

	/**
	 * See one generation of a round to its end: its image joins the round, or its reason joins the errors.
	 * @param {Round} round @param {Promise<string>} job @param {{id: string|null}} task the Kie task, once known
	 */
	async #settle(round, job, task) {
		try {
			const src = await job;
			/** @type {Item} */
			const it = { id: newId(), kind: round.kind, src, starred: false, roundId: round.id, createdAt: Date.now() };
			this.items.unshift(it);
			round.itemIds.push(it.id);
			this.spent += costUsd(round.model, round.res, 1, round.provider ?? 'kie'); // charged only for what succeeds
			await put('items', it);
		} catch (e) {
			round.errors.push(e instanceof Error ? e.message : String(e));
		} finally {
			round.pending--;
			if (task.id) round.tasks = (round.tasks ?? []).filter((t) => t !== task.id);
			await put('rounds', $state.snapshot(round));
		}
	}

	/**
	 * Run `count` generations as one round; results land in it as they finish.
	 * @param {{kind:Kind, title:string, meta:string, model:string, res:'1K'|'2K', count:number, prompt:string,
	 *   images?:string[], aspect?:string, extra?:Partial<Round>}} job
	 */
	async run({ kind, title, meta, model, res, count, prompt, images = [], aspect, extra = {} }) {
		if (!this.fake && !key()) {
			this.askKey = true;
			return null;
		}
		/** @type {Round} */
		const fresh = { id: newId(), kind, title, meta, model, res, count, itemIds: [], pending: count, errors: [], createdAt: Date.now(), provider: settings.provider, tasks: [], ...extra };
		this.rounds.unshift(fresh);
		const round = this.rounds[0];
		await put('rounds', $state.snapshot(round));
		await Promise.all(
			Array.from({ length: count }, async (_, i) => {
				await wait(i * 500); // Kie dislikes a burst
				/** @type {{id: string|null}} */
				const task = { id: null };
				const job = runTask({ model, res, prompt, images, aspect }, async (id) => {
					task.id = id;
					round.tasks = [...(round.tasks ?? []), id];
					await put('rounds', $state.snapshot(round));
				});
				await this.#settle(round, job, task);
			})
		);
		this.refreshAccount();
		return round;
	}
}

export const studio = new Studio();
