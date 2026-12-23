// SPDX-License-Identifier: MPL-2.0
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import * as entry from '../src/index.ts';
const {documentEditorStyles} = entry;

test('the package has no startup switch: a host mounts the editor and providers decide what appears', () => {
    assert.equal('readDocumentEditorFlags' in entry, false);
});

test('the browser entry is host-independent and the injected CSS equals the optional stylesheet', async () => {
    assert.equal(documentEditorStyles, await fs.readFile(new URL('../src/ui.css', import.meta.url), 'utf8'));
    const result = await build({entryPoints: [new URL('../src/index.ts', import.meta.url).pathname], bundle: true,
        platform: 'browser', format: 'esm', write: false, metafile: true, logLevel: 'silent', outdir: 'out'});
    // document-data's source integration re-exports a yaml-json icon; only code that reaches the bundle counts.
    const [output] = Object.values(result.metafile.outputs);
    const inputs = Object.entries(output.inputs).filter(([, input]) => input.bytesInOutput > 0).map(([input]) => input);
    assert(!inputs.some(input => /(?:turbowarp-(?:plus-editor|kamishibai-app)|scratch-(?:gui|vm|blocks)|node\/(?:host|vscode|schema)|source-documents|yaml-json)/u.test(input)), inputs.join('\n'));
    const manifest = JSON.parse(await fs.readFile(new URL('../package.json', import.meta.url), 'utf8'));
    assert.equal(manifest.main, manifest.exports['.'].default);
    assert(!Object.keys(manifest.dependencies).some(name => /kamishibai|plus-editor|scratch-(?:vm|gui)/u.test(name)));
});

test('Webpack 4 adapter preserves the host config and applies to each compilation', async () => {
    const {withDocumentEditorWebpack4} = await import('../dist/webpack4.cjs');
    const rule = {test: /\.js$/, loader: 'babel-loader', include: '/host/src'};
    const config = {module: {rules: [rule]}, resolve: {alias: {'existing$': '/host/existing.js'} as Record<string, string>}};
    const [adapted] = withDocumentEditorWebpack4([config]);
    assert.equal(adapted.resolve.alias['existing$'], config.resolve.alias['existing$']);
    assert.equal(config.module.rules[0].include, '/host/src');
    for (const name of ['turbowarp-plus-editor-document-editor$', 'turbowarp-document-source/protocol$', 'turbowarp-document-data/composition$',
        'turbowarp-document-data/document-source$', 'turbowarp-document-data/project-views$', 'turbowarp-yaml-json/yaml-blocks$']) {
        const filename = adapted.resolve.alias['@kubohiroya/' + name];
        assert((await fs.stat(filename)).isFile());
    }
    assert.equal(adapted.resolve.alias['@kubohiroya/turbowarp-document-data/composition$'],
        fileURLToPath(import.meta.resolve('@kubohiroya/turbowarp-document-data/composition')));
    assert(adapted.module.rules[0].include.length > 1);
});
