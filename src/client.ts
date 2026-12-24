// SPDX-License-Identifier: MPL-2.0
import type {CompanionConfig, Disposable, DocumentAdapter, DocumentEditorOptions, DocumentReference, DocumentSnapshot, ExternalSession, HostWindow, PreviewAttempt, PreviewReady, RepresentationOption, YamlPreviewRange} from './types.ts';
import { createEmbeddedYamlDocument } from "./document.ts";
import { renderBlockPreview } from "./block-preview.ts";
import { focusDocumentReference } from "./focus-document.ts";
import { canReachCompanion } from "./companion-origin.ts";
import { createExternalEditorFetch } from "./external-editor.ts";
import { attachEmbeddedYamlHat } from "./hat-entry.ts";
import { getYamlEditorProviders } from "./provider-bootstrap.ts";
import { attachDialogWindow, windowIcon as dialogIcon } from "./dialog-window.ts";
import { documentKey, isYaml, normalizeYamlLineEndings, readSearchableYamlDocuments,
  replaceYamlSourceRange, selectYamlPreviewRange } from "./yaml-preview-location.ts";

const messages = {
  ja: {
    title: "データソース",
    neutralTitle: "データソース",
    location: "参照元",
    embeddedFile: "SB3内のファイル",
    urlSource: "外部URL",
    previewSource: "取得してプレビュー",
    sourceHint: "URLの内容を編集・ブロック化するには、参照元を「SB3内のファイル」に変更して保存してください。",
    sourceSave: "参照元を検証・保存",
    sourceNeedsPreview: "参照元をプレビューしてから保存してください。",
    close: "閉じる",
    maximize: "全画面化",
    restore: "元のサイズに戻す",
    cancel: "キャンセル",
    confirmTitle: "確認",
    convertConfirm: "切り替える",
    confirmClose: "変更を保存して文書を閉じますか？",
    discard: "破棄して閉じる",
    saveAndClose: "保存して閉じる",
    save: "検証して保存",
    switchTo: (label: string) => `${label}に切り替える`,
    showDetails: "詳細",
    document: "文書",
    selectOne: "文書を選択してください",
    format: "形式",
    docs: "ℹ️ガイドを参照",
    schema: "スキーマを参照",
    newWindow: "別タブで開く",
    validate: "文書を検証",
    validateSchema: "JSON Schemaで検証",
    edit: "外部エディタで編集",
    open: "文書を確認・編集",
    openView: (label: string) => `${label}中。押すと文書の確認・編集と、表示の切り替えができます`,
    ready: "",
    localOnly:
      "外部エディタでの編集は、手元のPCでローカル連携を起動し、そこから開いたエディターで使えます。",
    editNeedsSource: (label: string) =>
      `外部エディタで編集するには、先に${label}に切り替えてください。`,
    editNeedsSave: "外部エディタで編集するには、先に変更を保存してください。",
    starting: "VSCodeを開いています…",
    editing:
      "VSCodeで文書を保存してから、画面下のボタンでエディターへ反映してください。",
    externalHint:
      "VSCodeの内容を先にエディターへ反映してから形式を切り替えてください。",
    switchHint:
      "別の文書へ移るには、保存またはキャンセルでこの画面を閉じてください。",
    validating: "文書を検証しています…",
    validated: "文書の検証が完了しました。作品は変更していません。",
    validationFailed: "文書の検証に失敗しました。作品は変更していません。",
    validationUnavailable: "現在のブロックを検証する機能が提供されていません。",
    saving: "エディターへ保存しています…",
    saved: "エディターへ反映しました。",
    saveFailed: "保存できませんでした。編集内容は保持しています。",
    sourceChanged: "元の台本が変更されています。編集内容を控えてから、台本を開き直してください。",
    failed: "操作を完了できませんでした。",
    tooLarge: "文書のサイズが上限を超えています。",
    unavailable: "この文書は現在利用できません。",
    replaced:
      "作品が切り替わったため、編集を取り消しました。VSCodeのファイルは保持しています。",
    convert: "表現を変換",
    fromSource: "原文から",
    toSource: "原文へ反映",
    rawYAML: "YAMLテキスト",
    rawJSON: "JSONテキスト",
    yamlView: "YAML表示",
    jsonView: "JSON表示",
    yamlBlocks: (format: string) => `${format}構造表示`,
    schemaBlocks: "ブロック表示",
    conversionSource: "変換元の原文",
    confirmConversion: (label: string) => `ブロックでの変更を文書に反映して、${label}に切り替えますか？`,
    conversionScope: "切り替える範囲を選択",
    convertProject: (count: number) => `このプロジェクト内の${count}個のYAMLファイルをまとめて切り替える`,
    confirmProject: (count: number, label: string) => `このプロジェクト内の${count}個のYAMLファイルを、まとめて${label}に切り替えますか？`,
    conversionUnavailable:
      "選択した変換は利用できなくなりました。変換先を選び直してください。",
    preparingConversion: "変換する内容を検証しています…",
    conversionFailed: "変換できませんでした。原文と作品を確認してください。",
    active: "保存済み",
    convertHint: "プレビューです。下のボタンを押すと、この表示に切り替わります",
    source: "原文",
    viaSource:
      "別の表現へ変換する前に、現在のブロックの変更を原文へ反映してください。",
    errorHeading: "エラー",
  },
  en: {
    title: "Data source",
    neutralTitle: "Data source",
    location: "Source location",
    embeddedFile: "File inside SB3",
    urlSource: "External URL",
    previewSource: "Load preview",
    sourceHint: "To edit or convert a URL source, choose “File inside SB3” and save it first.",
    sourceSave: "Validate and save source location",
    sourceNeedsPreview: "Preview the source location before saving.",
    close: "Close",
    maximize: "Maximize",
    restore: "Restore window",
    cancel: "Cancel",
    confirmTitle: "Confirm",
    convertConfirm: "Switch",
    confirmClose: "Save changes before closing this document?",
    discard: "Discard changes",
    saveAndClose: "Save and close",
    save: "Validate and save",
    switchTo: (label: string) => `Switch to ${label}`,
    showDetails: "Details",
    document: "Document",
    selectOne: "Select a document",
    format: "Format",
    docs: "ℹ️ Open guide",
    schema: "Open schema",
    newWindow: "Open in a new tab",
    validate: "Validate document",
    validateSchema: "Validate with JSON Schema",
    edit: "Edit in external editor",
    open: "View or edit document",
    openView: (label: string) => `Shown in ${label}. Open to view, edit or switch the view`,
    ready: "",
    localOnly:
      "To edit in an external editor, start the local companion on your computer and open the Editor from it.",
    editNeedsSource: (label: string) =>
      `To edit in an external editor, switch to ${label} first.`,
    editNeedsSave: "To edit in an external editor, save your changes first.",
    starting: "Opening VSCode…",
    editing:
      "Save the document in VSCode, then choose “Save” here to apply it to the Editor.",
    externalHint: "Apply the VSCode content with “Save” before converting.",
    switchHint:
      "Save or cancel and close this dialog before choosing another document.",
    validating: "Validating the document…",
    validated: "Document validation completed. The project is unchanged.",
    validationFailed: "Document validation failed. The project is unchanged.",
    validationUnavailable:
      "This owner does not provide validation for the current blocks.",
    saving: "Saving to the Editor…",
    saved: "Changes applied to the Editor.",
    saveFailed: "Could not save. Your editing content is retained.",
    sourceChanged: "The original script changed. Keep your draft and reopen the script before saving.",
    failed: "The operation could not be completed.",
    tooLarge: "The document exceeds the size limit.",
    unavailable: "This document is currently unavailable.",
    replaced:
      "The project changed, so this edit was cancelled. The VSCode file is retained.",
    convert: "Convert representation",
    fromSource: "From source",
    toSource: "Apply to source",
    rawYAML: "YAML text",
    rawJSON: "JSON text",
    yamlView: "YAML view",
    jsonView: "JSON view",
    yamlBlocks: (format: string) => `${format} structure view`,
    schemaBlocks: "Block view",
    conversionSource: "Source for conversion",
    confirmConversion: (label: string) => `Apply the block changes to the document and switch to ${label}?`,
    conversionScope: "Choose what to switch",
    convertProject: (count: number) => `Switch ${count} YAML files in this project`,
    confirmProject: (count: number, label: string) => `Switch ${count} YAML files in this project to ${label}?`,
    conversionUnavailable:
      "The selected conversion is no longer available. Choose a conversion again.",
    preparingConversion: "Validating the conversion…",
    conversionFailed: "Conversion failed. Check the source and project.",
    active: "Saved",
    convertHint: "This is a preview. Use the button below to switch to this view.",
    source: "Source",
    viaSource:
      "Apply the current block changes to source before converting to another representation.",
    errorHeading: "Error",
  },
};

let nextPanelId = 0;
type PanelMount = {element: HTMLElement; close(): void; externalFile?: boolean};
type YamlPreviewRequest = {range: YamlPreviewRange; replacement?: {source: string; text: string}};

export function mountYamlEditor({
  vm,
  getScratch,
  registry: registryOption,
  readReference: readReferenceOption,
  document: documentOption,
  fetch: hostFetch,
  externalEditor,
  language,
  openPanel,
  projectTransfer,
}: DocumentEditorOptions, docked?: PanelMount) {
  if (!vm) throw new TypeError("An Editor VM is required.");
  const doc = documentOption || globalThis.document,
    win = doc.defaultView as HostWindow,
    fetchOption = externalEditor ? createExternalEditorFetch(externalEditor) : hostFetch,
    fetcher = fetchOption || win.fetch.bind(win);
  const providers = getYamlEditorProviders(vm),
    registry = registryOption || providers.registry,
    readReference = readReferenceOption || providers.readReference;
  const locale =
    language ||
    new URLSearchParams(win.location.search).get("lang") ||
    doc.documentElement.lang;
  const japanese = String(locale).startsWith("ja");
  const text = messages[japanese ? "ja" : "en"];
  const externalFile = docked?.externalFile === true;
  const id = (value: string) => docked ? `${value}-${panelId}` : value;
  const panelId = docked ? ++nextPanelId : 0;
  const dialog = doc.createElement("dialog");
  if (docked) dialog.dataset.twpeDocumentPane = "";
  const showDialog = () => docked ? dialog.show() : dialog.showModal();
  dialog.className = docked ? "twpe-yaml-dialog twpe-yaml-window" : "twpe-yaml-dialog";
  const heading = doc.createElement("h2");
  heading.id = id("twpe-yaml-title");
  heading.textContent = text.title;
  dialog.setAttribute("aria-labelledby", heading.id);
  const closeButton = button("");
  closeButton.className = "twpe-yaml-close";
  closeButton.append(dialogIcon(doc, "close"));
  closeButton.setAttribute("aria-label", text.close);
  closeButton.title = text.close;
  const maximizeButton = button("");
  maximizeButton.className = "twpe-yaml-maximize";
  const windowActions = doc.createElement("div");
  windowActions.className = "twpe-yaml-window-actions";
  windowActions.append(maximizeButton, closeButton);
  const selectionRow = doc.createElement("div"),
    selectionLabel = doc.createElement("label"),
    selection = doc.createElement("select");
  selectionRow.className = "twpe-yaml-document-selection";
  selection.id = id("twpe-yaml-document");
  selectionLabel.htmlFor = selection.id;
  selectionLabel.textContent = `${text.document}:`;
  selectionRow.append(selectionLabel, selection);
  const sourceName = doc.createElement("strong");
  sourceName.className = "twpe-yaml-title-filename";
  const titlebar = doc.createElement("header");
  titlebar.className = "twpe-yaml-titlebar";
  titlebar.append(heading, sourceName, windowActions);
  const actions = doc.createElement("div");
  actions.className = "twpe-yaml-actions";
  const docsLink = doc.createElement("a");
  docsLink.textContent = text.docs;
  docsLink.className = "twpe-yaml-reference twpe-yaml-guide";
  docsLink.title = text.newWindow;
  docsLink.setAttribute("aria-label", text.docs + "（" + text.newWindow + "）");
  const windowIcon = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  windowIcon.classList.add("twpe-yaml-guide-icon");
  windowIcon.setAttribute("viewBox", "0 0 24 24");
  windowIcon.setAttribute("fill", "none");
  windowIcon.setAttribute("stroke", "currentColor");
  windowIcon.setAttribute("stroke-width", "2");
  windowIcon.setAttribute("aria-hidden", "true");
  const windowPath = doc.createElementNS("http://www.w3.org/2000/svg", "path");
  windowPath.setAttribute("d", "M14 3h7v7M21 3 10 14M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5");
  windowIcon.append(windowPath);
  docsLink.append(windowIcon);
  docsLink.target = "_blank";
  docsLink.rel = "noopener noreferrer";
  const schemaLink = doc.createElement("a");
  schemaLink.className = "twpe-yaml-reference twpe-yaml-schema";
  schemaLink.textContent = text.schema;
  schemaLink.title = text.newWindow;
  schemaLink.setAttribute("aria-label", text.schema + "（" + text.newWindow + "）");
  schemaLink.append(windowIcon.cloneNode(true));
  schemaLink.target = "_blank";
  schemaLink.rel = "noopener noreferrer";
  const editButton = button(text.edit);
  editButton.className = "twpe-yaml-external-edit";
  actions.append(docsLink, schemaLink);
  const copyTransfer = projectTransfer && button(japanese ? "YAML をコピー／ドラッグ" : "Copy or drag YAML");
  const pasteTransfer = projectTransfer && button(japanese ? "YAML を貼り付け" : "Paste YAML");
  if (copyTransfer && pasteTransfer) {
    copyTransfer.draggable = true;
    actions.append(copyTransfer, pasteTransfer);
  }
  const conversions = doc.createElement("section");
  conversions.setAttribute("aria-label", text.convert);
  const activeNote = paragraph(),
    externalHint = paragraph(),
    switchHint = paragraph();
  activeNote.className = "twpe-yaml-format-note";
  externalHint.textContent = text.externalHint;
  switchHint.textContent = text.switchHint;
  selectionRow.append(switchHint);
  const tablist = doc.createElement("div");
  tablist.className = "twpe-yaml-tabs";
  tablist.setAttribute("role", "tablist");
  tablist.setAttribute("aria-label", text.format);
  // The document's own structure as blocks sits between the two main views, so it is offered on request.
  const detailsButton = button(text.showDetails);
  detailsButton.className = "twpe-yaml-format-details";
  detailsButton.setAttribute("aria-expanded", "false");
  detailsButton.hidden = true;
  const tabToolbar = doc.createElement("div");
  tabToolbar.className = "twpe-yaml-tab-toolbar";
  tabToolbar.append(tablist, detailsButton, actions);
  const panel = doc.createElement("div");
  panel.id = id("twpe-yaml-tabpanel");
  panel.setAttribute("role", "tabpanel");
  panel.tabIndex = 0;
  conversions.append(tabToolbar, externalHint);
  const status = paragraph();
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const error = paragraph();
  error.className = "twpe-yaml-error";
  error.setAttribute("role", "alert");
  error.setAttribute("aria-label", text.errorHeading);
  const preview = doc.createElement("textarea");
  preview.id = id("twpe-yaml-preview");
  preview.readOnly = true;
  preview.spellcheck = false;
  const sourcePreview = doc.createElement("div");
  sourcePreview.className = "twpe-yaml-source-preview";
  // A disabled button cannot explain itself, so the reason stays visible below the text.
  const editHint = paragraph();
  editHint.id = id("twpe-yaml-external-hint");
  editHint.className = "twpe-yaml-external-hint";
  editHint.hidden = true;
  sourcePreview.append(preview, editButton, editHint);
  const blockPreview = doc.createElement("div");
  blockPreview.className = "twpe-yaml-block-preview";
  blockPreview.setAttribute("aria-label", "ブロックのプレビュー");
  const previewLoading = paragraph();
  previewLoading.setAttribute("role", "status");
  previewLoading.textContent = String(locale).startsWith("ja")
    ? "プレビューを表示しています…"
    : "Loading preview…";
  const sourceControls = doc.createElement("section");
  sourceControls.className = "twpe-source-controls";
  const sourceLocationLabel = doc.createElement("label"), sourceLocation = doc.createElement("select");
  sourceLocation.id = id("twpe-source-location");
  sourceLocationLabel.htmlFor = sourceLocation.id;
  sourceLocationLabel.textContent = text.location;
  for (const [value, label] of [["embedded-file", text.embeddedFile], ["url", text.urlSource]]) {
    const option = doc.createElement("option"); option.value = value; option.textContent = label; sourceLocation.append(option);
  }
  const sourceURL = doc.createElement("input");
  sourceURL.type = "url";
  sourceURL.setAttribute("aria-label", "HTTPS URL");
  sourceURL.placeholder = "https://…/story.yaml";
  const sourceLoad = button(text.previewSource), sourceHint = paragraph(text.sourceHint);
  sourceLoad.className = "twpe-source-load";
  sourceControls.append(sourceLocationLabel, sourceLocation, sourceURL, sourceLoad, sourceHint);
  const footer = doc.createElement("div");
  footer.className = "twpe-yaml-footer twpe-yaml-document-footer";
  const footerActions = doc.createElement("div");
  footerActions.className = "twpe-yaml-footer-actions";
  const cancelButton = button(text.cancel),
    saveButton = button(text.save);
  cancelButton.dataset.dialogAction = "cancel";
  saveButton.dataset.dialogAction = "confirm";
  saveButton.className = "twpe-yaml-save";
  const saveGroup = doc.createElement("div");
  saveGroup.className = "twpe-yaml-save-group";
  const conversionScope = button("▼");
  conversionScope.className = "twpe-yaml-conversion-scope";
  conversionScope.setAttribute("aria-label", text.conversionScope);
  conversionScope.setAttribute("aria-haspopup", "menu");
  conversionScope.setAttribute("aria-expanded", "false");
  conversionScope.hidden = true;
  const scopeMenu = doc.createElement("div");
  scopeMenu.className = "twpe-yaml-conversion-menu";
  scopeMenu.setAttribute("role", "menu");
  scopeMenu.setAttribute("aria-label", text.conversionScope);
  scopeMenu.hidden = true;
  const projectConversionButton = button("");
  projectConversionButton.setAttribute("role", "menuitem");
  scopeMenu.append(projectConversionButton);
  saveGroup.append(saveButton);
  footerActions.append(cancelButton, saveGroup);
  footer.append(selectionRow, footerActions);
  panel.append(
    activeNote,
    status,
    error,
    previewLoading,
    sourcePreview,
    blockPreview,
  );
  const content = doc.createElement("div");
  content.className = "twpe-yaml-content";
  content.append(conversions, sourceControls, panel);
  dialog.append(titlebar, content, footer);
  const dialogWindow = !docked && attachDialogWindow({
    dialog, titlebar, maximizeButton, maximizeLabel: text.maximize, restoreLabel: text.restore,
  });
  const confirmation = doc.createElement("dialog");
  confirmation.className = "twpe-yaml-dialog twpe-yaml-confirmation";
  // Same frame as the main dialog: header band with the title and the round × (which cancels),
  // the question in the body, and Cancel on the left of the primary action at the foot.
  const confirmationHeading = doc.createElement("h2");
  confirmationHeading.id = id("twpe-yaml-confirmation-title");
  confirmationHeading.textContent = text.confirmTitle;
  const confirmationClose = button("");
  confirmationClose.className = "twpe-yaml-close";
  confirmationClose.setAttribute("aria-label", text.close);
  confirmationClose.title = text.close;
  confirmationClose.append(dialogIcon(doc, "close"));
  const confirmationTitlebar = doc.createElement("header");
  confirmationTitlebar.className = "twpe-yaml-titlebar";
  const confirmationWindowActions = doc.createElement("div");
  confirmationWindowActions.className = "twpe-yaml-window-actions";
  confirmationWindowActions.append(confirmationClose);
  confirmationTitlebar.append(confirmationHeading, confirmationWindowActions);
  const confirmationMessage = paragraph();
  confirmationMessage.id = id("twpe-yaml-confirmation-message");
  confirmationMessage.className = "twpe-yaml-confirmation-message";
  confirmation.setAttribute("aria-labelledby", confirmationHeading.id);
  confirmation.setAttribute("aria-describedby", confirmationMessage.id);
  const confirmationFooter = doc.createElement("div");
  confirmationFooter.className = "twpe-yaml-footer";
  const confirmationCancel = button(text.cancel),
    confirmationOK = button(text.convertConfirm);
  confirmationCancel.dataset.dialogAction = "cancel";
  confirmationOK.dataset.dialogAction = "confirm";
  confirmationOK.className = "twpe-yaml-primary";
  confirmationFooter.append(confirmationCancel, confirmationOK);
  confirmation.append(confirmationTitlebar, confirmationMessage, confirmationFooter);
  (docked?.element || doc.body).append(dialog);
  doc.body.append(confirmation);
  const confirmationDiscard = button(text.discard);
  confirmationDiscard.dataset.dialogAction = "delete";
  confirmationDiscard.hidden = true;
  confirmationFooter.insertBefore(confirmationDiscard, confirmationOK);
  let closing = false;
  let disposed = false,
    epoch = 0,
    pending = false,
    commitLocked = false,
    converting = false,
    ignoredCloseEvents = 0;
  let companionChecked = false,
    bridge: CompanionConfig | null = null,
    adapter: DocumentAdapter | null = null,
    selected: DocumentReference | null = null,
    snapshot: DocumentSnapshot | null = null,
    session: ExternalSession | null = null,
    draft: string | null = null,
    conversionRequest: RepresentationOption['request'] = null,
    selectedRepresentation: string | null = null,
    detailsOpen = false,
    confirmRequested: {epoch: number; target: string | null; projectCount?: number} | null = null,
    opener: HTMLElement | SVGElement | null = null,
    hatEntry: (Disposable & {refresh(): void}) | null = null,
    replacementNotice = false,
    actionStatus = "",
    sourceLocationDraft: {kind: 'embedded-file' | 'url'; url?: string} | null = null,
    preparedSourceLocation: Awaited<ReturnType<NonNullable<DocumentAdapter['prepareDataSource']>>> | null = null;
  let previewGeneration = 0,
    previewAttempt: PreviewAttempt | null = null,
    previewReady: PreviewReady | null = null,
    previewHandle: Disposable | null = null,
    previewAbort: AbortController | null = null,
    previewPending = false;
  let optionReferences = new Map<string, DocumentReference>(),
    representationOptions = new Map<string, RepresentationOption>();
  let previewRequest: YamlPreviewRequest | undefined;
  const panelPreviews = new Map<string, (request: YamlPreviewRequest) => boolean>();
  const key = documentKey;
  const same = (a: DocumentReference | null, b: DocumentReference | null) => Boolean(a && b && key(a) === key(b));
  function paragraph(content = "") {
    const node = doc.createElement("p");
    node.textContent = content;
    return node;
  }
  function button(label: string) {
    const node = doc.createElement("button");
    node.type = "button";
    node.textContent = label;
    return node;
  }
  function showStatus(message: string) {
    actionStatus = message;
    status.textContent = message;
  }
  function showError(cause: unknown, message = text.failed) {
    error.textContent = `${message}${cause instanceof Error ? ` ${cause.message}` : ""}`;
    error.tabIndex = -1;
    if (dialog.open) error.focus();
  }
  function entries() {
    try {
      return registry.list();
    } catch {
      return [];
    }
  }
  function metadata() {
    return entries().find((entry) => same(entry.reference, selected));
  }
  function inspect() {
    try {
      return adapter?.inspect() || { available: false };
    } catch (cause) {
      return { available: false, reason: cause instanceof Error ? cause.message : String(cause) };
    }
  }
  function hasWork() {
    return Boolean(session) || draft !== null || Boolean(conversionRequest) || Boolean(sourceLocationDraft);
  }
  function current(generation: number, owner = adapter) {
    return !disposed && epoch === generation && adapter === owner;
  }
  function displayedPreviewMatches() {
    return Boolean(
      previewReady &&
      !previewPending &&
      previewReady.owner === adapter &&
      previewReady.snapshot === snapshot &&
      previewReady.kind === selectedRepresentation,
    );
  }
  function samePreviewAttempt() {
    return (
      previewAttempt?.owner === adapter &&
      previewAttempt.snapshot === snapshot &&
      previewAttempt.kind === selectedRepresentation
    );
  }
  function resetPreview() {
    previewGeneration++;
    previewAbort?.abort();
    previewAbort = null;
    previewHandle?.dispose();
    previewHandle = null;
    previewReady = null;
    previewAttempt = null;
    previewPending = false;
    blockPreview.replaceChildren();
  }
  async function loadPreview() {
    if (!adapter || !snapshot) return;
    const generation = epoch,
      owner = adapter,
      baseline = snapshot!,
      kind = selectedRepresentation,
      token = ++previewGeneration;
    if (!kind) return;
    previewAbort?.abort();
    const controller = new AbortController();
    previewAbort = controller;
    previewHandle?.dispose();
    previewHandle = null;
    blockPreview.replaceChildren();
    if (kind === "source") preview.value = "";
    previewAttempt = { owner, snapshot: baseline!, kind };
    previewReady = null;
    previewPending = true;
    render();
    const valid = () =>
      current(generation, owner) &&
      snapshot === baseline &&
      selectedRepresentation === kind &&
      previewGeneration === token;
    try {
      // Paint the selected tab and loading state before invoking an owner conversion.
      await new Promise<void>((resolve) => {
        if (typeof win.requestAnimationFrame === "function")
          win.requestAnimationFrame(() => win.setTimeout(resolve, 0));
        else win.setTimeout(resolve, 0);
      });
      if (!valid()) return;
      let model;
      try {
        model =
          kind === "source" && draft !== null
            ? { kind, source: draft! }
            : typeof owner.previewRepresentation === "function"
              ? await owner.previewRepresentation(baseline!, { kind })
              : kind === "source" &&
                  (metadata()?.activeRepresentation || "source") === "source"
                ? { kind, source: baseline.source }
                : null;
      } catch (cause) {
        // Playback may move actors after capture; a source preview can still show its captured text.
        if (
          kind !== "source" || (metadata()?.activeRepresentation || "source") !== "source" ||
          typeof cause !== "object" || cause === null || !("code" in cause) ||
          cause.code !== "PROJECT_CONFLICT"
        ) throw cause;
        model = { kind, source: baseline.source };
      }
      if (!valid()) return;
      if (!model || model.kind !== kind || typeof model.source !== "string")
        throw new Error("The owner did not provide a preview for this format.");
      if (kind === "source") preview.value = model.source;
      else {
        const handle = await renderBlockPreview({
          container: blockPreview,
          model,
          getScratch: getScratch || (() => win.Scratch),
          vm,
            signal: controller.signal,
        });
        if (!valid()) {
          handle?.dispose();
          return;
        }
        previewHandle = handle;
      }
      if (!valid()) return;
      previewReady = { owner, snapshot: baseline!, kind, source: model.source };
    } catch (cause) {
      if (valid()) showError(cause);
    } finally {
      if (valid()) {
        previewPending = false;
        render();
        applyPreviewRange();
      }
    }
  }
  function formatLabel(kind: string, entry = metadata()) {
    if (kind === "source")
      return entry?.format === "json" ? text.jsonView : text.yamlView;
    if (kind === "yaml-blocks") return text.yamlBlocks(entry?.format === "json" ? "JSON" : "YAML");
    if (kind === "schema-blocks") return text.schemaBlocks;
    return (
      entry?.representations?.find((item) => item.kind === kind)?.label || kind
    );
  }
  function formatOptions(entry = metadata()) {
    const active = entry?.activeRepresentation || "source";
    const capabilities = entry?.representations || [];
    const activeCapability = capabilities.find((item) => item.kind === active);
    const options = new Map<string, RepresentationOption>([
      [
        "source",
        {
          label: formatLabel("source", entry),
          available:
            active === "source" ||
            Boolean(
              activeCapability?.toSource &&
              activeCapability.available !== false,
            ),
          request:
            active === "source"
              ? null
              : { kind: active, direction: "to-source" },
        },
      ],
    ]);
    for (const item of capabilities.filter((item) => !item.kind.endsWith(":project")))
      options.set(item.kind, {
        label: formatLabel(item.kind, entry),
        available:
          item.kind === active ||
          Boolean(
            item.available !== false &&
            (active === "source"
              ? item.fromSource
              : item.fromRepresentations?.includes(active)),
          ),
        reason: item.reason,
        request:
          item.kind === active
            ? null
            : { kind: item.kind, direction: "from-source" },
      });
    if (!options.has(active))
      options.set(active, {
        label: formatLabel(active, entry),
        available: true,
        request: null,
      });
    return options;
  }
  function hatLabel(reference?: DocumentReference) {
    const entry = reference && entries().find((item) => same(item.reference, reference));
    if (!entry || entry.dataSource?.kind === "url" ||
        !entry.representations?.some((item) => !item.kind.endsWith(":project"))) return text.open;
    return text.openView(formatLabel(entry.activeRepresentation || "source", entry));
  }
  /** Block edits the document does not hold yet. Switching applies them, so it asks first. */
  function hasUnappliedBlocks() {
    if ((metadata()?.activeRepresentation || "source") === "source" || !snapshot || !previewReady) return false;
    const lines = (source: string) => source.replace(/\r\n?/g, "\n");
    return lines(previewReady.source) !== lines(snapshot.source);
  }
  function projectConversion(listed = entries(), entry = metadata()) {
    if (!entry || conversionRequest?.direction !== "from-source" || externalFile ||
        session || sourceLocationDraft || entry.dataSource?.kind === "url") return null;
    const kind = `${conversionRequest.kind}:project`;
    const supports = (item: typeof entry) => {
      const capability = item.representations?.find(
        (representation) => representation.kind === kind && representation.available !== false,
      );
      const active = item.activeRepresentation || "source";
      return item.reference.providerId === entry.reference.providerId &&
        item.format === "yaml" && item.available !== false && item.dataSource?.kind !== "url" &&
        (active === "source" ? capability?.fromSource : capability?.fromRepresentations?.includes(active));
    };
    if (!supports(entry)) return null;
    const count = listed.filter(supports).length;
    return count > 1 ? {count, request: {kind, direction: "from-source" as const}} : null;
  }
  function closeScopeMenu(returnFocus = false) {
    scopeMenu.hidden = true;
    conversionScope.setAttribute("aria-expanded", "false");
    if (returnFocus) conversionScope.focus();
  }
  function openScopeMenu() {
    if (conversionScope.hidden || conversionScope.disabled) return;
    scopeMenu.hidden = false;
    conversionScope.setAttribute("aria-expanded", "true");
    projectConversionButton.focus();
  }
  conversionScope.addEventListener("click", () =>
    scopeMenu.hidden ? openScopeMenu() : closeScopeMenu(true),
  );
  conversionScope.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    openScopeMenu();
  });
  scopeMenu.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeScopeMenu(true);
    }
  });
  saveGroup.addEventListener("focusout", (event) => {
    if (!(event.relatedTarget instanceof win.Node) || !saveGroup.contains(event.relatedTarget))
      closeScopeMenu();
  });
  dialog.addEventListener("pointerdown", (event) => {
    if (event.target instanceof win.Node && !saveGroup.contains(event.target)) closeScopeMenu();
  });
  function chooseFormat(kind: string) {
    const item = formatOptions().get(kind);
    if (pending || session || !item || item.available === false) return;
    selectedRepresentation = kind;
    conversionRequest = item.request;
    resetPreview();
    error.textContent = "";
    showStatus(text.ready);
    render();
    [...tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((tab) => tab.dataset.kind === kind)?.focus();
  }
  function render() {
    if (disposed) return;
    const focusedTab = tablist.contains(doc.activeElement)
      ? (doc.activeElement as HTMLElement | null)?.dataset.kind
      : null;
    const listed = entries(),
      entry = listed.find((item) => same(item.reference, selected)),
      availability = inspect(),
      active = entry?.activeRepresentation || "source";
    optionReferences = new Map(
      listed.map((item) => [key(item.reference), item.reference]),
    );
    const placeholder = doc.createElement("option");
    placeholder.value = "";
    placeholder.disabled = true;
    placeholder.textContent = text.selectOne;
    selection.replaceChildren(
      placeholder,
      ...listed.map((item) => {
        const option = doc.createElement("option");
        option.value = key(item.reference);
        option.textContent = `${item.filename} (${item.reference.providerId} / ${item.reference.documentId})`;
        if (item.reason) option.title = item.reason;
        return option;
      }),
    );
    selection.value =
      selected && optionReferences.has(key(selected)) ? key(selected) : "";
    const inlineDraft = Boolean((docked || projectTransfer) && draft !== null && !sourceLocationDraft && !session);
    selectionRow.hidden = Boolean(docked) || listed.length < 2;
    selection.disabled = pending || hasWork();
    switchHint.hidden = Boolean(docked) || !hasWork() || listed.length < 2;
    sourceName.textContent = snapshot?.sourceName || entry?.filename || "";
    heading.textContent = externalFile ? (japanese ? "外部YAMLファイル" : "External YAML file") : entry?.dialogTitle?.[String(locale).startsWith("ja") ? "ja" : "en"] || text.neutralTitle;
    const location = sourceLocationDraft || {kind: entry?.dataSource?.kind === "url" ? "url" : "embedded-file", url: entry?.dataSource?.url || ""};
    sourceControls.hidden = !entry?.sourceLocationEditable;
    sourceLocation.value = location.kind;
    if (doc.activeElement !== sourceURL) sourceURL.value = location.url || "";
    sourceURL.hidden = location.kind !== "url";
    sourceLocation.disabled = pending || inlineDraft || Boolean(session) || active !== "source" || selectedRepresentation !== "source";
    sourceURL.disabled = sourceLocation.disabled;
    sourceLoad.disabled = sourceLocation.disabled || !sourceLocationDraft;
    sourceHint.hidden = entry?.dataSource?.kind !== "url" && location.kind !== "url";
    saveButton.textContent = externalFile ? (japanese ? "保存" : "Save") : sourceLocationDraft || entry?.dataSource?.kind === "url" ? text.sourceSave : text.save;
    for (const [link, value] of [[docsLink, entry?.docsURL], [schemaLink, entry?.schema?.id]] as const) {
      let url = null;
      try {
        if (value && new URL(value).protocol === "https:") url = value;
      } catch {
        /* Invalid metadata cannot create a navigation target. */
      }
      link.hidden = !url;
      if (url) link.href = url;
      else link.removeAttribute("href");
    }
    editButton.hidden = externalFile;
    editButton.disabled =
      pending ||
      !availability.available ||
      !bridge ||
      inlineDraft ||
      active !== "source" ||
      Boolean(conversionRequest) ||
      Boolean(sourceLocationDraft) || entry?.dataSource?.kind === "url";
    closeButton.disabled = commitLocked;
    cancelButton.disabled = commitLocked;
    saveButton.disabled =
      pending ||
      !availability.available ||
      (externalFile && draft === null) ||
      (!hasWork() && Boolean(error.textContent)) ||
      !displayedPreviewMatches() ||
      (Boolean(sourceLocationDraft) && !preparedSourceLocation);
    representationOptions = formatOptions(entry);
    if (!selectedRepresentation) selectedRepresentation = active;
    const selectedOption = representationOptions.get(selectedRepresentation);
    if (
      !converting &&
      selectedRepresentation !== active &&
      (!selectedOption || selectedOption.available === false)
    ) {
      selectedRepresentation = active;
      conversionRequest = null;
      showError(new Error(text.conversionUnavailable));
      return render();
    }
    conversionRequest =
      selectedRepresentation === active
        ? null
        : selectedOption?.request || null;
    if (conversionRequest && !sourceLocationDraft && !externalFile)
      saveButton.textContent = text.switchTo(formatLabel(selectedRepresentation, entry));
    const batch = projectConversion(listed, entry);
    conversionScope.hidden = !batch;
    conversionScope.disabled = saveButton.disabled || confirmation.open;
    if (batch) {
      projectConversionButton.textContent = text.convertProject(batch.count);
      if (conversionScope.parentElement !== saveGroup) saveGroup.append(conversionScope, scopeMenu);
    } else {
      conversionScope.remove();
      scopeMenu.remove();
    }
    if (!batch || conversionScope.disabled) closeScopeMenu();
    const hasDetails = representationOptions.has("schema-blocks") && representationOptions.has("yaml-blocks");
    const detailsNeeded = active === "yaml-blocks" || selectedRepresentation === "yaml-blocks";
    const showDetails = detailsOpen || detailsNeeded;
    detailsButton.hidden = !hasDetails || detailsNeeded;
    detailsButton.setAttribute("aria-expanded", String(showDetails));
    const views = [...representationOptions];
    if (hasDetails) {
      const [details] = views.splice(views.findIndex(([kind]) => kind === "yaml-blocks"), 1);
      if (showDetails) views.push(details);
    }
    tablist.replaceChildren(
      ...views.map(([kind, item], index) => {
        const tab = button(item.label);
        tab.id = id(`twpe-yaml-format-${index}`);
        tab.dataset.kind = kind;
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-controls", panel.id);
        tab.setAttribute(
          "aria-selected",
          String(kind === selectedRepresentation),
        );
        tab.tabIndex = kind === selectedRepresentation ? 0 : -1;
        tab.disabled =
          pending ||
          !availability.available ||
          item.available === false ||
          (Boolean(session) && kind !== active) ||
          (inlineDraft && kind !== "source") ||
          (Boolean(sourceLocationDraft) && kind !== "source");
        if (item.reason) tab.title = item.reason;
        if (kind === active) {
          const savedIcon = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
          savedIcon.classList.add("twpe-yaml-saved-format");
          savedIcon.setAttribute("viewBox", "0 0 20 20");
          savedIcon.setAttribute("aria-hidden", "true");
          const check = doc.createElementNS("http://www.w3.org/2000/svg", "path");
          check.setAttribute("d", "M4 10l4 4 8-8");
          savedIcon.append(check);
          tab.append(savedIcon);
          tab.title = item.reason ? `${text.active}\n${item.reason}` : text.active;
          tab.setAttribute("aria-description", text.active);
        }
        return tab;
      }),
    );
    const selectedTab = [...tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      (tab) => tab.dataset.kind === selectedRepresentation,
    );
    if (selectedTab) panel.setAttribute("aria-labelledby", selectedTab.id);
    if (focusedTab)
      [...tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
        .find((tab) => tab.dataset.kind === focusedTab && !tab.disabled)
        ?.focus();
    activeNote.textContent = text.convertHint;
    activeNote.hidden = selectedRepresentation === active;
    externalHint.hidden = !session;
    preview.readOnly = !docked || pending || !availability.available || Boolean(session) ||
      Boolean(sourceLocationDraft) || entry?.dataSource?.kind === "url" ||
      active !== "source" || selectedRepresentation !== "source" || !displayedPreviewMatches();
    preview.setAttribute("aria-label", entry?.format === "json" ? text.rawJSON : text.rawYAML);
    sourcePreview.hidden = selectedRepresentation !== "source";
    preview.hidden = selectedRepresentation !== "source";
    blockPreview.hidden = selectedRepresentation === "source";
    previewLoading.hidden = !previewPending;
    editButton.disabled ||= selectedRepresentation !== "source";
    const editReason = externalFile || !companionChecked || !availability.available || session ||
        sourceLocationDraft || entry?.dataSource?.kind === "url" ? ""
      : !bridge ? text.localOnly
      : active !== "source" ? text.editNeedsSource(formatLabel("source", entry))
      : inlineDraft ? text.editNeedsSave : "";
    editHint.textContent = editReason;
    editHint.hidden = !editReason;
    if (editReason) editButton.setAttribute("aria-describedby", editHint.id);
    else editButton.removeAttribute("aria-describedby");
    if (copyTransfer && pasteTransfer) {
      copyTransfer.hidden = pasteTransfer.hidden = !embeddedYaml(entry);
      copyTransfer.disabled = pasteTransfer.disabled = !canTransfer();
    }
    if (replacementNotice) showStatus(text.replaced);
    else if (adapter && !availability.available && !pending && !converting)
      status.textContent = `${text.unavailable}${availability.reason ? ` ${availability.reason}` : ""}`;
    else if (status.textContent !== actionStatus)
      status.textContent = actionStatus;
    status.hidden = !status.textContent;
    hatEntry?.refresh();
    if (adapter && snapshot && !pending && !samePreviewAttempt())
      void loadPreview();
  }
  async function request(route: string, options: RequestInit = {}) {
    const response = await fetcher(`/__twpe_yaml${route}`, {
      ...options,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(bridge?.token ? { "X-TWPE-Yaml-Token": bridge.token } : {}),
        ...options.headers,
      },
    });
    let value;
    try {
      value = await response.json();
    } catch {
      throw new Error(text.localOnly);
    }
    if (!response.ok) {
      const cause = Object.assign(new Error(value.error || text.failed), {code: value.code});
      throw cause;
    }
    return value;
  }
  function endSession(id?: string) {
    if (id && bridge)
      request(`/sessions/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }).catch(() => {});
  }
  function capture() {
    if (!adapter) throw new Error(text.unavailable);
    snapshot = adapter.capture();
    if (typeof snapshot?.source !== "string")
      throw new Error("The document owner did not supply source text.");
    draft = null;
    resetPreview();
    preview.value = "";
    replacementNotice = false;
    selectedRepresentation = metadata()?.activeRepresentation || "source";
  }
  function clearWork() {
    epoch++;
    resetPreview();
    pending = false;
    commitLocked = false;
    converting = false;
    if (confirmation.open) confirmation.close();
    confirmRequested = null;
    closing = false;
    selectedRepresentation = null;
    detailsOpen = false;
    endSession(session?.id);
    session = null;
    draft = null;
    conversionRequest = null;
    sourceLocationDraft = null;
    preparedSourceLocation = null;
    snapshot = null;
    adapter?.dispose();
    adapter = null;
    selected = null;
    previewRequest = undefined;
    preview.value = "";
  }
  function closeDialog() {
    if (dialog.open) {
      ignoredCloseEvents++;
      dialog.close();
    }
  }
  function restoreFocus() {
    if (opener?.isConnected) opener.focus();
  }
  function cancelWork() {
    if (commitLocked || disposed) return;
    clearWork();
    error.textContent = "";
    replacementNotice = false;
    showStatus(text.ready);
    render();
    closeDialog();
    if (docked) docked.close();
    else restoreFocus();
  }
  function finishSaved() {
    if (externalFile && !closing) {
      capture();
      showStatus(japanese ? "元のYAMLファイルに保存しました。" : "Saved to the original YAML file.");
      render();
      return;
    }
    clearWork();
    error.textContent = "";
    replacementNotice = false;
    showStatus(text.saved);
    render();
    closeDialog();
    if (docked) docked.close();
    else restoreFocus();
  }
  function invalidate() {
    if (disposed || converting || externalFile) return;
    if (docked) return docked.close();
    const editing = Boolean(snapshot || session || conversionRequest);
    clearWork();
    if (editing) replacementNotice = true;
    error.textContent = "";
    showStatus(replacementNotice ? text.replaced : text.ready);
    render();
  }
  async function operate(operation: (generation: number, owner: DocumentAdapter) => Promise<void>, failure = text.failed) {
    if (pending || disposed || !adapter) return;
    const generation = epoch,
      owner = adapter;
    pending = true;
    error.textContent = "";
    render();
    try {
      await operation(generation, owner);
    } catch (cause) {
      if (current(generation, owner)) {
        showStatus(failure);
        showError(cause, failure);
      }
    } finally {
      if (current(generation, owner)) {
        pending = false;
        commitLocked = false;
        if (externalFile) closing = false;
        render();
      }
    }
  }
  async function activate(reference: DocumentReference, request?: YamlPreviewRequest) {
    if (disposed || pending || hasWork()) return;
    let next: DocumentAdapter | undefined, refusal: unknown;
    try {
      next = createEmbeddedYamlDocument(vm, reference, registry);
      const state = next.inspect();
      if (!state.available) refusal = state.reason ? new Error(state.reason) : null;
    } catch (cause) {
      refusal = cause;
    }
    // The registry or owner decides a refusal; the dialog shows its reason and writes nothing.
    if (refusal !== undefined || !next) {
      next?.dispose();
      showError(refusal, text.unavailable);
      render();
      return;
    }
    clearWork();
    adapter = next;
    selected = reference;
    previewRequest = request;
    const generation = epoch;
    pending = true;
    render();
    try {
      await next.loadSource?.();
      if (!current(generation, next)) return;
      capture();
      showStatus(text.ready);
    } catch (cause) {
      if (current(generation, next)) showError(cause);
    } finally {
      if (current(generation, next)) {pending = false; render();}
    }
  }
  function requestClose() {
    if (disposed || commitLocked || (docked && pending)) return;
    if (!docked || !hasWork()) return cancelWork();
    if (confirmation.open) return;
    closing = true;
    confirmationMessage.textContent = text.confirmClose;
    confirmationOK.textContent = text.saveAndClose;
    confirmationOK.disabled = saveButton.disabled;
    confirmationDiscard.hidden = false;
    confirmation.showModal();
    confirmationCancel.focus();
  }
  function editSource() {
    if (preview.readOnly || !previewReady || !snapshot) return;
    draft = preview.value === snapshot.source.replace(/\r\n?/g, "\n") ? null : preview.value;
    previewReady.source = draft ?? snapshot.source;
    error.textContent = "";
    showStatus(text.ready);
    render();
  }
  function embeddedYaml(entry: ReturnType<typeof metadata>) {
    return Boolean(entry && entry.format !== "json" &&
      (entry.format === "yaml" || /\.ya?ml$/i.test(entry.filename)) && entry.dataSource?.kind !== "url");
  }
  function canTransfer() {
    const entry = metadata();
    return Boolean(!disposed && dialog.open && !pending && !session && !sourceLocationDraft && !conversionRequest &&
      embeddedYaml(entry) && (!entry?.activeRepresentation || entry.activeRepresentation === "source") &&
      selectedRepresentation === "source" && displayedPreviewMatches() && inspect().available);
  }
  function transferJSON(source: string) {
    return JSON.stringify({format: "turbowarp-yaml", version: 1, source});
  }
  function importTransfer(read: () => string | null | Promise<string | null>) {
    if (!canTransfer() || !snapshot) return;
    const saved = snapshot;
    void operate(async (generation, owner) => {
      const raw = await read();
      if (raw === null || !current(generation, owner)) return;
      const value = JSON.parse(raw);
      if (value?.format !== "turbowarp-yaml" || value.version !== 1 || typeof value.source !== "string") {
        throw new Error(japanese ? "作品間転送用の YAML 形式が無効です" : "Invalid YAML transfer");
      }
      if (new TextEncoder().encode(value.source).byteLength > 4194304) throw new Error(text.tooLarge);
      await owner.prepare(saved, value.source);
      if (!current(generation, owner) || !previewReady) return;
      draft = value.source === saved.source ? null : value.source;
      previewReady.source = draft ?? saved.source;
      preview.value = previewReady.source;
      showStatus(text.ready);
    });
  }
  if (projectTransfer && copyTransfer && pasteTransfer) {
    copyTransfer.addEventListener("click", () => {
      if (!canTransfer() || !previewReady) return;
      const source = previewReady.source;
      void projectTransfer.copy(transferJSON(source), source).catch(cause => showError(cause));
    });
    pasteTransfer.addEventListener("click", () => importTransfer(() => projectTransfer.read()));
    copyTransfer.addEventListener("dragstart", event => {
      if (!event.isTrusted || !canTransfer() || !previewReady || !event.dataTransfer) {
        event.preventDefault();
        return;
      }
      try {
        projectTransfer.drag(event.dataTransfer, transferJSON(previewReady.source));
      } catch (cause) {
        event.preventDefault();
        showError(cause);
      }
    });
    sourcePreview.addEventListener("dragover", event => {
      if (event.isTrusted && event.dataTransfer && canTransfer() && projectTransfer.accepts(event.dataTransfer)) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }
    });
    sourcePreview.addEventListener("drop", event => {
      if (!event.isTrusted || !event.dataTransfer || !canTransfer()) return;
      try {
        const raw = projectTransfer.drop(event.dataTransfer);
        if (raw === null) return;
        event.preventDefault();
        event.stopPropagation();
        importTransfer(() => raw);
      } catch (cause) {
        showError(cause);
      }
    });
  }
  function applyPreviewRange() {
    if (!previewRequest || selectedRepresentation !== "source" || !displayedPreviewMatches()) return;
    const {range, replacement} = previewRequest;
    previewRequest = undefined;
    if (replacement) {
      const changed = replaceYamlSourceRange(previewReady!.source, range, replacement.source, replacement.text);
      if (hasWork() || changed === undefined) {
        showError(new Error(japanese ? "YAML が変更されています。もう一度検索してください。" :
          "The YAML has changed. Search again before replacing."));
        return;
      }
      draft = changed === previewReady!.source ? null : changed;
      previewReady!.source = changed;
      preview.value = changed;
      showStatus(japanese ? "置換内容を確認し、保存してください。" : "Review the replacement and save it.");
      render();
      const expectedText = normalizeYamlLineEndings(replacement.text);
      selectYamlPreviewRange(preview, {start: range.start, end: range.start + expectedText.length, expectedText});
      return;
    }
    selectYamlPreviewRange(preview, range);
  }
  function revealPreview(request: YamlPreviewRequest) {
    if (disposed || ((request.replacement || selectedRepresentation !== "source") && hasWork())) return false;
    previewRequest = request;
    if (selectedRepresentation !== "source" && !pending) chooseFormat("source");
    applyPreviewRange();
    return true;
  }
  function createPanelRequest(reference: DocumentReference, request?: YamlPreviewRequest) {
    if (disposed || docked) return;
    const entry = entries().find(item => same(item.reference, reference));
    if (entry && embeddedYaml(entry)) {
      return {
          reference,
          filename: entry.filename,
          mount(element: HTMLElement, close: () => void) {
            const editor = mountYamlEditor({vm, getScratch, registry, readReference, document: doc, fetch: fetchOption, language: locale,
              projectTransfer},
              {element, close});
            const reveal = editor.revealPreview;
            panelPreviews.set(key(reference), reveal);
            void editor.open(reference, request?.range);
            if (request?.replacement) reveal(request);
            return {
              requestClose: editor.requestClose,
              dispose() {
                if (panelPreviews.get(key(reference)) === reveal) panelPreviews.delete(key(reference));
                editor.dispose();
              },
            };
          },
      };
    }
  }
  function getPanelRequest(reference: DocumentReference) {
    return createPanelRequest(reference);
  }
  function requestYamlPreview(reference: DocumentReference, request: YamlPreviewRequest) {
    const entry = entries().find(item => same(item.reference, reference));
    if (disposed || !isYaml(entry) || entry.available === false || (request.replacement && !embeddedYaml(entry)) ||
        (entry.activeRepresentation && entry.activeRepresentation !== "source")) return false;
    if (dialog.open) {
      if (same(selected, reference)) return revealPreview(request);
      if (docked || pending || hasWork()) return false;
    } else {
      const mounted = panelPreviews.get(key(reference));
      const panel = createPanelRequest(reference, request);
      if (panel && openPanel?.(panel)) return mounted ? mounted(request) : true;
      opener = doc.activeElement as HTMLElement | null;
      showDialog();
    }
    void activate(reference, request);
    return true;
  }
  async function openFromHat(anchor: {element: HTMLElement | SVGElement; reference?: DocumentReference; error?: unknown}) {
    if (disposed || pending || dialog.open) return;
    const request = !anchor.error && anchor.reference && getPanelRequest(anchor.reference);
    if (request && openPanel?.(request)) return;
    opener = anchor.element;
    error.textContent = "";
    showDialog();
    if (anchor.error) {
      showError(anchor.error);
      return;
    }
    // Cancelling a dialog ends its private work. A new opening always captures live Editor state.
    await activate(anchor.reference!);
  }
  closeButton.addEventListener("click", requestClose);
  cancelButton.addEventListener("click", requestClose);
  preview.addEventListener("input", editSource);
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (!commitLocked) requestClose();
  });
  dialog.addEventListener("close", () => {
    if (ignoredCloseEvents) {
      ignoredCloseEvents--;
      return;
    }
    if (converting) return;
    if (!disposed) {
      clearWork();
      render();
      restoreFocus();
    }
  });
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  dialog.addEventListener("keyup", (event) => event.stopPropagation());
  selection.addEventListener("change", () => {
    const reference = optionReferences.get(selection.value);
    if (reference) void activate(reference);
  });
  editButton.addEventListener("click", () =>
    operate(async (generation, owner) => {
      if (session) {
        showStatus(text.starting);
        await request(`/sessions/${encodeURIComponent(session!.id)}`, {method: "POST"});
        if (current(generation, owner)) showStatus(text.editing);
        return;
      }
      capture();
      showStatus(text.starting);
      const entry = metadata(),
        sourceName = snapshot!.sourceName || entry?.filename;
      const created = await request("/sessions", {
        method: "POST",
        body: JSON.stringify({
          source: snapshot!.source,
          sourceName,
          ...(entry?.format ? { format: entry.format } : {}),
          ...(entry?.schema ? { schema: entry.schema } : {}),
        }),
      });
      if (!current(generation, owner)) {
        endSession(created.id);
        return;
      }
      session = created;
      showStatus(text.editing);
    }),
  );
  async function readWorkcopy(generation: number, owner: DocumentAdapter) {
    const saved = await request(`/sessions/${encodeURIComponent(session!.id)}`);
    if (!current(generation, owner)) return null;
    if (typeof saved.source !== "string") throw new Error(text.failed);
    if (
      new TextEncoder().encode(saved.source).byteLength >
      Math.min(bridge!.maxSourceBytes || 4194304, 4194304)
    )
      throw new Error(text.tooLarge);
    draft = saved.source;
    previewGeneration++;
    previewAttempt = { owner, snapshot: snapshot!, kind: "source" };
    previewPending = false;
    previewReady = { owner, snapshot: snapshot!, kind: "source", source: draft! };
    preview.value = draft!;
    if (typeof saved.revision === "number") session!.revision = saved.revision;
    return saved.source;
  }
  detailsButton.addEventListener("click", () => {
    detailsOpen = !detailsOpen;
    render();
  });
  tablist.addEventListener("click", (event) => {
    const tab = (event.target as Element).closest<HTMLButtonElement>("[role=tab]");
    if (tab && !tab.disabled) chooseFormat(tab.dataset.kind!);
  });
  tablist.addEventListener("keydown", (event) => {
    const tab = (event.target as Element).closest<HTMLButtonElement>("[role=tab]");
    if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
      return;
    const tabs = [...tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]')].filter((item) => !item.disabled),
      index = tabs.indexOf(tab);
    if (index < 0) return;
    event.preventDefault();
    event.stopPropagation();
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? tabs.length - 1
          : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) %
            tabs.length;
    chooseFormat(tabs[next].dataset.kind!);
  });
  function dismissConfirmation() {
    const batch = confirmRequested?.projectCount !== undefined;
    confirmRequested = null;
    closing = false;
    if (confirmation.open) confirmation.close();
    (batch && !conversionScope.hidden ? conversionScope : saveButton).focus();
  }
  confirmationCancel.addEventListener("click", dismissConfirmation);
  confirmationClose.addEventListener("click", dismissConfirmation);
  confirmationDiscard.addEventListener("click", cancelWork);
  confirmation.addEventListener("cancel", (event) => {
    event.preventDefault();
    event.stopPropagation();
    dismissConfirmation();
  });
  confirmation.addEventListener("keydown", (event) => event.stopPropagation());
  confirmation.addEventListener("keyup", (event) => event.stopPropagation());
  confirmationOK.addEventListener("click", () => {
    if (closing) {
      dismissConfirmation();
      if (externalFile) closing = true;
      saveButton.click();
      return;
    }
    const requested = confirmRequested;
    confirmRequested = null;
    confirmation.close();
    if (
      requested &&
      requested.epoch === epoch &&
      selectedRepresentation === requested.target
    )
      void saveRepresentation(requested.projectCount);
  });
  async function saveRepresentation(projectCount?: number) {
    if (pending || !conversionRequest || !adapter || !displayedPreviewMatches())
      return;
    const generation = epoch,
      owner = adapter,
      reference = selected!,
      singleRequest = { ...conversionRequest },
      batch = projectCount === undefined ? null : projectConversion(),
      requested = batch?.request ?? singleRequest;
    if (projectCount !== undefined && batch?.count !== projectCount) {
      showError(new Error(text.conversionUnavailable));
      return;
    }
    let commitStarted = false;
    pending = true;
    error.textContent = "";
    showStatus(text.preparingConversion);
    render();
    if (!conversionRequest) {
      pending = false;
      render();
      return;
    }
    try {
      const prepared = await owner.prepareRepresentation!(snapshot!, requested);
      if (!current(generation, owner)) return;
      const capability = formatOptions().get(selectedRepresentation!);
      const latestBatch = batch && projectConversion();
      if (
        !conversionRequest ||
        !capability ||
        capability.available === false ||
        JSON.stringify(capability.request) !== JSON.stringify(singleRequest) ||
        (latestBatch?.count ?? undefined) !== projectCount
      )
        throw new Error(text.conversionUnavailable);
      if (
        !prepared ||
        typeof prepared.summary !== "string" ||
        !prepared.summary
      )
        throw new Error("The owner did not provide a conversion summary.");
      commitStarted = true;
      commitLocked = true;
      converting = true;
      showStatus(text.saving);
      render();
      closeDialog();
      await owner.commitRepresentation!(snapshot!, prepared);
      if (!current(generation, owner)) return;
      try {
        focusDocumentReference({ vm, registry, readReference, reference });
      } catch {
        /* Focus is a visual improvement, not part of the owner transaction. */
      }
      finishSaved();
    } catch (cause) {
      if (!disposed && epoch === generation) {
        if (commitStarted) {
          // A failed load may consume its candidate and roll back to a fresh project.
          conversionRequest = null;
          try {
            const next = createEmbeddedYamlDocument(vm, reference, registry);
            owner.dispose();
            adapter = next;
            selected = reference;
            capture();
            if (typeof cause === 'object' && cause !== null && 'rollbackSucceeded' in cause && cause.rollbackSucceeded === true) {
              conversionRequest = singleRequest;
              selectedRepresentation =
                singleRequest.direction === "to-source" ? "source" : singleRequest.kind;
            }
          } catch {
            /* Preserve the last preview when the owner cannot be resolved. */
          }
        }
        showStatus(text.saveFailed);
        showError(cause, text.saveFailed);
      }
    } finally {
      if (!disposed && epoch === generation) {
        converting = false;
        pending = false;
        commitLocked = false;
        render();
        if (!dialog.open) showDialog();
        if (error.textContent) error.focus();
      }
    }
  }
  const changeSourceLocation = () => {
    sourceLocationDraft = {kind: sourceLocation.value as 'embedded-file' | 'url', ...(sourceLocation.value === "url" ? {url: sourceURL.value} : {})};
    preparedSourceLocation = null;
    draft = null;
    showStatus(text.sourceNeedsPreview);
    resetPreview();
    render();
  };
  sourceLocation.addEventListener("change", changeSourceLocation);
  sourceURL.addEventListener("input", changeSourceLocation);
  sourceLoad.addEventListener("click", () => {
    if (!sourceLocationDraft || !adapter?.prepareDataSource) return;
    const requested = {...sourceLocationDraft};
    void operate(async (generation, owner) => {
      const candidate = await owner.prepareDataSource!(snapshot!, requested);
      if (!current(generation, owner) || JSON.stringify(requested) !== JSON.stringify(sourceLocationDraft)) return;
      preparedSourceLocation = candidate;
      draft = candidate.source;
      resetPreview();
      showStatus(text.ready);
    });
  });
  function confirmConversion(projectCount?: number) {
    confirmRequested = {epoch, target: selectedRepresentation, projectCount};
    confirmationOK.textContent = text.convertConfirm;
    confirmationOK.disabled = false;
    confirmationDiscard.hidden = true;
    const label = formatLabel(selectedRepresentation!);
    confirmationMessage.textContent = projectCount === undefined
      ? text.confirmConversion(label)
      : text.confirmProject(projectCount, label);
    confirmation.showModal();
    confirmationCancel.focus();
  }
  projectConversionButton.addEventListener("click", () => {
    const batch = projectConversion();
    if (batch && !saveButton.disabled && !confirmation.open) {
      closeScopeMenu();
      confirmConversion(batch.count);
    }
  });
  saveButton.addEventListener("click", () => {
    if (sourceLocationDraft || metadata()?.dataSource?.kind === "url") {
      if (sourceLocationDraft && !preparedSourceLocation) return;
      void operate(async (generation, owner) => {
        const candidate = preparedSourceLocation || await owner.prepareDataSource!(snapshot!, {kind: "url", url: metadata()!.dataSource!.url});
        if (!current(generation, owner)) return;
        commitLocked = true;
        render();
        owner.commitDataSource!(snapshot!, candidate);
        if (current(generation, owner)) finishSaved();
      }, text.saveFailed);
      return;
    }
    if (conversionRequest) {
      if (pending || confirmation.open || !displayedPreviewMatches()) return;
      const target = formatOptions().get(selectedRepresentation!);
      if (!target || target.available === false) {
        render();
        return;
      }
      if (hasUnappliedBlocks()) confirmConversion();
      else void saveRepresentation();
      return;
    }
    if (!session) {
      if (!displayedPreviewMatches()) return;
      void operate(async (generation, owner) => {
        const active = metadata()?.activeRepresentation || "source";
        if (active === "source") {
          // Apply the edited source to the current project, retaining playback and unrelated edits.
          // A changed source or replaced project is never silently overwritten.
          const saveSnapshot = owner.capture();
          if (saveSnapshot.source !== snapshot!.source || saveSnapshot.sourceName !== snapshot!.sourceName)
            throw new Error(text.sourceChanged);
          const prepared = await owner.prepare(saveSnapshot, previewReady!.source);
          if (!current(generation, owner)) return;
          commitLocked = true;
          render();
          await owner.commit(saveSnapshot, prepared);
        } else {
          if (
            typeof owner.prepareRepresentation !== "function" ||
            typeof owner.commitRepresentation !== "function"
          )
            throw new Error(text.validationUnavailable);
          const prepared = await owner.prepareRepresentation!(snapshot!, {
            kind: active,
            direction: "from-source",
          });
          if (!current(generation, owner)) return;
          commitLocked = true;
          converting = true;
          render();
          closeDialog();
          try {
            await owner.commitRepresentation!(snapshot!, prepared);
          } catch (cause) {
            if (current(generation, owner) && !dialog.open) showDialog();
            throw cause;
          } finally {
            converting = false;
          }
        }
        if (current(generation, owner)) finishSaved();
      }, text.saveFailed);
      return;
    }
    void operate(async (generation, owner) => {
      showStatus(text.saving);
      const source = await readWorkcopy(generation, owner);
      if (!current(generation, owner) || source === null) return;
      const prepared = await owner.prepare(snapshot!, source);
      if (!current(generation, owner)) return;
      commitLocked = true;
      render();
      await owner.commit(snapshot!, prepared);
      if (current(generation, owner)) finishSaved();
    }, text.saveFailed);
  });
  const refreshExternalPreview = () => {
    if (!session || pending || !dialog.open) return;
    void operate(async (generation, owner) => {
      await readWorkcopy(generation, owner);
    });
  };
  const protectDraft = (event: BeforeUnloadEvent) => {
    if (!hasWork() && !commitLocked) return;
    event.preventDefault();
    event.returnValue = "";
  };
  if (externalFile) win.addEventListener("beforeunload", protectDraft);
  else win.addEventListener("focus", refreshExternalPreview);
  const projectEvents = typeof vm.runtime?.on === "function" ? vm.runtime : vm;
  projectEvents.on?.("PROJECT_LOADED", invalidate);
  vm.runtime?.on?.("RUNTIME_DISPOSED", invalidate);
  const unsubscribe = registry.subscribe(render);
  showStatus(text.ready);
  render();
  if (!docked) hatEntry = attachEmbeddedYamlHat({
    vm,
    registry,
    readReference,
    window: win,
    getScratch: getScratch || (() => win.Scratch),
    label: hatLabel,
    canOpen: () => !disposed && !pending && !dialog.open,
    onOpen: openFromHat,
    onError: (cause) =>
      console.error("Could not attach the document hat icon.", cause),
  });
  // A host that passes its own fetch supplies the bridge; otherwise only a loopback page can reach the companion.
  const askCompanion = !externalFile && (fetchOption !== undefined || canReachCompanion(win.location));
  const ready = externalFile ? Promise.resolve() : !askCompanion
    ? Promise.resolve().then(() => {
      companionChecked = true;
      if (!disposed) render();
    })
    : request("/config")
    .then((config) => {
      if (disposed) return;
      if (config.available !== true || typeof config.token !== "string")
        throw new Error(text.localOnly);
      bridge = config;
      companionChecked = true;
      render();
    })
    .catch(() => {
      companionChecked = true;
      if (!disposed) render();
    });
  return {
    dialog,
    ready,
    requestClose,
    getPanelRequest,
    getSearchableYamlDocuments: () => disposed ? [] : readSearchableYamlDocuments(vm, registry, readReference),
    openYamlPreview: (reference: DocumentReference, range: YamlPreviewRange) => requestYamlPreview(reference, {range}),
    stageYamlReplacement: (reference: DocumentReference, range: YamlPreviewRange, source: string, text: string) =>
      requestYamlPreview(reference, {range, replacement: {source, text}}),
    revealPreview,
    subscribePanelRequests: (listener: () => void) => registry.subscribe(listener),
    async open(reference: DocumentReference, range?: YamlPreviewRange) {
      if (disposed || dialog.open) return;
      showDialog();
      await activate(reference, range ? {range} : undefined);
    },
    refresh: () => {
      render();
      hatEntry?.refresh();
    },
    getState: () => ({
      pending,
      commitLocked,
      reference: selected! && { ...selected },
      session: session ? { id: session!.id, revision: session.revision } : null,
      hasDraft: draft !== null,
      hasConversionRequest: Boolean(conversionRequest),
      selectedRepresentation,
      confirmationOpen: confirmation.open,
      previewPending,
      previewKind: displayedPreviewMatches() ? previewReady!.kind : null,
      available: inspect().available,
    }),
    dispose() {
      if (disposed) return;
      clearWork();
      disposed = true;
      unsubscribe();
      win.removeEventListener("focus", refreshExternalPreview);
      win.removeEventListener("beforeunload", protectDraft);
      projectEvents.off?.("PROJECT_LOADED", invalidate);
      vm.runtime?.off?.("RUNTIME_DISPOSED", invalidate);
      hatEntry?.dispose();
      if (dialogWindow) dialogWindow.dispose();
      confirmation.remove();
      dialog.remove();
    },
  };
}

