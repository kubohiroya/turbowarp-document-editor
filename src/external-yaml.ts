// SPDX-License-Identifier: MPL-2.0
import {createSourceDocumentRegistry} from '@kubohiroya/turbowarp-document-data/composition';
import {mountYamlEditor} from './client.ts';
import {windowIcon} from './dialog-window.ts';
import type {DocumentPanelRequest, HostObject} from './types.ts';

let nextNotice = 0;
type FileRevision = {source: string; revision: string};
type OpenedFile = FileRevision & {id: string; name: string};

export interface ExternalYamlFilePort {
    open(): Promise<OpenedFile | null>;
    save(id: string, revision: string, source: string): Promise<FileRevision>;
    close(id: string): Promise<void>;
}

export function createExternalYamlMenuAction({vm, port, locale, openPanel, document: doc}: {
    vm: HostObject;
    port: ExternalYamlFilePort;
    locale: string;
    openPanel(request: DocumentPanelRequest): boolean;
    document: Document;
}) {
    const japanese = /^ja(?:-|$)/i.test(locale);
    const panels = new Map<string, DocumentPanelRequest>();
    const showError = (message: string) => {
        // The notice has nothing to decide, so the round × in the header band (and Esc) is its only
        // control, as in every other dialog; there is no footer button that only closes it.
        const dialog = doc.createElement('dialog');
        dialog.className = 'twpe-yaml-dialog twpe-yaml-confirmation';
        dialog.setAttribute('role', 'alertdialog');
        const heading = doc.createElement('h2');
        heading.id = `twpe-external-yaml-error-${++nextNotice}`;
        heading.textContent = japanese ? '外部YAMLファイル' : 'External YAML file';
        dialog.setAttribute('aria-labelledby', heading.id);
        const close = doc.createElement('button');
        close.type = 'button';
        close.className = 'twpe-yaml-close';
        close.setAttribute('aria-label', japanese ? '閉じる' : 'Close');
        close.title = close.getAttribute('aria-label')!;
        close.append(windowIcon(doc, 'close'));
        close.onclick = () => dialog.close();
        const actions = doc.createElement('div');
        actions.className = 'twpe-yaml-window-actions';
        actions.append(close);
        const header = doc.createElement('header');
        header.className = 'twpe-yaml-titlebar';
        header.append(heading, actions);
        const detail = doc.createElement('p');
        detail.className = 'twpe-yaml-confirmation-message';
        detail.textContent = message;
        dialog.append(header, detail);
        dialog.addEventListener('close', () => dialog.remove(), {once: true});
        doc.body.append(dialog);
        dialog.showModal();
    };
    let nextDocument = 0;
    const open = async () => {
        let file: OpenedFile | null = null;
        let owned = false;
        try {
            file = await port.open();
            if (!file) return;
            const {id, name} = file;
            const existing = panels.get(id);
            if (existing) {
                openPanel(existing);
                return;
            }
            owned = true;
            let current: FileRevision = file;
            const reference = {providerId: 'file', documentId: String(++nextDocument)};
            const release = () => {
                panels.delete(id);
                return port.close(id);
            };
            const request: DocumentPanelRequest = {
                reference,
                filename: name,
                mount(element, close) {
                    const registry = createSourceDocumentRegistry();
                    registry.register({
                        id: reference.providerId,
                        list: () => [{documentId: reference.documentId, filename: name, format: 'yaml'}],
                        open: () => ({
                            inspect: () => ({available: true}),
                            capture: () => ({source: current.source, sourceName: name}),
                            async prepare(_snapshot, source) {
                                const {parseAllDocuments} = await import('yaml');
                                const errors = parseAllDocuments(source).flatMap(document => document.errors);
                                if (errors.length) throw errors[0];
                                return {source};
                            },
                            async commit(snapshot, {source}) {
                                if (snapshot.source !== current.source) throw new Error('The YAML draft is out of date.');
                                if (current.source.startsWith('\uFEFF') && !source.startsWith('\uFEFF')) source = '\uFEFF' + source;
                                if (current.source.includes('\r\n') && !current.source.replace(/\r\n/g, '').includes('\n')) {
                                    source = source.replace(/\r?\n/g, '\r\n');
                                }
                                current = await port.save(id, current.revision, source);
                                return current;
                            },
                            dispose() {}
                        })
                    });
                    const editor = mountYamlEditor({vm, document: element.ownerDocument, language: locale, registry},
                        {element, close, externalFile: true});
                    void editor.open(reference);
                    return {
                        requestClose: editor.requestClose,
                        dispose() {
                            editor.dispose();
                            registry.dispose();
                            void release().catch(error => showError(String(error)));
                        }
                    };
                }
            };
            panels.set(id, request);
            if (!openPanel(request)) {
                await release();
                throw new Error(japanese ? 'ファイルを開くにはDockviewを有効にしてください。' : 'Enable Dockview to open a YAML file.');
            }
        } catch (error) {
            if (owned && file && panels.has(file.id)) {
                panels.delete(file.id);
                await port.close(file.id).catch(() => {});
            }
            showError(error instanceof Error ? error.message : String(error));
        }
    };
    return {label: japanese ? '外部YAMLファイルを開く…' : 'Open external YAML file…', open};
}
