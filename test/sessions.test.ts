// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createDocumentEditorSessions} from '../node/sessions.ts';
import {createExternalEditorFetch} from '../src/external-editor.ts';

test('an application opens, reads and closes a working copy without the HTTP host', async t => {
    const dataDirectory = await mkdtemp(path.join(tmpdir(), 'twpe-sessions-'));
    const launches: string[] = [];
    let fail = false;
    const sessions = await createDocumentEditorSessions({dataDirectory, launchEditor: async file => {
        if (fail) throw new Error('private launcher detail');
        launches.push(file);
    }});
    t.after(async () => {
        await rm(dataDirectory, {recursive: true, force: true});
        if (sessions.profile.separated) await rm(sessions.profile.directory, {recursive: true, force: true});
    });
    const opened = await sessions.open({source: 'title: 最初\n', sourceName: 'story.k4.yml'});
    assert.equal(await readFile(launches[0], 'utf8'), 'title: 最初\n');
    await writeFile(launches[0], 'title: 保存後\n');
    assert.deepEqual(await sessions.read(opened.id), {id: opened.id, source: 'title: 保存後\n', revision: 2});
    await sessions.reopen(opened.id);
    assert.deepEqual(launches, [launches[0], launches[0]]);
    fail = true;
    await assert.rejects(sessions.reopen(opened.id), {code: 'EDITOR_LAUNCH_FAILED'});
    await sessions.close(opened.id);
    await assert.rejects(sessions.read(opened.id), {code: 'SESSION_NOT_FOUND'});
    await assert.rejects(sessions.read('../escape'), {code: 'INVALID_SESSION'});
    await assert.rejects(sessions.open({source: 'a: 1', sourceName: '../escape.yml'}), {code: 'INVALID_SOURCE_NAME'});
    sessions.dispose();
    await assert.rejects(sessions.open({source: 'a: 1'}), {code: 'HOST_CLOSED'});
    assert.equal(await readFile(launches[0], 'utf8'), 'title: 保存後\n');
});

test('the port adapter answers the companion routes and reports a failure with its message', async () => {
    const calls: unknown[] = [];
    const request = createExternalEditorFetch({
        config: async () => ({available: true}),
        open: async input => { calls.push(input); return {id: 'a', revision: 1}; },
        reopen: async () => { throw new Error('VSCode could not be started.'); },
        read: async id => ({id, source: 'x: 1', revision: 2}),
        close: async id => { calls.push(id); }
    });
    assert.deepEqual(await (await request('/__twpe_yaml/config')).json(), {token: '', available: true});
    assert.equal((await request('/__twpe_yaml/sessions', {method: 'POST', body: '{"source":"x: 0"}'})).status, 201);
    assert.equal((await (await request('/__twpe_yaml/sessions/a')).json()).source, 'x: 1');
    const failed = await request('/__twpe_yaml/sessions/a', {method: 'POST'});
    assert.equal(failed.ok, false);
    assert.equal((await failed.json()).error, 'VSCode could not be started.');
    await request('/__twpe_yaml/sessions/a', {method: 'DELETE'});
    assert.deepEqual(calls, [{source: 'x: 0'}, 'a']);
    assert.equal((await request('/other')).status, 404);
});
