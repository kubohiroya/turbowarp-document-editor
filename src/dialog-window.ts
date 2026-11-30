// SPDX-License-Identifier: MPL-2.0
interface Bounds {x: number; y: number; width: number; height: number;}
interface Gesture {id: number; target: HTMLElement; edge: string | null; x: number; y: number; rect: Bounds;}
interface WindowControls {dialog: HTMLDialogElement; titlebar: HTMLElement; maximizeButton: HTMLButtonElement; maximizeLabel: string; restoreLabel: string;}
const SVG_NS = "http://www.w3.org/2000/svg";
const ICON_PATHS = {
  close: "M4.5 4.5l7 7M11.5 4.5l-7 7",
  maximize: "M3.5 3.5h9v9h-9z",
  restore: "M5.5 5.5h7v7h-7zM3.5 10.5v-7h7",
} as const;
/** Stroke icons for the header buttons, drawn in the header text colour (no visible text). */
export function windowIcon(doc: Document, name: keyof typeof ICON_PATHS) {
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.dataset.icon = name;
  const path = doc.createElementNS(SVG_NS, "path");
  path.setAttribute("d", ICON_PATHS[name]);
  svg.append(path);
  return svg;
}
// Keep window geometry independent of document editing and owner transactions.
export function attachDialogWindow({dialog, titlebar, maximizeButton, maximizeLabel, restoreLabel}: WindowControls) {
  const doc = dialog.ownerDocument, win = doc.defaultView!;
  let gesture: Gesture | null = null, restoreBounds: Bounds | null = null;
  const handles: HTMLElement[] = [];
  dialog.classList.add("twpe-yaml-window");

  const viewport = () => ({width: win.innerWidth, height: win.innerHeight});
  const bounds = () => {
    const {x, y, width, height} = dialog.getBoundingClientRect();
    return {x, y, width, height};
  };
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
  function fit(rect: Bounds) {
    const view = viewport();
    const width = clamp(rect.width, Math.min(360, view.width), view.width);
    const height = clamp(rect.height, Math.min(280, view.height), view.height);
    return {width, height, x: clamp(rect.x, 0, view.width - width), y: clamp(rect.y, 0, view.height - height)};
  }
  function place(rect: Bounds) {
    Object.assign(dialog.style, {
      margin: "0", inset: "auto", left: `${rect.x}px`, top: `${rect.y}px`,
      width: `${rect.width}px`, height: `${rect.height}px`,
    });
  }
  function stop(event?: Event & {pointerId?: number}) {
    if (!gesture || (event?.pointerId !== undefined && event.pointerId !== gesture.id)) return;
    const {target, id} = gesture;
    gesture = null;
    if (target.hasPointerCapture(id)) target.releasePointerCapture(id);
    dialog.classList.remove("twpe-yaml-dragging");
  }
  function start(event: PointerEvent, edge: string | null) {
    if (restoreBounds || gesture || event.button !== 0 || !event.isPrimary) return;
    if (!edge && (event.target as Element).closest("button, a, input, select, textarea")) return;
    event.preventDefault();
    const target = event.currentTarget as HTMLElement;
    gesture = {id: event.pointerId, target, edge, x: event.clientX, y: event.clientY, rect: fit(bounds())};
    place(gesture.rect);
    target.setPointerCapture(event.pointerId);
    dialog.classList.add("twpe-yaml-dragging");
  }
  function move(event: PointerEvent) {
    if (!gesture || event.pointerId !== gesture.id) return;
    const {rect, edge} = gesture, view = viewport();
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    if (!edge) {
      place(fit({...rect, x: rect.x + dx, y: rect.y + dy}));
      return;
    }
    const minWidth = Math.min(360, view.width), minHeight = Math.min(280, view.height);
    let left = rect.x, top = rect.y, right = rect.x + rect.width, bottom = rect.y + rect.height;
    if (edge.includes("w")) left = clamp(rect.x + dx, 0, right - minWidth);
    if (edge.includes("e")) right = clamp(right + dx, left + minWidth, view.width);
    if (edge.includes("n")) top = clamp(rect.y + dy, 0, bottom - minHeight);
    if (edge.includes("s")) bottom = clamp(bottom + dy, top + minHeight, view.height);
    place({x: left, y: top, width: right - left, height: bottom - top});
  }
  const startMove = (event: PointerEvent) => start(event, "");
  titlebar.addEventListener("pointerdown", startMove);
  for (const edge of ["n", "e", "s", "w", "ne", "se", "sw", "nw"]) {
    const handle = doc.createElement("div");
    handle.className = "twpe-yaml-resize";
    handle.dataset.edge = edge;
    handle.setAttribute("aria-hidden", "true");
    handle.addEventListener("pointerdown", event => start(event, edge));
    dialog.append(handle);
    handles.push(handle);
  }
  function updateButton() {
    const label = restoreBounds ? restoreLabel : maximizeLabel;
    maximizeButton.setAttribute("aria-label", label);
    maximizeButton.setAttribute("aria-pressed", String(Boolean(restoreBounds)));
    maximizeButton.title = label;
    maximizeButton.replaceChildren(windowIcon(doc, restoreBounds ? "restore" : "maximize"));
    dialog.classList.toggle("twpe-yaml-maximized", Boolean(restoreBounds));
  }
  function toggle() {
    stop();
    if (restoreBounds) {
      place(fit(restoreBounds));
      restoreBounds = null;
    } else {
      restoreBounds = bounds();
      place({x: 0, y: 0, ...viewport()});
    }
    updateButton();
  }
  function resize() {
    stop();
    if (!dialog.open) return;
    if (restoreBounds) place({x: 0, y: 0, ...viewport()});
    else place(fit(bounds()));
  }
  maximizeButton.addEventListener("click", toggle);
  win.addEventListener("pointermove", move);
  win.addEventListener("pointerup", stop);
  win.addEventListener("pointercancel", stop);
  win.addEventListener("blur", stop);
  win.addEventListener("resize", resize);
  dialog.addEventListener("lostpointercapture", stop);
  dialog.addEventListener("close", stop);
  dialog.addEventListener("toggle", resize);
  updateButton();
  return {
    dispose() {
      stop();
      titlebar.removeEventListener("pointerdown", startMove);
      maximizeButton.removeEventListener("click", toggle);
      win.removeEventListener("pointermove", move);
      win.removeEventListener("pointerup", stop);
      win.removeEventListener("pointercancel", stop);
      win.removeEventListener("blur", stop);
      win.removeEventListener("resize", resize);
      dialog.removeEventListener("lostpointercapture", stop);
      dialog.removeEventListener("close", stop);
      dialog.removeEventListener("toggle", resize);
      handles.forEach(handle => handle.remove());
    },
  };
}
