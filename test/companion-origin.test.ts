// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { canReachCompanion } from '../src/companion-origin.ts';

test('the companion is only asked for on a loopback HTTP origin', () => {
    for (const href of ['http://127.0.0.1:4173/editor.html', 'http://localhost:8601/', 'http://[::1]:9000/editor.html'])
        assert.equal(canReachCompanion(new URL(href)), true, href);
    for (const href of ['https://kubohiroya.github.io/turbowarp-plus-editor/editor.html', 'https://127.0.0.1/editor.html',
        'http://example.com/editor.html', 'http://127.0.0.1.example.com/', 'file:///tmp/editor.html'])
        assert.equal(canReachCompanion(new URL(href)), false, href);
});
