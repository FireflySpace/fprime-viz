// Computes what is on screen for a given view state: which groups are open,
// which instances show ports, and how connections are bundled.

import type { Group, GroupTree } from './groups.ts';
import { allInstances } from './groups.ts';
import { shortName } from './model.ts';
import type { Side, Status, UConnection, UInstance, UPort, Unified } from './unified.ts';
import { onSide } from './unified.ts';

/** 0 collapsed, 1 components, 2 components with ports, 3 ports with types */
export type Level = 0 | 1 | 2 | 3;

export interface ViewState {
  /** Level of each group; groups not listed are collapsed. The root is always open. */
  levels: Map<string, Level>;
  hiddenLayers: Set<string>;
  side: Side;
  changesOnly: boolean;
  /** Open groups whose own components are drawn as one "Other components" box */
  bundled?: Set<string>;
  /** Instances that show their ports whatever their group's level (double-clicked open) */
  ports?: Set<string>;
  /** A custom view: only these instances are drawn. Undefined shows everything. */
  only?: Set<string>;
}

export interface Badge {
  added: number;
  removed: number;
  changed: number;
}

export interface VPort {
  id: string;
  name: string;
  side: 'in' | 'out';
  /** Edge of the box the port sits on. Inputs default to the left and outputs to
   *  the right; the layout moves a port across when all its peers are that way. */
  edge: 'left' | 'right';
  /** Offset of the port row from the top of the node */
  y: number;
  port: UPort;
  /** Connections of this port whose other end is left out by a custom view */
  outside: number;
}

/** A port declared on a subtopology, drawn as a dot on the open group's border */
export interface VTopPort {
  id: string;
  /** The group node it sits on */
  group: string;
  name: string;
  topology: string;
  /** The component port behind it, as "instance.port" */
  target: string;
  direction?: 'input' | 'output';
  /** Side of the group it is kept on. Unset, the layout picks; it then moves a dot
   *  to the side its outside peers are on. */
  edge?: 'left' | 'right';
  /** On a closed group: offset of its row from the top of the box */
  y?: number;
  type?: string;
  annotation?: string;
  status: Status;
}

export interface VNode {
  id: string;
  kind: 'group' | 'instance';
  label: string;
  sublabel: string;
  parent?: VNode;
  children: VNode[];
  group?: Group;
  instance?: UInstance;
  level: Level;
  /** Groups only: drawn as a single box */
  collapsed: boolean;
  ports: VPort[];
  /** Open subtopology groups: their topology ports that lines pass through */
  tports: VTopPort[];
  status: Status;
  badge: Badge;
  /** Size for leaves; containers are sized by the layout */
  width: number;
  height: number;
  depth: number;
  /** Connections to instances left out by a custom view (open groups: always 0) */
  outside: number;
}

export interface VEnd {
  node: string;
  port?: string;
  /** A topology port on the border of the open group `node` */
  tport?: string;
}

/** What a line's end attaches to: a port, a topology port, or the node itself */
export function endId(e: VEnd): string {
  return e.port ?? e.tport ?? e.node;
}

export interface VEdge {
  id: string;
  from: VEnd;
  to: VEnd;
  connections: UConnection[];
  /** Connections running against the from → to direction (bundles only) */
  reverse: number;
  status: Status;
  added: number;
  removed: number;
}

export interface VGraph {
  root: VNode;
  nodes: Map<string, VNode>;
  edges: VEdge[];
  /** Topology ports drawn on group borders, by id */
  tports: Map<string, VTopPort>;
  /** Node that represents each instance on screen */
  repOf: Map<string, VNode>;
  /** With a custom view: the connections that leave it, by the node drawn for the end inside */
  outside: Map<string, UConnection[]>;
}

export type Measure = (text: string, fontSize: number, bold?: boolean) => number;

export const approxMeasure: Measure = (text, fontSize, bold) => text.length * fontSize * (bold ? 0.6 : 0.56);

export const SIZES = {
  instanceHeight: 46,
  instanceMinWidth: 124,
  groupHeight: 68,
  groupMinWidth: 168,
  portHeader: 46,
  portRow: 18,
  portPad: 10,
  /** Height of a closed group's title, above the rows of its topology ports */
  closedHeader: 58,
  /** Space reserved at the top of an open group for its title */
  groupTitle: 34,
};

export function levelOf(state: ViewState, g: Group): Level {
  if (g.kind === 'root') return Math.max(1, state.levels.get(g.id) ?? 1) as Level;
  return state.levels.get(g.id) ?? 0;
}

function shortInstance(name: string): string {
  return name.split('.').pop()!;
}

function portText(p: UPort): string {
  return p.size > 1 ? `${p.name}[${p.size}]` : p.name;
}

/** Text shown after the port name at the most detailed level */
export function portDetail(p: UPort): string {
  const kind = p.kind === 'special' ? p.special ?? 'special' : p.kind === 'output' ? '' : p.kind;
  return [kind, p.type ?? ''].filter(Boolean).join(' ');
}

/** Marker for connections that leave a custom view */
export function outsideText(count: number): string {
  return `\u21e2${count}`;
}

/** Sizes a node with ports and assigns each port its row, from the ports' edges */
export function arrangePorts(node: VNode, measure: Measure = approxMeasure): void {
  const i = node.instance!;
  const titleWidth = Math.max(measure(i.short, 13, true), measure(shortName(i.component), 10.5)) + 40;
  const text = (p: VPort) => {
    const detail = node.level >= 3 ? portDetail(p.port) : '';
    return measure(portText(p.port), 11) + (detail ? measure(detail, 9.5) + 8 : 0)
      + (p.outside ? measure(outsideText(p.outside), 9.5) + 6 : 0);
  };
  const left = node.ports.filter(p => p.edge === 'left');
  const right = node.ports.filter(p => p.edge === 'right');
  const leftWidth = Math.max(0, ...left.map(text));
  const rightWidth = Math.max(0, ...right.map(text));
  node.width = Math.max(titleWidth, leftWidth + rightWidth + SIZES.portPad * 2 + 26, SIZES.instanceMinWidth);
  const rows = Math.max(left.length, right.length);
  node.height = SIZES.portHeader + rows * SIZES.portRow + (rows ? 8 : 0);
  for (const list of [left, right]) {
    list.forEach((p, k) => { p.y = SIZES.portHeader + k * SIZES.portRow + SIZES.portRow / 2; });
  }
}

/** Sizes a closed group that shows its topology ports: their names in rows under the title */
export function sizeClosed(n: VNode, measure: Measure = approxMeasure): void {
  for (const t of n.tports) t.edge ??= t.direction === 'output' ? 'right' : 'left';
  const left = n.tports.filter(t => t.edge === 'left'), right = n.tports.filter(t => t.edge === 'right');
  const width = (list: VTopPort[]) => Math.max(0, ...list.map(t => measure(t.name, 10.5) + 14));
  n.width = Math.max(n.width, width(left) + width(right) + 28);
  n.height = SIZES.closedHeader + Math.max(left.length, right.length) * SIZES.portRow + 10;
  for (const list of [left, right]) list.forEach((t, k) => { t.y = SIZES.closedHeader + k * SIZES.portRow + SIZES.portRow / 2; });
}

export function buildView(u: Unified, tree: GroupTree, state: ViewState, measure: Measure = approxMeasure): VGraph {
  const instances = new Map(u.instances.map(i => [i.name, i]));

  // -- Which connections and instances are visible
  const interesting = new Set<string>();
  if (state.changesOnly) {
    for (const c of u.changes) {
      if (c.quiet) continue;
      for (const n of c.instances) interesting.add(n);
    }
  }
  const inView = (name: string) => !state.only || state.only.has(name);
  const instanceVisible = (i: UInstance) =>
    onSide(i.status, state.side) && (!state.changesOnly || interesting.has(i.name)) && inView(i.name);
  const visibleConnections = u.connections.filter(c =>
    !state.hiddenLayers.has(c.layer) && onSide(c.status, state.side)
    && instanceVisible(instances.get(c.from.instance)!) && instanceVisible(instances.get(c.to.instance)!));

  const connectedPorts = new Set<string>();
  for (const c of visibleConnections) {
    connectedPorts.add(`${c.from.instance}::${c.from.port}`);
    connectedPorts.add(`${c.to.instance}::${c.to.port}`);
  }

  // Connections that leave a custom view: one end is drawn, the other was not chosen
  const leaving: { c: UConnection; inside: string; port: string }[] = [];
  const outsidePorts = new Map<string, number>();
  if (state.only) {
    for (const c of u.connections) {
      if (state.hiddenLayers.has(c.layer) || !onSide(c.status, state.side)) continue;
      const from = instanceVisible(instances.get(c.from.instance)!), to = instanceVisible(instances.get(c.to.instance)!);
      if (from === to || !inView(c.from.instance) === !inView(c.to.instance)) continue;
      const end = from ? c.from : c.to;
      const port = `${end.instance}::${end.port}`;
      leaving.push({ c, inside: end.instance, port });
      connectedPorts.add(port);
      outsidePorts.set(port, (outsidePorts.get(port) ?? 0) + 1);
    }
  }

  // -- Nodes
  const nodes = new Map<string, VNode>();
  const repOf = new Map<string, VNode>();
  const badgeOf = (names: string[]): Badge => {
    const b: Badge = { added: 0, removed: 0, changed: 0 };
    for (const n of names) {
      const s = instances.get(n)!.status;
      if (s !== 'same') b[s]++;
    }
    return b;
  };

  const instanceNode = (i: UInstance, parent: VNode, groupLevel: Level): VNode => {
    const level = state.ports?.has(i.name) ? Math.max(groupLevel, 2) as Level : groupLevel;
    const type = shortName(i.component);
    const node: VNode = {
      id: i.name, kind: 'instance', label: i.short, sublabel: type, parent, children: [],
      instance: i, level, collapsed: false, ports: [], tports: [], status: i.status, badge: { added: 0, removed: 0, changed: 0 },
      width: 0, height: SIZES.instanceHeight, depth: parent.depth + 1, outside: 0,
    };
    const titleWidth = Math.max(measure(i.short, 13, true), measure(type, 10.5)) + 40;
    if (level >= 2) {
      const shown = i.ports.filter(p =>
        onSide(p.status, state.side) && p.kind !== 'internal'
        && (connectedPorts.has(`${i.name}::${p.name}`) || p.status !== 'same'));
      node.ports = shown.map(p => {
        const side = p.direction === 'output' ? 'out' as const : 'in' as const;
        return { id: `${i.name}::${p.name}`, name: p.name, side, edge: side === 'in' ? 'left' as const : 'right' as const, y: 0, port: p, outside: outsidePorts.get(`${i.name}::${p.name}`) ?? 0 };
      });
      arrangePorts(node, measure);
    } else {
      node.width = Math.max(titleWidth, SIZES.instanceMinWidth);
    }
    nodes.set(node.id, node);
    repOf.set(i.name, node);
    return node;
  };

  const groupNode = (g: Group, parent: VNode | undefined): VNode | undefined => {
    const members = allInstances(g).filter(n => instanceVisible(instances.get(n)!));
    if (members.length === 0 && g.kind !== 'root') return undefined;
    const level = levelOf(state, g);
    const node: VNode = {
      id: g.id, kind: 'group', label: g.label,
      sublabel: `${members.length} component${members.length === 1 ? '' : 's'}`,
      parent, children: [], group: g, level, collapsed: level === 0, ports: [], tports: [],
      status: g.status, badge: badgeOf(members),
      width: 0, height: SIZES.groupHeight, depth: parent ? parent.depth + 1 : 0, outside: 0,
    };
    nodes.set(node.id, node);
    if (node.collapsed) {
      node.width = Math.max(measure(g.label, 15, true) + 44, measure(node.sublabel, 11) + 44, SIZES.groupMinWidth);
      for (const n of members) repOf.set(n, node);
    } else {
      for (const child of g.children) {
        const c = groupNode(child, node);
        if (c) node.children.push(c);
      }
      const own = g.instances.filter(n => instanceVisible(instances.get(n)!));
      if (g.rest && state.bundled?.has(g.id) && own.length) {
        const sublabel = `${own.length} component${own.length === 1 ? '' : 's'}`;
        const rest: VNode = {
          id: g.rest.id, kind: 'group', label: g.rest.label, sublabel,
          parent: node, children: [], group: g.rest, level: 0, collapsed: true, ports: [], tports: [],
          status: 'same', badge: badgeOf(own),
          width: 0,
          height: SIZES.groupHeight, depth: node.depth + 1, outside: 0,
        };
        // Leave room for the change badges, which sit at the right of the label
        const chips = [rest.badge.added && `+${rest.badge.added}`, rest.badge.removed && `-${rest.badge.removed}`, rest.badge.changed && `~${rest.badge.changed}`]
          .filter((c): c is string => !!c).reduce((w, c) => w + c.length * 7 + 14, 0);
        rest.width = Math.max(measure(g.rest.label, 15, true) + 44 + chips, measure(sublabel, 11) + 44, SIZES.groupMinWidth);
        nodes.set(rest.id, rest);
        for (const n of own) repOf.set(n, rest);
        node.children.push(rest);
      } else {
        for (const n of own) node.children.push(instanceNode(instances.get(n)!, node, level));
      }
    }
    return node;
  };
  const root = groupNode(tree.root, undefined)!;

  // Changed connections hidden inside a collapsed group count towards its badge
  for (const c of visibleConnections) {
    if (c.status === 'same' || c.quiet) continue;
    const a = repOf.get(c.from.instance), b = repOf.get(c.to.instance);
    if (a && a === b && a.kind === 'group') a.badge.changed++;
  }

  const outside = new Map<string, UConnection[]>();
  for (const { c, inside } of leaving) {
    const rep = repOf.get(inside);
    if (!rep) continue;
    rep.outside++;
    outside.set(rep.id, [...(outside.get(rep.id) ?? []), c]);
  }

  // -- Edges
  // A connection written through topology ports is drawn in parts: to each port's dot
  // on the border of its open group, and on from there. Parts are shared, so every
  // connection through one topology port meets at its dot.
  const declared = new Map<string, { t: string; order: number; p: Unified['topologies'][number]['ports'][number] }>();
  for (const t of u.topologies) t.ports.forEach((p, order) => declared.set(`${t.name}.${p.name}`, { t: t.name, order, p }));
  const tports = new Map<string, VTopPort>();
  const order = new Map<string, number>();
  const stop = (topology: string, port: string): VEnd | undefined => {
    const group = nodes.get(`top:${topology}`);
    if (!group || !group.parent) return undefined;
    const id = `tp:${topology}.${port}`;
    if (!tports.has(id)) {
      const d = declared.get(`${topology}.${port}`);
      const tp: VTopPort = {
        id, group: group.id, name: port, topology, target: d ? `${shortInstance(d.p.instance)}.${d.p.port}` : '',
        direction: d?.p.direction, type: d?.p.type, annotation: d?.p.annotation, status: d?.p.status ?? 'same',
      };
      tports.set(id, tp);
      order.set(id, d?.order ?? 0);
      group.tports.push(tp);
    }
    return { node: group.id, tport: id };
  };
  const edges = new Map<string, VEdge>();
  for (const c of visibleConnections) {
    const a = repOf.get(c.from.instance), b = repOf.get(c.to.instance);
    if (!a || !b || a === b) continue;
    const from: VEnd = { node: a.id }, to: VEnd = { node: b.id };
    if (a.kind === 'instance' && a.level >= 2) from.port = `${c.from.instance}::${c.from.port}`;
    if (b.kind === 'instance' && b.level >= 2) to.port = `${c.to.instance}::${c.to.port}`;
    // "via" lists topology ports outermost first: leaving, the innermost comes first
    const stops: VEnd[] = [from];
    for (const v of [...c.from.via ?? []].reverse()) { const s = stop(v.topology, v.port); if (s) stops.push(s); }
    for (const v of c.to.via ?? []) { const s = stop(v.topology, v.port); if (s) stops.push(s); }
    stops.push(to);
    // A closed subtopology shows its dots too: the line ends at the dot, with nothing inside
    if (stops.length > 2 && stops[1].tport && stops[1].node === from.node) stops.shift();
    if (stops.length > 2 && stops.at(-2)!.tport && stops.at(-2)!.node === to.node) stops.pop();
    for (let k = 0; k + 1 < stops.length; k++) {
      const s = stops[k], t = stops[k + 1];
      const bundle = !s.port && !t.port && !s.tport && !t.tport;
      const forward = `${endId(s)}>${endId(t)}`;
      const backward = `${t.node}>${s.node}`;
      let e = edges.get(forward);
      let reversed = false;
      if (!e && bundle && edges.has(backward)) { e = edges.get(backward)!; reversed = true; }
      if (!e) {
        e = { id: forward, from: s, to: t, connections: [], reverse: 0, status: 'same', added: 0, removed: 0 };
        edges.set(forward, e);
      }
      e.connections.push(c);
      if (reversed) e.reverse++;
    }
  }
  for (const n of nodes.values()) {
    n.tports.sort((x, y) => order.get(x.id)! - order.get(y.id)!);
    if (n.collapsed && n.tports.length) sizeClosed(n, measure);
  }
  for (const e of edges.values()) {
    const loud = e.connections.filter(c => c.status !== 'same' && !c.quiet);
    e.added = loud.filter(c => c.status === 'added').length;
    e.removed = loud.filter(c => c.status === 'removed').length;
    if (loud.length === 0) e.status = 'same';
    else if (e.added === e.connections.length) e.status = 'added';
    else if (e.removed === e.connections.length) e.status = 'removed';
    else e.status = 'changed';
    // Point a bundle the way most of its connections run
    if (e.reverse > e.connections.length - e.reverse) {
      [e.from, e.to] = [e.to, e.from];
      e.reverse = e.connections.length - e.reverse;
      e.id = `${e.from.node}>${e.to.node}`;
    }
  }

  return { root, nodes, edges: [...edges.values()], tports, repOf, outside };
}
