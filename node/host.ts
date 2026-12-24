// SPDX-License-Identifier: MPL-2.0
import type {AddressInfo} from 'node:net';
import type {IncomingMessage, ServerResponse} from 'node:http';
import type {DocumentEditorHostOptions} from './types.ts';
import {createServer} from 'node:http';
import {randomBytes, timingSafeEqual} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {realpath, stat} from 'node:fs/promises';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';
import {createDocumentEditorSessions, failure, maxSourceBytes} from './sessions.ts';

export {maxSourceBytes};
export const apiPrefix = '/__twpe_yaml';
const maximumBodyBytes = maxSourceBytes * 6 + 2048;
const loopbackAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const mimeTypes: Record<string, string> = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8', '.map': 'application/json',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
    '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2',
    '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav'
};

function within(root: string, filename: string) {
    const relative = path.relative(root, filename);
    return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function json(response: ServerResponse, status: number, value: unknown) {
    response.writeHead(status, {'content-type': 'application/json; charset=utf-8'});
    response.end(JSON.stringify(value));
}

async function readJSON(request: IncomingMessage) {
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')) {
        throw failure(415, 'JSON_REQUIRED', 'Use an application/json request.');
    }
    const chunks = [];
    let bytes = 0;
    for await (const chunk of request) {
        bytes += chunk.length;
        if (bytes > maximumBodyBytes) throw failure(413, 'SOURCE_TOO_LARGE', 'The YAML request is too large.');
        chunks.push(chunk);
    }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
    catch { throw failure(400, 'INVALID_JSON', 'The request is not valid JSON.'); }
}

export async function startDocumentEditorHost({siteDirectory, dataDirectory, launchEditor, port = 0, publicPath = '/', editorPath = '/editor.html'}: DocumentEditorHostOptions) {
    const normalizedPath = (value: unknown): value is string => typeof value === 'string' && value.startsWith('/') &&
        !value.startsWith('//') && !/[?#%\\\u0000-\u001f\u007f]/u.test(value) && path.posix.normalize(value) === value;
    if (!normalizedPath(publicPath) || !publicPath.endsWith('/') || !normalizedPath(editorPath) ||
        !editorPath.startsWith(publicPath) || editorPath === publicPath || editorPath.endsWith('/')) {
        throw new TypeError('A normalized host public path and Editor path are required.');
    }
    if (typeof siteDirectory !== 'string' || !path.isAbsolute(siteDirectory)) {
        throw new TypeError('siteDirectory must be an absolute Editor build directory.');
    }
    if (!Number.isSafeInteger(port) || port < 0 || port > 65535) throw new TypeError('Invalid local server port.');
    const siteRoot = await realpath(siteDirectory);
    if (!(await stat(siteRoot)).isDirectory()) throw new TypeError('siteDirectory must be a directory.');
    const editorFile = await realpath(path.join(siteRoot, editorPath.slice(publicPath.length)));
    if (!within(siteRoot, editorFile) || !(await stat(editorFile)).isFile()) throw new TypeError('An Editor build with editor.html is required.');
    const sessions = await createDocumentEditorSessions({dataDirectory, launchEditor, checkDirectory(base) {
        if (within(siteRoot, base)) throw new TypeError('Working YAML files must be outside the Editor site.');
    }});
    const token = randomBytes(32).toString('base64url');
    let apiOrigin: string;
    let closing = false;
    let closePromise: Promise<void> | undefined;
    const server = createServer((request, response) => {
        void handle(request, response).catch(error => {
            if (response.headersSent) { response.destroy(); return; }
            json(response, error.status || 500, {error: error.status ? error.message : 'The local YAML operation failed.', code: error.code || 'YAML_HOST_ERROR'});
        });
    });
    server.requestTimeout = 15_000;
    server.headersTimeout = 10_000;

    function authorizeRequest(request: IncomingMessage) {
        if (!loopbackAddresses.has(request.socket.remoteAddress || '') || request.headers.host !== new URL(apiOrigin).host) {
            throw failure(403, 'INVALID_HOST', 'Only this loopback Editor host is accepted.');
        }
        if (request.headers.origin !== undefined && request.headers.origin !== apiOrigin) {
            throw failure(403, 'INVALID_ORIGIN', 'Use the local Editor from the same origin.');
        }
        const fetchSite = request.headers['sec-fetch-site'];
        if (fetchSite !== undefined && !['same-origin', 'none'].includes(String(fetchSite))) {
            throw failure(403, 'INVALID_ORIGIN', 'Cross-origin requests are not accepted.');
        }
    }

    function authorizeToken(request: IncomingMessage) {
        const received = request.headers['x-twpe-yaml-token'];
        if (typeof received !== 'string' || Buffer.byteLength(received) !== Buffer.byteLength(token) || !timingSafeEqual(Buffer.from(received), Buffer.from(token))) {
            throw failure(401, 'INVALID_TOKEN', 'The local YAML session token is missing or invalid.');
        }
        if (['POST', 'DELETE'].includes(request.method || '') && request.headers.origin !== apiOrigin) {
            throw failure(403, 'INVALID_ORIGIN', 'A same-origin request is required.');
        }
    }

    async function handleAPI(request: IncomingMessage, response: ServerResponse, pathname: string) {
        if (closing) throw failure(503, 'HOST_CLOSED', 'The local YAML host is closing.');
        if (pathname === `${apiPrefix}/config`) {
            if (request.method !== 'GET') throw failure(405, 'METHOD_NOT_ALLOWED', 'Use GET for configuration.');
            json(response, 200, {...sessions.config, token});
            return;
        }
        authorizeToken(request);
        if (pathname === `${apiPrefix}/sessions` && request.method === 'POST') {
            const created = await sessions.open(await readJSON(request));
            json(response, 201, created);
            return;
        }
        const id = pathname.startsWith(`${apiPrefix}/sessions/`) ? pathname.slice(`${apiPrefix}/sessions/`.length) : null;
        if (id === null) throw failure(404, 'NOT_FOUND', 'This YAML API endpoint does not exist.');
        if (request.method === 'POST') json(response, 200, await sessions.reopen(id));
        else if (request.method === 'DELETE') json(response, 200, await sessions.close(id));
        else if (request.method === 'GET') json(response, 200, await sessions.read(id));
        else throw failure(405, 'METHOD_NOT_ALLOWED', 'Use GET, POST or DELETE for a YAML session.');
    }

    async function handle(request: IncomingMessage, response: ServerResponse) {
        response.setHeader('cache-control', 'no-store');
        response.setHeader('x-content-type-options', 'nosniff');
        response.setHeader('referrer-policy', 'no-referrer');
        response.setHeader('cross-origin-resource-policy', 'same-origin');
        authorizeRequest(request);
        let pathname;
        try { pathname = decodeURIComponent((request.url || '/').split('?')[0]); }
        catch { throw failure(400, 'INVALID_PATH', 'The request path is invalid.'); }
        if (pathname.includes('\\') || pathname.includes('\0') || pathname.split('/').some(segment => segment === '..')) {
            throw failure(403, 'INVALID_PATH', 'Parent paths are not served.');
        }
        if (pathname === apiPrefix || pathname.startsWith(`${apiPrefix}/`)) return handleAPI(request, response, pathname);
        if (!['GET', 'HEAD'].includes(request.method || '')) throw failure(405, 'METHOD_NOT_ALLOWED', 'Use GET or HEAD for Editor files.');
        if (pathname === '/' || pathname === publicPath.slice(0, -1)) {
            response.writeHead(302, {location: editorPath});
            response.end();
            return;
        }
        const prefix = publicPath;
        if (!pathname.startsWith(prefix)) throw failure(404, 'NOT_FOUND', 'This local file is not available.');
        const relative = pathname.slice(prefix.length) || 'index.html';
        const candidate = path.resolve(siteRoot, relative);
        if (!within(siteRoot, candidate)) throw failure(403, 'INVALID_PATH', 'The file is outside the Editor site.');
        const filename = await realpath(candidate).catch(() => { throw failure(404, 'NOT_FOUND', 'This Editor file does not exist.'); });
        if (!within(siteRoot, filename)) throw failure(403, 'INVALID_PATH', 'Files outside the Editor site are not served.');
        const entry = await stat(filename);
        if (!entry.isFile()) throw failure(404, 'NOT_FOUND', 'This Editor file does not exist.');
        response.writeHead(200, {'content-type': mimeTypes[path.extname(filename).toLowerCase()] || 'application/octet-stream', 'content-length': entry.size});
        if (request.method === 'HEAD') { response.end(); return; }
        await pipeline(createReadStream(filename), response);
    }

    await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', resolve);
    });
    apiOrigin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    return Object.freeze({
        url: `${apiOrigin}${editorPath}`,
        apiOrigin, dataDirectory: sessions.dataDirectory,
        profileDirectory: sessions.profile.directory,
        userDataDirectory: sessions.profile.userDataDirectory,
        extensionsDirectory: sessions.profile.extensionsDirectory,
        profileSeparated: sessions.profile.separated,
        close() {
            if (closePromise) return closePromise;
            closing = true;
            sessions.dispose();
            closePromise = new Promise<void>((resolve, reject) => {
                server.close(error => error ? reject(error) : resolve());
                server.closeIdleConnections?.();
            });
            return closePromise;
        }
    });
}

export {startDocumentEditorHost as startYamlEditorHost};
