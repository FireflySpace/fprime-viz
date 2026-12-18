// The application: owns the view state and wires the diagram to the side panels.

import ELK from 'elkjs/lib/elk-api';
import elkWorkerUrl from 'elkjs/lib/elk-worker.min.js?url';
import { stringify } from 'yaml';
import type { Group, GroupTree, Sidecar } from './core/groups.ts';
import { allInstances, ancestors, buildGroups, groupDepthView, maxGroupDepth, toSidecar } from './core/groups.ts';
import type { Box, Layout, Point } from './core/layout.ts';
import { LARGE_GRAPH_EDGES, layoutWithPortSides, setLayoutEngine } from './core/layout.ts';
import type { Loc, MEndpoint, Model } from './core/model.ts';
import type { Change, Side, Status, UConnection, UInstance, Unified } from './core/unified.ts';
import { onSide, unify } from './core/unified.ts';
import type { Level, Measure, VGraph, ViewState } from './core/view.ts';
import { buildView, levelOf, portDetail } from './core/view.ts';
import type { Selection } from './diagram.ts';
import { Diagram, pinShape } from './diagram.ts';
import { canOpenInBrowser, canOpenSource, openInBrowser, openSource, reportState, reportView } from './host.ts';

export interface Session {
  after: Model;
  before?: Model;
  sidecar?: Sidecar;
  labels?: { before?: string; after?: string };
  home?: string;
}

type Mode = 'auto' | 'groups' | 'components' | 'ports';

/** A request from outside the page (the fprime-viz MCP server) to change what is shown */
export interface ViewCommand {
  /** Full instance names to show as a custom view; null shows everything again */
  view?: string[] | null;
  detail?: Mode;
  /** Layers to switch on in addition to those already visible */
  showLayers?: string[];
  /** Full name of an instance to select and frame */
  select?: string;
  /** In a comparison: draw only what changed, or everything again */
  onlyChanges?: boolean;
  /** In a comparison: which side to draw */
  side?: Side;
}

/** Thresholds for the automatic detail level */
const ZOOM = {
  /** A collapsed group opens when it covers this share of the view */
  open: 0.4,
  /** An open group closes when it shrinks below this share of the view */
  close: 0.3,
  /** Share of the view a group gets right after it closes */
  closedShare: 0.2,
  /** Scale at which components gain ports, and lose them again */
  portsIn: 1.45,
  portsOut: 0.62,
  /** Scale at which ports gain type details, and lose them again */
  detailIn: 2.4,
  detailOut: 1.6,
  /** Largest scale used when a group opens, so ports do not appear straight away */
  openMaxScale: 1.3,
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  const { class: cls, ...rest } = props;
  Object.assign(e, rest);
  if (cls) e.className = cls;
  e.append(...children);
  return e;
}

const canvas = document.createElement('canvas').getContext('2d');
const measure: Measure = (text, size, bold) => {
  if (!canvas) return text.length * size * 0.56;
  canvas.font = `${bold ? 600 : 400} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  return canvas.measureText(text).width;
};

function union(boxes: Box[]): Box | undefined {
  if (!boxes.length) return undefined;
  const x = Math.min(...boxes.map(b => b.x)), y = Math.min(...boxes.map(b => b.y));
  const r = Math.max(...boxes.map(b => b.x + b.w)), bt = Math.max(...boxes.map(b => b.y + b.h));
  return { x, y, w: r - x, h: bt - y };
}

function endpoint(e: MEndpoint): string {
  return `${e.instance}.${e.port}${e.index !== undefined ? `[${e.index}]` : ''}`;
}

function locText(l?: Loc): string {
  return l ? `${l.file}${l.line ? `:${l.line}` : ''}` : '';
}

interface Shown {
  state: ViewState;
  mode: Mode;
  depth: number;
  fixedPorts: boolean;
  pinned: Set<string>;
}

// ELK runs in a worker so that a long layout cannot freeze the page, and can be stopped
let layoutWorker: InstanceType<typeof ELK> | undefined;
let layoutWorkerScript: string | undefined = elkWorkerUrl;
let layoutInPage = false;

/** Where to load the layout worker from; undefined runs the layout in the page instead */
export function useLayoutWorkerScript(url: string | undefined): void {
  layoutWorkerScript = url;
  layoutInPage = url === undefined;
}

function restartLayoutWorker(): void {
  if (layoutInPage) return;
  layoutWorker?.terminateWorker();
  const script = layoutWorkerScript!;
  layoutWorker = new ELK({ workerFactory: () => new Worker(script) });
  setLayoutEngine(layoutWorker);
}

export class App {
  private u: Unified;
  private tree: GroupTree;
  private state: ViewState;
  private mode: Mode = 'auto';
  /** In Groups mode, how many levels of groups are open */
  private depth = 1;
  /** Ports keep to the convention: inputs on the left, outputs on the right */
  private fixedPorts = false;
  private pinned = new Set<string>();
  private diagram: Diagram;
  private graph!: VGraph;
  private layout!: Layout;
  private token = 0;
  /** A layout is running */
  private pending = false;
  private pendingTimer = 0;
  private panelTimer = 0;
  /** The settings of the view on screen, to return to when a layout is cancelled */
  private shown?: Shown;
  private selection: Selection;
  private activeChange?: Change;
  private session: Session;
  private instances: Map<string, UInstance>;
  /** View tab: the groups whose members are listed, and the text in its filter box */
  private pickerOpen = new Set<string>();
  private pickerFilter = '';
  /** Something has been dragged to a new place since the diagram was last laid out */
  private arranged = false;

  constructor(session: Session) {
    this.session = session;
    this.u = unify(session.after, session.before);
    this.tree = buildGroups(this.u, session.sidecar);
    this.instances = new Map(this.u.instances.map(i => [i.name, i]));
    const hidden = new Set(this.u.layers.filter(l => l.kind !== 'graph').map(l => l.name));
    for (const name of session.sidecar?.layers?.hidden ?? []) hidden.add(name);
    for (const name of session.sidecar?.layers?.shown ?? []) hidden.delete(name);
    this.state = { levels: new Map(), hiddenLayers: hidden, side: 'unified', changesOnly: false, bundled: new Set() };
    this.diagram = new Diagram($('diagram') as unknown as SVGSVGElement, {
      onSelect: sel => this.select(sel, true),
      onOpen: id => this.toggleGroup(id),
      onPick: id => this.pick(id),
      onArrange: () => this.setArranged(true),
      onSource: sel => this.openSourceOf(sel),
      onGesture: (direction, focus) => this.autoDetail(direction, focus),
    });
    this.buildChrome();
    this.applyUrl();
    void this.refresh({ fit: true }).then(() => this.applyUrlSelection());
  }

  // -------------------------------------------------------------------------
  // Refresh
  // -------------------------------------------------------------------------

  private async refresh(opts: { animate?: boolean; fit?: boolean; then?: (prev: Layout | undefined) => void } = {}): Promise<void> {
    const token = ++this.token;
    // A layout still running is for a view nobody will see: stop it
    if (this.pending || (!layoutWorker && !layoutInPage)) restartLayoutWorker();
    const prev = this.layout;
    const graph = buildView(this.u, this.tree, this.state, measure);
    this.setPending(graph);
    let layout: Layout;
    try {
      ({ layout } = await layoutWithPortSides(graph, measure, this.fixedPorts));
    } catch (e) {
      if (token !== this.token) return;
      this.setPending(undefined);
      throw e;
    }
    if (token !== this.token) return;
    this.setPending(undefined);
    this.shown = this.snapshot();
    this.graph = graph;
    this.layout = layout;
    this.setArranged(false);
    this.diagram.render(graph, layout, opts.animate ?? false);
    if (opts.fit) this.fit(opts.animate ?? false);
    opts.then?.(prev);
    this.applyFocus();
    this.renderStatus();
    this.renderGroupsTab();
    this.report();
  }

  private snapshot(): Shown {
    const { levels, hiddenLayers, side, changesOnly, bundled, only, ports } = this.state;
    return { state: { levels: new Map(levels), hiddenLayers: new Set(hiddenLayers), side, changesOnly, bundled: new Set(bundled), only: only && new Set(only), ports: new Set(ports) }, mode: this.mode, depth: this.depth, pinned: new Set(this.pinned), fixedPorts: this.fixedPorts };
  }

  /** Shows a notice while a layout runs for longer than a moment */
  private setPending(graph: VGraph | undefined): void {
    clearTimeout(this.pendingTimer);
    this.pending = graph !== undefined;
    const box = $('busy');
    if (!graph) { box.hidden = true; return; }
    const components = [...graph.nodes.values()].filter(n => n.kind === 'instance').length;
    const what = [components ? `${components} components` : '', `${graph.edges.length} lines`].filter(Boolean).join(' and ');
    this.pendingTimer = window.setTimeout(() => {
      box.replaceChildren(
        h('div', { class: 'spin' }),
        h('div', {},
          h('div', { class: 't' }, `Laying out ${what}…`),
          graph.edges.length > LARGE_GRAPH_EDGES
            ? h('div', { class: 'd' }, 'A view this large can take a minute or more. Fewer open groups or fewer layers is much faster.')
            : ''),
        this.shown ? h('button', { onclick: () => this.cancelLayout() }, 'Cancel') : '');
      box.hidden = false;
    }, 400);
  }

  /** Abandons the running layout and goes back to the view on screen */
  private cancelLayout(): void {
    if (!this.pending || !this.shown) return;
    this.token++;
    restartLayoutWorker();
    this.setPending(undefined);
    const { state, mode, depth, pinned, fixedPorts } = this.shown;
    this.fixedPorts = fixedPorts;
    $<HTMLInputElement>('fixed-ports').checked = fixedPorts;
    this.state = { ...state, levels: new Map(state.levels), hiddenLayers: new Set(state.hiddenLayers), bundled: new Set(state.bundled), only: state.only && new Set(state.only), ports: new Set(state.ports) };
    this.mode = mode;
    this.depth = depth;
    this.pinned = new Set(pinned);
    this.markMode();
    for (const b of $('side').querySelectorAll('button')) b.classList.toggle('on', b.dataset.side === state.side);
    ($('only') as HTMLInputElement).checked = state.changesOnly;
    this.renderLayersTab();
    this.renderGroupsTab();
    this.viewChanged();
    this.renderStatus();
  }

  private setArranged(on: boolean): void {
    this.arranged = on;
    $('tidy').hidden = !on;
  }

  private fit(animate: boolean): void {
    const box = this.layout.boxes.get(this.graph.root.id);
    if (box) this.diagram.setTransform(this.diagram.fitTransform(box, { maxScale: 1.25 }), animate);
  }

  // -------------------------------------------------------------------------
  // Detail level
  // -------------------------------------------------------------------------

  private markMode(): void {
    for (const b of $('detail').querySelectorAll('button')) {
      b.classList.toggle('on', b.dataset.mode === this.mode && (this.mode !== 'groups' || Number(b.dataset.depth ?? 1) === this.depth));
    }
  }

  /** Sets the group levels for a mode, without redrawing */
  private applyMode(mode: Mode, depth = 1): void {
    this.mode = mode;
    this.depth = mode === 'groups' ? depth : 1;
    this.pinned.clear();
    this.markMode();
    this.state.bundled = new Set();
    this.state.ports = new Set();
    if (mode === 'groups') {
      // Groups only: open as many levels of nested groups as asked for
      const view = groupDepthView(this.tree, this.depth);
      this.state.levels = new Map(view.open.map(id => [id, 1 as Level]));
      this.state.bundled = new Set(view.bundled);
    } else if (mode !== 'auto') {
      const level: Level = mode === 'components' ? 1 : 2;
      this.state.levels = new Map([...this.tree.byId.values()].map(g => [g.id, level]));
    } else {
      this.state.levels = new Map();
    }
  }

  private setMode(mode: Mode, depth = 1): void {
    this.applyMode(mode, depth);
    if (this.state.only && mode !== 'groups') this.openFor(this.state.only);
    void this.refresh({ animate: true, fit: true });
  }

  /** Double-click: open or close a group and keep it that way */
  private toggleGroup(id: string): void {
    const rest = this.tree.rests.get(id)?.restOf;
    if (rest) {
      // The "Other components" box: show those components
      this.state.bundled?.delete(rest.id);
      clearTimeout(this.panelTimer);
      void this.refresh({ animate: true, then: prev => { this.frameAfterChange([rest], prev, true); this.select(undefined); } });
      return;
    }
    const node = this.graph.nodes.get(id);
    if (node?.kind === 'instance') {
      // A component: show its ports, or hide them again. Nothing to do when its whole
      // group is at port level already.
      const ports = this.state.ports ??= new Set();
      if (ports.has(id)) ports.delete(id);
      else if (node.level < 2) ports.add(id);
      else return;
      clearTimeout(this.panelTimer);
      void this.refresh({ animate: true, then: prev => { this.frameAfterChange([{ id } as Group], prev, false); this.select(this.selection); } });
      return;
    }
    const g = this.tree.byId.get(id);
    if (!g || g.kind === 'root') return;
    const open = levelOf(this.state, g) === 0;
    this.setLevel(g, open ? (this.mode === 'ports' ? 2 : 1) : 0);
    this.pinned.add(id);
    clearTimeout(this.panelTimer);
    void this.refresh({ animate: true, then: prev => { this.frameAfterChange([g], prev, open); this.select(this.selection); } });
  }

  private setLevel(g: Group, level: Level): void {
    this.state.levels.set(g.id, level);
    if (level === 0) {
      // Closing a group resets everything inside it
      const reset = (c: Group) => { this.state.levels.delete(c.id); this.pinned.delete(c.id); c.children.forEach(reset); };
      g.children.forEach(reset);
    }
  }

  /** Adjusts detail to the zoom level once a gesture settles (Auto mode only) */
  private autoDetail(direction: 'in' | 'out' | 'pan', focus: Point): void {
    // An arrangement made by hand is kept while zooming: new detail would lay it out afresh
    if (this.mode !== 'auto' || direction === 'pan' || !this.graph || this.arranged) return;
    const { w: vw, h: vh } = this.diagram.size;
    const k = this.diagram.transform.k;
    const opened: Group[] = [], closed: Group[] = [], other: Group[] = [];

    for (const node of this.graph.nodes.values()) {
      if (node.kind !== 'group') continue;
      const g = node.group!;
      if (this.pinned.has(g.id)) continue;
      // A group inside one that is about to close needs no decision
      if (ancestors(g).some(a => closed.includes(a))) continue;
      const box = this.diagram.screenBox(this.layout.boxes.get(node.id)!);
      const share = Math.max(box.w / vw, box.h / vh);
      const ix = Math.max(0, Math.min(box.x + box.w, vw) - Math.max(box.x, 0));
      const iy = Math.max(0, Math.min(box.y + box.h, vh) - Math.max(box.y, 0));
      const covers = (ix * iy) / (vw * vh);
      const underPointer = focus.x >= box.x && focus.x <= box.x + box.w && focus.y >= box.y && focus.y <= box.y + box.h;
      const inFocus = underPointer || covers >= 0.25;
      const level = node.level;
      if (direction === 'in' && inFocus) {
        // A group nested in an open group opens when its neighbours would gain ports,
        // long before it could fill the view
        const nested = g.parent !== undefined && g.parent.kind !== 'root';
        if (level === 0 && (share > ZOOM.open || (nested && underPointer && k > ZOOM.portsIn))) { this.setLevel(g, 1); opened.push(g); }
        else if (level === 1 && g.instances.length && k > ZOOM.portsIn) { this.setLevel(g, 2); other.push(g); }
        else if (level === 2 && k > ZOOM.detailIn) { this.setLevel(g, 3); other.push(g); }
      } else if (direction === 'out') {
        if (g.kind !== 'root' && level >= 1 && share < ZOOM.close) { this.setLevel(g, 0); closed.push(g); }
        else if (level === 3 && k < ZOOM.detailOut) { this.setLevel(g, 2); other.push(g); }
        else if (level === 2 && k < ZOOM.portsOut) { this.setLevel(g, 1); other.push(g); }
      }
    }
    if (!opened.length && !closed.length && !other.length) return;

    // Remember where the pointer sits inside the group that changed, to keep it there
    const primary = [...opened, ...closed, ...other].find(g => {
      const b = this.diagram.screenBox(this.layout.boxes.get(g.id)!);
      return focus.x >= b.x && focus.x <= b.x + b.w && focus.y >= b.y && focus.y <= b.y + b.h;
    }) ?? [...opened, ...closed, ...other][0];
    void this.refresh({
      animate: true,
      then: prev => {
        if (opened.length) this.frameAfterChange(opened, prev, true);
        else if (closed.length) this.frameAfterChange(closed, prev, false);
        else this.anchor(primary, prev, focus);
      },
    });
  }

  /** After groups open or close, re-frame so the next zoom step is predictable */
  private frameAfterChange(groups: Group[], prev: Layout | undefined, opened: boolean): void {
    const boxes = groups.map(g => this.layout.boxes.get(g.id)).filter((b): b is Box => !!b);
    const box = union(boxes);
    if (!box) return;
    if (opened) {
      // Drill in: the opened group fills the view
      this.diagram.setTransform(this.diagram.fitTransform(box, { margin: 50, maxScale: ZOOM.openMaxScale }), true);
      return;
    }
    // Closed: keep the group where it was and give it a readable size
    const { w: vw, h: vh } = this.diagram.size;
    const old = union(groups.map(g => prev?.boxes.get(g.id)).filter((b): b is Box => !!b));
    const centre = old ? this.diagram.screenBox(old) : { x: vw / 2, y: vh / 2, w: 0, h: 0 };
    const all = this.diagram.fitTransform(this.layout.boxes.get(this.graph.root.id)!, { maxScale: 1.25 });
    const share = Math.min(ZOOM.closedShare * vw / box.w, ZOOM.closedShare * vh / box.h * 2);
    const k = Math.max(this.diagram.transform.k, Math.min(share, Math.max(all.k, 0.5)));
    const cx = Math.min(vw * 0.8, Math.max(vw * 0.2, centre.x + centre.w / 2));
    const cy = Math.min(vh * 0.8, Math.max(vh * 0.2, centre.y + centre.h / 2));
    this.diagram.setTransform({ k, x: cx - (box.x + box.w / 2) * k, y: cy - (box.y + box.h / 2) * k }, true);
  }

  /** Keeps the point under the pointer at the same relative place in a group */
  private anchor(g: Group, prev: Layout | undefined, focus: Point): void {
    const before = prev?.boxes.get(g.id), after = this.layout.boxes.get(g.id);
    if (!before || !after) return;
    const { k } = this.diagram.transform;
    const world = this.diagram.toWorld(focus);
    const fx = Math.min(1, Math.max(0, (world.x - before.x) / before.w));
    const fy = Math.min(1, Math.max(0, (world.y - before.y) / before.h));
    const target = { x: after.x + fx * after.w, y: after.y + fy * after.h };
    this.diagram.setTransform({ k, x: focus.x - target.x * k, y: focus.y - target.y * k }, true);
  }

  // -------------------------------------------------------------------------
  // Reveal
  // -------------------------------------------------------------------------

  /** Opens whatever is needed to show these instances, then frames them */
  private reveal(names: string[], opts: { ports?: boolean; select?: boolean } = {}): void {
    // In a custom view, going to a component that is not in it adds it
    const only = this.state.only;
    if (only && names.some(n => this.instances.has(n) && !only.has(n))) {
      for (const n of names) if (this.instances.has(n)) only.add(n);
      this.viewChanged();
    }
    for (const name of names) {
      const i = this.instances.get(name);
      const g = this.tree.groupOf.get(name);
      if (!i || !g) continue;
      if (!onSide(i.status, this.state.side)) this.setSide('unified', false);
      for (const a of [...ancestors(g), g]) {
        if (a.kind === 'root') continue;
        const want: Level = a === g && opts.ports ? 2 : 1;
        if (levelOf(this.state, a) < want) this.state.levels.set(a.id, want);
        this.pinned.add(a.id);
      }
    }
    void this.refresh({
      animate: true,
      then: () => {
        const box = union(names.map(n => this.layout.boxes.get(n)).filter((b): b is Box => !!b));
        if (box) {
          const padded = { x: box.x - 60, y: box.y - 60, w: box.w + 120, h: box.h + 120 };
          this.diagram.setTransform(this.diagram.fitTransform(padded, { maxScale: 1.3 }), true);
        }
        if (opts.select && names.length === 1) this.select({ kind: 'node', id: names[0] });
      },
    });
  }

  private revealGroup(g: Group): void {
    const only = this.state.only;
    if (only && !allInstances(g).some(n => only.has(n))) {
      for (const n of allInstances(g)) only.add(n);
      this.viewChanged();
    }
    for (const a of ancestors(g)) {
      if (a.kind !== 'root' && levelOf(this.state, a) < 1) this.state.levels.set(a.id, 1);
      this.pinned.add(a.id);
    }
    void this.refresh({
      animate: true,
      then: () => {
        const box = this.layout.boxes.get(g.id);
        if (box) {
          const padded = { x: box.x - 80, y: box.y - 80, w: box.w + 160, h: box.h + 160 };
          this.diagram.setTransform(this.diagram.fitTransform(padded, { maxScale: 1.3 }), true);
        }
        this.select({ kind: 'node', id: g.id });
      },
    });
  }

  /** A change that is about one component: added, removed or changed. It is shown by
   *  selecting that component, exactly as a click on it in the diagram does. */
  private static aboutOneInstance(c: Change | undefined): boolean {
    return !!c && c.category === 'instance' && c.instances.length === 1;
  }

  private focusChange(c: Change): void {
    this.activeChange = this.activeChange === c ? undefined : c;
    for (const e of document.querySelectorAll('.change')) e.classList.toggle('on', (e as HTMLElement).dataset.id === String(this.activeChange?.id));
    if (!this.activeChange) {
      this.applyFocus();
      if (App.aboutOneInstance(c)) this.select(undefined);
      return;
    }
    this.select(undefined);
    // Make sure the layers that carry these connections are visible
    let layersChanged = false;
    for (const id of c.connections) {
      const layer = this.u.connections[id].layer;
      if (this.state.hiddenLayers.delete(layer)) layersChanged = true;
    }
    if (layersChanged) this.renderLayersTab();
    this.reveal(c.instances, { ports: c.category !== 'instance' || c.kind === 'changed', select: App.aboutOneInstance(c) });
  }

  private applyFocus(): void {
    const c = this.activeChange;
    const nodes = new Set<string>(), edges = new Set<string>();
    // A change about one component is shown as a selection instead (see focusChange)
    if (c && this.graph && !App.aboutOneInstance(c)) {
      for (const name of c.instances) {
        const rep = this.graph.repOf.get(name);
        if (rep) nodes.add(rep.id);
      }
      const ids = new Set(c.connections);
      for (const e of this.graph.edges) if (e.connections.some(x => ids.has(x.id))) edges.add(e.id);
    }
    this.diagram.highlight(nodes, edges);
  }

  // -------------------------------------------------------------------------
  // Custom view: a chosen set of components, with everything else left out
  // -------------------------------------------------------------------------

  /** Shows only these instances; nothing (or an empty set) goes back to showing everything */
  private setView(names?: Iterable<string>): void {
    const set = new Set([...(names ?? [])].filter(n => this.instances.has(n)));
    const had = this.state.only !== undefined;
    this.state.only = set.size ? set : undefined;
    if (this.state.only) this.openFor(this.state.only);
    else if (had) this.applyMode(this.mode, this.depth);
    this.viewChanged();
    clearTimeout(this.panelTimer);
    void this.refresh({
      animate: true, fit: true,
      then: () => {
        const sel = this.selection;
        this.select(this.stillThere(sel));
      },
    });
  }

  /** A selection without the things that are no longer drawn */
  private stillThere(sel: Selection): Selection {
    if (!sel) return undefined;
    if (sel.kind === 'edge') return this.graph.edges.some(e => e.id === sel.id) ? sel : undefined;
    if (sel.kind === 'node') return this.graph.nodes.has(sel.id) ? sel : undefined;
    const ids = sel.ids.filter(id => this.graph.nodes.has(id));
    return ids.length > 1 ? { kind: 'nodes', ids } : ids.length ? { kind: 'node', id: ids[0] } : undefined;
  }

  /** Shift-click: adds a component or group to the selection, or takes it out again */
  private pick(id: string): void {
    const sel = this.selection;
    const ids = sel?.kind === 'nodes' ? [...sel.ids] : sel?.kind === 'node' ? [sel.id] : [];
    const at = ids.indexOf(id);
    if (at >= 0) ids.splice(at, 1); else ids.push(id);
    this.select(ids.length > 1 ? { kind: 'nodes', ids } : ids.length ? { kind: 'node', id: ids[0] } : undefined);
  }

  /** The instances drawn as, or inside, these nodes */
  private instancesUnder(ids: string[]): string[] {
    const picked = new Set(ids);
    return this.u.instances.map(i => i.name).filter(name => {
      for (let n = this.graph.repOf.get(name); n; n = n.parent) if (picked.has(n.id)) return true;
      return false;
    });
  }

  private changeView(add: string[], remove: string[] = []): void {
    const set = new Set(this.state.only ?? []);
    for (const n of add) set.add(n);
    for (const n of remove) set.delete(n);
    this.setView(set);
  }

  /** Opens the groups that hold these instances, so that the components themselves show */
  private openFor(names: Iterable<string>): void {
    if (this.mode === 'groups') return;
    for (const name of names) {
      const g = this.tree.groupOf.get(name);
      if (!g) continue;
      this.state.bundled?.delete(g.id);
      for (const a of [...ancestors(g), g]) {
        if (a.kind === 'root') continue;
        if (levelOf(this.state, a) < 1) this.state.levels.set(a.id, 1);
        this.pinned.add(a.id);
      }
    }
  }

  /** Instances with a connection, on a visible layer, to any of these */
  private neighbours(names: Iterable<string>): string[] {
    const set = new Set(names), found = new Set<string>();
    for (const c of this.u.connections) {
      if (this.state.hiddenLayers.has(c.layer) || !onSide(c.status, this.state.side)) continue;
      if (set.has(c.from.instance) && !set.has(c.to.instance)) found.add(c.to.instance);
      if (set.has(c.to.instance) && !set.has(c.from.instance)) found.add(c.from.instance);
    }
    return [...found];
  }

  /** Brings the header, the View tab and the editor up to date with the view */
  private viewChanged(): void {
    const only = this.state.only;
    const chip = $('view-chip');
    chip.hidden = !only;
    if (only) {
      const clear = h('button', { title: 'Leave the custom view' }, 'Show everything');
      clear.onclick = () => this.setView();
      chip.replaceChildren(`Custom view · ${only.size} of ${this.u.instances.length}`, clear);
    }
    const tab = $('tabs').querySelector<HTMLButtonElement>('[data-tab=view]')!;
    tab.querySelector('.n')?.remove();
    if (only) tab.append(h('span', { class: 'n view' }, String(only.size)));
    this.renderViewList();
    const query = only ? `view=${[...only].map(encodeURIComponent).join(',')}` : '';
    reportView(query.length < 6000 ? query : '');
  }

  private buildViewTab(): void {
    const filter = h('input', { id: 'view-filter', type: 'search', placeholder: 'Filter by name or component type', autocomplete: 'off', spellcheck: false });
    filter.oninput = () => { this.pickerFilter = filter.value.trim().toLowerCase(); this.renderViewList(); };
    $('tab-view').replaceChildren(
      h('p', { class: 'note' }, 'Tick the components or groups you want and the diagram shows only those. With nothing ticked, everything is shown. You can also Shift-click several in the diagram and choose Show only these.'),
      h('div', { class: 'view-actions', id: 'view-buttons' }),
      filter,
      h('ul', { class: 'picker', id: 'view-list' }));
  }

  private renderViewList(): void {
    const only = this.state.only;
    const q = this.pickerFilter;
    const button = (label: string, title: string, run: () => void) => {
      const b = h('button', { class: 'ghost', title, disabled: !only }, label);
      b.onclick = run;
      return b;
    };
    $('view-buttons').replaceChildren(
      button('Add neighbours', 'Add every component connected, on a visible layer, to one already in the view', () => this.changeView(this.neighbours(only ?? []))),
      button('Show everything', 'Leave the custom view', () => this.setView()));

    const instanceRow = (name: string): HTMLLIElement => {
      const i = this.instances.get(name)!;
      const box = h('input', { type: 'checkbox', checked: !!only?.has(name) });
      box.onchange = () => box.checked ? this.changeView([name]) : this.changeView([], [name]);
      return h('li', {}, h('div', { class: 'row', title: `${i.name} · ${i.component}` },
        h('span', { class: 'twist' }), h('label', {}, box, h('span', {}, i.short)), h('span', { class: 't' }, i.component.split('.').pop()!)));
    };
    const byShort = (a: string, b: string) => this.instances.get(a)!.short.localeCompare(this.instances.get(b)!.short);
    const groupRow = (g: Group): HTMLLIElement => {
      const members = allInstances(g);
      const chosen = only ? members.filter(n => only.has(n)).length : 0;
      const box = h('input', { type: 'checkbox', checked: chosen === members.length && chosen > 0, indeterminate: chosen > 0 && chosen < members.length });
      box.onchange = () => box.checked ? this.changeView(members) : this.changeView([], members);
      const open = this.pickerOpen.has(g.id);
      const twist = h('button', { class: 'twist', title: open ? 'Hide the members' : 'List the members' }, open ? '▾' : '▸');
      twist.onclick = () => { open ? this.pickerOpen.delete(g.id) : this.pickerOpen.add(g.id); this.renderViewList(); };
      const li = h('li', { class: 'group' }, h('div', { class: 'row', title: g.origin },
        twist, h('label', {}, box, h('span', {}, g.label)), h('span', { class: 'count' }, chosen ? `${chosen} of ${members.length}` : String(members.length))));
      if (open) li.append(h('ul', {}, ...g.children.map(groupRow), ...[...g.instances].sort(byShort).map(instanceRow)));
      return li;
    };
    const root = this.tree.root;
    let rows: HTMLLIElement[];
    if (q) {
      rows = [
        ...[...this.tree.byId.values()].filter(g => g.kind !== 'root' && g.label.toLowerCase().includes(q)).map(groupRow),
        ...this.u.instances.filter(i => i.name.toLowerCase().includes(q) || i.component.toLowerCase().includes(q)).map(i => i.name).sort(byShort).map(instanceRow),
      ];
    } else {
      rows = [...root.children.map(groupRow), ...[...root.instances].sort(byShort).map(instanceRow)];
    }
    $('view-list').replaceChildren(...rows);
    if (!rows.length) $('view-list').append(h('li', { class: 'note' }, 'Nothing matches.'));
  }

  /** Buttons in the details panel that put a component or group in or out of the view */
  private viewActions(names: string[], several = false): HTMLElement {
    const [it, its] = several ? ['these', 'their'] : ['this', 'its'];
    const only = this.state.only;
    const button = (label: string, title: string, run: () => void) => {
      const b = h('button', { class: 'ghost', title }, label);
      b.onclick = run;
      return b;
    };
    const withNeighbours = () => [...names, ...this.neighbours(names)];
    if (!only) {
      return h('div', { class: 'view-actions' },
        button(`Show only ${it}`, 'Hide every other component (a custom view)', () => this.setView(names)),
        button(`With ${its} neighbours`, `Show only ${it} and what ${several ? 'they are' : 'it is'} connected to on the visible layers`, () => this.setView(withNeighbours())));
    }
    return h('div', { class: 'view-actions' },
      names.every(n => only.has(n))
        ? button('Remove from view', `Take ${it} out of the custom view`, () => this.changeView([], names))
        : button('Add to view', `Add all of ${it} to the custom view`, () => this.changeView(names)),
      button(`Add ${its} neighbours`, `Add what ${several ? 'these are' : 'this is'} connected to on the visible layers`, () => this.changeView(withNeighbours())));
  }

  // -------------------------------------------------------------------------
  // Chrome: header, tabs, legend
  // -------------------------------------------------------------------------

  private buildChrome(): void {
    const { u } = this;
    const labels = this.session.labels;
    $('title').replaceChildren(u.name, h('small', {}, u.isDiff
      ? `${labels?.before ?? 'before'} → ${labels?.after ?? 'after'}`
      : `${labels?.after ? `${labels.after} · ` : ''}${u.instances.length} components`));
    document.title = `${u.name} · F´ Topology`;

    $('side').hidden = !u.isDiff;
    $('only-wrap').hidden = !u.isDiff;
    for (const b of $('side').querySelectorAll('button')) b.onclick = () => this.setSide(b.dataset.side as Side);
    $<HTMLInputElement>('only').onchange = ev => {
      this.state.changesOnly = (ev.target as HTMLInputElement).checked;
      void this.refresh({ animate: true, fit: true });
    };
    // Port sides: remembered between visits, since it is a matter of taste
    const fixed = $<HTMLInputElement>('fixed-ports');
    try { this.fixedPorts = localStorage.getItem('fprime-viz.fixedPorts') === '1'; } catch { /* storage unavailable */ }
    if (new URLSearchParams(location.search).get('ports') === 'fixed') this.fixedPorts = true;
    fixed.checked = this.fixedPorts;
    fixed.onchange = () => {
      this.fixedPorts = fixed.checked;
      try { localStorage.setItem('fprime-viz.fixedPorts', this.fixedPorts ? '1' : '0'); } catch { /* storage unavailable */ }
      void this.refresh({ animate: true });
    };

    // One Groups button per level of nested groups
    const deepest = maxGroupDepth(this.tree);
    const groupsButton = $('detail').querySelector<HTMLButtonElement>('button[data-mode="groups"]')!;
    if (deepest > 1) {
      groupsButton.textContent = 'Groups 1';
      groupsButton.dataset.depth = '1';
      groupsButton.title = 'Top-level groups only';
      let after: HTMLElement = groupsButton;
      for (let d = 2; d <= deepest; d++) {
        const b = h('button', { title: `Groups, ${d} levels deep` }, String(d));
        b.dataset.mode = 'groups';
        b.dataset.depth = String(d);
        after.after(b);
        after = b;
      }
    }
    for (const b of $('detail').querySelectorAll('button')) b.onclick = () => this.setMode(b.dataset.mode as Mode, Number(b.dataset.depth ?? 1));
    $('fit').onclick = () => this.fit(true);
    $('tidy').onclick = () => void this.refresh({ animate: true, fit: true });
    $('browser').hidden = !canOpenInBrowser;
    $('browser').onclick = () => openInBrowser();

    const tabs = $('tabs');
    const show = (name: string) => {
      for (const b of tabs.querySelectorAll('button')) b.classList.toggle('on', b.dataset.tab === name);
      for (const t of ['changes', 'layers', 'groups', 'view']) $(`tab-${t}`).hidden = t !== name;
    };
    for (const b of tabs.querySelectorAll('button')) b.onclick = () => show(b.dataset.tab!);
    if (u.isDiff) {
      const loud = u.changes.filter(c => !c.quiet).length;
      const b = tabs.querySelector<HTMLButtonElement>('[data-tab=changes]')!;
      b.hidden = false;
      b.append(h('span', { class: 'n' }, String(loud)));
      show('changes');
      this.renderChangesTab();
    }
    this.renderLayersTab();
    this.buildViewTab();
    this.viewChanged();

    const legend = $('legend');
    const key = (color: string, label: string) => {
      const swatch = h('i');
      swatch.style.background = `var(--${color})`;
      return h('span', {}, swatch, label);
    };
    legend.replaceChildren(key('active', 'active'), key('queued', 'queued'), key('passive', 'passive'));
    if (u.isDiff) legend.append(key('added', 'added'), key('removed', 'removed'), key('changed', 'changed'));

    // Port kinds: the same marks the diagram draws
    const NS = 'http://www.w3.org/2000/svg';
    const portKey = (kind: string, label: string) => {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '-6 -6 12 12');
      svg.setAttribute('class', `port port-${kind}`);
      const shape = document.createElementNS(NS, 'path');
      shape.setAttribute('d', pinShape(kind, 0, 0));
      shape.setAttribute('class', 'pin');
      svg.append(shape);
      const item = h('span', {}, label);
      item.prepend(svg);
      return item;
    };
    legend.append(h('span', { class: 'sep' }), portKey('async', 'async in'), portKey('sync', 'sync in'),
      portKey('guarded', 'guarded in'), portKey('special', 'special'), portKey('output', 'output'));

    this.bindSearch();
    window.addEventListener('keydown', ev => {
      const typing = (ev.target as HTMLElement).tagName === 'INPUT';
      if (ev.key === 'Escape') { this.select(undefined); this.activeChange = undefined; this.applyFocus(); ($('search') as HTMLInputElement).blur(); }
      else if (typing) return;
      else if (ev.key === '/') { ev.preventDefault(); $('search').focus(); }
      else if (ev.key === 'f') this.fit(true);
      else if (ev.key === '+' || ev.key === '=') this.diagram.zoomBy(1.3);
      else if (ev.key === '-') this.diagram.zoomBy(1 / 1.3);
    });
    window.addEventListener('resize', () => this.renderStatus());
  }

  private setSide(side: Side, refresh = true): void {
    this.state.side = side;
    for (const b of $('side').querySelectorAll('button')) b.classList.toggle('on', b.dataset.side === side);
    if (refresh) void this.refresh({ animate: true });
  }

  private renderStatus(): void {
    if (!this.graph) return;
    const shown = [...this.graph.nodes.values()].filter(n => n.kind === 'instance').length;
    const groups = [...this.graph.nodes.values()].filter(n => n.kind === 'group' && n.collapsed).length;
    const conns = new Set(this.graph.edges.flatMap(e => e.connections)).size;
    const hidden = this.u.connections.length - this.u.connections.filter(c => !this.state.hiddenLayers.has(c.layer)).length;
    const parts = [
      groups ? `${groups} group${groups === 1 ? '' : 's'}` : '',
      shown ? `${shown} component${shown === 1 ? '' : 's'}` : '',
      `${conns} connection${conns === 1 ? '' : 's'} in ${this.graph.edges.length} line${this.graph.edges.length === 1 ? '' : 's'}`,
      hidden ? `${hidden} hidden by layers` : '',
      this.state.only ? `${this.u.instances.length - this.state.only.size} components outside this view` : '',
    ].filter(Boolean);
    $('status').textContent = parts.join(' · ');
  }

  private renderLayersTab(): void {
    const tab = $('tab-layers');
    const { u, state } = this;
    const section = (title: string, note: string, kind: string[]) => {
      const layers = u.layers.filter(l => kind.includes(l.kind));
      if (!layers.length) return [];
      const setAll = (on: boolean) => {
        for (const l of layers) on ? state.hiddenLayers.delete(l.name) : state.hiddenLayers.add(l.name);
        this.renderLayersTab();
        void this.refresh({ animate: true });
      };
      return [
        h('h3', {}, title),
        h('p', { class: 'note' }, note),
        h('div', { class: 'links' },
          h('button', { onclick: () => setAll(true) }, 'Show all'),
          h('button', { onclick: () => setAll(false) }, 'Hide all')),
        ...layers.map(l => {
          const box = h('input', { type: 'checkbox', checked: !state.hiddenLayers.has(l.name) });
          box.onchange = () => {
            box.checked ? state.hiddenLayers.delete(l.name) : state.hiddenLayers.add(l.name);
            void this.refresh({ animate: true });
          };
          return h('div', { class: 'row' },
            h('label', {}, box, l.name),
            l.changed ? h('span', { class: 'delta', title: 'changed connections' }, `~${l.changed}`) : '',
            h('span', { class: 'count' }, String(l.count)));
        }),
      ];
    };
    tab.replaceChildren(
      ...section('Connection graphs', 'The named connection graphs from the topology.', ['graph']),
      ...section('Infrastructure', 'Scheduling and the pattern connections that touch almost every component. Hidden by default to keep the picture readable.', ['scheduling', 'pattern']),
    );
  }

  private renderChangesTab(): void {
    const tab = $('tab-changes');
    const loud = this.u.changes.filter(c => !c.quiet);
    const quiet = this.u.changes.filter(c => c.quiet);
    const count = (pred: (c: Change) => boolean) => loud.filter(pred).length;
    const item = (c: Change) => {
      const tag = c.kind === 'changed' && c.category === 'component' ? 'definition' : c.kind;
      const e = h('div', { class: `change ${c.kind}` },
        h('div', { class: 't' }, h('span', { class: 'tag' }, tag), c.title),
        ...c.detail.map(d => h('div', { class: 'd' }, d)),
        c.category === 'component' ? h('div', { class: 'd' }, `used by ${c.instances.map(n => n.split('.').pop()).join(', ')}`) : '');
      e.dataset.id = String(c.id);
      e.onclick = () => this.focusChange(c);
      return e;
    };
    const section = (title: string, list: Change[]) => list.length ? [h('h3', {}, `${title} (${list.length})`), ...list.map(item)] : [];
    const order = { added: 0, removed: 1, rewired: 2, changed: 3, renumbered: 4 };
    const sorted = (list: Change[]) => [...list].sort((a, b) => order[a.kind] - order[b.kind] || a.title.localeCompare(b.title));
    tab.replaceChildren(
      h('div', { class: 'summary-chips' },
        h('span', { class: 'pill added' }, `+${count(c => c.kind === 'added')} added`),
        h('span', { class: 'pill removed' }, `−${count(c => c.kind === 'removed')} removed`),
        h('span', { class: 'pill changed' }, `~${count(c => c.kind !== 'added' && c.kind !== 'removed')} changed`)),
      h('p', { class: 'note' }, 'Select a change to jump to it in the diagram.'),
      ...section('Components', sorted(loud.filter(c => c.category === 'instance'))),
      ...section('Component definitions', sorted(loud.filter(c => c.category === 'component'))),
      ...section('Connections', sorted(loud.filter(c => c.category === 'connection'))),
      ...section('Topologies', sorted(loud.filter(c => c.category === 'topology'))),
      quiet.length ? h('details', { class: 'minor' },
        h('summary', {}, `${quiet.length} minor changes (port index shifts and connections implied by other changes)`),
        ...sorted(quiet).map(item)) : '',
    );
    if (!loud.length && !quiet.length) tab.append(h('p', { class: 'note' }, 'The two models are identical.'));
  }

  private renderGroupsTab(): void {
    const tab = $('tab-groups');
    const kinds: Record<Group['kind'], string> = { root: 'deployment', subtopology: 'subtopology', rule: 'rule', auto: 'auto' };
    const item = (g: Group): HTMLLIElement => {
      const row = h('div', { title: g.origin },
        h('span', {}, g.label), h('span', { class: 'k' }, kinds[g.kind]),
        h('span', { class: 'c' }, String(allInstances(g).length)));
      row.onclick = () => g.kind === 'root' ? this.fit(true) : this.revealGroup(g);
      const li = h('li', {}, row);
      if (g.children.length) li.append(h('ul', {}, ...g.children.map(item)));
      return li;
    };
    const download = h('button', { class: 'ghost' }, 'Download groups file');
    download.onclick = () => this.downloadSidecar();
    tab.replaceChildren(
      h('p', { class: 'note' }, 'Subtopologies come from the model. Other groups come from the groups file, or are worked out automatically when there is none.'),
      h('ul', { class: 'outline' }, item(this.tree.root)),
      h('h3', {}, 'Groups file'),
      h('p', { class: 'note' }, 'Download the current grouping as rules, edit them, and pass the file back with --groups.'),
      download,
    );
  }

  private downloadSidecar(): void {
    const header = [
      `# Groups for ${this.u.name}, used by fprime-viz.`,
      '# Subtopologies are grouped automatically; these rules cover components declared',
      '# directly in the deployment. A component joins the first group with a matching rule:',
      '#   - someInstance            instance name (* and ? are wildcards)',
      '#   - component: "Thermal.*"  component type',
      '#   - connectedTo: heaterCtrl has a connection to a matching instance',
      '# Anything left over is grouped automatically unless "auto" is false.',
      '',
    ].join('\n');
    const blob = new Blob([header + stringify(toSidecar(this.tree, this.u))], { type: 'text/yaml' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `${this.u.name.split('.').pop()}.viz.yaml` });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // -------------------------------------------------------------------------
  // Search
  // -------------------------------------------------------------------------

  private bindSearch(): void {
    const input = $<HTMLInputElement>('search'), list = $('results');
    let hits: { label: string; hint: string; go: () => void }[] = [], active = 0;
    const paint = () => {
      list.hidden = hits.length === 0;
      list.replaceChildren(...hits.map((hit, i) => {
        const li = h('li', { class: i === active ? 'on' : '' }, h('span', {}, hit.label), h('small', {}, hit.hint));
        li.onmousedown = ev => { ev.preventDefault(); choose(i); };
        return li;
      }));
    };
    const choose = (i: number) => {
      const hit = hits[i];
      if (!hit) return;
      input.value = '';
      hits = [];
      paint();
      input.blur();
      hit.go();
    };
    input.oninput = () => {
      const q = input.value.trim().toLowerCase();
      active = 0;
      hits = [];
      if (q) {
        for (const g of this.tree.byId.values()) {
          if (g.kind !== 'root' && g.label.toLowerCase().includes(q)) hits.push({ label: g.label, hint: 'group', go: () => this.revealGroup(g) });
        }
        const scored = this.u.instances
          .filter(i => i.name.toLowerCase().includes(q) || i.component.toLowerCase().includes(q))
          .sort((a, b) => Number(b.short.toLowerCase().startsWith(q)) - Number(a.short.toLowerCase().startsWith(q)) || a.short.localeCompare(b.short));
        for (const i of scored) hits.push({ label: i.short, hint: i.component, go: () => this.reveal([i.name], { select: true }) });
        hits = hits.slice(0, 14);
      }
      paint();
    };
    input.onkeydown = ev => {
      if (ev.key === 'ArrowDown') { active = Math.min(hits.length - 1, active + 1); paint(); ev.preventDefault(); }
      else if (ev.key === 'ArrowUp') { active = Math.max(0, active - 1); paint(); ev.preventDefault(); }
      else if (ev.key === 'Enter') choose(active);
    };
    input.onblur = () => { list.hidden = true; };
  }

  // -------------------------------------------------------------------------
  // Selection and details
  // -------------------------------------------------------------------------

  private select(sel: Selection, fromClick = false): void {
    this.selection = sel;
    this.diagram.select(sel);
    this.report();
    clearTimeout(this.panelTimer);
    const panel = $('right');
    // The first click of a double-click on a group must not slide the details panel
    // over that group, or the second click lands on the panel: wait to see if one comes
    const node = sel?.kind === 'node' ? this.graph?.nodes.get(sel.id) : undefined;
    if (fromClick && panel.hidden && node?.kind === 'group') {
      this.panelTimer = window.setTimeout(() => this.select(sel), 420);
      return;
    }
    const content = this.details(sel);
    panel.hidden = !content;
    if (content) {
      const close = h('button', { class: 'close', title: 'Close (Esc)' }, '×');
      close.onclick = () => this.select(undefined);
      panel.replaceChildren(close, ...content);
      panel.scrollTop = 0;
    }
  }

  private details(sel: Selection): (Node | string)[] | undefined {
    if (!sel || !this.graph) return undefined;
    if (sel.kind === 'edge') {
      const e = this.graph.edges.find(x => x.id === sel.id);
      if (!e) return undefined;
      const name = (end: typeof e.from) => {
        const label = this.graph!.nodes.get(end.node)!.label;
        return end.tport ? `${label} ▸ ${this.graph!.tports.get(end.tport)?.name ?? ''}` : label;
      };
      return [
        h('h2', {}, `${name(e.from)} ${e.reverse ? '↔' : '→'} ${name(e.to)}`),
        h('div', { class: 'type' }, `${e.connections.length} connection${e.connections.length === 1 ? '' : 's'}`),
        h('h3', {}, 'Connections'),
        ...this.connectionList(e.connections),
      ];
    }
    if (sel.kind === 'nodes') return this.pickedDetails(sel.ids);
    const node = this.graph.nodes.get(sel.id);
    if (!node) return undefined;
    return node.kind === 'group' ? this.groupDetails(node.group!) : this.instanceDetails(node.instance!);
  }

  /** Details for several things picked with Shift-click */
  private pickedDetails(ids: string[]): (Node | string)[] | undefined {
    const nodes = ids.map(id => this.graph.nodes.get(id)).filter((n): n is NonNullable<typeof n> => !!n);
    if (!nodes.length) return undefined;
    const names = this.instancesUnder(nodes.map(n => n.id));
    const set = new Set(names);
    const between = this.u.connections.filter(c => set.has(c.from.instance) && set.has(c.to.instance)
      && c.from.instance !== c.to.instance && !this.state.hiddenLayers.has(c.layer) && onSide(c.status, this.state.side));
    return [
      h('h2', {}, `${nodes.length} selected`),
      h('div', { class: 'type' }, `${names.length} component${names.length === 1 ? '' : 's'} · ${between.length} connection${between.length === 1 ? '' : 's'} between them`),
      this.viewActions(names, true),
      h('p', { class: 'note' }, 'Shift-click adds a component or group to the selection, or takes it out.'),
      h('ul', { class: 'plain' }, ...nodes.map(n => {
        const drop = h('a', { class: 'jump', title: 'Take out of the selection' }, n.label);
        drop.onclick = () => this.pick(n.id);
        return h('li', {}, drop, h('span', { class: 'g' }, ` ${n.sublabel}`));
      })),
      between.length ? h('h3', {}, `Connections between them (${between.length})`) : '',
      ...this.connectionList(between),
    ];
  }

  /** A source location: a link that opens the file when running inside VS Code */
  private source(loc: Loc | undefined, side: 'before' | 'after', label = locText(loc), small = false): Node | string {
    if (!loc?.file) return '';
    if (!canOpenSource) return small ? '' : label;
    const a = h('a', { class: small ? 'source small' : 'source', title: `Open ${locText(loc)}` }, label);
    a.onclick = () => openSource(loc, side);
    return a;
  }

  /** The model a thing is read from: the newer one unless it only exists in the older */
  private sideOf(status: Status): 'before' | 'after' {
    return status === 'removed' ? 'before' : 'after';
  }

  /** Ctrl- or Cmd-click in the diagram: open where the thing is declared */
  private openSourceOf(sel: Selection): void {
    if (!sel || !this.graph) return;
    if (sel.kind === 'edge') {
      const c = this.graph.edges.find(e => e.id === sel.id)?.connections[0];
      if (c) openSource(c.loc, this.sideOf(c.status));
      return;
    }
    if (sel.kind !== 'node') return;
    const node = this.graph.nodes.get(sel.id);
    if (node?.instance) {
      openSource((node.instance.after ?? node.instance.before)?.loc, this.sideOf(node.instance.status));
    } else if (node?.group?.topology) {
      const side = this.sideOf(node.group.status);
      openSource(this.modelOn(side)?.topologies.find(t => t.name === node.group!.topology)?.loc, side);
    }
  }

  private modelOn(side: 'before' | 'after'): Model | undefined {
    return side === 'before' ? this.session.before : this.session.after;
  }

  private jump(name: string, label = name): HTMLAnchorElement {
    const a = h('a', { class: 'jump' }, label);
    a.onclick = () => this.reveal([name], { select: true });
    return a;
  }

  private connectionList(list: UConnection[]): HTMLElement[] {
    const order: Record<Status, number> = { added: 0, removed: 1, changed: 2, same: 3 };
    return [...list].sort((x, y) => order[x.status] - order[y.status] || x.graph.localeCompare(y.graph)).map(c => {
      const via = [...(c.from.via ?? []), ...(c.to.via ?? [])].map(v => `${v.topology}.${v.port}`);
      return h('div', { class: `conn st-${c.status}` },
        this.jump(c.from.instance, endpoint(c.from)), ' → ', this.jump(c.to.instance, endpoint(c.to)),
        this.source(c.loc, this.sideOf(c.status), 'source', true),
        h('div', { class: 'g' }, [c.graph, c.portType, via.length ? `via ${via.join(', ')}` : '', c.note ?? '', c.status !== 'same' && !c.note ? c.status : ''].filter(Boolean).join(' · ')));
    });
  }

  private instanceDetails(i: UInstance): (Node | string)[] {
    const cur = (i.after ?? i.before)!;
    const row = (k: string, v?: string | number | Node) => v === undefined || v === '' ? '' : h('tr', {}, h('td', {}, k), h('td', {}, typeof v === 'object' ? v : String(v)));
    const side = this.sideOf(i.status);
    const component = this.modelOn(side)?.components.find(c => c.name === i.component);
    const group = this.tree.groupOf.get(i.name);
    const conns = this.u.connections.filter(c => c.from.instance === i.name || c.to.instance === i.name);
    const visible = conns.filter(c => !this.state.hiddenLayers.has(c.layer));
    const byPort = new Map<string, UConnection[]>();
    for (const c of visible) {
      const port = c.from.instance === i.name ? c.from.port : c.to.port;
      byPort.set(port, [...(byPort.get(port) ?? []), c]);
    }
    const ports = i.ports.filter(p => byPort.has(p.name) || p.status !== 'same');
    const unconnected = i.ports.filter(p => p.kind !== 'special' && p.kind !== 'internal' && !conns.some(c => (c.from.instance === i.name ? c.from.port : c.to.port) === p.name));
    const dict = [
      i.commands.length ? `${i.commands.length} commands` : '',
      i.telemetry.length ? `${i.telemetry.length} telemetry channels` : '',
      i.events.length ? `${i.events.length} events` : '',
      i.params.length ? `${i.params.length} parameters` : '',
    ].filter(Boolean).join(', ');
    const only = this.state.only;
    const outside = (c: UConnection) => !!only && !only.has(c.from.instance === i.name ? c.to.instance : c.from.instance);
    const leaving = visible.filter(outside).length;
    return [
      h('h2', {}, i.short),
      h('div', { class: 'type' }, `${i.kind} · ${i.component}`),
      this.viewActions([i.name]),
      i.status !== 'same' ? h('h3', {}, i.status === 'changed' ? 'What changed' : `Status: ${i.status}`) : '',
      i.changes.length ? h('ul', { class: 'plain' }, ...i.changes.map(c => h('li', { class: 'st-changed' }, c))) : '',
      cur.annotation || i.componentAnnotation ? h('p', { class: 'annotation' }, cur.annotation ?? i.componentAnnotation ?? '') : '',
      h('h3', {}, 'Instance'),
      h('table', {},
        row('Name', i.name), row('Group', group ? [...ancestors(group).slice(1), group].map(g => g.label).join(' › ') : undefined),
        row('Base ID', '0x' + cur.baseId.toString(16).toUpperCase()),
        row('Priority', cur.priority), row('Queue size', cur.queueSize), row('Stack size', cur.stackSize),
        row('Defined at', this.source(cur.loc, side)), row('Component', this.source(component?.loc, side)),
        row('Dictionary', dict || undefined)),
      h('h3', {}, `Ports with visible connections (${ports.length})`),
      ...ports.flatMap(p => [
        h('div', { class: `conn st-${p.status}` },
          h('span', { class: 'port-name' }, p.size > 1 ? `${p.name}[${p.size}]` : p.name), ' ',
          this.source(p.loc, this.sideOf(p.status), 'source', true), ' ',
          h('span', { class: 'g' }, [portDetail(p), ...p.changes, p.status !== 'same' && !p.changes.length ? p.status : ''].filter(Boolean).join(' · ')),
          ...(byPort.get(p.name) ?? []).map(c => {
            const out = c.from.instance === i.name;
            const other = out ? c.to : c.from;
            return h('div', { class: `st-${c.status}` }, out ? '→ ' : '← ', this.jump(other.instance, endpoint(other)),
              c.note ? h('span', { class: 'g' }, ` ${c.note}`) : '',
              outside(c) ? h('span', { class: 'g outside-note' }, ' outside this view') : '');
          })),
      ]),
      leaving ? h('p', { class: 'note' }, `${leaving} of these connections go to components outside this view. Select one to add it.`) : '',
      conns.length > visible.length ? h('p', { class: 'note' }, `${conns.length - visible.length} more connections are on hidden layers.`) : '',
      unconnected.length ? h('h3', {}, `Unconnected ports (${unconnected.length})`) : '',
      unconnected.length ? h('p', { class: 'note' }, unconnected.map(p => p.name).join(', ')) : '',
    ];
  }

  private groupDetails(g: Group): (Node | string)[] {
    const members = allInstances(g);
    const set = new Set(members);
    const top = this.u.topologies.find(t => t.name === g.topology);
    const crossing = this.u.connections.filter(c => set.has(c.from.instance) !== set.has(c.to.instance) && !this.state.hiddenLayers.has(c.layer));
    const peers = new Map<string, number>();
    for (const c of crossing) {
      const other = set.has(c.from.instance) ? c.to.instance : c.from.instance;
      let og = this.tree.groupOf.get(other);
      while (og?.parent && og.parent.kind !== 'root') og = og.parent;
      const label = og?.label ?? other;
      peers.set(label, (peers.get(label) ?? 0) + 1);
    }
    const only = this.state.only;
    const leaving = only ? crossing.filter(c => only.has(set.has(c.from.instance) ? c.from.instance : c.to.instance) && !only.has(set.has(c.from.instance) ? c.to.instance : c.from.instance)) : [];
    const open = h('button', { class: 'ghost' }, levelOf(this.state, g) === 0 ? 'Open group' : 'Close group');
    open.onclick = () => { this.toggleGroup(g.id); this.select({ kind: 'node', id: g.id }); };
    return [
      h('h2', {}, g.label),
      h('div', { class: 'type' }, `${g.origin} · ${members.length} components`),
      g.topology && canOpenSource
        ? h('p', {}, this.source(this.modelOn(this.sideOf(g.status))?.topologies.find(t => t.name === g.topology)?.loc, this.sideOf(g.status)))
        : '',
      g.description ? h('p', { class: 'annotation' }, g.description) : '',
      g.kind !== 'root' ? h('p', {}, open) : '',
      g.kind !== 'root' ? this.viewActions(members) : '',
      leaving.length ? h('h3', {}, `Connections outside this view (${leaving.length})`) : '',
      leaving.length ? h('p', { class: 'note' }, 'Select an end to add that component to the view.') : '',
      ...this.connectionList(leaving),
      peers.size ? h('h3', {}, 'Connected to') : '',
      peers.size ? h('table', {}, ...[...peers.entries()].sort((a, b) => b[1] - a[1]).map(([label, n]) => h('tr', {}, h('td', {}, String(n)), h('td', {}, label)))) : '',
      top?.ports.length ? h('h3', {}, `Topology ports (${top.ports.length})`) : '',
      ...(top?.ports ?? []).map(p => h('div', { class: `conn st-${p.status}` },
        h('span', { class: 'port-name' }, p.name), ' ', h('span', { class: 'g' }, `${p.direction ?? ''} ${p.type ?? ''}`),
        h('div', {}, '= ', this.jump(p.instance, `${p.instance}.${p.port}`)),
        p.annotation ? h('div', { class: 'g' }, p.annotation) : '')),
      h('h3', {}, 'Components'),
      h('ul', { class: 'plain' }, ...members.sort().map(n => {
        const i = this.instances.get(n)!;
        return h('li', { class: `st-${i.status}` }, this.jump(n, i.short), h('span', { class: 'g' }, ` ${i.component}`));
      })),
    ];
  }

  // -------------------------------------------------------------------------
  // URL parameters: ?detail=ports&open=Gnc,Eps:2&side=before&only=1&view=Gnc,Eps.pdu&sel=Gnc.imu&change=3
  // -------------------------------------------------------------------------

  private applyUrl(): void {
    const q = new URLSearchParams(location.search);
    const detail = q.get('detail') as Mode | null;
    if (detail && ['groups', 'components', 'ports'].includes(detail)) {
      this.applyMode(detail, Math.max(1, Math.min(maxGroupDepth(this.tree), Number(q.get('depth')) || 1)));
    }
    for (const part of (q.get('open') ?? '').split(',').filter(Boolean)) {
      const [label, level] = part.split(':');
      for (const g of this.tree.byId.values()) {
        if (g.label === label || g.id === label) {
          for (const a of ancestors(g)) if (a.kind !== 'root' && levelOf(this.state, a) < 1) this.state.levels.set(a.id, 1);
          this.state.levels.set(g.id, (Number(level) || 1) as Level);
          this.pinned.add(g.id);
        }
      }
    }
    const side = q.get('side') as Side | null;
    if (side && this.u.isDiff) this.setSide(side, false);
    if (q.get('only') && this.u.isDiff) { this.state.changesOnly = true; $<HTMLInputElement>('only').checked = true; }
    const view = (q.get('view') ?? '').split(',').filter(Boolean).flatMap(part =>
      this.instances.has(part) ? [part] : [...this.tree.byId.values()].filter(g => g.kind !== 'root' && (g.label === part || g.id === part)).flatMap(allInstances));
    if (view.length) {
      this.state.only = new Set(view);
      this.openFor(view);
      this.viewChanged();
    }
    if (q.get('layers') === 'all') this.state.hiddenLayers.clear();
    if (q.get('layers')) this.renderLayersTab();
  }

  private applyUrlSelection(): void {
    const q = new URLSearchParams(location.search);
    const sel = q.get('sel');
    if (sel && this.instances.has(sel)) this.reveal([sel], { select: true });
    else if (sel && this.graph.nodes.has(sel)) this.select({ kind: 'node', id: sel });
    const change = q.get('change');
    if (change !== null) {
      const c = this.u.changes.filter(x => !x.quiet)[Number(change)];
      if (c) this.focusChange(c);
    }
  }

  /** Tells the host what is on screen: the answer to "what am I looking at?" */
  report(): void {
    if (!this.graph) return;
    const { state, graph, u } = this;
    const nodes = [...graph.nodes.values()];
    const sel = this.stillThere(this.selection);
    let selection: object | null = null;
    if (sel?.kind === 'edge') {
      const e = graph.edges.find(x => x.id === sel.id)!;
      selection = { kind: 'connection', connections: e.connections.map(c => `${endpoint(c.from)} -> ${endpoint(c.to)} [${c.graph}]`) };
    } else if (sel?.kind === 'nodes') {
      selection = { kind: 'several', items: sel.ids.map(id => graph.nodes.get(id)!.label), components: this.instancesUnder(sel.ids) };
    } else if (sel) {
      const node = graph.nodes.get(sel.id)!;
      selection = node.instance
        ? { kind: 'component', name: node.instance.name }
        : { kind: 'group', label: node.label, components: this.instancesUnder([node.id]) };
    }
    reportState({
      at: Date.now(),
      topology: u.name,
      compare: u.isDiff ? { before: this.session.labels?.before ?? 'before', after: this.session.labels?.after ?? 'after', side: state.side, onlyChanges: state.changesOnly } : undefined,
      view: state.only ? [...state.only].sort() : null,
      detail: this.mode,
      drawn: nodes.filter(n => n.kind === 'instance').map(n => n.id).sort(),
      collapsed: nodes.filter(n => n.kind === 'group' && n.collapsed).map(n => ({ group: n.label, components: Number(n.sublabel.split(' ')[0]) || 0 })),
      layersOn: u.layers.filter(l => !state.hiddenLayers.has(l.name)).map(l => l.name),
      layersOff: u.layers.filter(l => state.hiddenLayers.has(l.name)).map(l => l.name),
      selection,
    });
  }

  /** Applies a request from outside the page; parts it leaves out stay as they are */
  command(c: ViewCommand): void {
    if (c.detail && ['auto', 'groups', 'components', 'ports'].includes(c.detail)) this.applyMode(c.detail, 1);
    if (this.u.isDiff && c.side && ['before', 'unified', 'after'].includes(c.side)) this.setSide(c.side, false);
    if (this.u.isDiff && typeof c.onlyChanges === 'boolean') {
      this.state.changesOnly = c.onlyChanges;
      $<HTMLInputElement>('only').checked = c.onlyChanges;
    }
    let layers = false;
    for (const name of c.showLayers ?? []) layers = this.state.hiddenLayers.delete(name) || layers;
    if (layers) this.renderLayersTab();
    if (c.view !== undefined) {
      const names = (c.view ?? []).filter(n => this.instances.has(n));
      const had = this.state.only !== undefined;
      this.state.only = names.length ? new Set(names) : undefined;
      if (!this.state.only && had && !c.detail) this.applyMode(this.mode, this.depth);
    }
    if (this.state.only) this.openFor(this.state.only);
    this.viewChanged();
    clearTimeout(this.panelTimer);
    void this.refresh({
      animate: true, fit: true,
      then: () => {
        if (c.select && this.instances.has(c.select)) this.reveal([c.select], { select: true });
        else this.select(this.stillThere(this.selection));
      },
    });
  }

  /** For automated checks */
  get debug() {
    return { graph: this.graph, layout: this.layout, state: this.state, diagram: this.diagram, selection: this.selection };
  }
}
