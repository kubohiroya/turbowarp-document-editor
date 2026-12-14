# turbowarp-document-editor

Reusable document editing UI and a local external-editor companion for TurboWarp GUI hosts.

[日本語](README.ja.md)

## Architecture

| Package | Responsibility |
| --- | --- |
| `turbowarp-document-source` | References and update candidates for SB3 files, HTTPS sources, YAML blocks, and schema-specific blocks |
| `turbowarp-document-editor` | Document dialog, asynchronous previews, conversion confirmation, validation/save actions, and external editing |
| scratch-gui fork | Mounts the UI and supplies the VM, Blockly, language, and startup flags |
| `turbowarp-plus-editor` | Pins, builds, and distributes the GUI |

This package does not depend on the GUI, distribution site, or Kamishibai App. A document owner registers its schema, guide URL, localized title, conversions, validation, and project updates. For example, the Kamishibai owner supplies “Kamishibai script data”; other owners can use the neutral “Data source” title.

## Host integration

```ts
import {
  mountDocumentEditor,
  registerDocumentSourceRootHatShape
} from '@kubohiroya/turbowarp-document-editor';

registerDocumentSourceRootHatShape(Blockly);
const editor = mountDocumentEditor({
  vm,
  document,
  language: 'en',
  getScratch: () => ({vm, gui: {getBlockly: async () => Blockly}})
});

// Dispose when the host unmounts or replaces its VM.
editor.dispose();
```

There is no startup switch. What appears is decided by the registered providers: a hat gets its file icon when a provider owns its document, and source-location controls (file inside the SB3 or external URL) appear for documents whose provider marks their location as editable. A project without such a provider looks exactly as in upstream TurboWarp.

The package inserts its stylesheet once when mounted. Hosts that load CSS themselves can use `injectStyles: false` and `@kubohiroya/turbowarp-document-editor/style.css`. The dialogs take the shape of the Scratch GUI modal: a header band in the modal header colour with the title in the middle and round icon buttons (maximize, and × as the only close control; Esc does the same), a translucent 4px border with .5rem corners, and Cancel to the left of the primary action at the foot. Colours read the GUI theme's custom properties (`--ui-modal-background`, `--ui-modal-foreground`, `--ui-modal-header-background`, `--ui-modal-header-foreground`, `--ui-modal-overlay`, `--ui-white-transparent`, `--ui-black-transparent`, `--input-background`, `--ui-secondary`, `--link-color`, `--looks-secondary`), so the dialog follows light, dark and auto. Hosts that set none of them get the GUI's default light values through the fallbacks. The package keeps these rules in its own stylesheet and does not depend on the TurboWarp Plus Editor.

For Webpack 4, wrap the host configuration with `withDocumentEditorWebpack4` from `@kubohiroya/turbowarp-document-editor/webpack4`. The adapter resolves package subpaths and includes the compiled ESM in the host's existing Babel rule. GUI hosts consume generated JavaScript and declaration files; they do not need a TypeScript loader.

### Locating text in a YAML preview

`editor.getSearchableYamlDocuments()` returns the SB3 YAML files that the project's hats reference and that are available, each with its document reference, filename and text (line endings normalized to LF). `editor.openYamlPreview(reference, {start, end, expectedText})` opens that document and selects the half-open range `[start, end)` in UTF-16 code units. The return value says whether the request was accepted; the selection happens once the preview has loaded. When `expectedText` is given, the range is selected only if its text matches.

`editor.stageYamlReplacement(reference, range, source, text)` checks the matched range against the text found at search time and stages the replacement as a draft in the preview. Pass in `source` the LF-normalized text you got from the search. When the user saves, the document owner validates it and applies it to the project.

### Docked panels, YAML transfer and external YAML files

- `openPanel(request)` (an option of `mountDocumentEditor`): when the host supplies it, a YAML document opens as a panel in the host's dock (for example Dockview) instead of a modal dialog. `request` carries the document `reference`, `filename` and `mount(element, close)`; return `true` when the panel was opened.
- `projectTransfer` (an option of `mountDocumentEditor`: an object with `copy`, `read`, `drag`, `accepts` and `drop`, such as the one `createProjectJSONTransfer(window, 'yaml')` of `@kubohiroya/turbowarp-script-transfer` returns): adds "Copy or drag YAML" and "Paste YAML" buttons to the preview and accepts a dropped YAML payload, through the OS clipboard and drag data. It is meant for hosts such as TurboWarp Plus Desktop whose windows do not share an origin.
- `createExternalYamlMenuAction({vm, port, locale, openPanel, document})` returns `{label, open}`: a menu item, "Open external YAML file…", that opens a YAML file outside the project in a docked panel and saves back to that file. The host supplies `port` (`open()`, `save(id, revision, source)`, `close(id)`). The YAML is checked before saving, a stale draft is refused, and the file's BOM and CRLF line endings are kept. It needs `openPanel`; without a dock the file is closed again and an error is shown.
- `focusDocumentReference({vm, registry, readReference, reference})` (from `@kubohiroya/turbowarp-document-editor/focus-document`) selects the sprite or stage whose hat owns a document reference and returns `{targetId, rootId}`, or `null` when none does.

## Save and conversion behavior

Tab previews run asynchronously and discard obsolete responses. Save reuses the exact candidate produced for the current preview. Cancel and close leave the VM unchanged.

Save delegates validation and differential updates to the document owner. It updates the affected document metadata and blocks without compressing/reloading the entire SB3 or stopping the project. Downloading an SB3 remains the GUI's standard file operation.

An HTTPS source is fetched for preview. Save reuses the validated fetched candidate; importing that source into the SB3 also uses the owner's candidate and commit protocol.

## External editing

```sh
npx @kubohiroya/turbowarp-document-editor --site-dir /absolute/path/to/built-gui [--data-dir DIR] [--port PORT]
```

`--data-dir` chooses where the working copies and the private VSCode profile are kept (a new `twpe-yaml-*` folder is made inside it; the default is the system temporary directory, and it must lie outside the site). `--port` fixes the local port (0–65535; by default the OS picks one). On start the command prints the URL, the working-copy folder and the VSCode profile folder; Ctrl-C stops the host. Calling `startDocumentEditorHost` yourself also accepts `launchEditor` to replace the VSCode launch.

The companion opens `/editor.html` by default. Distributions can inject `publicPath` and `editorPath` through `startDocumentEditorHost`. External edits are not applied to the project until the dialog's Save action.

File tabs of a project folder can use the same host. `config.formats` lists the supported `yaml`, `json` and `text`. A `format: 'text'` session opens a working copy that keeps the file name (JavaScript, Markdown and so on) and sets no JSON Schema; the VSCode workspace file gets a `.txt` suffix so it opens as text. Fetching changes, restarting and ending a session use the same API as before, and the working copy is kept after the session ends. The existing YAML and JSON APIs are unchanged.

The host listens only on `127.0.0.1` and checks Origin, Host, and session tokens. It passes only private session files to VSCode and isolates each document's JSON Schema settings. Existing protocol names are retained for compatibility.

## TypeScript development

All maintained application, companion, integration-adapter, and test code is TypeScript. Build output is generated under `dist/`; ESM browser/Node entries, the CommonJS Webpack adapter, declaration files, and the stylesheet are included in the package.

```sh
npm ci
npm run typecheck
npm run build
npm test
npx playwright install chromium
npm run test:browser
npm run pack:check
```

Tests cover previews, differential commits, the companion host, Japanese/English layouts, narrow screens, window controls, cancellation, and asynchronous races. They stub native VSCode launch; they do not launch the desktop editor.

To roll back, disable the host's startup flags and reload, or restore the previous pinned package SHA. Existing SB3 documents and external working files remain intact.

## License

MPL-2.0. See [LICENSE](LICENSE), [NOTICE](NOTICE), and the [source provenance review](docs/license-provenance.md). The GUI distribution retains its own license obligations; dependency notices must be preserved.

## 0.4.1: editing scripts during playback

An automatically playing story can move its sprites while its source stays open for editing. Saving checks that the original source is unchanged, then applies the draft to the current project. Concurrent edits to the source itself are rejected and the draft is retained.

Validation covers type checking, 35 unit tests, 47 browser tests, and 13 checks in the real keyword-search tutorial, including editing, saving and reopening its source. To roll back, restore the host's 0.4.0 dependency and lockfile. See the [tutorial DSL migration](https://github.com/kubohiroya/turbowarp-plus-guides-intro/issues/5).
