// Everything the studio makes is kept in this browser's IndexedDB: images as data URLs, rounds as records.

const NAME = 'tattoo-studio';
const STORES = ['items', 'rounds'];

/** @type {Promise<IDBDatabase>|null} */
let opening = null;

function open() {
	opening ??= new Promise((resolve, reject) => {
		const req = indexedDB.open(NAME, 1);
		req.onupgradeneeded = () => {
			for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, { keyPath: 'id' });
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
	return opening;
}

/** @param {'items'|'rounds'} store @param {'readonly'|'readwrite'} mode @param {(s: IDBObjectStore) => IDBRequest} fn */
async function run(store, mode, fn) {
	const db = await open();
	return new Promise((resolve, reject) => {
		const req = fn(db.transaction(store, mode).objectStore(store));
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

/** @param {'items'|'rounds'} store */
export const all = (store) => run(store, 'readonly', (s) => s.getAll());
/** Plain values only: pass $state.snapshot(x) for Svelte state. @param {'items'|'rounds'} store @param {any} value */
export const put = (store, value) => run(store, 'readwrite', (s) => s.put(value));
/** @param {'items'|'rounds'} store @param {string} id */
export const remove = (store, id) => run(store, 'readwrite', (s) => s.delete(id));
