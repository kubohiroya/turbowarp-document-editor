// SPDX-License-Identifier: MPL-2.0
import type {DocumentEditorSessionsOptions, ExternalEditorSessionInput, LaunchProfile} from './types.ts';
import {randomBytes} from 'node:crypto';
import {constants} from 'node:fs';
import {lstat, mkdir, mkdtemp, open, realpath, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {createVSCodeProfile, launchVSCode} from './vscode.ts';
import {writeSchemaWorkspace} from './schema.ts';
import {normalizeSourceDocumentSchema} from '@kubohiroya/turbowarp-document-data/composition';

export const maxSourceBytes = 4 * 1024 * 1024;
const maximumSessions = 16;
const idPattern = /^[a-f0-9]{32}$/;

export function failure(status: number, code: string, message: string) {
    return Object.assign(new Error(message), {status, code});
}

async function readSourceOnce(filename: string) {
    const entry = await lstat(filename).catch(() => { throw failure(409, 'SOURCE_MISSING', 'The working YAML file is unavailable.'); });
    if (!entry.isFile() || entry.isSymbolicLink()) throw failure(403, 'UNSAFE_SOURCE', 'The working YAML must be a regular file.');
    let handle;
    try {
        handle = await open(filename, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
        const info = await handle.stat();
        if (!info.isFile()) throw failure(403, 'UNSAFE_SOURCE', 'The working YAML must be a regular file.');
        if (info.size > maxSourceBytes) throw failure(413, 'SOURCE_TOO_LARGE', 'The saved YAML exceeds the size limit.');
        const buffer = Buffer.alloc(maxSourceBytes + 1);
        let count = 0;
        while (count < buffer.length) {
            const result = await handle.read(buffer, count, buffer.length - count, count);
            if (!result.bytesRead) break;
            count += result.bytesRead;
        }
        if (count > maxSourceBytes) throw failure(413, 'SOURCE_TOO_LARGE', 'The saved YAML exceeds the size limit.');
        try { return new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(buffer.subarray(0, count)); }
        catch { throw failure(422, 'INVALID_ENCODING', 'Save the YAML as UTF-8.'); }
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ELOOP') throw failure(403, 'UNSAFE_SOURCE', 'The working YAML must not be a symbolic link.');
        throw error;
    } finally { await handle?.close(); }
}

async function readStableSource(filename: string) {
    let previous = await readSourceOnce(filename);
    for (let attempt = 0; attempt < 5; attempt++) {
        await pause(15);
        const current = await readSourceOnce(filename);
        if (current === previous) return current;
        previous = current;
    }
    throw failure(409, 'SOURCE_UNSTABLE', 'The YAML is still being saved. Try importing it again.');
}

/**
 * Working copies opened in an external editor, without a transport. The loopback host serves them over HTTP;
 * a desktop application can call them from its own process.
 */
export async function createDocumentEditorSessions({dataDirectory, launchEditor = launchVSCode, checkDirectory}: DocumentEditorSessionsOptions = {}) {
    if (typeof launchEditor !== 'function') throw new TypeError('launchEditor must be a function.');
    let storage: string;
    if (dataDirectory !== undefined) {
        if (typeof dataDirectory !== 'string' || !path.isAbsolute(dataDirectory)) throw new TypeError('dataDirectory must be absolute.');
        await mkdir(dataDirectory, {recursive: true, mode: 0o700});
        if (!(await lstat(dataDirectory)).isDirectory()) throw new TypeError('dataDirectory must not be a symbolic link.');
        const base = await realpath(dataDirectory);
        checkDirectory?.(base);
        storage = await mkdtemp(path.join(base, 'twpe-yaml-'));
    } else storage = await mkdtemp(path.join(tmpdir(), 'twpe-yaml-'));
    const sessionsRoot = path.join(storage, 'sessions');
    const profile = await createVSCodeProfile(storage);
    await mkdir(sessionsRoot, {mode: 0o700});
    await writeFile(path.join(storage, 'host.json'), JSON.stringify({createdAt: new Date().toISOString(), dataDirectory: storage, vscodeProfile: profile}, null, 2), {mode: 0o600, flag: 'wx'});
    const sessions = new Map<string, {filePath: string; source: string; revision: number; launchOptions: LaunchProfile}>();
    let closing = false;
    let pendingSessions = 0;

    function requireOpen(message = 'The local YAML host is closing.') {
        if (closing) throw failure(503, 'HOST_CLOSED', message);
    }
    function find(id: string) {
        requireOpen();
        if (typeof id !== 'string' || !idPattern.test(id)) throw failure(400, 'INVALID_SESSION', 'The YAML session identifier is invalid.');
        const session = sessions.get(id);
        if (!session) throw failure(404, 'SESSION_NOT_FOUND', 'The YAML session is no longer active.');
        return session;
    }
    function requireCurrent(id: string, session: object) {
        if (sessions.get(id) !== session) throw failure(404, 'SESSION_NOT_FOUND', 'The YAML session is no longer active.');
    }

    return Object.freeze({
        config: Object.freeze({available: true, editor: 'VSCode', maxSourceBytes, formats: ['yaml', 'json', 'text']}),
        dataDirectory: storage,
        profile,
        async open(input: ExternalEditorSessionInput) {
            requireOpen();
            if (sessions.size + pendingSessions >= maximumSessions) throw failure(429, 'SESSION_LIMIT', 'Close an existing YAML session first.');
            pendingSessions++;
            try {
                if (!input || Array.isArray(input) || typeof input !== 'object' || Object.keys(input).some(key => !['source', 'sourceName', 'schema', 'format'].includes(key))) {
                    throw failure(400, 'INVALID_SESSION', 'Supply source and optional sourceName, schema and format.');
                }
                const format = input.format === undefined ? 'yaml' : input.format;
                if (!['yaml', 'json', 'text'].includes(format)) throw failure(400, 'INVALID_FORMAT', 'Choose YAML, JSON or text.');
                if (typeof input.source !== 'string') throw failure(400, 'INVALID_SOURCE', 'The YAML source must be a string.');
                if (Buffer.byteLength(input.source, 'utf8') > maxSourceBytes) throw failure(413, 'SOURCE_TOO_LARGE', 'The YAML exceeds the size limit.');
                if (input.sourceName !== undefined && (typeof input.sourceName !== 'string' || input.sourceName.length > 256 || /[/\\\x00-\x1f\x7f]/u.test(input.sourceName) || ['.', '..'].includes(input.sourceName))) {
                    throw failure(400, 'INVALID_SOURCE_NAME', 'The source name must be a plain filename.');
                }
                let schema;
                if (format === 'text' && input.schema !== undefined) throw failure(400, 'INVALID_SCHEMA', 'Plain text sessions do not use a JSON Schema.');
                try { schema = input.schema === undefined ? undefined : normalizeSourceDocumentSchema(input.schema); }
                catch { throw failure(400, 'INVALID_SCHEMA', 'Supply a bounded inline JSON Schema object.'); }
                const id = randomBytes(16).toString('hex');
                const directory = path.join(sessionsRoot, id);
                const suffix = format === 'text' ? '.txt' : format === 'json' ? '.json' : '.yml';
                const suppliedName = input.sourceName || `document${suffix}`;
                let filename = suppliedName.replace(/[<>:"|?*]/gu, '_').replace(/[. ]+$/gu, '');
                if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(filename)) filename = `_${filename}`;
                if (format === 'text') {
                    if (!filename) filename = 'document.txt';
                    if (filename === '.twpe') throw failure(400, 'INVALID_SOURCE_NAME', 'This filename is reserved for session metadata.');
                    // Open workspace files as text, without treating their content as VSCode workspace settings.
                    if (/\.code-workspace$/iu.test(filename)) filename += '.txt';
                } else if (!(format === 'json' ? /\.json$/iu : /\.ya?ml$/iu).test(filename)) filename += suffix;
                if (Buffer.byteLength(filename) > 240) throw failure(400, 'INVALID_SOURCE_NAME', 'The UTF-8 source filename is too long.');
                const filePath = path.join(directory, filename);
                await mkdir(directory, {mode: 0o700});
                await writeFile(filePath, input.source, {encoding: 'utf8', mode: 0o600, flag: 'wx'});
                const metadataDirectory = path.join(directory, '.twpe');
                await mkdir(metadataDirectory, {mode: 0o700});
                await writeFile(path.join(metadataDirectory, 'session.json'), JSON.stringify({id, sourceName: input.sourceName || filename, format, createdAt: new Date().toISOString(), vscodeProfile: profile.directory}), {mode: 0o600, flag: 'wx'});
                const schemaWorkspace = format === 'text' ? null : await writeSchemaWorkspace(directory, schema, {format, filename});
                const launchOptions = {...profile, format, ...(schemaWorkspace || {})};
                const session = {filePath, source: input.source, revision: 1, launchOptions};
                try { await launchEditor(filePath, launchOptions); }
                catch {
                    throw failure(503, 'EDITOR_LAUNCH_FAILED', 'VSCode could not be started. Your working YAML file was retained.');
                }
                requireOpen('The local YAML host is closing. Your working YAML file was retained.');
                sessions.set(id, session);
                return {id, revision: session.revision, opened: true, format, ...(schemaWorkspace ? {schemaId: schemaWorkspace.schemaId} : {})};
            } finally { pendingSessions--; }
        },
        async reopen(id: string) {
            const session = find(id);
            await readStableSource(session.filePath);
            requireCurrent(id, session);
            try { await launchEditor(session.filePath, session.launchOptions); }
            catch { throw failure(503, 'EDITOR_LAUNCH_FAILED', 'VSCode could not be started. Your working file was retained.'); }
            requireOpen('The local YAML host is closing. Your working file was retained.');
            requireCurrent(id, session);
            return {id, revision: session.revision, opened: true};
        },
        async read(id: string) {
            const session = find(id);
            const source = await readStableSource(session.filePath);
            requireCurrent(id, session);
            if (source !== session.source) { session.source = source; session.revision++; }
            return {id, source, revision: session.revision};
        },
        async close(id: string) {
            find(id);
            sessions.delete(id);
            return {id, closed: true, retained: true};
        },
        /** Working files stay on disk, so an unsaved import is never lost. */
        dispose() {
            closing = true;
            sessions.clear();
        }
    });
}
