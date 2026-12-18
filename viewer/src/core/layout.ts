// Lays out the visible graph with ELK (layered, hierarchy-aware).

import type { ElkExtendedEdge, ElkNode, ElkPort } from 'elkjs/lib/elk-api';
import type { Measure, VEdge, VEnd, VGraph, VNode, VPort } from './view.ts';
import { approxMeasure, arrangePorts, endId, sizeClosed, SIZES } from './view.ts';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Where a topology port's dot sits on its group's border */
export interface DotPlace {
  group: string;
  side: 'left' | 'right' | 'top' | 'bottom';
  /** Distance along that side, from the group's left or top */
  at: number;
}

/** The dot's point, given where its group's box is now */
export function dotPoint(d: DotPlace, box: Box): Point {
  switch (d.side) {
    case 'left': return { x: box.x, y: box.y + d.at };
    case 'right': return { x: box.x + box.w, y: box.y + d.at };
    case 'top': return { x: box.x + d.at, y: box.y };
    default: return { x: box.x + d.at, y: box.y + box.h };
  }
}

/** Room kept inside a group's border for the name of a topology port */
export function dotLabelWidth(name: string): number {
  return name.length * 6.1 + 14;
}

export interface Layout {
  boxes: Map<string, Box>;
  /** Topology port dots, by id */
  dots: Map<string, DotPlace>;
  /** Absolute poly-line of each edge, by edge id */
  routes: Map<string, Point[]>;
  width: number;
  height: number;
}

const PORT = 8;

/** Whatever runs ELK. The browser supplies one backed by a worker, so a long layout
 *  cannot freeze the page; elsewhere ELK runs in-process. */
export interface LayoutEngine {
  layout(graph: ElkNode): Promise<ElkNode>;
}

let engine: LayoutEngine | undefined;

export function setLayoutEngine(e: LayoutEngine): void {
  engine = e;
}

async function elk(): Promise<LayoutEngine> {
  return engine ??= new (await import('elkjs/lib/elk.bundled.js')).default();
}

/** Above this many lines the layout takes many seconds, and the most expensive step
 *  (network simplex node placement) is swapped for one about three times faster. */
export const LARGE_GRAPH_EDGES = 300;

/** Where the lines of a fan join: outside the pins, one lane per fan on a side */
const FAN_FIRST = 20, FAN_LANE = 8;

/**
 * Lines between the ports of one component and a box that shows no ports (a component
 * at a lower level of detail, or a closed group). They are laid out as one line from a
 * point beside the component to the box, and fan out to the ports from that point.
 */
interface Fan {
  id: string;
  node: VNode;
  side: 'left' | 'right';
  /** The fan's lines, each with its port on `node` */
  lines: { edge: VEdge; port: VPort }[];
  /** Where the lines join, relative to the node */
  x: number;
  y: number;
}

function toElk(n: VNode, joins: Map<string, ElkPort[]> = new Map()): ElkNode {
  if (n.kind === 'group' && !n.collapsed) {
    // Topology ports: ELK picks the side and the place; the names are written just
    // inside the border, so the sides they are likely to land on get room for them
    const sideOf = (t: VNode['tports'][number]) => t.edge ?? (t.direction === 'output' ? 'right' : 'left');
    const room = (side: 'left' | 'right') => Math.max(0, ...n.tports.filter(t => sideOf(t) === side).map(t => dotLabelWidth(t.name)));
    const fixed = n.tports.length > 0 && n.tports.every(t => t.edge);
    return {
      id: n.id,
      children: n.children.map(c => toElk(c, joins)),
      ports: n.tports.map(t => ({
        id: t.id, width: 0, height: 0,
        layoutOptions: (fixed ? { 'elk.port.side': t.edge === 'left' ? 'WEST' : 'EAST' } : {}) as Record<string, string>,
      })),
      layoutOptions: {
        'elk.padding': `[top=${SIZES.groupTitle + 10},left=${18 + room('left')},bottom=18,right=${18 + room('right')}]`,
        ...(n.tports.length ? { 'elk.portConstraints': fixed ? 'FIXED_SIDE' : 'FREE', 'elk.spacing.portPort': '20' } : {}),
      },
    };
  }
  const ports: ElkPort[] = n.ports.map(p => ({
    id: p.id,
    width: PORT,
    height: PORT,
    x: p.edge === 'left' ? -PORT : n.width,
    y: p.y - PORT / 2,
    layoutOptions: { 'elk.port.side': p.edge === 'left' ? 'WEST' : 'EAST' },
  }));
  ports.push(...joins.get(n.id) ?? []);
  if (n.tports.length) {
    // A closed group with topology ports: each has its row below the title (see sizeClosed)
    return {
      id: n.id,
      width: n.width,
      height: n.height,
      ports: n.tports.map(t => ({
        id: t.id, width: 0, height: 0, x: t.edge === 'left' ? 0 : n.width, y: t.y ?? 0,
        layoutOptions: { 'elk.port.side': t.edge === 'left' ? 'WEST' : 'EAST' },
      })),
      layoutOptions: { 'elk.portConstraints': 'FIXED_POS' },
    };
  }
  return {
    id: n.id,
    width: n.width,
    height: n.height,
    ports,
    layoutOptions: ports.length ? { 'elk.portConstraints': 'FIXED_POS' } : {},
  };
}

/** Lays out the graph. `overrides` replaces individual ELK options, for experiments. */
export async function layoutGraph(g: VGraph, overrides: Record<string, string> = {}): Promise<Layout> {
  // A line from a left-edge port to a right-edge port runs right to left. ELK loops
  // such lines around both nodes, so give it the line reversed and flip the route back.
  const portEdge = new Map<string, 'left' | 'right'>();
  for (const n of g.nodes.values()) for (const p of n.ports) portEdge.set(p.id, p.edge);
  const reversed = new Set<string>();

  // Fans: two or more lines from one side of a component's ports to the same box
  const portAt = new Map<string, { port: VPort; node: VNode }>();
  for (const n of g.nodes.values()) for (const p of n.ports) portAt.set(p.id, { port: p, node: n });
  const fans = new Map<string, Fan>();
  for (const e of g.edges) {
    if (!e.from.port === !e.to.port) continue;
    const at = portAt.get((e.from.port ?? e.to.port)!);
    if (!at) continue;
    const box = endId(e.from.port ? e.to : e.from);
    // Outputs and inputs are kept apart: a shared line would run both ways and look
    // as if the output fed the input
    const id = `fan:${at.node.id}|${box}|${at.port.edge}|${e.from.port ? 'out' : 'in'}`;
    let fan = fans.get(id);
    if (!fan) fans.set(id, fan = { id, node: at.node, side: at.port.edge, lines: [], x: 0, y: 0 });
    fan.lines.push({ edge: e, port: at.port });
  }
  const fanned = new Set<string>();
  const joins = new Map<string, ElkPort[]>();
  const fanEdges: ElkExtendedEdge[] = [];
  const lanes = new Map<string, number>();
  const gaps = new Map<string, Set<number>>();
  for (const fan of [...fans.values()].sort((a, b) => a.lines[0].port.y - b.lines[0].port.y)) {
    if (fan.lines.length < 2) { fans.delete(fan.id); continue; }
    fan.lines.sort((a, b) => a.port.y - b.port.y);
    for (const l of fan.lines) fanned.add(l.edge.id);
    const lane = lanes.get(`${fan.node.id}|${fan.side}`) ?? 0;
    lanes.set(`${fan.node.id}|${fan.side}`, lane + 1);
    const out = FAN_FIRST + lane * FAN_LANE;
    fan.x = fan.side === 'left' ? -out : fan.node.width + out;
    // The lines join halfway between two port rows, never on a row: a join on a row
    // reads as one port feeding the next. The nearest free gap to the fan's middle.
    const rows = fan.lines.map(l => l.port.y);
    const middle = (rows[0] + rows[rows.length - 1]) / 2;
    const taken = gaps.get(`${fan.node.id}|${fan.side}`) ?? new Set<number>();
    gaps.set(`${fan.node.id}|${fan.side}`, taken);
    const first = Math.round((middle - rows[0]) / SIZES.portRow - 0.5);
    let gap = first;
    for (let step = 1; taken.has(gap); step++) gap = first + (step % 2 ? (step + 1) / 2 : -step / 2);
    taken.add(gap);
    fan.y = rows[0] + (gap + 0.5) * SIZES.portRow;
    joins.set(fan.node.id, [...joins.get(fan.node.id) ?? [], {
      id: fan.id, width: 0, height: 0, x: fan.x, y: fan.y,
      layoutOptions: { 'elk.port.side': fan.side === 'left' ? 'WEST' : 'EAST' },
    }]);
    const box = endId(fan.lines[0].edge.from.port ? fan.lines[0].edge.to : fan.lines[0].edge.from);
    // As below: peers of a left-edge port lie to the left, so the line runs box to port
    fanEdges.push(fan.side === 'left' ? { id: fan.id, sources: [box], targets: [fan.id] } : { id: fan.id, sources: [fan.id], targets: [box] });
  }

  // A dot kept on the left of its group is entered from outside and left towards the
  // inside; on the right it is the other way round. A line that runs against that is
  // given to ELK reversed, as for ports below.
  const within = (id: string, group: string) => {
    for (let n = g.nodes.get(id)?.parent; n; n = n.parent) if (n.id === group) return true;
    return false;
  };
  const against = (dot: VEnd, other: VEnd, dotIsSource: boolean) => {
    const side = dot.tport && g.tports.get(dot.tport)?.edge;
    if (!side) return false;
    const inside = within(other.node, dot.node);
    return side === 'left' ? dotIsSource !== inside : dotIsSource === inside;
  };

  const edges: ElkExtendedEdge[] = g.edges.filter(e => !fanned.has(e.id)).map(e => {
    const from = endId(e.from), to = endId(e.to);
    // A source port on the left edge, or a target port on the right edge, means the
    // peers are that way, whatever side the other end is on
    const backwards = (e.from.port !== undefined && portEdge.get(e.from.port) === 'left')
      || (e.to.port !== undefined && portEdge.get(e.to.port) === 'right')
      || against(e.from, e.to, true) || against(e.to, e.from, false);
    if (backwards) reversed.add(e.id);
    return backwards ? { id: e.id, sources: [to], targets: [from] } : { id: e.id, sources: [from], targets: [to] };
  });
  const graph: ElkNode = {
    ...toElk(g.root, joins),
    edges: [...edges, ...fanEdges],
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      'elk.layered.nodePlacement.strategy': g.edges.length > LARGE_GRAPH_EDGES ? 'BRANDES_KOEPF' : 'NETWORK_SIMPLEX',
      'elk.layered.compaction.postCompaction.strategy': 'EDGE_LENGTH',
      'elk.layered.spacing.nodeNodeBetweenLayers': '56',
      'elk.layered.spacing.edgeNodeBetweenLayers': '24',
      'elk.layered.spacing.edgeEdgeBetweenLayers': '12',
      'elk.spacing.nodeNode': '26',
      'elk.spacing.edgeNode': '18',
      'elk.spacing.edgeEdge': '10',
      'elk.padding': `[top=${SIZES.groupTitle + 10},left=18,bottom=18,right=18]`,
      ...overrides,
    },
  };

  const run = await elk();
  let out: ElkNode;
  try {
    out = await run.layout(graph);
  } catch {
    if (run !== engine && engine) throw new Error('layout cancelled');
    // ELK's compaction step fails on some graphs ("Invalid hitboxes for scanline
    // constraint calculation"). The layout without it is slightly wider but sound.
    graph.layoutOptions = { ...graph.layoutOptions, 'elk.layered.compaction.postCompaction.strategy': 'NONE' };
    out = await run.layout(graph);
  }

  const boxes = new Map<string, Box>();
  const dots = new Map<string, DotPlace>();
  const visit = (n: ElkNode, ox: number, oy: number) => {
    const x = ox + (n.x ?? 0), y = oy + (n.y ?? 0);
    const w = n.width ?? 0, h = n.height ?? 0;
    boxes.set(n.id, { x, y, w, h });
    for (const p of n.ports ?? []) {
      if (!g.tports.has(p.id)) continue;
      const px = (p.x ?? 0) + (p.width ?? 0) / 2, py = (p.y ?? 0) + (p.height ?? 0) / 2;
      const near: [number, DotPlace['side'], number][] = [[Math.abs(px), 'left', py], [Math.abs(px - w), 'right', py], [Math.abs(py), 'top', px], [Math.abs(py - h), 'bottom', px]];
      const [, side, at] = near.sort((a, b) => a[0] - b[0])[0];
      dots.set(p.id, { group: n.id, side, at });
    }
    for (const c of n.children ?? []) visit(c, x, y);
  };
  visit(out, 0, 0);

  // Edge coordinates are relative to the edge's container node
  const routes = new Map<string, Point[]>();
  const collect = (n: ElkNode) => {
    for (const e of (n.edges ?? []) as (ElkExtendedEdge & { container?: string })[]) {
      const origin = boxes.get(e.container ?? n.id) ?? { x: 0, y: 0 };
      const pts: Point[] = [];
      for (const s of e.sections ?? []) {
        pts.push(s.startPoint, ...(s.bendPoints ?? []), s.endPoint);
      }
      const abs = pts.map(p => ({ x: p.x + origin.x, y: p.y + origin.y }));
      routes.set(e.id, reversed.has(e.id) ? abs.reverse() : abs);
    }
    for (const c of n.children ?? []) collect(c);
  };
  collect(out);

  // Each line of a fan: from its port straight out to the fan's lane, along the lane to
  // where the lines join, then the shared route to the box
  for (const fan of fans.values()) {
    const shared = routes.get(fan.id), box = boxes.get(fan.node.id);
    routes.delete(fan.id);
    if (!shared?.length || !box) continue;
    const trunk = fan.side === 'left' ? [...shared].reverse() : shared;
    const jx = box.x + fan.x;
    const pin = box.x + (fan.side === 'left' ? -PORT : fan.node.width + PORT);
    for (const { edge, port } of fan.lines) {
      const y = box.y + port.y;
      const start: Point[] = [{ x: pin, y }, { x: jx, y }, { x: jx, y: trunk[0].y }];
      const pts = [...start, ...trunk.slice(1)];
      routes.set(edge.id, edge.from.port ? pts : pts.reverse());
    }
  }

  return { boxes, dots, routes, width: out.width ?? 0, height: out.height ?? 0 };
}

/** Lays out the graph, then moves ports whose peers are all on the far side of
 *  their component to that side and lays out again. Without this, a reply that
 *  runs right-to-left has to loop around both components.
 *  With `fixedSides`, ports stay where the convention puts them: inputs on the left,
 *  outputs on the right.
 *  Returns the layout and how many ports were moved. */
export async function layoutWithPortSides(g: VGraph, measure: Measure = approxMeasure, fixedSides = false): Promise<{ layout: Layout; moved: number }> {
  const first = await layoutGraph(g);
  if (fixedSides) return { layout: first, moved: 0 };
  // A dot counts where it is going to be, not where the first layout put it
  const centre = (end: VEnd) => {
    const b = first.boxes.get(end.node)!, dot = end.tport && first.dots.get(end.tport);
    const kept = end.tport && g.tports.get(end.tport)?.edge;
    return kept ? (kept === 'left' ? b.x : b.x + b.w) : dot ? dotPoint(dot, b).x : b.x + b.w / 2;
  };

  let moved = 0;
  // Dots: each goes to the side of its group that its outside peers are on, and is
  // then kept there. One with peers both ways stays where the first layout put it.
  const inside = (id: string, group: string) => {
    for (let n = g.nodes.get(id)?.parent; n; n = n.parent) if (n.id === group) return true;
    return false;
  };
  const height = new Map<string, number>();
  for (const t of g.tports.values()) {
    const box = first.boxes.get(t.group)!, was = first.dots.get(t.id)?.side;
    let left = 0, right = 0, ys = 0, count = 0;
    for (const e of g.edges) {
      const other = e.from.tport === t.id ? e.to : e.to.tport === t.id ? e.from : undefined;
      if (!other || inside(other.node, t.group)) continue;
      const x = centre(other);
      if (x < box.x) left++; else if (x > box.x + box.w) right++;
      const b = first.boxes.get(other.node)!, dot = other.tport && first.dots.get(other.tport);
      ys += dot ? dotPoint(dot, b).y : b.y + b.h / 2;
      count++;
    }
    height.set(t.id, count ? ys / count : 0);
    const want = left > 0 && right === 0 ? 'left' : right > 0 && left === 0 ? 'right' : was === 'left' || was === 'right' ? was : t.direction === 'output' ? 'right' : 'left';
    if (want !== was) moved++;
    t.edge = want;
  }
  // A closed group: its dots in the order their peers lie, top to bottom, so lines
  // cross as little as they can; its size depends on how many names each side holds
  for (const n of g.nodes.values()) {
    if (!n.collapsed || !n.tports.length) continue;
    const before = n.tports.map(t => `${t.id}${t.edge}${t.y}`).join();
    n.tports.sort((a, b) => height.get(a.id)! - height.get(b.id)!);
    sizeClosed(n, measure);
    if (n.tports.map(t => `${t.id}${t.edge}${t.y}`).join() !== before) moved++;
  }

  // Which way each port's peers lie
  const peers = new Map<string, { left: number; right: number }>();
  const note = (port: string | undefined, node: VEnd, peer: VEnd) => {
    if (!port) return;
    const tally = peers.get(port) ?? { left: 0, right: 0 };
    if (centre(peer) < centre(node)) tally.left++; else tally.right++;
    peers.set(port, tally);
  };
  for (const e of g.edges) {
    note(e.from.port, e.from, e.to);
    note(e.to.port, e.to, e.from);
  }

  for (const n of g.nodes.values()) {
    let changed = false;
    for (const p of n.ports) {
      const tally = peers.get(p.id);
      if (!tally) continue;
      const want = tally.left > 0 && tally.right === 0 ? 'left' : tally.right > 0 && tally.left === 0 ? 'right' : p.edge;
      if (want !== p.edge) { p.edge = want; changed = true; moved++; }
    }
    if (changed) arrangePorts(n, measure);
  }
  return { layout: moved ? await layoutGraph(g) : first, moved };
}
