// Kie.ai's answers and upload body. Pure. Kie answers HTTP 200 even when it refuses: the code in the body counts.
// Endpoints, all open to browsers (CORS checked 15 Dec 2026): api.kie.ai for tasks and credits, kieai.redpandaai.co for uploads.

export const KIE_API = 'https://api.kie.ai/api/v1';
export const KIE_UPLOAD = 'https://kieai.redpandaai.co/api/file-base64-upload';

/** The data of a Kie answer, or its refusal as an error. @param {any} body */
export function kieData(body) {
	if (!body || typeof body.code !== 'number') throw new Error('Kie sent no answer');
	if (body.code === 401) throw new Error('Kie refused this key');
	if (body.code !== 200) throw new Error(`Kie: ${body.msg || body.message || 'error'} (${body.code})`);
	return body.data;
}

/** The base64 upload body for one image; Kie gives back a URL a task can read. @param {string} dataUrl @param {string} id */
export function uploadBody(dataUrl, id) {
	const type = /^data:image\/([\w.+-]+)[;,]/.exec(dataUrl)?.[1] ?? 'png';
	const ext = type === 'jpeg' ? 'jpg' : type;
	return { base64Data: dataUrl, uploadPath: 'tattoo-mockup', fileName: `${id}.${ext}` };
}
