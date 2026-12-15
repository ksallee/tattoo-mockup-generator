// Canvas helpers for the browser: read files, shrink uploads, and paint the zone onto the photo.
import { paintZone } from '$lib/placement/mask.js';
import { maskFromAlpha, maskArea } from '$lib/placement/zone.js';
import { PAINT } from '$lib/prompts/place.js';

/** @param {File} file @returns {Promise<string>} */
export function fileToDataUrl(file) {
	return new Promise((resolve, reject) => {
		const r = new FileReader();
		r.onload = () => resolve(/** @type {string} */ (r.result));
		r.onerror = () => reject(r.error);
		r.readAsDataURL(file);
	});
}

/** @param {string} src @returns {Promise<HTMLImageElement>} */
export function loadImage(src) {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error('could not read the image'));
		img.src = src;
	});
}

/** @param {number} w @param {number} h @param {number} max */
function fit(w, h, max) {
	const k = Math.min(1, max / Math.max(w, h));
	return { w: Math.round(w * k), h: Math.round(h * k) };
}

/** A copy no larger than `max` px on its long side, as JPEG on white. @param {string} src @param {number} [max] */
export async function shrink(src, max = 2400) {
	const img = await loadImage(src);
	const { w, h } = fit(img.naturalWidth, img.naturalHeight, max);
	const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
	const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
	g.fillStyle = '#fff';
	g.fillRect(0, 0, w, h);
	g.drawImage(img, 0, 0, w, h);
	return c.toDataURL('image/jpeg', 0.92);
}

/**
 * The photo with the zone painted on it, as the model is sent it: translucent magenta with a solid outline.
 * @param {string} photoSrc
 * @param {HTMLCanvasElement} paint the user's paint layer, any size, same aspect as the photo
 * @returns {Promise<{src:string, area:number}>} area is the share of the photo inside the zone
 */
export async function paintedPhoto(photoSrc, paint) {
	const img = await loadImage(photoSrc);
	const { w, h } = fit(img.naturalWidth, img.naturalHeight, 2400);
	const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
	const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true }));
	g.drawImage(paint, 0, 0, w, h);
	const mask = maskFromAlpha(g.getImageData(0, 0, w, h).data, w, h);
	g.clearRect(0, 0, w, h);
	g.drawImage(img, 0, 0, w, h);
	const out = paintZone(g.getImageData(0, 0, w, h), mask, PAINT);
	g.putImageData(new ImageData(out.data, w, h), 0, 0);
	return { src: c.toDataURL('image/jpeg', 0.95), area: maskArea(mask) };
}

/** The designs on a sheet, as boxes in the image's own pixels. @param {string} src */
export async function detectDesigns(src) {
	const { findDesigns } = await import('$lib/placement/sheet.js');
	const img = await loadImage(src);
	const { w, h } = fit(img.naturalWidth, img.naturalHeight, 600);
	const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
	const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true }));
	g.drawImage(img, 0, 0, w, h);
	const k = img.naturalWidth / w;
	return {
		width: img.naturalWidth,
		height: img.naturalHeight,
		boxes: findDesigns(g.getImageData(0, 0, w, h).data, w, h).map((b) => ({ x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k }))
	};
}

/** One part of an image, at full resolution, as PNG. @param {string} src @param {{x:number,y:number,w:number,h:number}} box in the image's pixels */
export async function cropImage(src, box) {
	const img = await loadImage(src);
	const w = Math.max(1, Math.round(box.w));
	const h = Math.max(1, Math.round(box.h));
	const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
	const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
	g.drawImage(img, Math.round(box.x), Math.round(box.y), w, h, 0, 0, w, h);
	return c.toDataURL('image/png');
}
