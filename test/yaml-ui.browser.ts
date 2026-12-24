// SPDX-License-Identifier: MPL-2.0
import type {Browser, Page, Locator} from '@playwright/test';
import type {Server} from 'node:http';
import type {AddressInfo} from 'node:net';
import type {HostObject} from '../src/types.ts';
declare global {
 interface Window {fixture: HostObject; ui: HostObject; fixtureReady: boolean; download?: unknown; replaceProject(): void; oldPreparation: () => void; withoutCompanion?: boolean;}
}
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { createDocumentEditorSessions } from "../node/sessions.ts";

let browser: Browser, server: Server, directory: string, base: string;
const requests = [];
const harness = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><style>html,body{height:100%;margin:0}#app{height:100%;background:#eee}.fixture-gui-screen{position:absolute;inset:0;background:#eee}.fixture-gui-screen>svg{position:absolute;top:100px;left:50px}</style><link rel="stylesheet" href="yaml-editor/ui.css"></head><body><div id="app"><div class="fixture-gui-screen">Editor fixture<svg width="600" height="120"><g id="hat-icon"><rect width="50" height="40" fill="purple"/><text y="25" fill="white">One</text></g><g id="hat-two" transform="translate(100,0)"><rect width="50" height="40" fill="purple"/></g><g id="hat-pref" transform="translate(200,0)"><rect width="50" height="40" fill="blue"/></g><g id="flyout-icon" transform="translate(300,0)"><rect width="50" height="40" fill="gray"/></g><g id="other-icon" transform="translate(400,0)"><rect width="50" height="40" fill="green"/></g></svg></div></div><script type="module">
import {mountYamlEditor} from './yaml-editor/client.js';
import {getSourceDocumentRegistry as getProviderRegistry, encodeSourceDocumentReference as encodeReference} from './fixture-document.js';
const state=window.fixture={docs:{'notes:one':'theme: light','notes:two':'# user comment\\r\\ntitle: second\\r\\n','preferences:one':'{\"mode\":\"compact\"}\\r\\n'},sessions:{},calls:[],available:true,delayed:false,generation:0};
const listeners={},vmListeners={};const on=(map,name,fn)=>(map[name]??=new Set()).add(fn);const off=(map,name,fn)=>map[name]?.delete(fn);const emit=(map,name)=>[...(map[name]||[])].forEach(fn=>fn());
class FieldImage{constructor(element){this.fieldGroup_=element;this.imageElement_={tooltip:null}}setTooltip(value){this.imageElement_.tooltip=value}}
const references={'hat-one':{providerId:'notes',documentId:'one'},'hat-two':{providerId:'notes',documentId:'two'},'hat-pref':{providerId:'preferences',documentId:'one'}};
const makeBlock=(id,element,type,isInFlyout=false)=>({id,type,isInFlyout,isShadow:()=>false,isEditable:()=>true,getFieldValue:name=>name==='DOCUMENT'?encodeReference(references[id]||references['hat-one']):null,inputList:[{fieldRow:[new FieldImage(document.getElementById(element))]}]});
const blocks=[makeBlock('hat-one','hat-icon','notes_embeddedYaml'),makeBlock('hat-two','hat-two','notes_embeddedYaml'),makeBlock('hat-pref','hat-pref','preferences_embeddedYaml'),makeBlock('hat-flyout','flyout-icon','notes_embeddedYaml',true),makeBlock('other','other-icon','unrelated_extension')];
const workspaceListeners=new Set();const workspace={options:{readOnly:false},isFlyout:false,isDragging:()=>false,getAllBlocks:()=>blocks,getBlockById:id=>blocks.find(b=>b.id===id),addChangeListener:fn=>workspaceListeners.add(fn),removeChangeListener:fn=>workspaceListeners.delete(fn)};
const vm={editingTarget:{id:'stage',blocks:{getBlock:id=>{const b=blocks.find(b=>b.id===id);return b?{opcode:b.type,fields:{DOCUMENT:{value:encodeReference(references[id]||references['hat-one'])}}}:null}}},runtime:{on:(name,fn)=>on(listeners,name,fn),off:(name,fn)=>off(listeners,name,fn)},on:(name,fn)=>on(vmListeners,name,fn),off:(name,fn)=>off(vmListeners,name,fn),stopAll(){state.calls.push('stop')},async saveProjectSb3(){state.calls.push('save');return new Blob([JSON.stringify(state.docs)])}};
const blockly={FieldImage,Extensions:{register(name,callback){(state.shapeRegistrations??=[]).push(name);state.shapeCallback=callback}},getMainWorkspace:()=>workspace};
window.Scratch={vm,gui:{getBlockly:()=>new URLSearchParams(location.search).has('late')?new Promise(resolve=>{state.resolveBlocks=()=>resolve(blockly)}):Promise.resolve(blockly)}};
const registry=getProviderRegistry(vm);const openDocument=(providerId,documentId)=>{const documentKey=providerId+':'+documentId;let disposed=false;const candidates=new WeakMap();return{inspect(){if(state.conflictAt==='inspect')return{available:false,code:'PROJECT_CONFLICT',reason:'The project changed while this document was open.'};return{available:!disposed&&state.available,reason:state.unavailableReason||'This test document is unavailable.'}},capture(){if(disposed)throw new Error('Document disposed');return Object.freeze({source:state.docs[documentKey],sourceName:'settings.yml',generation:state.generation})},...(state.noPreview?{}:{async previewRepresentation(snapshot,request){(state.previewCalls??=[]).push(request.kind);if(state.recordPreviewPaint){const loading=[...document.querySelectorAll('.twpe-yaml-dialog [role=status]')].find(node=>node.textContent==='プレビューを表示しています…');(state.previewObservations??=[]).push({kind:request.kind,frame:state.previewPaintFrame||0,selected:document.querySelector('[role=tab][aria-selected=true]')?.dataset.kind,loading:!!loading&&!loading.hidden&&loading.getClientRects().length>0,saveDisabled:document.querySelector('.twpe-yaml-save').disabled})}if(state.delayPreviewKind===request.kind)await new Promise(resolve=>(state.previewResolvers??={})[request.kind]=resolve);if(state.previewConflict)throw Object.assign(Error('Project changed'),{code:'PROJECT_CONFLICT'});if(state.failPreviewKind===request.kind)throw Error('Preview unavailable');return{kind:request.kind,source:state.previewSource||state.docs[documentKey],blocks:{preview:{opcode:'fixture_preview',topLevel:true,parent:null,next:null,inputs:{},fields:{}}},rootIds:['preview'],blockDefinitions:[]}}}),async prepare(snapshot,source){state.calls.push('prepare:'+documentKey);if(state.conflictAt==='prepare')throw Object.assign(new Error('The project changed while this document was open.'),{code:'PROJECT_CONFLICT'});if(state.delayPrepare)await new Promise(resolve=>state.resolvePrepare=resolve);if(source==='bad yaml')throw new Error('Invalid YAML at line 1');if(snapshot.generation!==state.generation)throw new Error('Project changed');return{source}},async commit(snapshot,prepared){state.commitStarted=true;if(state.conflictAt==='commit')throw Object.assign(new Error('The project changed while this document was open.'),{code:'PROJECT_CONFLICT'});if(state.delayCommit)await new Promise(resolve=>state.resolveCommit=resolve);vm.stopAll();state.calls.push('commit:'+documentKey);if(state.pendingOwnerMetadata){state.ownerMetadata=structuredClone(state.pendingOwnerMetadata);delete state.pendingOwnerMetadata;}state.docs[documentKey]=prepared.source;return{source:prepared.source}},async prepareRepresentation(snapshot,request){state.lastRepresentationRequest=request;state.calls.push('prepare-representation:'+documentKey);if(state.delayRepresentationPrepare)await new Promise(resolve=>state.resolveRepresentationPrepare=resolve);if(state.failRepresentationPrepare)throw Error('Invalid block structure');if(snapshot.generation!==state.generation)throw new Error('Project changed');const candidate=Object.freeze({summary:'YAML block view: '+request.direction});candidates.set(candidate,{snapshot,request});return candidate},async commitRepresentation(snapshot,candidate){const owned=candidates.get(candidate);if(!owned||owned.snapshot!==snapshot||snapshot.generation!==state.generation)throw new Error('Project changed before conversion');if(state.failRepresentation){candidates.delete(candidate);state.calls.push('failed-representation:'+documentKey);throw Object.assign(Error('Load failed and rolled back'),{rollbackSucceeded:state.rollbackSucceeded===true});}state.commitDialogOpen=document.querySelector('.twpe-yaml-dialog').open;if(state.requireSecurity)await new Promise(resolve=>{const button=document.createElement('button');button.textContent='Approve fixture extension';button.id='fixture-security-approval';button.onclick=()=>{button.remove();resolve()};document.body.append(button)});if(state.failAfterSecurity)throw Error('Extension approval failed');if(state.transientAvailability){state.available=false;window.ui.refresh();state.statusDuringCommit=document.querySelector('.twpe-yaml-dialog [role=status]').textContent;state.available=true;}state.calls.push('commit-representation:'+documentKey);if(owned.request.direction==='from-source'&&owned.request.kind===state.activeKind&&state.blocksSource!==undefined)state.docs[documentKey]=state.blocksSource;state.activeKind=owned.request.direction==='from-source'?owned.request.kind:'source';if(state.moveTargetOnCommit)vm.editingTarget=vm.runtime.targets.find(t=>t.id==='sprite');state.generation++;emit(listeners,'RUNTIME_DISPOSED');emit(listeners,'PROJECT_LOADED');return{source:state.docs[documentKey]}},dispose(){disposed=true}}};
const batchCapability={kind:'schema-blocks:project',label:'Project script blocks',fromSource:true,toSource:false};
state.unregisterNotes=registry.register({id:'notes',hatOpcodes:['notes_embeddedYaml'],list:()=>[{documentId:'one',filename:'settings.yml',format:'yaml',docsURL:'https://example.test/dsl/notes',activeRepresentation:state.activeKind||'source',representations:state.withoutRepresentations?[]:[{kind:'yaml-blocks',label:'YAMLブロック',fromSource:true,toSource:true,fromRepresentations:state.allowCross?['yaml-blocks','schema-blocks']:['yaml-blocks']},{kind:'schema-blocks',label:'Owner schema label',fromSource:!state.crossOnly,toSource:true,fromRepresentations:state.allowCross?['schema-blocks','yaml-blocks']:['schema-blocks']},...(state.batchAvailable?[batchCapability]:[])],schema:{id:state.schemaId||'urn:test:notes-schema',schema:{type:'object',properties:{theme:{type:'string'}}}}},{documentId:'two',filename:'settings.yml',format:'yaml',...(state.batchAvailable?{representations:[batchCapability]}:{})}],open:id=>{if(state.refuseOpen)throw new Error(state.refuseOpen);return openDocument('notes',id)}});
registry.register({id:'preferences',hatOpcodes:['preferences_embeddedYaml'],list:()=>[{documentId:'one',filename:'settings.yml',format:'json'}],open:id=>openDocument('preferences',id)});
let nextId=0;
const fetcher=async(route,options)=>{state.calls.push({route,method:options.method||'GET',headers:options.headers,...(options.body?{body:JSON.parse(options.body)}:{})});const json=value=>new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json'}});if(route.endsWith('/config')&&window.withoutCompanion)throw Error('No companion');if(route.endsWith('/config'))return json({available:true,token:'fixture-token',maxSourceBytes:4194304});if(options.method==='POST'&&state.launchFailure)return new Response(JSON.stringify({error:'VSCode could not be started. Your working YAML file was retained.',code:'EDITOR_LAUNCH_FAILED'}),{status:503,headers:{'Content-Type':'application/json'}});if(options.method==='POST'&&!route.endsWith('/sessions')){const id=route.split('/').at(-1);if(state.failReopen)throw Error('VSCode launch failed');return json({id,opened:true})}if(options.method==='POST'){const id='session-'+(++nextId);state.sessions[id]={source:JSON.parse(options.body).source,closed:false};if(state.delayPost)return new Promise(resolve=>state.resolvePost=()=>resolve(json({id,revision:1,opened:true})));return json({id,revision:1,opened:true})}const id=route.split('/').at(-1);if(options.method==='DELETE'){state.sessions[id].closed=true;return json({closed:true})}if(state.delayed)return new Promise(resolve=>state.resolveSaved=()=>resolve(json({id,revision:2,source:state.sessions[id].source})));return json({id,revision:2,source:state.sessions[id].source})};
window.ui=mountYamlEditor({registry,vm,fetch:fetcher,download:async(blob,name)=>{state.download={source:await blob.text(),name}}});state.setRemote=source=>{state.sessions[window.ui.getState().session.id].source=source};state.setReference=(id,reference)=>{references[id]=reference;window.ui.refresh()};window.replaceProject=()=>{state.generation++;emit(listeners,'RUNTIME_DISPOSED');emit(listeners,'PROJECT_LOADED');emit(vmListeners,'PROJECT_LOADED')};state.mountDocked=async()=>{window.ui.dispose();const element=document.createElement('section');document.body.append(element);window.ui=mountYamlEditor({registry,vm,fetch:fetcher},{element,close(){element.remove()}});await window.ui.ready;await window.ui.open({providerId:'notes',documentId:'one'});};state.mountExternalEditor=async externalEditor=>{window.ui.dispose();window.ui=mountYamlEditor({registry,vm,externalEditor});await window.ui.ready;};await window.ui.ready;window.fixtureReady=true;
</script></body></html>`;

before(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), "twpe-yaml-ui-"));
  await fs.writeFile(
    path.join(directory, "editor.html"),
    '<html><head></head><body><div id="app"></div></body></html>',
  );
  await fs.mkdir(path.join(directory, "yaml-editor"));
  for (const name of ["ui.css"])
    await fs.copyFile(
      new URL("../src/" + name, import.meta.url),
      path.join(directory, "yaml-editor", name),
    );
  // Boundary tests replace only rendering; real ScratchBlocks rendering is checked separately.
  await build({
    entryPoints: [
      "src/client.ts",
      
    ],
    bundle: true,
    platform: "browser",
    format: "esm",
    outdir: path.join(directory, "yaml-editor"),
    plugins: [
      {
        name: "fixture-preview-port",
        setup(builder) {
          builder.onResolve({ filter: /\/block-preview\.ts$/ }, () => ({
            path: "fixture-preview",
            namespace: "fixture",
          }));
          builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
            contents: `export async function renderBlockPreview({container,model,signal}){signal?.addEventListener('abort',()=>{(window.fixture.abortedPreviews??=[]).push(model.kind)},{once:true});const node=document.createElement('div');node.dataset.fixturePreviewKind=model.kind;node.textContent=model.kind;container.append(node);(window.fixture.renderedPreviews??=[]).push(model.kind);if(window.fixture.delayRenderKind===model.kind)await new Promise(resolve=>(window.fixture.renderResolvers??={})[model.kind]=resolve);return{dispose(){node.remove();(window.fixture.disposedPreviews??=[]).push(model.kind)}}}`,
            loader: "js",
          }));
        },
      },
    ],
  });

  // An independently bundled canonical registry is shared with the product bundle through the VM.
  await build({
    entryPoints: [
      import.meta
        .resolve("@kubohiroya/turbowarp-document-data/composition")
        .replace(/^file:\/\//u, ""),
    ],
    bundle: true,
    platform: "browser",
    format: "esm",
    outfile: path.join(directory, "fixture-document.js"),
  });
  server = http.createServer(async (request, response) => {
    const url = new URL(request.url || '/', "http://localhost");
    requests.push(url.pathname);
    const file = url.pathname.replace("/turbowarp-plus-editor/", "");
    if (file === "fixture.html") {
      response.setHeader("Content-Type", "text/html");
      response.end(harness);
      return;
    }
    if (file === "off.html") {
      response.setHeader("Content-Type", "text/html");
      response.end(
        `<html><head><script>
         const state=window.shapeFixture={eagerCalls:0,lazyCalls:0,registered:[]};
         const blockly={Extensions:{register(name,callback){state.registered.push(name);callback.call({setPreviousStatement(value){state.previous=value},setNextStatement(value){state.next=value}})}}};
         window.Scratch={gui:{getBlocklyEagerly:async()=>{state.eagerCalls++;return blockly},getBlockly:async()=>{state.lazyCalls++;throw Error('The eager block API should be used')}}};
         </script><script type="module" src="yaml-editor/bootstrap.js"></script></head><body><div id="app"></div></body></html>`,
      );
      return;
    }
    try {
      if (
        (!file.startsWith("yaml-editor/") && file !== "fixture-document.js") ||
        file.includes("..")
      )
        throw new Error();
      response.setHeader(
        "Content-Type",
        file.endsWith(".css")
          ? "text/css"
          : file.endsWith(".svg")
            ? "image/svg+xml"
            : "text/javascript",
      );
      response.end(await fs.readFile(path.join(directory, file)));
    } catch {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/turbowarp-plus-editor/`;
  browser = await chromium.launch({
    headless: true,
    ...(process.env.TWPE_CHROME_EXECUTABLE
      ? { executablePath: process.env.TWPE_CHROME_EXECUTABLE }
      : {}),
  });
});
after(async () => {
  await browser?.close();
  await new Promise((resolve) => server?.close(() => resolve(undefined)));
  if (directory) await fs.rm(directory, { recursive: true, force: true });
});
const icon = (page: Page, id = "hat-icon") =>
  page.locator("#" + id + "[data-twpe-yaml-hat-icon]");
async function readyPage(page: Page, language = "ja") {
  await page.goto(`${base}fixture.html?lang=${language}`);
  await page.waitForFunction(() => window.fixtureReady);
  await icon(page).waitFor();
}
test("YAML preview opens and scrolls to a normalized source range", async () => {
  const page = await browser.newPage();
  try {
    await readyPage(page);
    const opened = await page.evaluate(() => {
      const source = Array.from({length: 160}, (_, i) => `line${i}: 値\r\n`).join("") +
        "title: 📚検索対象\r\n";
      window.fixture.docs["notes:two"] = source;
      const text = source.replaceAll("\r\n", "\n");
      const start = text.indexOf("検索対象");
      return {
        start,
        accepted: window.ui.openYamlPreview({providerId: "notes", documentId: "two"},
          {start, end: start + 4, expectedText: "検索対象"}),
      };
    });
    assert.equal(opened.accepted, true);
    await page.waitForFunction(start => {
      const field = document.querySelector<HTMLTextAreaElement>(".twpe-yaml-source-preview textarea");
      return field?.selectionStart === start && field.selectionEnd === start + 4 && field.scrollTop > 0 &&
        field.value.slice(field.selectionStart, field.selectionEnd) === "検索対象";
    }, opened.start);
    assert.equal(await page.evaluate(() => window.ui.getState().hasDraft), false);
    assert.equal(await page.evaluate(() => {
      window.ui.openYamlPreview({providerId: "notes", documentId: "two"}, {start: 0, end: 4, expectedText: "stale"});
      return (document.activeElement as HTMLTextAreaElement).selectionStart;
    }), opened.start);
  } finally {
    await page.close();
  }
});

test("a YAML search replacement stays a draft until the owner validates and saves it", async () => {
  const page = await browser.newPage();
  try {
    await readyPage(page);
    const accepted = await page.evaluate(() => {
      const source = window.fixture.docs["notes:two"].replaceAll("\r\n", "\n");
      const expectedText = "second";
      const start = source.indexOf(expectedText);
      return window.ui.stageYamlReplacement({providerId: "notes", documentId: "two"},
        {start, end: start + expectedText.length, expectedText}, source, "第二章");
    });
    assert.equal(accepted, true);
    await page.waitForFunction(() => window.ui.getState().hasDraft);
    assert.equal(await page.locator(".twpe-yaml-source-preview textarea").inputValue(), "# user comment\ntitle: 第二章\n");
    assert.equal(await page.evaluate(() => window.fixture.docs["notes:two"]), "# user comment\r\ntitle: second\r\n");
    await page.locator(".twpe-yaml-save").click();
    await page.waitForFunction(() => window.fixture.docs["notes:two"] === "# user comment\r\ntitle: 第二章\r\n");
    assert.deepEqual(await page.evaluate(() => window.fixture.calls.filter((call: unknown) => typeof call === "string" && call.endsWith("notes:two"))),
      ["prepare:notes:two", "commit:notes:two"]);
  } finally {
    await page.close();
  }
});
async function startSelected(page: Page) {
  await page
    .getByRole("button", { name: /^(外部エディタで編集|Edit in external editor)$/u })
    .click();
  await page.waitForFunction(() => window.ui.getState().session);
}
async function startFromIcon(page: Page, id = "hat-icon") {
  await icon(page, id).click();
  await startSelected(page);
}

test("VSCode can reopen an unchanged session and retry without losing a saved draft", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await startFromIcon(page);
  await page.waitForFunction(() => !window.ui.getState().pending);
  const id = await page.evaluate(() => window.ui.getState().session.id);
  const edit = page.getByRole("button", {name: "外部エディタで編集", exact: true});
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.waitForFunction(() => !window.ui.getState().pending);
  assert.equal(await edit.isEnabled(), true);
  await edit.click();
  await page.waitForFunction(() => !window.ui.getState().pending);
  assert.equal(await page.evaluate(() => window.ui.getState().session.id), id);
  assert.equal(await page.evaluate(() => Object.keys(window.fixture.sessions).length), 1);
  await page.evaluate(() => {
    window.fixture.setRemote("# retained comment\\ntheme: dark");
    window.dispatchEvent(new Event("focus"));
  });
  await page.waitForFunction(() => !window.ui.getState().pending);
  const draft = await page.locator("#twpe-yaml-preview").inputValue();
  await page.evaluate(() => window.fixture.failReopen = true);
  await edit.click();
  await page.waitForFunction(() => !window.ui.getState().pending);
  assert.equal(await edit.isEnabled(), true);
  assert.equal(await page.evaluate(() => window.ui.getState().session.id), id);
  assert.equal(await page.locator("#twpe-yaml-preview").inputValue(), draft);
  await page.evaluate(() => window.fixture.failReopen = false);
  await edit.click();
  await page.waitForFunction(() => !window.ui.getState().pending);
  assert.equal(await page.locator("#twpe-yaml-preview").inputValue(), draft);
  assert.equal(await page.evaluate(() => window.fixture.docs['notes:one']), 'theme: light');
  assert.equal(await page.evaluate(() => window.fixture.calls.filter((c: any) => c.route?.endsWith('/sessions') && c.method === 'POST').length), 1);
  await page.close();
});

async function visibleBounds(locator: Locator) {
  const bounds = await locator.boundingBox();
  assert(bounds, 'The tested control must be visible.');
  return bounds;
}
async function drag(page: Page, locator: Locator, dx: number, dy: number) {
  const box = await visibleBounds(locator);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, {steps: 6});
  await page.mouse.up();
}
function near(actual: number, expected: number) { assert.ok(Math.abs(actual - expected) < 2, `${actual} should equal ${expected}`); }

test("the title moves the dialog, all borders resize it, and maximize restores its geometry", async () => {
  const page = await browser.newPage({viewport: {width: 1440, height: 1100}});
  await readyPage(page);
  await open(page);
  const initial = await visibleBounds(dialog(page));
  await drag(page, dialog(page).getByRole('heading'), 60, 45);
  let rect = await visibleBounds(dialog(page));
  near(rect.x, initial.x + 60); near(rect.y, initial.y + 45);
  near(rect.width, initial.width); near(rect.height, initial.height);
  for (const edge of ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw']) {
    const before = await visibleBounds(dialog(page));
    const dx = edge.includes('e') ? 12 : edge.includes('w') ? -12 : 0;
    const dy = edge.includes('s') ? 12 : edge.includes('n') ? -12 : 0;
    await drag(page, dialog(page).locator(`[data-edge="${edge}"]`), dx, dy);
    rect = await visibleBounds(dialog(page));
    near(rect.width, before.width + (dx ? 12 : 0));
    near(rect.height, before.height + (dy ? 12 : 0));
    near(rect.x, before.x + (edge.includes('w') ? -12 : 0));
    near(rect.y, before.y + (edge.includes('n') ? -12 : 0));
  }
  const restored = rect;
  await dialog(page).getByRole('button', {name: '全画面化', exact: true}).click();
  rect = await visibleBounds(dialog(page));
  assert.deepEqual(rect, {x: 0, y: 0, width: 1440, height: 1100});
  await drag(page, dialog(page).getByRole('heading'), 60, 30);
  assert.deepEqual(await visibleBounds(dialog(page)), rect);
  await dialog(page).getByRole('button', {name: '元のサイズに戻す', exact: true}).click();
  assert.deepEqual(await visibleBounds(dialog(page)), restored);
  assert.equal(await page.evaluate(() => window.fixture.calls.some((c: any) => c.method === 'POST' || typeof c === 'string' && /prepare|commit/.test(c))), false);
  await page.close();
});

test("window controls stay reachable at minimum size, on narrow screens and after viewport changes", async () => {
  const page = await browser.newPage({viewport: {width: 1280, height: 900}});
  await readyPage(page);
  await open(page);
  await drag(page, dialog(page).locator('[data-edge="se"]'), -1000, -1000);
  let rect = await visibleBounds(dialog(page));
  near(rect.width, 360); near(rect.height, 280);
  await drag(page, dialog(page).getByRole('heading'), -1000, -1000);
  rect = await visibleBounds(dialog(page));
  near(rect.x, 0); near(rect.y, 0);
  await page.setViewportSize({width: 390, height: 720});
  const maximize = dialog(page).getByRole('button', {name: '全画面化', exact: true});
  await maximize.click();
  assert.deepEqual(await visibleBounds(dialog(page)), {x: 0, y: 0, width: 390, height: 720});
  await page.setViewportSize({width: 320, height: 500});
  assert.deepEqual(await visibleBounds(dialog(page)), {x: 0, y: 0, width: 320, height: 500});
  await dialog(page).getByRole('button', {name: '元のサイズに戻す', exact: true}).click();
  rect = await visibleBounds(dialog(page));
  assert.ok(rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= 320 && rect.y + rect.height <= 500);
  const close = dialog(page).getByRole('button', {name: '閉じる', exact: true});
  for (const control of [close, maximize, cancel(page), footerSave(page)]) {
    const box = await visibleBounds(control);
    assert.ok(box.x >= rect.x && box.y >= rect.y && box.x + box.width <= rect.x + rect.width && box.y + box.height <= rect.y + rect.height);
  }
  await close.click();
  await closed(page);
  await open(page);
  await page.keyboard.press('Escape');
  await closed(page);
  await page.close();
});

const dialog = (page: Page) =>
  page.getByRole("dialog", { name: "データソース", exact: true });
const footerSave = (page: Page) =>
  dialog(page).getByRole("button", {
    name: /^(?:検証して保存|.+表示に切り替える)$/u,
  });
const cancel = (page: Page) =>
  dialog(page).getByRole("button", { name: "キャンセル", exact: true });
async function open(page: Page) {
  await icon(page).click();
  await dialog(page).waitFor();
}
async function closed(page: Page) {
  await dialog(page).waitFor({ state: "hidden" });
}
async function assertNoDownload(page: Page) {
  assert.equal(
    await page.evaluate(
      () => window.fixture.calls.filter((c: any) => c === "save").length,
    ),
    0,
  );
  assert.equal(await page.evaluate(() => window.fixture.download), undefined);
}
async function showDetails(page: Page) {
  const details = page.getByRole("button", { name: "詳細", exact: true });
  if (await details.isVisible() && await details.getAttribute("aria-expanded") === "false") await details.click();
}
async function selectConversion(page: Page) {
  await showDetails(page);
  await page
    .getByRole("tab", { name: "YAML構造表示", exact: true })
    .click();
}
const confirmation = (page: Page) =>
  page.getByRole("dialog", { name: "確認", exact: true });
async function confirmConversion(page: Page) {
  await confirmation(page)
    .getByRole("button", { name: "切り替える", exact: true })
    .click();
}
/** Switching the view of unchanged content needs no confirmation. */
async function saveConversion(page: Page) {
  await footerSave(page).click();
}


test("the chooser has accessible X and bottom-right Cancel/Save, with no legacy download/import/end/apply controls", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  const closeControl = dialog(page).getByRole("button", { name: "閉じる", exact: true });
  assert.equal(await closeControl.textContent(), "");
  assert.equal(await closeControl.locator('svg[data-icon="close"]').count(), 1);
  // The × sits at the right end of the header band, which uses the GUI modal header colour.
  const header = dialog(page).locator(".twpe-yaml-titlebar");
  assert.equal(await closeControl.evaluate((node) => node.closest("header")?.className), "twpe-yaml-titlebar");
  assert.equal(await closeControl.evaluate((node) => getComputedStyle(node).borderRadius), "50%");
  assert.equal(await header.evaluate((node) => getComputedStyle(node).backgroundColor), "rgb(133, 92, 214)");
  const frame = await dialog(page).evaluate((node) => {
    const style = getComputedStyle(node);
    return [style.borderTopWidth, style.borderTopLeftRadius];
  });
  assert.deepEqual(frame, ["4px", "8px"]);
  assert.equal(
    await dialog(page)
      .locator(".twpe-yaml-footer")
      .getByRole("button")
      .allTextContents()
      .then((labels: any) => labels.join(",")),
    "キャンセル,検証して保存",
  );
  assert.deepEqual(
    await dialog(page).locator(".twpe-yaml-footer button").evaluateAll((nodes) =>
      nodes.map((node) => (node as HTMLElement).dataset.dialogAction)),
    ["cancel", "confirm"],
  );
  assert.equal(
    await dialog(page)
      .getByRole("button", {
        name: /SB3|変更を取り込む|外部編集を終了|変換を適用|変換候補|候補を取り消す|^JSON Schemaで検証$|^文書を検証$/u,
      })
      .count(),
    0,
  );
  assert.equal(
    await page.evaluate(
      () => window.fixture.calls.filter((c: any) => c.method === "POST").length,
    ),
    0,
  );
  await page.evaluate(() => {
    window.fixture.pendingOwnerMetadata = {
      entryPath: "selected-root.k4.yml",
      version: "4.0",
    };
  });
  await footerSave(page).click();
  await closed(page);
  assert.deepEqual(
    await page.evaluate(() =>
      window.fixture.calls.filter((c: any) => typeof c === "string"),
    ),
    ["prepare:notes:one", "stop", "commit:notes:one"],
  );
  assert.deepEqual(await page.evaluate(() => window.fixture.ownerMetadata), {
    entryPath: "selected-root.k4.yml",
    version: "4.0",
  });
  assert.equal(
    await page.evaluate(() => window.fixture.docs["notes:one"]),
    "theme: light",
  );
  assert.equal(
    await page.evaluate(() => Object.keys(window.fixture.sessions).length),
    0,
  );
  assert.equal(
    await page.evaluate(() => Boolean(window.ui.getState().session)),
    false,
  );
  assert.equal(
    await page.evaluate(
      () => window.fixture.calls.filter((c: any) => c.method === "POST").length,
    ),
    0,
  );
  await assertNoDownload(page);
  await page.close();
});
test("selecting a conversion only stages a request and Cancel/X discard without preparing or changing the VM", async () => {
  for (const button of ["キャンセル", "閉じる"]) {
    const page = await browser.newPage();
    await readyPage(page);
    await open(page);
    const original = await page.evaluate(() =>
      JSON.stringify(window.fixture.docs),
    );
    await selectConversion(page);
    assert.equal(
      await page.getByLabel("文書:", { exact: true }).isDisabled(),
      true,
    );
    await dialog(page)
      .getByRole("button", { name: button, exact: true })
      .click();
    await closed(page);
    assert.equal(
      await page.evaluate(() => JSON.stringify(window.fixture.docs)),
      original,
    );
    assert.equal(
      await page.evaluate(() => window.ui.getState().hasConversionRequest),
      false,
    );
    assert.equal(
      await page.evaluate(
        () =>
          window.fixture.calls.filter(
            (c: any) => typeof c === "string" && /prepare|commit/.test(c),
          ).length,
      ),
      0,
    );
    await open(page);
    assert.equal(
      await page
        .getByRole("tab", { name: "YAML表示", exact: true })
        .getAttribute("aria-selected"),
      "true",
    );
    await assertNoDownload(page);
    await page.close();
  }
});
test("external Save reads the latest workcopy, commits once to the Editor and closes without downloading", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await startFromIcon(page);
  const id = await page.evaluate(() => window.ui.getState().session.id);
  assert.equal(
    await page.evaluate(() => window.fixture.docs["notes:one"]),
    "theme: light",
  );
  await showDetails(page);
  assert.equal(
    await page
      .getByRole("tab", { name: "YAML構造表示", exact: true })
      .isDisabled(),
    true,
  );
  assert.equal(
    await page
      .getByText(
        "VSCodeの内容を先にエディターへ反映してから形式を切り替えてください。",
        {
          exact: true,
        },
      )
      .isVisible(),
    true,
  );
  await page.evaluate(() => window.fixture.setRemote("theme: latest"));
  await footerSave(page).click();
  await closed(page);
  assert.equal(
    await page.evaluate(() => window.fixture.docs["notes:one"]),
    "theme: latest",
  );
  assert.equal(
    await page.evaluate(
      () => window.fixture.calls.filter((c: any) => c === "commit:notes:one").length,
    ),
    1,
  );
  await page.waitForFunction((id) => window.fixture.sessions[id].closed, id);
  await assertNoDownload(page);
  await page.close();
});
test("an unchanged external workcopy delegates commit so the owner can synchronize document metadata", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await startFromIcon(page);
  await page.evaluate(
    () =>
      (window.fixture.pendingOwnerMetadata = {
        entryPath: "second.k4.yml",
        version: "4.0",
      }),
  );
  await footerSave(page).click();
  await closed(page);
  assert.equal(
    await page.evaluate(
      () => window.fixture.calls.filter((c: any) => c === "commit:notes:one").length,
    ),
    1,
  );
  assert.deepEqual(await page.evaluate(() => window.fixture.ownerMetadata), {
    entryPath: "second.k4.yml",
    version: "4.0",
  });
  assert.equal(
    await page.evaluate(() => window.fixture.docs["notes:one"]),
    "theme: light",
  );
  await assertNoDownload(page);
  await page.close();
});
test("invalid external Save keeps the dialog, session and workfile for correction and retry", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await startFromIcon(page);
  const id = await page.evaluate(() => window.ui.getState().session.id);
  await page.evaluate(() => window.fixture.setRemote("bad yaml"));
  await footerSave(page).click();
  await dialog(page)
    .getByRole("alert")
    .filter({ hasText: "Invalid YAML" })
    .waitFor();
  assert.equal(await dialog(page).isVisible(), true);
  assert.equal(await page.evaluate(() => window.ui.getState().session.id), id);
  assert.equal(
    await page.evaluate((id) => window.fixture.sessions[id].closed, id),
    false,
  );
  assert.equal(
    await page.evaluate(() => window.fixture.docs["notes:one"]),
    "theme: light",
  );
  assert.equal(await page.locator("textarea").inputValue(), "bad yaml");
  await page.evaluate(() => window.fixture.setRemote("theme: corrected"));
  await footerSave(page).click();
  await closed(page);
  assert.equal(
    await page.evaluate(() => window.fixture.docs["notes:one"]),
    "theme: corrected",
  );
  await assertNoDownload(page);
  await page.close();
});
test("X ends the private session and retains its physical content without leaking it into the next document", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await startFromIcon(page);
  const id = await page.evaluate(() => window.ui.getState().session.id);
  await page.evaluate(() => window.fixture.setRemote("private: uncommitted"));
  await dialog(page)
    .getByRole("button", { name: "閉じる", exact: true })
    .click();
  await closed(page);
  await page.waitForFunction((id) => window.fixture.sessions[id].closed, id);
  assert.equal(
    await page.evaluate((id) => window.fixture.sessions[id].source, id),
    "private: uncommitted",
  );
  assert.equal(
    await page.evaluate(() => window.fixture.docs["notes:one"]),
    "theme: light",
  );
  await open(page);
  await page
    .getByLabel("文書:", { exact: true })
    .selectOption({ label: "settings.yml (preferences / one)" });
  await startSelected(page);
  const post = await page.evaluate(
    () => window.fixture.calls.filter((c: any) => c.method === "POST").at(-1).body,
  );
  assert.equal(post.source, '{"mode":"compact"}\r\n');
  assert.equal(post.format, "json");
  assert.equal(post.schema, undefined);
  assert.notEqual(
    await page.evaluate(() => window.ui.getState().session.id),
    id,
  );
  await assertNoDownload(page);
  await page.close();
});
test("Cancel during an external GET or pure prepare invalidates the epoch and prevents a later commit", async () => {
  for (const phase of ["get", "prepare"]) {
    const page = await browser.newPage();
    await readyPage(page);
    await startFromIcon(page);
    await page.evaluate((phase) => {
      window.fixture.setRemote("theme: later");
      window.fixture.delayed = phase === "get";
      window.fixture.delayPrepare = phase === "prepare";
    }, phase);
    await footerSave(page).click();
    await page.waitForFunction(
      (phase) =>
        Boolean(
          phase === "get"
            ? window.fixture.resolveSaved
            : window.fixture.resolvePrepare,
        ),
      phase,
    );
    await cancel(page).click();
    await closed(page);
    await page.evaluate((phase) => {
      if (phase === "get") window.fixture.resolveSaved();
      else window.fixture.resolvePrepare();
    }, phase);
    await page.waitForTimeout(50);
    assert.equal(
      await page.evaluate(() => window.fixture.docs["notes:one"]),
      "theme: light",
    );
    assert.equal(
      await page.evaluate(
        () =>
          window.fixture.calls.filter(
            (c: any) => typeof c === "string" && c.includes("commit"),
          ).length,
      ),
      0,
    );
    await assertNoDownload(page);
    await page.close();
  }
});
test("a delayed workcopy POST is closed on arrival after cancellation", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  await page.evaluate(() => (window.fixture.delayPost = true));
  await page.getByRole("button", { name: "外部エディタで編集", exact: true }).click();
  await page.waitForFunction(() => window.fixture.resolvePost);
  await dialog(page)
    .getByRole("button", { name: "閉じる", exact: true })
    .click();
  await closed(page);
  await page.evaluate(() => window.fixture.resolvePost());
  await page.waitForFunction(() =>
    Object.values(window.fixture.sessions).every((s: any) => s.closed),
  );
  assert.equal(await page.evaluate(() => window.ui.getState().session), null);
  assert.equal(
    await page.evaluate(() => window.fixture.docs["notes:one"]),
    "theme: light",
  );
  await page.close();
});
test("once owner commit starts X/Cancel/Escape cannot abandon an in-flight mutation", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await startFromIcon(page);
  await page.evaluate(() => {
    window.fixture.setRemote("theme: committed");
    window.fixture.delayCommit = true;
  });
  await footerSave(page).click();
  await page.waitForFunction(() => window.fixture.resolveCommit);
  assert.equal(await cancel(page).isDisabled(), true);
  assert.equal(
    await dialog(page)
      .getByRole("button", { name: "閉じる", exact: true })
      .isDisabled(),
    true,
  );
  await page.keyboard.press("Escape");
  assert.equal(await dialog(page).isVisible(), true);
  await page.evaluate(() => window.fixture.resolveCommit());
  await closed(page);
  assert.equal(
    await page.evaluate(() => window.fixture.docs["notes:one"]),
    "theme: committed",
  );
  await assertNoDownload(page);
  await page.close();
});
test("footer Save prepares and applies the selected conversion once, permits extension approval and stays closed on success", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  await selectConversion(page);
  await page.evaluate(() => (window.fixture.requireSecurity = true));
  await saveConversion(page);
  await page
    .getByRole("button", { name: "Approve fixture extension", exact: true })
    .waitFor();
  assert.equal(
    await page.evaluate(() => window.fixture.commitDialogOpen),
    false,
  );
  await page
    .getByRole("button", { name: "Approve fixture extension", exact: true })
    .click();
  await page.waitForFunction(() => !window.ui.getState().pending);
  await closed(page);
  assert.equal(
    await page.evaluate(
      () =>
        window.fixture.calls.filter(
          (c: any) => c === "commit-representation:notes:one",
        ).length,
    ),
    1,
  );
  assert.equal(
    await page.evaluate(() => window.ui.getState().hasConversionRequest),
    false,
  );
  await open(page);
  assert.equal(
    await page.locator(".twpe-yaml-external-edit").isHidden(),
    true,
  );
  const commits = await page.evaluate(
    () =>
      window.fixture.calls.filter(
        (c: any) => typeof c === "string" && c.includes("commit-representation"),
      ).length,
  );
  await footerSave(page).click();
  await closed(page);
  assert.equal(
    await page.evaluate(() => window.fixture.activeKind),
    "yaml-blocks",
  );
  assert.equal(
    await page.evaluate(
      () =>
        window.fixture.calls.filter(
          (c: any) => typeof c === "string" && c.includes("commit-representation"),
        ).length,
    ),
    commits,
  );
  await assertNoDownload(page);
  await page.close();
});
test("a confirmed rollback retains the request and a second Save prepares a fresh candidate before succeeding", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  await selectConversion(page);
  await page.evaluate(() => {
    window.fixture.failRepresentation = true;
    window.fixture.rollbackSucceeded = true;
  });
  await saveConversion(page);
  await dialog(page)
    .getByRole("alert")
    .filter({ hasText: "Load failed and rolled back" })
    .waitFor();
  assert.equal(await dialog(page).isVisible(), true);
  assert.equal(
    await page.evaluate(() => window.ui.getState().hasConversionRequest),
    true,
  );
  await page.waitForFunction(
    () => window.ui.getState().previewKind === "yaml-blocks",
  );
  assert.equal(await footerSave(page).isEnabled(), true);
  assert.equal(
    await page.evaluate(() => window.fixture.docs["notes:one"]),
    "theme: light",
  );
  await page.evaluate(() => (window.fixture.failRepresentation = false));
  await saveConversion(page);
  await closed(page);
  assert.equal(
    await page.evaluate(() => window.fixture.activeKind),
    "yaml-blocks",
  );
  assert.equal(
    await page.evaluate(
      () =>
        window.fixture.calls.filter(
          (c: any) => c === "prepare-representation:notes:one",
        ).length,
    ),
    2,
  );
  assert.equal(
    await page.evaluate(
      () =>
        window.fixture.calls.filter(
          (c: any) => c === "commit-representation:notes:one",
        ).length,
    ),
    1,
  );
  await assertNoDownload(page);
  await page.close();
});
test("an unconfirmed conversion failure clears the request and does not silently retry", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  await selectConversion(page);
  await page.evaluate(() => (window.fixture.failRepresentation = true));
  await saveConversion(page);
  await dialog(page)
    .getByRole("alert")
    .filter({ hasText: "Load failed and rolled back" })
    .waitFor();
  assert.equal(
    await page.evaluate(() => window.ui.getState().hasConversionRequest),
    false,
  );
  assert.equal(await footerSave(page).isDisabled(), true);
  await cancel(page).click();
  await closed(page);
  await assertNoDownload(page);
  await page.close();
});
test("current block-format Save commits edited canonical text and retains its format without conversion confirmation", async () => {
  for (const kind of ["yaml-blocks", "schema-blocks"]) {
    const page = await browser.newPage();
    await readyPage(page);
    await page.evaluate((kind) => {
      window.fixture.activeKind = kind;
      window.fixture.blocksSource = "theme: edited blocks";
      window.fixture.previewSource = window.fixture.blocksSource;
      window.ui.refresh();
    }, kind);
    await open(page);
    await page.waitForFunction(() => !document.querySelector<HTMLButtonElement>(".twpe-yaml-save")!.disabled);
    assert.equal(await page.evaluate(() => window.fixture.docs["notes:one"]), "theme: light");
    await footerSave(page).click();
    await closed(page);
    assert.equal(await confirmation(page).isVisible(), false);
    assert.deepEqual(await page.evaluate(() => window.fixture.lastRepresentationRequest), {kind, direction: "from-source"});
    assert.equal(await page.evaluate(() => window.fixture.docs["notes:one"]), "theme: edited blocks");
    assert.equal(await page.evaluate(() => window.fixture.activeKind), kind);
    assert.deepEqual(await page.evaluate(() => window.fixture.calls.filter((call: any) => typeof call === "string")), ["prepare-representation:notes:one", "commit-representation:notes:one"]);
    assert.deepEqual(await page.evaluate(() => window.fixture.previewCalls), [kind]);
    await assertNoDownload(page);
    await page.close();
  }
});

test("same-format Save releases its modal for extension approval and restores it after approval failure", async () => {
  for (const reject of [false, true]) {
    const page = await browser.newPage();
    await readyPage(page);
    await page.evaluate((reject) => {
      window.fixture.activeKind = "yaml-blocks";
      window.fixture.blocksSource = "theme: edited blocks";
      window.fixture.previewSource = window.fixture.blocksSource;
      window.fixture.requireSecurity = true;
      window.fixture.failAfterSecurity = reject;
      window.ui.refresh();
    }, reject);
    await open(page);
    await page.waitForFunction(() => !document.querySelector<HTMLButtonElement>(".twpe-yaml-save")!.disabled);
    await footerSave(page).click();
    const approval = page.getByRole("button", {name: "Approve fixture extension", exact: true});
    await approval.waitFor();
    assert.equal(await page.evaluate(() => window.fixture.commitDialogOpen), false);
    assert.equal(await dialog(page).isVisible(), false);
    await approval.click();
    if (reject) {
      await dialog(page).getByRole("alert").filter({hasText: "Extension approval failed"}).waitFor();
      assert.equal(await dialog(page).isVisible(), true);
      assert.equal(await cancel(page).isEnabled(), true);
      assert.equal(await page.evaluate(() => window.fixture.docs["notes:one"]), "theme: light");
      assert.equal(await page.evaluate(() => window.fixture.calls.includes("commit-representation:notes:one")), false);
      await cancel(page).click();
    } else {
      await closed(page);
      assert.equal(await page.evaluate(() => window.fixture.docs["notes:one"]), "theme: edited blocks");
      assert.equal(await page.evaluate(() => window.fixture.activeKind), "yaml-blocks");
    }
    assert.equal(await page.evaluate(() => window.fixture.calls.includes("stop")), false);
    await assertNoDownload(page);
    await page.close();
  }
});

test("same-format Save rejects invalid blocks and Cancel or project replacement during prepare prevents a commit", async () => {
  for (const mode of ["failure", "cancel", "replaced"]) {
    const page = await browser.newPage();
    await readyPage(page);
    await page.evaluate((mode) => {
      window.fixture.activeKind = "yaml-blocks";
      window.fixture.blocksSource = "theme: edited blocks";
      window.fixture.delayRepresentationPrepare = mode !== "failure";
      window.fixture.failRepresentationPrepare = mode === "failure";
      window.ui.refresh();
    }, mode);
    await open(page);
    await page.waitForFunction(() => !document.querySelector<HTMLButtonElement>(".twpe-yaml-save")!.disabled);
    await footerSave(page).click();
    if (mode === "failure") {
      await dialog(page).getByRole("alert").filter({hasText: "Invalid block structure"}).waitFor();
      assert.equal(await dialog(page).isVisible(), true);
      await cancel(page).click();
    } else {
      await page.waitForFunction(() => typeof window.fixture.resolveRepresentationPrepare === "function");
      if (mode === "cancel") await cancel(page).click();
      else await page.evaluate(() => window.replaceProject());
      await page.evaluate(() => window.fixture.resolveRepresentationPrepare());
    }
    await page.waitForTimeout(30);
    assert.equal(await page.evaluate(() => window.fixture.docs["notes:one"]), "theme: light");
    assert.equal(await page.evaluate(() => window.fixture.calls.some((call: any) => typeof call === "string" && call.includes("commit"))), false);
    await assertNoDownload(page);
    await page.close();
  }
});

test("Save preparation failure retains the selection and Cancel during preparation prevents any owner commit", async () => {
  for (const mode of ["failure", "cancel"]) {
    const page = await browser.newPage();
    await readyPage(page);
    await open(page);
    await selectConversion(page);
    await page.evaluate((mode) => {
      window.fixture.failRepresentationPrepare = mode === "failure";
      window.fixture.delayRepresentationPrepare = mode === "cancel";
    }, mode);
    await saveConversion(page);
    if (mode === "failure") {
      await dialog(page)
        .getByRole("alert")
        .filter({ hasText: "Invalid block structure" })
        .waitFor();
      assert.equal(await dialog(page).isVisible(), true);
      assert.equal(
        await page.evaluate(() => window.ui.getState().hasConversionRequest),
        true,
      );
      assert.equal(await footerSave(page).isEnabled(), true);
      await cancel(page).click();
    } else {
      await page.waitForFunction(
        () => typeof window.fixture.resolveRepresentationPrepare === "function",
      );
      assert.equal(
        await dialog(page)
          .getByRole("button", { name: "閉じる", exact: true })
          .isEnabled(),
        true,
      );
      await cancel(page).click();
      await page.evaluate(() => window.fixture.resolveRepresentationPrepare());
    }
    await closed(page);
    await page.waitForTimeout(30);
    assert.equal(
      await page.evaluate(
        () =>
          window.fixture.calls.filter(
            (c: any) => typeof c === "string" && c.includes("commit-representation"),
          ).length,
      ),
      0,
    );
    assert.equal(
      await page.evaluate(() => window.fixture.docs["notes:one"]),
      "theme: light",
    );
    await assertNoDownload(page);
    await page.close();
  }
});

test("a conversion capability removed before or during Save cannot execute a hidden stale request", async () => {
  for (const phase of ["refresh", "before-save", "during-prepare"]) {
    const page = await browser.newPage();
    await readyPage(page);
    await open(page);
    await selectConversion(page);
    await page.waitForFunction(
      () => window.ui.getState().previewKind === "yaml-blocks",
    );
    if (phase === "during-prepare") {
      await page.evaluate(
        () => (window.fixture.delayRepresentationPrepare = true),
      );
      await saveConversion(page);
      await page.waitForFunction(
        () => typeof window.fixture.resolveRepresentationPrepare === "function",
      );
    }
    await page.evaluate((phase) => {
      window.fixture.withoutRepresentations = true;
      if (phase !== "before-save") window.ui.refresh();
    }, phase);
    if (phase === "before-save") await footerSave(page).click();
    if (phase === "during-prepare")
      await page.evaluate(() => window.fixture.resolveRepresentationPrepare());
    await dialog(page)
      .getByRole("alert")
      .filter({ hasText: "選択した変換は利用できなくなりました" })
      .waitFor();
    await page.waitForFunction(() => !window.ui.getState().pending);
    assert.equal(
      await page.evaluate(() => window.ui.getState().hasConversionRequest),
      false,
    );
    assert.equal(await footerSave(page).isDisabled(), true);
    assert.equal(
      await page.evaluate(
        () =>
          window.fixture.calls.filter(
            (c: any) => typeof c === "string" && c.includes("commit"),
          ).length,
      ),
      0,
    );
    if (phase !== "during-prepare")
      assert.equal(
        await page.evaluate(
          () =>
            window.fixture.calls.filter(
              (c: any) => typeof c === "string" && c.includes("prepare"),
            ).length,
        ),
        0,
      );
    await cancel(page).click();
    await closed(page);
    await assertNoDownload(page);
    await page.close();
  }
});

test("script data tabs mark the saved format without a separate note", async () => {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({viewport: {width, height: 900}});
    try {
      await readyPage(page);
      await open(page);
      const current = dialog(page);
      assert.deepEqual(await current.getByRole("tab").allTextContents(),
        ["YAML表示", "ブロック表示"]);
      assert.equal(await current.locator(".twpe-yaml-title-filename").textContent(), "settings.yml");
      assert.equal(await current.locator(".twpe-yaml-title-format").count(), 0);
      assert.equal(await current.locator(".twpe-yaml-actions button").count(), 0);
      assert.equal(await current.getByText("保存されている原文（プレビュー）", {exact: true}).count(), 0);
      const panel = current.getByRole("tabpanel");
      const documentChooser = current.locator(".twpe-yaml-footer").getByRole("combobox", {name: "文書:"});
      assert.equal(await documentChooser.isVisible(), true);
      const positions = await current.evaluate((dialog) => {
        const bounds = (selector: string) => dialog.querySelector(selector)!.getBoundingClientRect();
        const title = bounds(".twpe-yaml-titlebar"), tabs = bounds(".twpe-yaml-tab-toolbar");
        const chooser = bounds(".twpe-yaml-document-selection"), footer = bounds(".twpe-yaml-footer");
        const panel = bounds('[role="tabpanel"]');
        // The footer now carries the body padding itself, so the chooser starts at its content edge.
        const footerInset = parseFloat(getComputedStyle(dialog.querySelector(".twpe-yaml-footer")!).paddingLeft);
        return {titleToTabs: tabs.top - title.bottom, chooserAtLeft: Math.abs(chooser.left - footer.left - footerInset) < 1,
          chooserBelowPanel: chooser.top >= panel.bottom};
      });
      // The tabs follow the header band with only the body padding between them.
      assert(positions.titleToTabs >= 0 && positions.titleToTabs <= 16);
      assert(positions.chooserAtLeft && positions.chooserBelowPanel);
      const savedTab = current.getByRole("tab", {name: "YAML表示", exact: true});
      assert.equal(await savedTab.locator(".twpe-yaml-saved-format[aria-hidden=true]").count(), 1);
      assert.equal(await savedTab.getAttribute("title"), "保存済み");
      assert.equal(await savedTab.getAttribute("aria-description"), "保存済み");
      assert.equal(await savedTab.locator(".twpe-yaml-saved-format").evaluate((icon) => {
        const a = icon.getBoundingClientRect(), b = icon.parentElement!.getBoundingClientRect();
        return a.width > 0 && a.height > 0 && a.left >= b.left && a.right <= b.right &&
          a.top >= b.top && a.bottom <= b.bottom;
      }), true);
      assert.equal(await panel.locator(".twpe-yaml-format-note").isHidden(), true);
      const guide = current.locator(".twpe-yaml-guide");
      assert.equal(await guide.textContent(), "ℹ️ガイドを参照");
      assert.equal(await guide.getAttribute("target"), "_blank");
      assert.equal(await guide.getAttribute("rel"), "noopener noreferrer");
      assert.equal(await guide.locator("svg[aria-hidden=true]").count(), 1);
      const edit = panel.getByRole("button", {name: "外部エディタで編集", exact: true});
      assert.equal(await edit.isVisible(), true);
      const layout = await edit.evaluate((button: any) => {
        const preview = button.parentElement.querySelector("textarea");
        const a = button.getBoundingClientRect(), b = preview.getBoundingClientRect();
        const dialog = button.closest("dialog");
        return {
          floating: getComputedStyle(button).position === "absolute",
          firstLineSharesButtonRow: b.top + parseFloat(getComputedStyle(preview).borderTopWidth) +
            parseFloat(getComputedStyle(preview).paddingTop) < a.bottom,
          rightInset: b.right - a.right, topInset: a.top - b.top,
          fits: a.left >= b.left && a.bottom <= b.bottom,
          overflows: dialog.scrollWidth > dialog.clientWidth
        };
      });
      assert(layout.floating && layout.fits && layout.firstLineSharesButtonRow && !layout.overflows);
      assert(layout.rightInset >= 10 && layout.rightInset <= 14);
      assert(layout.topInset >= 10 && layout.topInset <= 14);
      await selectConversion(page);
      assert.equal(await savedTab.locator(".twpe-yaml-saved-format").count(), 1);
      assert.equal(await current.getByRole("tab", {name: "YAML構造表示", exact: true}).locator(".twpe-yaml-saved-format").count(), 0);
      assert.equal(await panel.getByText("プレビューです。下のボタンを押すと、この表示に切り替わります", {exact: true}).isVisible(), true);
      assert.equal(await panel.getByText("💽=保存済み形式", {exact: true}).count(), 0);
      assert.equal(await edit.isVisible(), false);
      await cancel(page).click();
      await closed(page);
    } finally {await page.close();}
  }
});

test("Schema HTTPS links replace the URL row and follow the guide in a new tab", async () => {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({viewport: {width, height: 900}});
    try {
      await readyPage(page);
      await open(page);
      const current = dialog(page), schema = current.locator(".twpe-yaml-schema");
      assert.equal(await schema.isHidden(), true);
      await page.evaluate(() => {
        window.fixture.schemaId = "https://example.test/schema/notes.json";
        window.ui.refresh();
      });
      assert.equal(await schema.textContent(), "スキーマを参照");
      assert.equal(await schema.getAttribute("href"), "https://example.test/schema/notes.json");
      assert.equal(await schema.getAttribute("target"), "_blank");
      assert.equal(await schema.getAttribute("rel"), "noopener noreferrer");
      assert.equal(await schema.getAttribute("aria-label"), "スキーマを参照（別タブで開く）");
      assert.equal(await schema.locator("svg[aria-hidden=true]").count(), 1);
      assert.equal(await current.locator(".twpe-yaml-source-name").count(), 0);
      assert.equal((await current.innerText()).includes("https://example.test/schema/notes.json"), false);
      const layout = await schema.evaluate((link: any) => {
        const guide = link.previousElementSibling;
        const a = guide.getBoundingClientRect(), b = link.getBoundingClientRect();
        const dialog = link.closest("dialog");
        return {
          followsGuide: guide.classList.contains("twpe-yaml-guide"),
          toRight: b.left >= a.right,
          sameLine: Math.abs(a.top - b.top) < 2,
          noOverflow: dialog.scrollWidth <= dialog.clientWidth
        };
      });
      assert(layout.followsGuide && layout.toRight && layout.sameLine && layout.noOverflow);
      await page.evaluate(() => {
        window.fixture.schemaId = "javascript:alert(1)";
        window.ui.refresh();
      });
      assert.equal(await schema.isHidden(), true);
      assert.equal(await schema.getAttribute("href"), null);
      await cancel(page).click();
    } finally {await page.close();}
  }
});

test("English script data labels retain the same tab-local actions", async () => {
  const page = await browser.newPage();
  try {
    await readyPage(page, "en");
    await icon(page).click();
    const current = page.getByRole("dialog", {name: "Data source", exact: true});
    await current.waitFor();
    assert.deepEqual(await current.getByRole("tab").allTextContents(),
      ["YAML view", "Block view"]);
    assert.equal(await current.getByRole("tab", {name: "YAML view", exact: true}).getAttribute("title"), "Saved");
    assert.equal(await current.getByRole("tab", {name: "YAML view", exact: true}).getAttribute("aria-description"), "Saved");
    assert.equal(await current.getByRole("tabpanel").locator(".twpe-yaml-format-note").isHidden(), true);
    assert.equal(await current.getByRole("button", {name: "Edit in external editor", exact: true}).isVisible(), true);
    await current.getByRole("button", {name: "Details", exact: true}).click();
    assert.deepEqual(await current.getByRole("tab").allTextContents(),
      ["YAML view", "Block view", "YAML structure view"]);
    await current.getByRole("tab", {name: "YAML structure view", exact: true}).click();
    assert.equal(await current.getByText("This is a preview. Use the button below to switch to this view.", {exact: true}).isVisible(), true);
    assert.equal(await current.locator(".twpe-yaml-external-edit").isHidden(), true);
    assert.equal(await current.getByRole("button", {name: "Switch to YAML structure view", exact: true}).isVisible(), true);
    await current.getByRole("button", {name: "Cancel", exact: true}).click();
  } finally {await page.close();}
});

test("accessible views mark the saved one, select by keyboard and switch unchanged content in one step", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  assert.deepEqual(await dialog(page).getByRole("tab").allTextContents(), [
    "YAML表示",
    "ブロック表示",
  ]);
  const details = dialog(page).getByRole("button", { name: "詳細", exact: true });
  assert.equal(await details.getAttribute("aria-expanded"), "false");
  await details.click();
  assert.equal(await details.getAttribute("aria-expanded"), "true");
  assert.deepEqual(await dialog(page).getByRole("tab").allTextContents(), [
    "YAML表示",
    "ブロック表示",
    "YAML構造表示",
  ]);
  assert.equal(
    await dialog(page)
      .getByRole("tab", { name: "YAML表示", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  assert.equal(
    await dialog(page).locator("[role=status]").first().isVisible(),
    false,
  );
  const raw = page.getByRole("tab", { name: "YAML表示", exact: true });
  await raw.focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(
    await page
      .getByRole("tab", { name: "ブロック表示", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  await page.keyboard.press("End");
  assert.equal(
    await page
      .getByRole("tab", { name: "YAML構造表示", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  await page.keyboard.press("Home");
  assert.equal(await raw.getAttribute("aria-selected"), "true");
  await selectConversion(page);
  assert.equal(
    await page.locator(".twpe-yaml-external-edit").isHidden(),
    true,
  );
  await page.locator("[data-fixture-preview-kind=yaml-blocks]").waitFor();
  assert.equal(
    await page.locator("[data-fixture-preview-kind=yaml-blocks]").isVisible(),
    true,
  );
  assert.equal(
    await page.evaluate(
      () => window.fixture.calls.filter((c: any) => typeof c === "string").length,
    ),
    0,
  );
  assert.equal(await footerSave(page).textContent(), "YAML構造表示に切り替える");
  await saveConversion(page);
  await closed(page);
  await open(page);
  assert.equal(await page.getByRole("tab", {name: "YAML構造表示", exact: true}).locator(".twpe-yaml-saved-format").count(), 1);
  assert.equal(await page.getByRole("tab", {name: "YAML表示", exact: true}).getAttribute("aria-description"), null);
  assert.equal(await dialog(page).locator(".twpe-yaml-saved-format").count(), 1);
  assert.equal(
    await page
      .getByRole("tab", { name: "YAML構造表示", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  assert.equal(
    await page
      .getByRole("tab", { name: "ブロック表示", exact: true })
      .isDisabled(),
    true,
  );
  await cancel(page).click();
  await closed(page);
  await page.evaluate(() => {
    window.fixture.allowCross = true;
    window.fixture.crossOnly = true;
    window.ui.refresh();
  });
  await open(page);
  assert.equal(
    await page
      .getByRole("tab", { name: "ブロック表示", exact: true })
      .isEnabled(),
    true,
  );
  await page.getByRole("tab", { name: "ブロック表示", exact: true }).click();
  await saveConversion(page);
  await page.waitForFunction(() => !window.ui.getState().pending);
  assert.equal(
    await dialog(page).isVisible(),
    false,
    await page
      .locator(".twpe-yaml-dialog")
      .first()
      .locator("[role=alert]")
      .textContent() || undefined,
  );
  await closed(page);
  assert.deepEqual(
    await page.evaluate(() => window.fixture.lastRepresentationRequest),
    { kind: "schema-blocks", direction: "from-source" },
  );
  await open(page);
  assert.equal(
    await page
      .getByRole("tab", { name: "ブロック表示", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  await footerSave(page).click();
  await closed(page);
  assert.equal(await confirmation(page).isVisible(), false);
  await assertNoDownload(page);
  await page.close();
});
test("switching away from edited blocks asks before applying them and can be cancelled", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await page.evaluate(() => {
    window.fixture.activeKind = "schema-blocks";
    window.fixture.blocksSource = window.fixture.previewSource = "theme: edited blocks";
    window.ui.refresh();
  });
  await open(page);
  await page.getByRole("tab", { name: "YAML表示", exact: true }).click();
  await page.waitForFunction(() => window.ui.getState().previewKind === "source");
  for (const dismiss of ["cancel", "close", "Escape"]) {
    await footerSave(page).click();
    await confirmation(page).getByText("ブロックでの変更を文書に反映して、YAML表示に切り替えますか？", { exact: true }).waitFor();
    assert.deepEqual(
      await confirmation(page).locator(".twpe-yaml-footer button:not([hidden])").evaluateAll((nodes) =>
        nodes.map((node) => [node.textContent, (node as HTMLElement).dataset.dialogAction])),
      [["キャンセル", "cancel"], ["切り替える", "confirm"]],
    );
    if (dismiss === "Escape") await page.keyboard.press("Escape");
    else await confirmation(page)
      .getByRole("button", { name: dismiss === "close" ? "閉じる" : "キャンセル", exact: true }).click();
    assert.equal(await confirmation(page).isVisible(), false);
    assert.equal(await dialog(page).isVisible(), true);
    assert.deepEqual(await ownerCalls(page), []);
  }
  await footerSave(page).click();
  await confirmConversion(page);
  await closed(page);
  assert.deepEqual(await page.evaluate(() => window.fixture.lastRepresentationRequest),
    { kind: "schema-blocks", direction: "to-source" });
  await page.close();
});

test("the hat names the current view and follows a change of it", async () => {
  for (const [language, source, blocks, plain] of [
    ["ja", /^YAML表示中。/u, /^ブロック表示中。/u, "文書を確認・編集"],
    ["en", /^Shown in YAML view\./u, /^Shown in Block view\./u, "View or edit document"],
  ] as const) {
    const page = await browser.newPage();
    await readyPage(page, language);
    assert.match(await icon(page).getAttribute("aria-label") || "", source);
    // A document with a single view has nothing to switch.
    assert.equal(await icon(page, "hat-pref").getAttribute("aria-label"), plain);
    await icon(page).focus();
    await page.evaluate(() => { window.fixture.activeKind = "schema-blocks"; window.ui.refresh(); });
    await page.waitForFunction((pattern) =>
      new RegExp(pattern, "u").test(document.getElementById("hat-icon")!.getAttribute("aria-label")!), blocks.source);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "hat-icon");
    await page.keyboard.press("Enter");
    await page.locator(".twpe-yaml-dialog").first().waitFor();
    await page.close();
  }
});

test("a disabled external editor button says why", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  const edit = page.locator(".twpe-yaml-external-edit"), hint = page.locator(".twpe-yaml-external-hint");
  await open(page);
  assert.equal(await edit.isEnabled(), true);
  assert.equal(await hint.isHidden(), true);
  await cancel(page).click();
  // A saved block view must become source text before a text editor can take it.
  await page.evaluate(() => { window.fixture.activeKind = "schema-blocks"; window.ui.refresh(); });
  await open(page);
  await page.getByRole("tab", { name: "YAML表示", exact: true }).click();
  assert.equal(await edit.isDisabled(), true);
  assert.equal(await hint.textContent(), "外部エディタで編集するには、先にYAML表示に切り替えてください。");
  assert.equal(await edit.getAttribute("aria-describedby"), await hint.getAttribute("id"));
  await saveConversion(page);
  await closed(page);
  await open(page);
  assert.equal(await edit.isEnabled(), true);
  assert.equal(await hint.isHidden(), true);
  await page.close();

  const alone = await browser.newPage();
  await alone.addInitScript(() => { window.withoutCompanion = true; });
  await readyPage(alone);
  await open(alone);
  assert.equal(await alone.locator(".twpe-yaml-external-edit").isDisabled(), true);
  assert.equal(await alone.locator(".twpe-yaml-external-hint").textContent(),
    "外部エディタでの編集は、手元のPCでローカル連携を起動し、そこから開いたエディターで使えます。");
  assert.equal(await alone.locator(".twpe-yaml-external-hint").evaluate((node) => {
    const a = node.getBoundingClientRect(), b = node.previousElementSibling!.previousElementSibling!.getBoundingClientRect();
    return a.height > 0 && a.top >= b.bottom && a.left >= b.left - 1;
  }), true);
  await alone.close();
});

test("a desktop host edits through its own external editor port without a loopback companion", async (t) => {
  const page = await browser.newPage();
  await readyPage(page);
  const storage = await fs.mkdtemp(path.join(os.tmpdir(), "twpe-port-"));
  const launches: string[] = [];
  const sessions = await createDocumentEditorSessions({
    dataDirectory: storage, launchEditor: async (file: string) => { launches.push(file); },
  });
  t.after(async () => {
    sessions.dispose();
    await fs.rm(storage, { recursive: true, force: true });
    if (sessions.profile.separated) await fs.rm(sessions.profile.directory, { recursive: true, force: true });
    await page.close();
  });
  await page.exposeFunction("portOpen", sessions.open);
  await page.exposeFunction("portRead", sessions.read);
  await page.exposeFunction("portClose", sessions.close);
  await page.exposeFunction("portReopen", sessions.reopen);
  const asked: string[] = [];
  page.on("request", (request) => { if (request.url().includes("__twpe_yaml")) asked.push(request.url()); });
  await page.evaluate(async (config) => {
    const host = window as unknown as HostObject;
    await window.fixture.mountExternalEditor({
      config: async () => config, open: host.portOpen, read: host.portRead, close: host.portClose, reopen: host.portReopen,
    });
    await window.ui.open({ providerId: "notes", documentId: "one" });
  }, { ...sessions.config });
  await page.locator(".twpe-yaml-external-edit").click();
  await page.waitForFunction(() => window.ui.getState().session);
  assert.equal(launches.length, 1);
  await fs.writeFile(launches[0], "theme: dark\n");
  await footerSave(page).click();
  await closed(page);
  assert.equal(await page.evaluate(() => window.fixture.docs["notes:one"]), "theme: dark\n");
  assert.deepEqual(asked, []);
});

test("a cancelled older preparation cannot reset the conversion guard of a newer Save", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  await selectConversion(page);
  await page.evaluate(() => (window.fixture.delayRepresentationPrepare = true));
  await saveConversion(page);
  await page.waitForFunction(
    () => typeof window.fixture.resolveRepresentationPrepare === "function",
  );
  await page.evaluate(
    () => (window.oldPreparation = window.fixture.resolveRepresentationPrepare),
  );
  await cancel(page).click();
  await closed(page);
  await open(page);
  await selectConversion(page);
  await page.evaluate(() => {
    window.fixture.delayRepresentationPrepare = false;
    window.fixture.requireSecurity = true;
  });
  await saveConversion(page);
  await page
    .getByRole("button", { name: "Approve fixture extension", exact: true })
    .waitFor();
  await page.evaluate(() => window.oldPreparation());
  await page.waitForTimeout(30);
  await page
    .getByRole("button", { name: "Approve fixture extension", exact: true })
    .click();
  await page.waitForFunction(() => !window.ui.getState().pending);
  assert.equal(
    await page
      .locator(".twpe-yaml-dialog")
      .first()
      .locator("[role=status]")
      .first()
      .textContent(),
    "エディターへ反映しました。",
  );
  assert.equal(
    await page.evaluate(() => window.fixture.activeKind),
    "yaml-blocks",
  );
  await closed(page);
  await assertNoDownload(page);
  await page.close();
});

test("tab previews display only the selected owner model and ignore an older asynchronous result", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  await showDetails(page);
  await page.waitForFunction(
    () => window.ui.getState().previewKind === "source",
  );
  assert.equal(
    await page
      .getByRole("textbox", { name: "YAMLテキスト", exact: true })
      .inputValue(),
    "theme: light",
  );
  assert.equal(
    await page
      .getByRole("tab", { name: "YAML表示", exact: true })
      .getAttribute("title"),
    "保存済み",
  );
  await page.evaluate(() => (window.fixture.delayPreviewKind = "yaml-blocks"));
  await page
    .getByRole("tab", { name: "YAML構造表示", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      typeof window.fixture.previewResolvers?.["yaml-blocks"] === "function",
  );
  assert.equal(await footerSave(page).isDisabled(), true);
  assert.equal(await page.locator("#twpe-yaml-preview").isVisible(), false);
  await page.getByRole("tab", { name: "ブロック表示", exact: true }).click();
  await page.waitForFunction(
    () => window.ui.getState().previewKind === "schema-blocks",
  );
  assert.equal(
    await page.locator("[data-fixture-preview-kind=schema-blocks]").isVisible(),
    true,
  );
  await page.evaluate(() => window.fixture.previewResolvers["yaml-blocks"]());
  await page.waitForTimeout(30);
  assert.equal(
    await page.evaluate(() => window.ui.getState().previewKind),
    "schema-blocks",
  );
  assert.equal(
    await page.locator("[data-fixture-preview-kind=yaml-blocks]").count(),
    0,
  );
  assert.equal(
    await page.evaluate(
      () => window.fixture.calls.filter((c: any) => typeof c === "string").length,
    ),
    0,
  );
  await cancel(page).click();
  await closed(page);
  await assertNoDownload(page);
  await page.close();
});
test("an obsolete block rendering is disposed without deleting the new tab preview", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  await showDetails(page);
  await page.evaluate(() => (window.fixture.delayRenderKind = "yaml-blocks"));
  await page
    .getByRole("tab", { name: "YAML構造表示", exact: true })
    .click();
  await page.waitForFunction(
    () => typeof window.fixture.renderResolvers?.["yaml-blocks"] === "function",
  );
  await page.getByRole("tab", { name: "ブロック表示", exact: true }).click();
  await page.waitForFunction(
    () => window.ui.getState().previewKind === "schema-blocks",
  );
  assert.equal(
    await page.evaluate(() =>
      window.fixture.abortedPreviews?.includes("yaml-blocks"),
    ),
    true,
  );
  await page.evaluate(() => window.fixture.renderResolvers["yaml-blocks"]());
  await page.waitForTimeout(30);
  assert.equal(
    await page.locator("[data-fixture-preview-kind=schema-blocks]").count(),
    1,
  );
  assert.equal(
    await page.locator("[data-fixture-preview-kind=yaml-blocks]").count(),
    0,
  );
  assert.equal(
    await page.evaluate(() =>
      window.fixture.disposedPreviews.includes("yaml-blocks"),
    ),
    true,
  );
  assert.equal(await footerSave(page).isEnabled(), true);
  await cancel(page).click();
  await closed(page);
  await page.close();
});
test("preview errors disable Save while Cancel works and returning from VSCode refreshes the visible raw workcopy", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  await showDetails(page);
  await page.evaluate(() => (window.fixture.failPreviewKind = "yaml-blocks"));
  await page
    .getByRole("tab", { name: "YAML構造表示", exact: true })
    .click();
  await dialog(page)
    .getByRole("alert")
    .filter({ hasText: "Preview unavailable" })
    .waitFor();
  assert.equal(await footerSave(page).isDisabled(), true);
  assert.equal(await cancel(page).isEnabled(), true);
  await cancel(page).click();
  await closed(page);
  await startFromIcon(page);
  await page.evaluate(() => {
    window.fixture.setRemote("theme: returned-from-vscode");
    window.dispatchEvent(new Event("focus"));
  });
  await page.waitForFunction(
    () =>
      !window.ui.getState().pending &&
      document.querySelector<HTMLTextAreaElement>("#twpe-yaml-preview")!.value ===
        "theme: returned-from-vscode",
  );
  assert.equal(
    await page
      .getByRole("textbox", { name: "YAMLテキスト", exact: true })
      .inputValue(),
    "theme: returned-from-vscode",
  );
  assert.equal(
    await page.evaluate(() => window.fixture.docs["notes:one"]),
    "theme: light",
  );
  await footerSave(page).click();
  await closed(page);
  assert.equal(
    await page.evaluate(() => window.fixture.docs["notes:one"]),
    "theme: returned-from-vscode",
  );
  await assertNoDownload(page);
  await page.close();
});

test("legacy owners may preview current raw source but cannot show stale canonical text for active blocks", async () => {
  for (const active of ["source", "yaml-blocks"]) {
    const page = await browser.newPage();
    await readyPage(page);
    await page.evaluate((active) => {
      window.fixture.noPreview = true;
      window.fixture.activeKind = active;
      window.ui.refresh();
    }, active);
    await open(page);
    if (active === "source") {
      await page.waitForFunction(
        () => window.ui.getState().previewKind === "source",
      );
      assert.equal(
        await page.locator("#twpe-yaml-preview").inputValue(),
        "theme: light",
      );
      assert.equal(await footerSave(page).isEnabled(), true);
    } else {
      await dialog(page)
        .getByRole("alert")
        .filter({ hasText: "did not provide a preview" })
        .waitFor();
      await page.getByRole("tab", { name: "YAML表示", exact: true }).click();
      await dialog(page)
        .getByRole("alert")
        .filter({ hasText: "did not provide a preview" })
        .waitFor();
      assert.equal(await page.locator("#twpe-yaml-preview").inputValue(), "");
      assert.equal(await footerSave(page).isDisabled(), true);
      assert.equal(
        await page.evaluate(() => window.ui.getState().previewKind),
        null,
      );
    }
    assert.equal(
      await page.evaluate(
        () => window.fixture.calls.filter((c: any) => typeof c === "string").length,
      ),
      0,
    );
    await cancel(page).click();
    await closed(page);
    await page.close();
  }
});

test("the selected tab and loading state reach a rendering frame before owner conversion starts", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  await showDetails(page);
  await page.waitForFunction(
    () => window.ui.getState().previewKind === "source",
  );
  await page.evaluate(() => {
    window.fixture.recordPreviewPaint = true;
    document.addEventListener(
      "click",
      (event) => {
        if ((event.target as Element).closest<HTMLButtonElement>("[role=tab]")?.dataset.kind === "yaml-blocks")
          requestAnimationFrame(() => (window.fixture.previewPaintFrame = 1));
      },
      { capture: true, once: true },
    );
  });
  await selectConversion(page);
  await page.waitForFunction(
    () => window.ui.getState().previewKind === "yaml-blocks",
  );
  assert.deepEqual(
    await page.evaluate(() => window.fixture.previewObservations),
    [
      {
        kind: "yaml-blocks",
        frame: 1,
        selected: "yaml-blocks",
        loading: true,
        saveDisabled: true,
      },
    ],
  );
  assert.equal(await footerSave(page).isEnabled(), true);
  await cancel(page).click();
  await closed(page);
  assert.equal(
    await page.evaluate(() =>
      window.fixture.calls.some(
        (call: any) => typeof call === "string" && /prepare|commit/.test(call),
      ),
    ),
    false,
  );
  await assertNoDownload(page);
  await page.close();
});

test("rapid tab changes skip obsolete owner work before the next frame and cancellation cannot apply a late preview", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  await showDetails(page);
  await page.waitForFunction(
    () => window.ui.getState().previewKind === "source",
  );
  await page.evaluate(() => {
    window.fixture.previewCalls = [];
    window.fixture.delayPreviewKind = "schema-blocks";
    document.querySelector<HTMLButtonElement>('[role=tab][data-kind="yaml-blocks"]')!.click();
    document.querySelector<HTMLButtonElement>('[role=tab][data-kind="schema-blocks"]')!.click();
  });
  await page.waitForFunction(
    () =>
      typeof window.fixture.previewResolvers?.["schema-blocks"] === "function",
  );
  assert.deepEqual(await page.evaluate(() => window.fixture.previewCalls), [
    "schema-blocks",
  ]);
  assert.equal(await footerSave(page).isDisabled(), true);
  await cancel(page).click();
  await closed(page);
  await page.evaluate(() => window.fixture.previewResolvers["schema-blocks"]());
  await page.waitForTimeout(30);
  assert.equal(await page.locator("[data-fixture-preview-kind]").count(), 0);
  assert.equal(
    await page.evaluate(() => window.ui.getState().previewKind),
    null,
  );
  assert.equal(
    await page.evaluate(() =>
      window.fixture.calls.some(
        (call: any) => typeof call === "string" && /prepare|commit/.test(call),
      ),
    ),
    false,
  );
  await assertNoDownload(page);
  await page.close();
});

const ownerCalls = (page: Page) =>
  page.evaluate(() => window.fixture.calls.filter((c: any) => c.method === "POST" || typeof c === "string" && /prepare|commit|stop|save/.test(c)));
const alert = (page: Page) => dialog(page).getByRole("alert");

test("an EDITOR_LAUNCH_FAILED reply keeps the dialog and document, shows a warning and permits a retry", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  await open(page);
  const original = await page.evaluate(() => JSON.stringify(window.fixture.docs));
  const edit = dialog(page).getByRole("button", {name: "外部エディタで編集", exact: true});
  await page.evaluate(() => { window.fixture.launchFailure = true; });
  await edit.click();
  await page.waitForFunction(() => !window.ui.getState().pending);
  assert.equal(await dialog(page).isVisible(), true);
  assert.match(await alert(page).textContent() || "", /VSCode could not be started\. Your working YAML file was retained\./u);
  assert.equal(await page.evaluate(() => window.ui.getState().session), null);
  assert.equal(await edit.isEnabled(), true);
  assert.equal(await page.evaluate(() => JSON.stringify(window.fixture.docs)), original);

  await page.evaluate(() => { window.fixture.launchFailure = false; });
  await edit.click();
  await page.waitForFunction(() => window.ui.getState().session && !window.ui.getState().pending);
  assert.equal(await alert(page).textContent(), "");
  const id = await page.evaluate(() => window.ui.getState().session.id);

  // Reopening an existing session reports the same helper failure without ending the session.
  await page.evaluate(() => { window.fixture.launchFailure = true; });
  await edit.click();
  await page.waitForFunction(() => !window.ui.getState().pending);
  assert.match(await alert(page).textContent() || "", /VSCode could not be started\./u);
  assert.equal(await page.evaluate(() => window.ui.getState().session.id), id);
  assert.equal(await edit.isEnabled(), true);
  assert.equal(await dialog(page).isVisible(), true);
  assert.equal(await page.evaluate(() => JSON.stringify(window.fixture.docs)), original);
  assert.equal((await ownerCalls(page)).filter((c: any) => typeof c === "string").length, 0);
  await assertNoDownload(page);
  await page.close();
});

test("a provider that refuses to open shows its reason and writes nothing", async () => {
  for (const refusal of ["inspect", "open"]) {
    const page = await browser.newPage();
    await readyPage(page);
    const original = await page.evaluate(() => JSON.stringify(window.fixture.docs));
    await page.evaluate((refusal) => {
      if (refusal === "inspect") { window.fixture.available = false; window.fixture.unavailableReason = "The owner refused this document."; }
      else window.fixture.refuseOpen = "The owner refused this document.";
    }, refusal);
    await open(page);
    await alert(page).filter({hasText: /./u}).waitFor();
    const message = await alert(page).textContent() || "";
    assert.match(message, /この文書は現在利用できません。/u, refusal);
    assert.match(message, /The owner refused this document\./u, refusal);
    assert.equal(await footerSave(page).isDisabled(), true, refusal);
    assert.equal(await dialog(page).getByRole("button", {name: "外部エディタで編集", exact: true}).isDisabled(), true, refusal);
    assert.equal(await page.evaluate(() => JSON.stringify(window.fixture.docs)), original, refusal);
    assert.deepEqual(await ownerCalls(page), [], refusal);
    await cancel(page).click();
    await closed(page);
    assert.equal(await page.evaluate(() => JSON.stringify(window.fixture.docs)), original, refusal);
    await assertNoDownload(page);
    await page.close();
  }
});

test("a hat whose provider is not registered is aria-disabled and opening it reports unavailability without writing", async () => {
  const page = await browser.newPage();
  await readyPage(page);
  const original = await page.evaluate(() => JSON.stringify(window.fixture.docs));
  assert.equal(await icon(page, "hat-two").getAttribute("aria-disabled"), "false");
  await page.evaluate(() => window.fixture.setReference("hat-two", {providerId: "missing", documentId: "one"}));
  await page.waitForFunction(() => document.getElementById("hat-two")!.getAttribute("aria-disabled") === "true");
  assert.equal(await icon(page).getAttribute("aria-disabled"), "false");
  // aria-disabled only announces the state; a forced pointer press still reaches the dialog.
  await icon(page, "hat-two").click({force: true});
  await dialog(page).waitFor();
  await alert(page).filter({hasText: /./u}).waitFor();
  const message = await alert(page).textContent() || "";
  assert.match(message, /この文書は現在利用できません。/u);
  assert.match(message, /missing/u);
  assert.equal(await footerSave(page).isDisabled(), true);
  assert.equal(await page.evaluate(() => JSON.stringify(window.fixture.docs)), original);
  assert.deepEqual(await ownerCalls(page), []);
  await cancel(page).click();
  await closed(page);
  // Registering the provider later makes the same hat available again.
  await page.evaluate(() => window.fixture.setReference("hat-two", {providerId: "notes", documentId: "two"}));
  await page.waitForFunction(() => document.getElementById("hat-two")!.getAttribute("aria-disabled") === "false");
  assert.equal(await page.evaluate(() => JSON.stringify(window.fixture.docs)), original);
  await assertNoDownload(page);
  await page.close();
});

test("an owner PROJECT_CONFLICT while the dialog is open shows a warning, keeps the dialog and leaves the document unchanged", async () => {
  for (const conflictAt of ["inspect", "prepare", "commit"]) {
    const page = await browser.newPage();
    await readyPage(page);
    await open(page);
    await page.waitForFunction(() => !document.querySelector<HTMLButtonElement>(".twpe-yaml-save")!.disabled);
    const original = await page.evaluate(() => JSON.stringify(window.fixture.docs));
    await page.evaluate((conflictAt) => { window.fixture.conflictAt = conflictAt; window.ui.refresh(); }, conflictAt);
    if (conflictAt === "inspect") {
      const status = dialog(page).getByRole("status").filter({hasText: /./u});
      await status.filter({hasText: "The project changed while this document was open."}).waitFor();
      assert.match(await status.first().textContent() || "", /この文書は現在利用できません。/u);
      assert.equal(await footerSave(page).isDisabled(), true);
    } else {
      await footerSave(page).click();
      await page.waitForFunction(() => !window.ui.getState().pending);
      const message = await alert(page).textContent() || "";
      assert.match(message, /保存できませんでした。/u, conflictAt);
      assert.match(message, /The project changed while this document was open\./u, conflictAt);
      assert.equal(await cancel(page).isEnabled(), true, conflictAt);
    }
    assert.equal(await dialog(page).isVisible(), true, conflictAt);
    assert.equal(await page.evaluate(() => JSON.stringify(window.fixture.docs)), original, conflictAt);
    assert.equal((await ownerCalls(page)).some((c: any) => typeof c === "string" && c.startsWith("commit:")), false, conflictAt);
    await cancel(page).click();
    await closed(page);
    assert.equal(await page.evaluate(() => JSON.stringify(window.fixture.docs)), original, conflictAt);
    await assertNoDownload(page);
    await page.close();
  }
});

test("the conversion split button keeps the primary action local and confirms the count for project conversion", async () => {
  for (const batch of [false, true]) {
    const page = await browser.newPage({viewport: {width: 390, height: 900}});
    try {
      await readyPage(page);
      await page.evaluate(() => { window.fixture.batchAvailable = true; });
      await open(page);
      const root = dialog(page);
      assert.equal(await root.getByRole("tab").count(), 2);
      await root.getByRole("tab", {name: "ブロック表示", exact: true}).click();
      const scope = root.getByRole("button", {name: "切り替える範囲を選択"});
      await scope.waitFor();
      await page.waitForFunction(() => !(document.querySelector(".twpe-yaml-conversion-scope") as HTMLButtonElement).disabled);
      const primary = footerSave(page);
      const [primaryBox, scopeBox] = await Promise.all([primary.boundingBox(), scope.boundingBox()]);
      assert.ok(primaryBox && scopeBox && scopeBox.x > primaryBox.x);
      await scope.focus();
      await page.keyboard.press("ArrowDown");
      const project = root.getByRole("menuitem", {name: "このプロジェクト内の2個のYAMLファイルをまとめて切り替える"});
      await project.waitFor();
      assert.equal(await scope.getAttribute("aria-expanded"), "true");
      await page.keyboard.press("Escape");
      assert.equal(await project.isVisible(), false);
      assert.equal(await root.isVisible(), true);
      assert.equal(await scope.getAttribute("aria-expanded"), "false");
      if (batch) {
        await scope.click();
        await project.click();
        await confirmation(page).getByText("このプロジェクト内の2個のYAMLファイルを、まとめてブロック表示に切り替えますか？").waitFor();
      } else {
        await primary.click();
      }
      if (batch) await confirmConversion(page);
      await closed(page);
      assert.deepEqual(await page.evaluate(() => window.fixture.lastRepresentationRequest), {
        kind: batch ? "schema-blocks:project" : "schema-blocks",
        direction: "from-source",
      });
      assert.equal(await page.evaluate(() => window.fixture.calls.filter((call: unknown) =>
        typeof call === "string" && call.startsWith("commit-representation:"),
      ).length), 1);
    } finally {
      await page.close();
    }
  }
});


test("source edits rebase unrelated runtime changes but retain concurrent source drafts", async () => {
  for (const concurrentSource of [false, true]) {
    const page = await browser.newPage();
    try {
      await readyPage(page);
      await page.evaluate(() => window.fixture.mountDocked());
      const preview = page.locator(".twpe-yaml-source-preview textarea");
      await preview.fill("title: edited tutorial\n");
      await page.evaluate((changed) => {
        window.fixture.generation++;
        if (changed) window.fixture.docs["notes:one"] = "title: concurrent edit\n";
      }, concurrentSource);
      await page.locator(".twpe-yaml-save").click();
      if (concurrentSource) {
        await page.waitForFunction(() => document.querySelector(".twpe-yaml-error")?.textContent?.includes("元の台本が変更"));
        assert.equal(await preview.inputValue(), "title: edited tutorial\n");
        assert.equal(await page.evaluate(() => window.fixture.docs["notes:one"]), "title: concurrent edit\n");
      } else {
        await page.waitForFunction(() => window.fixture.docs["notes:one"] === "title: edited tutorial\n");
      }
    } finally { await page.close(); }
  }
});

test("a playback conflict during raw source preview keeps the captured text editable", async () => {
  const page = await browser.newPage();
  try {
    await readyPage(page);
    await page.evaluate(() => { window.fixture.previewConflict = true; });
    await page.evaluate(() => window.fixture.mountDocked());
    const preview = page.locator(".twpe-yaml-source-preview textarea");
    await page.waitForFunction(() => !document.querySelector<HTMLTextAreaElement>(".twpe-yaml-source-preview textarea")?.readOnly);
    assert.equal(await preview.getAttribute("readonly"), null);
    assert.equal(await preview.inputValue(), await page.evaluate(() => window.fixture.docs["notes:one"]));
  } finally { await page.close(); }
});
