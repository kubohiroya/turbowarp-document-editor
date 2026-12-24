// SPDX-License-Identifier: MPL-2.0
import type {DocumentEditorOptions} from './types.ts';
export type {DocumentEditorOptions, DocumentAdapter, DocumentRegistry, DocumentReference, DocumentPanelRequest} from './types.ts';
export type {ExternalEditorPort} from './types.ts';
export {createExternalEditorFetch} from './external-editor.ts';
export type {SearchableYamlDocument, YamlPreviewRange} from './types.ts';
import {mountYamlEditor} from './client.ts';
import {documentEditorStyles} from './styles.ts';
export {documentEditorStyles};
export {registerDocumentSourceRootHatShape} from '@kubohiroya/turbowarp-document-data/document-source';

export function mountDocumentEditor(options: DocumentEditorOptions) {
    const doc = options.document || globalThis.document;
    if (options.injectStyles !== false && !doc.getElementById('turbowarp-document-editor-style')) {
        const style = doc.createElement('style');
        style.id = 'turbowarp-document-editor-style';
        style.textContent = documentEditorStyles;
        doc.head.append(style);
    }
    return mountYamlEditor(options);
}

export {createExternalYamlMenuAction, type ExternalYamlFilePort} from './external-yaml.ts';
