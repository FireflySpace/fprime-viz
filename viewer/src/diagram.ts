// SVG rendering of the visible graph, with pan and zoom.

import type { Box, Layout, Point } from './core/layout.ts';
import { dotPoint } from './core/layout.ts';
import type { VEdge, VGraph, VNode } from './core/view.ts';
import { outsideText, portDetail, SIZES } from './core/view.ts';

const NS = 'http://www.w3.org/2000/svg';

export interface Transform {
  k: number;
  x: number;
  y: number;
}

export type Selection =
  | { kind: 'node'; id: string }
  | { kind: 'edge'; id: string }
  /** Several components or groups, picked with Shift-click */
  | { kind: 'nodes'; ids: string[] }
  | undefined;

export interface DiagramEvents {
  onSelect(sel: Selection): void;
  onOpen(nodeId: string): void;
  /** Shift-click on a component or group: add it to the selection, or take it out */
  onPick?(nodeId: string): void;
  /** A component or group was dragged to a new place */
  onArrange?(): void;
  /** Ctrl- or Cmd-click: show where the thing is declared */
  onSource?(sel: Selection): void;
  /** Fired when a zoom or pan gesture settles */
  onGesture(direction: 'in' | 'out' | 'pan', focus: Point): void;
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, cls?: string): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (cls) e.setAttribute('class', cls);
  return e;
}

function text(content: string, attrs: Record<string, string | number>, cls: string): SVGTextElement {
  const t = el('text', attrs, cls);
  t.textContent = content;
  return t;
}

/** How far a name may be enlarged when zoomed out and still fit its box: at least 1 */
function fitScale(...limits: number[]): string {
  return Math.max(1, Math.min(...limits)).toFixed(2);
}

/** Orthogonal route with rounded corners */
function pathOf(pts: Point[], radius = 6): string {
  if (pts.length < 2) return '';
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i - 1], c = pts[i], n = pts[i + 1];
    const before = Math.hypot(c.x - p.x, c.y - p.y), after = Math.hypot(n.x - c.x, n.y - c.y);
    if (!before || !after) continue;
    // Along each segment, so a stretch that is a fraction of a pixel off straight
    // (where a line crosses into a group) is not bent
    const r = Math.min(radius, before / 2, after / 2);
    const a = { x: c.x + (p.x - c.x) / before * r, y: c.y + (p.y - c.y) / before * r };
    const b = { x: c.x + (n.x - c.x) / after * r, y: c.y + (n.y - c.y) / after * r };
    d += ` L${a.x},${a.y} Q${c.x},${c.y} ${b.x},${b.y}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${last.x},${last.y}`;
}

/** Point halfway along a poly-line */
function midpoint(pts: Point[]): Point {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let left = total / 2;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (left <= seg && seg > 0) {
      const t = left / seg;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t };
    }
    left -= seg;
  }
  return pts[0] ?? { x: 0, y: 0 };
}

type Side4 = 'left' | 'right' | 'top' | 'bottom';

/** One end of a line that follows a dragged node: where it meets the node, and which way it leaves */
interface End {
  node: string;
  dx: number;
  dy: number;
  side: Side4;
  /** Size of the node when the drag started: an end on the right or bottom of a
   *  group stays on that border when the group grows */
  w: number;
  h: number;
}

function endPoint(e: End, box: Box): Point {
  return { x: box.x + e.dx + (e.side === 'right' ? box.w - e.w : 0), y: box.y + e.dy + (e.side === 'bottom' ? box.h - e.h : 0) };
}

/** What a drag of a component or group needs to know, worked out when it starts */
interface Move {
  node: VNode;
  /** The node and everything inside it, with where each was */
  moved: Map<string, Box>;
  /** The open groups around it, nearest first, with where each was and the space each
   *  keeps between its frame and what it holds */
  around: { node: VNode; start: Box; margin: { left: number; top: number; right: number; bottom: number } }[];
  /** Lines with one end on something that moves */
  follow: { edge: VEdge; a: End; b: End }[];
  /** Lines wholly inside what moves, with their routes at the start */
  carried: { edge: VEdge; start: Point[] }[];
  dx: number;
  dy: number;
}

/** Space kept between a group's frame and what it holds */
const FRAME = { side: 18, top: SIZES.groupTitle + 8, bottom: 18 };
/** Space kept between a group's frame and its neighbours */
const WALL = 6;

function overlaps(a: Box, b: Box, gap = 0): boolean {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
}

/** Which edge of a box a point on its outline belongs to */
function sideOf(p: Point, b: Box): Side4 {
  const d: [number, Side4][] = [
    [Math.abs(p.x - b.x), 'left'], [Math.abs(p.x - (b.x + b.w)), 'right'],
    [Math.abs(p.y - b.y), 'top'], [Math.abs(p.y - (b.y + b.h)), 'bottom'],
  ];
  return d.sort((x, y) => x[0] - y[0])[0][1];
}

function distanceTo(p: Point, b: Box): number {
  return Math.hypot(Math.max(b.x - p.x, 0, p.x - (b.x + b.w)), Math.max(b.y - p.y, 0, p.y - (b.y + b.h)));
}

const OUT: Record<Side4, Point> = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 } };

/**
 * A right-angled line between two nodes, for lines that follow a dragged node. The
 * layout engine routes around everything; this only leaves each node squarely on the
 * side the line was attached to, which is enough while arranging by hand.
 */
function routeBetween(pa: Point, sa: Side4, boxA: Box, pb: Point, sb: Side4, boxB: Box): Point[] {
  const stub = 14;
  const a1 = { x: pa.x + OUT[sa].x * stub, y: pa.y + OUT[sa].y * stub };
  const b1 = { x: pb.x + OUT[sb].x * stub, y: pb.y + OUT[sb].y * stub };
  const horizontal = (s: Side4) => s === 'left' || s === 'right';
  let pts: Point[];
  if (horizontal(sa) && horizontal(sb)) {
    const facing = sa !== sb && (sa === 'right' ? a1.x <= b1.x : a1.x >= b1.x);
    if (facing) {
      const mx = (a1.x + b1.x) / 2;
      pts = [pa, { x: mx, y: pa.y }, { x: mx, y: pb.y }, pb];
    } else {
      // Around: between the two when there is room, otherwise underneath both
      const between = boxA.y + boxA.h + 8 < boxB.y ? (boxA.y + boxA.h + boxB.y) / 2
        : boxB.y + boxB.h + 8 < boxA.y ? (boxB.y + boxB.h + boxA.y) / 2
        : Math.max(boxA.y + boxA.h, boxB.y + boxB.h) + 16;
      pts = [pa, a1, { x: a1.x, y: between }, { x: b1.x, y: between }, b1, pb];
    }
  } else {
    const corner = horizontal(sa) ? { x: b1.x, y: a1.y } : { x: a1.x, y: b1.y };
    pts = [pa, a1, corner, b1, pb];
  }
  return pts.filter((p, i) => i === 0 || Math.abs(p.x - pts[i - 1].x) > 0.01 || Math.abs(p.y - pts[i - 1].y) > 0.01);
}

/**
 * Outline of a port mark, by port kind, centred on (cx, cy): a circle for async inputs,
 * a square for sync, a diamond for guarded, a triangle pointing along the flow for
 * special ports, and a smaller square for outputs.
 */
export function pinShape(kind: string, cx: number, cy: number, dir: 1 | -1 = 1): string {
  const sq = (r: number) => `M${cx - r},${cy - r}h${2 * r}v${2 * r}h${-2 * r}z`;
  switch (kind) {
    case 'async': return `M${cx - 4.5},${cy}a4.5,4.5 0 1,0 9,0a4.5,4.5 0 1,0 -9,0z`;
    case 'sync': return sq(4);
    case 'guarded': return `M${cx - 5.5},${cy}L${cx},${cy - 5.5}L${cx + 5.5},${cy}L${cx},${cy + 5.5}z`;
    case 'special': return `M${cx - 4 * dir},${cy - 4.5}L${cx + 4.5 * dir},${cy}L${cx - 4 * dir},${cy + 4.5}z`;
    default: return sq(3);
  }
}

export class Diagram {
  readonly svg: SVGSVGElement;
  private readonly viewport: SVGGElement;
  private readonly groupLayer: SVGGElement;
  private readonly edgeLayer: SVGGElement;
  private readonly nodeLayer: SVGGElement;
  /** Arrowheads drawn for highlighted lines (see updateHeads) */
  private heads = new WeakMap<SVGGElement, { line: SVGPathElement; total: number; end: SVGPathElement; start?: SVGPathElement; dashed: boolean }>();
  private readonly events: DiagramEvents;
  private nodeEls = new Map<string, SVGGElement>();
  private edgeEls = new Map<string, SVGGElement>();
  graph?: VGraph;
  layout?: Layout;
  transform: Transform = { k: 1, x: 0, y: 0 };
  private selection: Selection;
  private tween = 0;
  private gestureTimer = 0;
  private animationTimer = 0;
  private lastPointer: Point = { x: 0, y: 0 };

  constructor(svg: SVGSVGElement, events: DiagramEvents) {
    this.svg = svg;
    this.events = events;
    const defs = el('defs');
    for (const status of ['same', 'added', 'removed', 'changed', 'selected']) {
      for (const [suffix, d] of [['end', 'M0,0 L8,4 L0,8 Z'], ['start', 'M8,0 L0,4 L8,8 Z']] as const) {
        const m = el('marker', {
          id: `arrow-${status}-${suffix}`, markerWidth: 8, markerHeight: 8,
          refX: suffix === 'end' ? 7.5 : 0.5, refY: 4, orient: 'auto', markerUnits: 'userSpaceOnUse',
        });
        m.append(el('path', { d }, `arrow ${status}`));
        defs.append(m);
      }
    }
    this.viewport = el('g');
    this.groupLayer = el('g');
    this.edgeLayer = el('g');
    this.nodeLayer = el('g');
    this.viewport.append(this.groupLayer, this.edgeLayer, this.nodeLayer);
    svg.append(defs, this.viewport);
    this.bind();
  }

  // -------------------------------------------------------------------------
  // Viewport
  // -------------------------------------------------------------------------

  get size(): { w: number; h: number } {
    const r = this.svg.getBoundingClientRect();
    return { w: r.width || 1200, h: r.height || 800 };
  }

  setTransform(t: Transform, animate = false): void {
    cancelAnimationFrame(this.tween);
    if (!animate) {
      this.transform = t;
      this.applyTransform();
      return;
    }
    const from = { ...this.transform }, start = performance.now(), duration = 320;
    const step = (now: number) => {
      const u = Math.min(1, (now - start) / duration);
      const e = 1 - Math.pow(1 - u, 3);
      // Interpolate scale geometrically so the zoom feels even
      const k = from.k * Math.pow(t.k / from.k, e);
      this.transform = { k, x: from.x + (t.x - from.x) * e, y: from.y + (t.y - from.y) * e };
      this.applyTransform();
      if (u < 1) this.tween = requestAnimationFrame(step);
    };
    this.tween = requestAnimationFrame(step);
  }

  private applyTransform(): void {
    const { k, x, y } = this.transform;
    this.viewport.setAttribute('transform', `translate(${x},${y}) scale(${k})`);
    // Highlighted lines keep a minimum thickness on screen (style.css)
    this.svg.style.setProperty('--k', String(k));
    this.updateHeads();
    this.svg.classList.toggle('zoom-far', k < 0.3);
    this.svg.classList.toggle('zoom-mid', k >= 0.3 && k < 0.55);
  }

  /** Transform that fits a world box in the viewport */
  fitTransform(box: Box, opts: { margin?: number; maxScale?: number; minScale?: number } = {}): Transform {
    const { w, h } = this.size;
    const margin = opts.margin ?? 40;
    let k = Math.min((w - margin * 2) / box.w, (h - margin * 2) / box.h);
    k = Math.max(opts.minScale ?? 0.05, Math.min(opts.maxScale ?? 1.6, k));
    return { k, x: w / 2 - (box.x + box.w / 2) * k, y: h / 2 - (box.y + box.h / 2) * k };
  }

  toWorld(p: Point): Point {
    const { k, x, y } = this.transform;
    return { x: (p.x - x) / k, y: (p.y - y) / k };
  }

  screenBox(b: Box): Box {
    const { k, x, y } = this.transform;
    return { x: b.x * k + x, y: b.y * k + y, w: b.w * k, h: b.h * k };
  }

  get pointer(): Point {
    return this.lastPointer;
  }

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------

  render(graph: VGraph, layout: Layout, animate: boolean): void {
    this.graph = graph;
    this.layout = layout;
    this.svg.classList.toggle('animate', animate);
    // Once the move has played, drop everything that animates. An animation left in
    // place keeps its element on a graphics layer of its own; zoomed in, those layers
    // grow past what the browser will paint and components vanish until the next repaint.
    clearTimeout(this.animationTimer);
    if (animate) {
      this.animationTimer = window.setTimeout(() => {
        this.svg.classList.remove('animate');
        for (const g of this.nodeEls.values()) g.classList.remove('enter');
      }, 600);
    }

    // Nodes: reuse elements so positions can transition
    const seen = new Set<string>();
    const visit = (n: VNode) => {
      seen.add(n.id);
      const box = layout.boxes.get(n.id)!;
      const open = n.kind === 'group' && !n.collapsed;
      const signature = this.signature(n, box);
      let g = this.nodeEls.get(n.id);
      const layer = open ? this.groupLayer : this.nodeLayer;
      if (!g || g.dataset.signature !== signature || g.parentNode !== layer) {
        const fresh = this.drawNode(n, box);
        fresh.dataset.signature = signature;
        if (g) {
          // Start from the old position so the move still animates
          fresh.style.transform = g.style.transform;
          g.remove();
        } else if (animate) fresh.classList.add('enter');
        g = fresh;
        this.nodeEls.set(n.id, g);
        layer.append(g);
        // Force a style flush so the transition below runs
        if (animate) void g.getBoundingClientRect();
      }
      g.style.transform = `translate(${box.x}px, ${box.y}px)`;
      for (const c of n.children) visit(c);
    };
    visit(graph.root);
    for (const [id, g] of this.nodeEls) {
      if (!seen.has(id)) { g.remove(); this.nodeEls.delete(id); }
    }
    // Open groups must be ordered outermost first so nested ones draw on top
    const order = [...graph.nodes.values()].filter(n => n.kind === 'group' && !n.collapsed).sort((a, b) => a.depth - b.depth);
    for (const n of order) this.groupLayer.append(this.nodeEls.get(n.id)!);

    // Edges: redrawn every time
    this.edgeLayer.replaceChildren();
    this.edgeEls.clear();
    for (const e of graph.edges) {
      const pts = layout.routes.get(e.id);
      if (!pts || pts.length < 2) continue;
      const g = this.drawEdge(e, pts);
      this.edgeEls.set(e.id, g);
      this.edgeLayer.append(g);
    }
    this.applySelection();
  }

  /** Changes when a node has to be drawn again */
  private signature(n: VNode, box: Box): string {
    const dots = n.tports.map(t => { const d = this.layout?.dots.get(t.id); return `${t.name}${t.status[0]}${d?.side[0]}${d?.at}`; }).join(',');
    return `${dots}|${n.kind}|${n.collapsed}|${n.level}|${box.w}|${box.h}|${n.status}|${n.label}|${n.sublabel}|${n.ports.map(p => p.name + p.edge[0]).join(',')}|${JSON.stringify(n.badge)}|${n.outside}|${n.ports.map(p => p.outside).join(',')}`;
  }

  // -------------------------------------------------------------------------
  // Arranging by hand: dragging a component or group
  // -------------------------------------------------------------------------

  /** Whether a press on this element starts a drag of a node, and of which */
  private draggable(target: Element | null): VNode | undefined {
    if (!this.graph || !target || target.closest('g.edge')) return undefined;
    const g = target.closest<SVGGElement>('g.node');
    const node = g && this.graph.nodes.get(g.dataset.id!);
    if (!node || !node.parent) return undefined;
    // An open group is moved by its title; a press inside it pans, as on empty space
    if (node.kind === 'group' && !node.collapsed && !target.closest('.title-hit, .title-row')) return undefined;
    return node;
  }

  private startMove(node: VNode): Move | undefined {
    const { graph, layout } = this;
    if (!graph || !layout) return undefined;
    const moved = new Map<string, Box>();
    const collect = (n: VNode) => { moved.set(n.id, { ...layout.boxes.get(n.id)! }); n.children.forEach(collect); };
    collect(node);
    const around: Move['around'] = [];
    for (let a = node.parent; a; a = a.parent) {
      // The frame keeps the space it has now around its contents, so nothing jumps when
      // the drag starts, and it shrinks back when the node is brought back in
      const start = { ...layout.boxes.get(a.id)! };
      const inside = a.children.map(c => layout.boxes.get(c.id)!);
      const margin = {
        left: Math.max(FRAME.side, Math.min(...inside.map(b => b.x)) - start.x),
        top: Math.max(FRAME.top, Math.min(...inside.map(b => b.y)) - start.y),
        right: Math.max(FRAME.side, start.x + start.w - Math.max(...inside.map(b => b.x + b.w))),
        bottom: Math.max(FRAME.bottom, start.y + start.h - Math.max(...inside.map(b => b.y + b.h))),
      };
      around.push({ node: a, start, margin });
    }
    const follow: Move['follow'] = [], carried: Move['carried'] = [];
    // A dot on a group that grows around the dragged node moves with that group's border
    const growing = new Set(around.map(a => a.node.id));
    for (const edge of graph.edges) {
      const from = moved.has(edge.from.node), to = moved.has(edge.to.node);
      const pts = layout.routes.get(edge.id);
      const onFrame = (!!edge.from.tport && growing.has(edge.from.node)) || (!!edge.to.tport && growing.has(edge.to.node));
      if ((!from && !to && !onFrame) || !pts || pts.length < 2) continue;
      if (from && to) { carried.push({ edge, start: pts.map(p => ({ ...p })) }); continue; }
      // Each end is taken to belong to the node it lies on
      const boxes = [layout.boxes.get(edge.from.node)!, layout.boxes.get(edge.to.node)!];
      const first = pts[0], last = pts[pts.length - 1];
      const straight = distanceTo(first, boxes[0]) + distanceTo(last, boxes[1]) <= distanceTo(first, boxes[1]) + distanceTo(last, boxes[0]);
      const end = (p: Point, id: string, box: Box): End => ({ node: id, dx: p.x - box.x, dy: p.y - box.y, side: sideOf(p, box), w: box.w, h: box.h });
      follow.push({
        edge,
        a: end(first, straight ? edge.from.node : edge.to.node, straight ? boxes[0] : boxes[1]),
        b: end(last, straight ? edge.to.node : edge.from.node, straight ? boxes[1] : boxes[0]),
      });
    }
    return { node, moved, around, follow, carried, dx: 0, dy: 0 };
  }

  /**
   * Where the groups around the dragged node end up if it is moved by (dx, dy): each
   * is as large as what it holds needs, so it grows as the node is dragged outwards. Undefined when a frame would run into a
   * neighbour, which is what stops the drag like a wall.
   */
  private grown(m: Move, dx: number, dy: number): Box[] | undefined {
    const layout = this.layout!;
    const start = m.moved.get(m.node.id)!;
    let inner: Box = { ...start, x: start.x + dx, y: start.y + dy };
    const blocked = (who: VNode, now: Box, was: Box, frame: boolean) => {
      for (const s of who.parent?.children ?? []) {
        if (s === who) continue;
        // Loose components may overlap each other; a group's frame may not overlap anything
        if (!frame && !(s.kind === 'group' && !s.collapsed)) continue;
        const box = layout.boxes.get(s.id)!;
        if (overlaps(now, box, WALL) && !overlaps(was, box, WALL)) return true;
      }
      return false;
    };
    if (blocked(m.node, inner, start, m.node.kind === 'group' && !m.node.collapsed)) return undefined;
    const out: Box[] = [];
    let child = m.node;
    for (const a of m.around) {
      const inside = a.node.children.map(c => (c === child ? inner : layout.boxes.get(c.id)!));
      const x = Math.min(...inside.map(b => b.x)) - a.margin.left, y = Math.min(...inside.map(b => b.y)) - a.margin.top;
      const r = Math.max(...inside.map(b => b.x + b.w)) + a.margin.right, b = Math.max(...inside.map(b => b.y + b.h)) + a.margin.bottom;
      const box = { x, y, w: r - x, h: b - y };
      child = a.node;
      const same = box.x === a.start.x && box.y === a.start.y && box.w === a.start.w && box.h === a.start.h;
      if (!same && blocked(a.node, box, a.start, true)) return undefined;
      out.push(box);
      inner = box;
    }
    return out;
  }

  /** Moves the dragged node by (dx, dy) from where the drag started, as far as the walls allow */
  private moveTo(m: Move, dx: number, dy: number): void {
    const layout = this.layout!;
    let frames = this.grown(m, dx, dy);
    if (!frames) {
      // A wall is in the way: go as far as it allows, sideways first and then up or
      // down, so that the node stops against the wall and still slides along it
      const reach = (fits: (v: number) => boolean, from: number, to: number) => {
        if (fits(to)) return to;
        let ok = from, bad = to;
        for (let i = 0; i < 10; i++) { const mid = (ok + bad) / 2; if (fits(mid)) ok = mid; else bad = mid; }
        return ok;
      };
      dx = reach(v => !!this.grown(m, v, m.dy), m.dx, dx);
      dy = reach(v => !!this.grown(m, dx, v), m.dy, dy);
      frames = this.grown(m, dx, dy);
    }
    if (!frames || (dx === m.dx && dy === m.dy)) return;
    m.dx = dx;
    m.dy = dy;
    for (const [id, was] of m.moved) {
      const box = layout.boxes.get(id)!;
      box.x = was.x + dx;
      box.y = was.y + dy;
      this.nodeEls.get(id)!.style.transform = `translate(${box.x}px, ${box.y}px)`;
    }
    m.around.forEach((a, i) => {
      const box = layout.boxes.get(a.node.id)!, next = frames![i];
      const resized = box.w !== next.w || box.h !== next.h;
      Object.assign(box, next);
      let g = this.nodeEls.get(a.node.id)!;
      if (resized) {
        // A frame is drawn for its size: draw it again, keeping how it is highlighted
        const fresh = this.drawNode(a.node, box);
        fresh.dataset.signature = this.signature(a.node, box);
        for (const cls of ['selected', 'related', 'focus']) fresh.classList.toggle(cls, g.classList.contains(cls));
        g.replaceWith(fresh);
        this.nodeEls.set(a.node.id, fresh);
        g = fresh;
      }
      g.style.transform = `translate(${box.x}px, ${box.y}px)`;
    });
    const redraw = (edge: VEdge, pts: Point[]) => {
      layout.routes.set(edge.id, pts);
      const old = this.edgeEls.get(edge.id);
      const fresh = this.drawEdge(edge, pts);
      for (const cls of ['related', 'focus']) fresh.classList.toggle(cls, !!old?.classList.contains(cls));
      if (old) old.replaceWith(fresh); else this.edgeLayer.append(fresh);
      this.edgeEls.set(edge.id, fresh);
    };
    for (const c of m.carried) redraw(c.edge, c.start.map(p => ({ x: p.x + dx, y: p.y + dy })));
    for (const f of m.follow) {
      const boxA = layout.boxes.get(f.a.node)!, boxB = layout.boxes.get(f.b.node)!;
      redraw(f.edge, routeBetween(endPoint(f.a, boxA), this.leaving(f.edge, f.a, boxA), boxA, endPoint(f.b, boxB), this.leaving(f.edge, f.b, boxB), boxB));
    }
    this.updateHeads();
  }

  /** Which way a followed line leaves its end. From a dot on a group's border, a line
   *  to something inside the group leaves inwards. */
  private leaving(edge: VEdge, e: End, box: Box): Side4 {
    const end = edge.from.node === e.node && edge.from.tport ? edge.from : edge.to.node === e.node && edge.to.tport ? edge.to : undefined;
    if (!end) return e.side;
    const other = this.graph!.nodes.get((end === edge.from ? edge.to : edge.from).node);
    let inside = false;
    for (let n = other?.parent; n; n = n.parent) if (n.id === e.node) inside = true;
    if (!inside) return e.side;
    return ({ left: 'right', right: 'left', top: 'bottom', bottom: 'top' } as const)[e.side];
  }

  private drawNode(n: VNode, box: Box): SVGGElement {
    const g = el('g', {}, `node ${n.kind} status-${n.status}`);
    g.dataset.id = n.id;
    if (n.kind === 'group' && !n.collapsed) {
      g.classList.add('open', `kind-${n.group!.kind}`);
      g.append(el('rect', { width: box.w, height: box.h, rx: 12 }, 'frame'));
      g.append(el('rect', { width: box.w, height: SIZES.groupTitle, rx: 12 }, 'title-hit'));
      // The title and its badges grow together when zoomed out, up to the group's width
      const row = el('g', {}, 'title-row');
      row.append(text(n.label, { x: 16, y: 23 }, 'group-title'));
      const titleWidth = n.label.length * 8.6 + 14;
      const badgeWidth = this.badges(row, n, 16 + titleWidth, 11);
      row.style.setProperty('--fit', fitScale((box.w - 32) / (titleWidth + badgeWidth), 3.5));
      g.append(row);
      this.dots(g, n, box, false);
    } else if (n.kind === 'group') {
      g.classList.add('collapsed', `kind-${n.group!.kind}`);
      g.append(el('rect', { x: 5, y: 5, width: box.w, height: box.h, rx: 10 }, 'stack'));
      g.append(el('rect', { width: box.w, height: box.h, rx: 10 }, 'frame'));
      const name = text(n.label, { x: 18, y: 29 }, 'group-name');
      g.append(name);
      g.append(text(n.sublabel, { x: 18, y: 49 }, 'sub'));
      const badgeWidth = this.badges(g, n, box.w - 12, 12, true);
      name.style.setProperty('--fit', n.tports.length ? '1' : fitScale((box.w - 32 - badgeWidth) / (n.label.length * 15 * 0.62), (box.h - 14) / 18));
      if (n.tports.length) g.append(el('line', { x1: 0, x2: box.w, y1: SIZES.closedHeader - 2, y2: SIZES.closedHeader - 2 }, 'divider'));
      this.dots(g, n, box, true);
    } else {
      const i = n.instance!;
      g.classList.add(`kind-${i.kind}`);
      g.append(el('rect', { width: box.w, height: box.h, rx: 6 }, 'frame'));
      g.append(el('path', { d: `M0,6 a6,6 0 0 1 6,-6 h0 v${box.h} h0 a6,6 0 0 1 -6,-6 z` }, 'accent'));
      const name = text(n.label, { x: 16, y: 20 }, 'name');
      name.style.setProperty('--fit', fitScale((box.w - 26) / (n.label.length * 13 * 0.62), (box.h - 10) / 16));
      g.append(name);
      g.append(text(n.sublabel, { x: 16, y: 35 }, 'sub'));
      const kind = text(i.kind[0].toUpperCase(), { x: box.w - 10, y: 18, 'text-anchor': 'end' }, 'kind-letter');
      const tip = el('title');
      tip.textContent = `${i.kind} component`;
      kind.append(tip);
      g.append(kind);
      if (n.ports.length) {
        g.append(el('line', { x1: 0, x2: box.w, y1: SIZES.portHeader - 4, y2: SIZES.portHeader - 4 }, 'divider'));
        for (const p of n.ports) {
          const left = p.edge === 'left';
          const row = el('g', {}, `port status-${p.port.status} port-${p.port.kind} port-${p.side}`);
          row.dataset.port = p.id;
          // The mark's shape and colour tell the port kind (see pinShape)
          row.append(el('path', { d: pinShape(p.port.kind, left ? -4 : box.w + 4, p.y, (p.side === 'in') === left ? 1 : -1) }, 'pin'));
          const label = text('', { x: left ? SIZES.portPad : box.w - SIZES.portPad, y: p.y + 3.5, 'text-anchor': left ? 'start' : 'end' }, 'port-label');
          const name = el('tspan');
          name.textContent = p.port.size > 1 ? `${p.name}[${p.port.size}]` : p.name;
          const detail = el('tspan', { dx: 6 }, 'port-detail');
          detail.textContent = n.level >= 3 ? portDetail(p.port) : '';
          if (left) label.append(name, detail); else { detail.setAttribute('dx', '0'); name.setAttribute('dx', '6'); label.append(detail, name); }
          if (p.outside) {
            // Connections that leave a custom view: marked at the inner end of the label
            const mark = el('tspan', { dx: 6 }, 'port-outside');
            mark.textContent = outsideText(p.outside);
            if (left) label.append(mark);
            else { mark.setAttribute('dx', '0'); if (detail.textContent) detail.setAttribute('dx', '6'); label.prepend(mark); }
          }
          row.append(label);
          const tipEl = el('title');
          tipEl.textContent = [`${p.name}: ${portDetail(p.port)}`, p.port.annotation, ...p.port.changes,
            p.outside ? `${p.outside} connection${p.outside === 1 ? '' : 's'} to components outside this view` : ''].filter(Boolean).join('\n');
          row.append(tipEl);
          g.append(row);
        }
      }
    }
    if (n.outside && !(n.kind === 'group' && !n.collapsed)) {
      // A pill on the top edge: connections that leave a custom view
      const label = outsideText(n.outside);
      const w = label.length * 6.6 + 12;
      const pill = el('g', {}, 'outside');
      pill.append(el('rect', { x: box.w - w - 8, y: -9, width: w, height: 17, rx: 8.5 }));
      pill.append(text(label, { x: box.w - 8 - w / 2, y: 3.5, 'text-anchor': 'middle' }, 'outside-text'));
      const tip = el('title');
      tip.textContent = `${n.outside} connection${n.outside === 1 ? '' : 's'} to components outside this view. Select to see them.`;
      pill.append(tip);
      g.append(pill);
    }
    return g;
  }

  /**
   * Topology ports: a named dot on the group's border. On an open group the outside and
   * inside lines meet at it, and the name sits above the line that runs on inwards; on
   * a closed group the name sits beside the dot, like a component's port.
   */
  private dots(g: SVGGElement, n: VNode, box: Box, closed: boolean): void {
    for (const t of n.tports) {
      const place = this.layout?.dots.get(t.id);
      if (!place) continue;
      const at = dotPoint(place, { x: 0, y: 0, w: box.w, h: box.h });
      const dot = el('g', {}, `tport status-${t.status} tport-${t.direction ?? 'input'}`);
      dot.dataset.tport = t.id;
      dot.append(el('circle', { cx: at.x, cy: at.y, r: 5 }, 'dot'));
      const right = place.side === 'right';
      const label = place.side === 'top' ? { x: at.x + 8, y: at.y + 14 } : place.side === 'bottom' ? { x: at.x + 8, y: at.y - 8 }
        : { x: at.x + (right ? -10 : 10), y: at.y + (closed ? 3.5 : -6) };
      dot.append(text(t.name, { ...label, 'text-anchor': right ? 'end' : 'start' }, 'tport-label'));
      const tip = el('title');
      tip.textContent = [`${t.topology}.${t.name}${t.target ? ` = ${t.target}` : ''}`, [t.direction, t.type].filter(Boolean).join(' '), t.annotation].filter(Boolean).join('\n');
      dot.append(tip);
      g.append(dot);
    }
  }

  /** Draws the change badges; returns the width they take */
  private badges(g: SVGGElement, n: VNode, x: number, y: number, rightAligned = false): number {
    const parts: [string, string][] = [];
    if (n.badge.added) parts.push([`+${n.badge.added}`, 'added']);
    if (n.badge.removed) parts.push([`−${n.badge.removed}`, 'removed']);
    if (n.badge.changed) parts.push([`~${n.badge.changed}`, 'changed']);
    if (!parts.length) return 0;
    const widths = parts.map(([t]) => t.length * 7 + 10);
    let cursor = rightAligned ? x - widths.reduce((a, b) => a + b + 4, -4) : x;
    parts.forEach(([label, cls], i) => {
      const chip = el('g', {}, `chip ${cls}`);
      chip.append(el('rect', { x: cursor, y, width: widths[i], height: 16, rx: 8 }));
      chip.append(text(label, { x: cursor + widths[i] / 2, y: y + 11.5, 'text-anchor': 'middle' }, 'chip-text'));
      g.append(chip);
      cursor += widths[i] + 4;
    });
    return widths.reduce((a, b) => a + b + 4, 0);
  }

  private drawEdge(e: VEdge, pts: Point[]): SVGGElement {
    const bundle = !e.from.port && !e.to.port;
    // A line that ends at a topology port's dot carries on from it: no arrowhead there
    const through = !!e.to.tport;
    const g = el('g', {}, `edge status-${e.status}${bundle ? ' bundle' : ''}${through ? ' through' : ''}`);
    g.dataset.id = e.id;
    const d = pathOf(pts);
    const count = e.connections.length;
    const width = bundle ? Math.min(6, 1.4 + Math.log2(count) * 0.9) : 1.3;
    g.append(el('path', { d }, 'hit'));
    const line = el('path', { d, 'stroke-width': width }, 'line');
    if (!through) line.setAttribute('marker-end', `url(#arrow-${e.status}-end)`);
    line.style.setProperty('--w', String(width));
    if (bundle && e.reverse > 0) line.setAttribute('marker-start', `url(#arrow-${e.status}-start)`);
    g.append(line);
    if (count > 1 || e.added || e.removed) {
      const m = midpoint(pts);
      const parts: [string, string][] = [];
      if (count > 1) parts.push([String(count), 'count']);
      if (e.status === 'changed' || (count > 1 && e.status !== 'same')) {
        if (e.added) parts.push([`+${e.added}`, 'added']);
        if (e.removed) parts.push([`−${e.removed}`, 'removed']);
      }
      if (parts.length) {
        const label = el('g', {}, 'edge-label');
        const w = parts.reduce((a, [t]) => a + t.length * 6.4 + 5, 5);
        label.append(el('rect', { x: m.x - w / 2, y: m.y - 8, width: w, height: 16, rx: 8 }));
        const t = el('text', { x: m.x - w / 2 + 5, y: m.y + 3.8 });
        parts.forEach(([s, cls], i) => {
          const span = el('tspan', i ? { dx: 5 } : {}, cls);
          span.textContent = s;
          t.append(span);
        });
        label.append(t);
        g.append(label);
      }
    }
    const tip = el('title');
    const shown = e.connections.slice(0, 12).map(c =>
      `${c.from.instance}.${c.from.port}${c.from.index !== undefined ? `[${c.from.index}]` : ''} → ${c.to.instance}.${c.to.port}${c.to.index !== undefined ? `[${c.to.index}]` : ''}`);
    tip.textContent = shown.join('\n') + (count > 12 ? `\n… and ${count - 12} more` : '');
    g.append(tip);
    return g;
  }

  // -------------------------------------------------------------------------
  // Selection and highlighting
  // -------------------------------------------------------------------------

  select(sel: Selection): void {
    this.selection = sel;
    this.applySelection();
  }

  /** Highlights a set of nodes and edges (used by the change list) */
  highlight(nodes: Set<string>, edges: Set<string>): void {
    this.svg.classList.toggle('has-focus', nodes.size + edges.size > 0);
    for (const [id, g] of this.nodeEls) g.classList.toggle('focus', nodes.has(id));
    for (const [id, g] of this.edgeEls) g.classList.toggle('focus', edges.has(id));
    this.updateHeads();
  }

  /**
   * Arrowheads of highlighted lines. Zoomed out, a highlighted line is drawn thicker
   * (style.css) and needs an arrowhead to match, which is often longer than the last
   * straight stretch into the port. So the head is drawn here instead of as a marker:
   * its tip is the end of the line and its base sits on the line, however that bends,
   * and the line itself stops at the base.
   */
  private updateHeads(): void {
    const selecting = this.svg.classList.contains('has-selection');
    const size = Math.max(8, 7.5 / this.transform.k);
    for (const g of this.edgeEls.values()) {
      const on = (selecting && g.classList.contains('related')) || g.classList.contains('focus');
      let h = this.heads.get(g);
      if (!on) {
        if (h) {
          h.end.remove(); h.start?.remove();
          h.line.style.strokeDasharray = '';
          g.classList.remove('headed');
          this.heads.delete(g);
        }
        continue;
      }
      if (!h) {
        const line = g.querySelector<SVGPathElement>('.line');
        if (!line || g.classList.contains('through')) continue;
        const status = /status-(\w+)/.exec(g.getAttribute('class') ?? '')?.[1] ?? 'same';
        const make = () => { const head = el('path', {}, `head arrow ${status}`); g.append(head); return head; };
        h = { line, total: line.getTotalLength(), end: make(), start: line.hasAttribute('marker-start') ? make() : undefined, dashed: status === 'removed' };
        g.classList.add('headed');
        this.heads.set(g, h);
      }
      const len = Math.min(size, h.total / (h.start ? 2.4 : 1.2));
      const place = (head: SVGPathElement, tipAt: number, baseAt: number) => {
        const tip = h!.line.getPointAtLength(tipAt), on = h!.line.getPointAtLength(baseAt);
        const d = Math.hypot(tip.x - on.x, tip.y - on.y) || 1;
        const ux = (tip.x - on.x) / d, uy = (tip.y - on.y) / d;
        const bx = tip.x - ux * len, by = tip.y - uy * len, half = len / 2;
        head.setAttribute('d', `M${tip.x},${tip.y} L${bx - uy * half},${by + ux * half} L${bx + uy * half},${by - ux * half} Z`);
      };
      place(h.end, h.total, h.total - len);
      if (h.start) place(h.start, 0, len);
      // The line stops inside the head, so that a thick line does not blunt the tip
      if (!h.dashed) {
        const cut = len * 0.7;
        h.line.style.strokeDasharray = h.start
          ? `0 ${cut} ${Math.max(0, h.total - 2 * cut)} ${h.total + 1}`
          : `${Math.max(0, h.total - cut)} ${h.total + 1}`;
      }
    }
  }

  private applySelection(): void {
    const sel = this.selection;
    const nodes = new Set<string>(), edges = new Set<string>();
    // A group is not lit just because a line passes through a dot on its border
    const add = (e: VEdge) => { edges.add(e.id); if (!e.from.tport) nodes.add(e.from.node); if (!e.to.tport) nodes.add(e.to.node); };
    if (sel && this.graph) {
      if (sel.kind === 'node' && this.graph.nodes.has(sel.id)) {
        nodes.add(sel.id);
        const inside = (id: string | undefined) => {
          for (let n = id ? this.graph!.nodes.get(id) : undefined; n; n = n.parent) if (n.id === sel.id) return true;
          return false;
        };
        // By connection, so a line drawn in parts through topology ports lights up whole
        const rep = (instance: string) => this.graph!.repOf.get(instance)?.id;
        for (const e of this.graph.edges) {
          if (e.connections.some(c => inside(rep(c.from.instance)) || inside(rep(c.to.instance)))) add(e);
        }
      } else if (sel.kind === 'edge') {
        const e = this.graph.edges.find(x => x.id === sel.id);
        if (e) {
          const ids = new Set(e.connections);
          for (const x of this.graph.edges) if (x === e || ((e.from.tport || e.to.tport) && x.connections.some(c => ids.has(c)))) add(x);
        }
      } else if (sel.kind === 'nodes') {
        // Several things: they stand out together with the lines that run between them
        const picked = new Set(sel.ids.filter(id => this.graph!.nodes.has(id)));
        const inside = (id: string | undefined) => {
          for (let n = id ? this.graph!.nodes.get(id) : undefined; n; n = n.parent) if (picked.has(n.id)) return true;
          return false;
        };
        const rep = (instance: string) => this.graph!.repOf.get(instance)?.id;
        for (const id of picked) nodes.add(id);
        for (const e of this.graph.edges) {
          if (e.connections.some(c => inside(rep(c.from.instance)) && inside(rep(c.to.instance)))) add(e);
        }
      }
    }
    this.svg.classList.toggle('has-selection', nodes.size + edges.size > 0);
    for (const [id, g] of this.nodeEls) {
      g.classList.toggle('selected', (sel?.kind === 'node' && sel.id === id) || (sel?.kind === 'nodes' && sel.ids.includes(id)));
      g.classList.toggle('related', nodes.has(id));
    }
    for (const [id, g] of this.edgeEls) {
      const on = edges.has(id);
      g.classList.toggle('related', on);
      if (on) this.edgeLayer.append(g);
    }
    // Their names may be drawn larger than their boxes when zoomed out: keep them on top
    for (const [id, g] of this.nodeEls) {
      if (nodes.has(id) && g.parentNode === this.nodeLayer) this.nodeLayer.append(g);
    }
    this.updateHeads();
  }

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------

  private settle(direction: 'in' | 'out' | 'pan'): void {
    clearTimeout(this.gestureTimer);
    this.gestureTimer = window.setTimeout(() => this.events.onGesture(direction, this.lastPointer), 140);
  }

  zoomBy(factor: number, at?: Point): void {
    const { w, h } = this.size;
    const p = at ?? { x: w / 2, y: h / 2 };
    const k = Math.max(0.04, Math.min(4, this.transform.k * factor));
    const f = k / this.transform.k;
    this.setTransform({ k, x: p.x - (p.x - this.transform.x) * f, y: p.y - (p.y - this.transform.y) * f });
    this.settle(factor > 1 ? 'in' : 'out');
  }

  private bind(): void {
    const svg = this.svg;
    const local = (ev: MouseEvent): Point => {
      const r = svg.getBoundingClientRect();
      return { x: ev.clientX - r.left, y: ev.clientY - r.top };
    };
    svg.addEventListener('wheel', ev => {
      ev.preventDefault();
      this.lastPointer = local(ev);
      const unit = ev.deltaMode === 1 ? 0.05 : ev.ctrlKey ? 0.01 : 0.0022;
      this.zoomBy(Math.exp(-ev.deltaY * unit), this.lastPointer);
    }, { passive: false });

    let drag: { start: Point; origin: Transform; moved: boolean; node?: VNode; move?: Move } | undefined;
    let lastClick: { time: number; x: number; y: number } | undefined;
    svg.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      drag = { start: { x: ev.clientX, y: ev.clientY }, origin: { ...this.transform }, moved: false, node: this.draggable(ev.target as Element | null) };
      svg.setPointerCapture(ev.pointerId);
    });
    svg.addEventListener('pointermove', ev => {
      this.lastPointer = local(ev);
      if (!drag) return;
      const dx = ev.clientX - drag.start.x, dy = ev.clientY - drag.start.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      if (drag.node) {
        // A component or group is being dragged to a new place
        if (!drag.moved) {
          drag.move = this.startMove(drag.node);
          svg.classList.remove('animate');
          svg.classList.add('arranging');
        }
        drag.moved = true;
        if (drag.move) this.moveTo(drag.move, dx / this.transform.k, dy / this.transform.k);
        return;
      }
      drag.moved = true;
      svg.classList.add('panning');
      this.setTransform({ k: drag.origin.k, x: drag.origin.x + dx, y: drag.origin.y + dy });
    });
    const finish = (ev: PointerEvent) => {
      if (!drag) return;
      const moved = drag.moved, move = drag.move;
      const arranging = !!drag.node;
      drag = undefined;
      svg.classList.remove('panning', 'arranging');
      if (moved && arranging) {
        if (move && (move.dx || move.dy)) this.events.onArrange?.();
        return;
      }
      if (moved) { this.settle('pan'); return; }
      // A click: pointer capture retargets the event, so hit-test by position
      const target = document.elementFromPoint(ev.clientX, ev.clientY);
      const edge = target?.closest<SVGGElement>('g.edge');
      const node = target?.closest<SVGGElement>('g.node');
      if ((ev.metaKey || ev.ctrlKey) && this.events.onSource && (edge || node)) {
        this.events.onSource(edge ? { kind: 'edge', id: edge.dataset.id! } : { kind: 'node', id: node!.dataset.id! });
        return;
      }
      if (ev.shiftKey && node && !edge && this.events.onPick) {
        lastClick = undefined;
        this.events.onPick(node.dataset.id!);
        return;
      }
      // Double-click opens or closes a group, and shows or hides a component's ports.
      // The browser's own dblclick event
      // is not used: with pointer capture it does not fire reliably.
      const now = performance.now();
      const double = lastClick && now - lastClick.time < 400 && Math.hypot(ev.clientX - lastClick.x, ev.clientY - lastClick.y) < 6;
      lastClick = double ? undefined : { time: now, x: ev.clientX, y: ev.clientY };
      if (double && node && !edge) { this.events.onOpen(node.dataset.id!); return; }
      if (edge) this.events.onSelect({ kind: 'edge', id: edge.dataset.id! });
      else if (node) this.events.onSelect({ kind: 'node', id: node.dataset.id! });
      else this.events.onSelect(undefined);
    };
    svg.addEventListener('pointerup', finish);
    svg.addEventListener('pointercancel', () => { drag = undefined; svg.classList.remove('panning', 'arranging'); });
  }
}
