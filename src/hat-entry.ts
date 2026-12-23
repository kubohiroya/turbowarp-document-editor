// SPDX-License-Identifier: MPL-2.0
import type {HostObject, DocumentRegistry, DocumentReference, ScratchHost} from './types.ts';
import {bindBlockEditorIcon} from '@kubohiroya/turbowarp-extension-data-editor/turbowarp';
import {registerEmbeddedYamlRootHatShape, type EmbeddedYamlRootShapeHost} from '@kubohiroya/turbowarp-document-data/document-source';
import {attachDocumentWorkspacePatch} from './workspace-patch.ts';

export function attachEmbeddedYamlHat({vm, registry, readReference, window: win, getScratch, label, canOpen, onOpen, onError = console.error}: {vm: HostObject; registry: DocumentRegistry; readReference: (block: HostObject, target?: HostObject) => DocumentReference; window: Window; getScratch: () => ScratchHost | undefined; label: string | ((reference?: DocumentReference) => string); canOpen: () => boolean; onOpen: (anchor: {element: HTMLElement | SVGElement; blockId: string; targetId: string; reference?: DocumentReference; error?: unknown}) => void; onError?: (error: unknown) => void}) {
    let disposed = false, blocks: HostObject | null = null, workspace: HostObject | null = null, resolving = false, queued: number | null = null, poll: number | null = null;
    const decorations = new Map<string, {field: HostObject; target: HostObject; label: string; cleanup(): void}>();
    let detachWorkspacePatch: (() => void) | null = null;
    const removeDecorations = () => {
        for (const decoration of decorations.values()) decoration.cleanup();
        decorations.clear();
    };
    const validBlock = (block: HostObject) => {
        if (!workspace || workspace.isFlyout || workspace.options?.readOnly || block.isInFlyout ||
            block.isShadow?.() || block.isEditable?.() === false || !registry.getHatOpcodes().includes(block.type)) return false;
        const target = vm.editingTarget;
        return Boolean(target && workspace.getBlockById(block.id) === block && target.blocks?.getBlock(block.id)?.opcode === block.type);
    };
    // The registry lists the references it can open; an unlisted one (e.g. an unregistered provider) is shown disabled.
    const listed = (block: HostObject, target: HostObject) => {
        try {
            const reference = readReference(block, target);
            return registry.list().some(entry => entry.reference.providerId === reference.providerId && entry.reference.documentId === reference.documentId);
        } catch { return false; }
    };
    const disabled = (block: HostObject, target: HostObject) => String(!canOpen() || !listed(block, target));
    // A label may name the current view of the document, so it can change while the hat stays in place.
    const labelOf = (block: HostObject, target: HostObject) => {
        if (typeof label === 'string') return label;
        let reference: DocumentReference | undefined;
        try { reference = readReference(block, target); } catch { /* The host names an unreadable reference. */ }
        return label(reference);
    };
    function refreshDecorations() {
        if (disposed || !workspace || !blocks) return;
        const seen = new Set();
        for (const block of workspace.getAllBlocks(false)) {
            if (!validBlock(block)) continue;
            const field = block.inputList?.[0]?.fieldRow?.[0];
            if (!(field instanceof blocks.FieldImage) || !field.fieldGroup_) continue;
            seen.add(block.id);
            const previous = decorations.get(block.id);
            const target = vm.editingTarget;
            const currentLabel = labelOf(block, target);
            if (previous && previous.field === field && previous.target === target) {
                field.fieldGroup_.setAttribute('aria-disabled', disabled(block, target));
                if (previous.label !== currentLabel) {
                    previous.label = currentLabel;
                    field.fieldGroup_.setAttribute('aria-label', currentLabel);
                    field.setTooltip?.(currentLabel);
                }
                continue;
            }
            previous?.cleanup();
            const element = field.fieldGroup_;
            const priorDisabled = element.getAttribute('aria-disabled');
            const tooltip = field.imageElement_?.tooltip;
            field.setTooltip?.(currentLabel);
            const unbind = bindBlockEditorIcon({element, label: currentLabel,
                canOpen: () => !disposed && validBlock(block) && vm.editingTarget === target &&
                    !workspace?.isDragging?.() && canOpen(),
                onOpen: () => {
                    const anchor = {element, blockId: block.id, targetId: target.id};
                    try { onOpen({...anchor, reference: readReference(block, target)}); }
                    catch (error) { onOpen({...anchor, error}); }
                }});
            element.setAttribute('data-twpe-yaml-hat-icon', '');
            element.setAttribute('aria-disabled', disabled(block, target));
            decorations.set(block.id, {field, target, label: currentLabel, cleanup() {
                unbind(); element.removeAttribute('data-twpe-yaml-hat-icon');
                if (priorDisabled === null) element.removeAttribute('aria-disabled');
                else element.setAttribute('aria-disabled', priorDisabled);
                if (field.imageElement_) field.imageElement_.tooltip = tooltip;
            }});
        }
        for (const [id, decoration] of decorations) if (!seen.has(id)) { decoration.cleanup(); decorations.delete(id); }
    }
    function switchWorkspace(next: HostObject | null) {
        if (next === workspace) return;
        workspace?.removeChangeListener?.(schedule);
        removeDecorations(); workspace = next;
        workspace?.addChangeListener?.(schedule);
    }
    async function refresh(scan = false) {
        if (disposed) return;
        const scratch = getScratch();
        if (scratch?.vm !== vm || typeof scratch.gui?.getBlockly !== 'function') { switchWorkspace(null); return; }
        if (!blocks && !resolving) {
            resolving = true;
            try {
                const resolved = await scratch.gui.getBlockly();
                if (!disposed) {
                    registerEmbeddedYamlRootHatShape(resolved as EmbeddedYamlRootShapeHost);
                    detachWorkspacePatch ||= attachDocumentWorkspacePatch(vm, resolved);
                    blocks = resolved;
                }
            }
            catch (error) { if (!disposed) onError(error); }
            finally { resolving = false; }
        }
        if (disposed || !blocks) return;
        const next = blocks.getMainWorkspace?.() || blocks.mainWorkspace || null;
        const candidate = next && typeof next.getAllBlocks === 'function' ? next : null;
        const changed = candidate !== workspace;
        switchWorkspace(candidate);
        if (scan || changed) refreshDecorations();
    }
    function schedule() {
        if (disposed || queued !== null) return;
        queued = win.setTimeout(() => { queued = null; void refresh(true); }, 0);
    }
    // Poll only for workspace replacement; actual block changes use workspace/VM events.
    function discover() {
        if (disposed) return;
        void refresh(); poll = win.setTimeout(discover, 500);
    }
    const vmEvents = ['workspaceUpdate', 'targetsUpdate', 'EXTENSION_ADDED'];
    const runtimeEvents = ['PROJECT_LOADED', 'RUNTIME_DISPOSED', 'EXTENSION_ADDED'];
    for (const name of vmEvents) vm.on?.(name, schedule);
    for (const name of runtimeEvents) vm.runtime?.on?.(name, schedule);
    const unsubscribe = registry.subscribe(schedule);
    discover();
    return {refresh: schedule, dispose() {
        if (disposed) return;
        disposed = true; if (poll !== null) win.clearTimeout(poll); if (queued !== null) win.clearTimeout(queued);
        for (const name of vmEvents) vm.off?.(name, schedule);
        for (const name of runtimeEvents) vm.runtime?.off?.(name, schedule);
        unsubscribe();
        detachWorkspacePatch?.();
        switchWorkspace(null);
    }};
}
