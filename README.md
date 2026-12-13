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

## Save and conversion behavior

Tab previews run asynchronously and discard obsolete responses. Save reuses the exact candidate produced for the current preview. Cancel and close leave the VM unchanged.

Save delegates validation and differential updates to the document owner. It updates the affected document metadata and blocks without compressing/reloading the entire SB3 or stopping the project. Downloading an SB3 remains the GUI's standard file operation.

An HTTPS source is fetched for preview. Save reuses the validated fetched candidate; importing that source into the SB3 also uses the owner's candidate and commit protocol.

## External editing

```sh
npx @kubohiroya/turbowarp-document-editor --site-dir /absolute/path/to/built-gui
```

The companion opens `/editor.html` by default. Distributions can inject `publicPath` and `editorPath` through `startDocumentEditorHost`. External edits are not applied to the project until the dialog's Save action.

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
