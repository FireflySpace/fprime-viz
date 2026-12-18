import { describe, expect, it } from 'vitest';
import { buildGroups, depthOf, groupDepthView, maxGroupDepth, toSidecar, type Sidecar } from '../src/core/groups.ts';
import { dotPoint, layoutGraph, layoutWithPortSides } from '../src/core/layout.ts';
import { unify } from '../src/core/unified.ts';
import { buildView, endId, SIZES, type Level, type ViewState } from '../src/core/view.ts';
import { loadModel } from './helpers.ts';

const base = loadModel('base');
const next = loadModel('next');

function state(levels: [string, Level][] = [], hidden: string[] = []): ViewState {
  return { levels: new Map(levels), hiddenLayers: new Set(hidden), side: 'unified', changesOnly: false };
}

describe('unify', () => {
  it('marks everything as unchanged for a single model', () => {
    const u = unify(base);
    expect(u.isDiff).toBe(false);
    expect(u.changes).toHaveLength(0);
    expect(u.instances).toHaveLength(86);
    expect(u.connections.every(c => c.status === 'same')).toBe(true);
  });

  it('finds the edits between the two Kestrel versions', () => {
    const u = unify(next, base);
    const loud = u.changes.filter(c => !c.quiet);
    const titles = (category: string, kind: string) =>
      loud.filter(c => c.category === category && c.kind === kind).map(c => c.title).sort();

    expect(titles('instance', 'added')).toEqual(['Kestrel.propValveGpio', 'Kestrel.thrusterController']);
    expect(titles('instance', 'removed')).toEqual(['Kestrel.antennaDeployer', 'Kestrel.antennaGpio']);
    expect(titles('instance', 'changed')).toEqual(['Gnc.attitudeController', 'Kestrel.faultMonitor']);
    expect(titles('component', 'changed')).toEqual([
      'Eps.PowerManager', 'Gnc.GuidanceManager', 'Gnc.SunSensor', 'Payload.Imager',
    ]);
    expect(titles('connection', 'rewired')).toHaveLength(1);
    expect(titles('connection', 'rewired')[0]).toContain('Kestrel.payloadSpi.SpiWriteRead');
    expect(titles('connection', 'removed')).toContain('Eps.pdu.faultOut[0] → Kestrel.faultMonitor.faultIn[5]');
    expect(titles('connection', 'added')).toContain('Gnc.sunSensor.sunOut[1] → Gnc.guidance.sunIn[0]');
  });

  it('treats port index shifts as quiet changes', () => {
    const u = unify(next, base);
    const shifted = u.changes.find(c => c.kind === 'renumbered' && c.title.includes('Kestrel.xband.schedIn'));
    expect(shifted?.quiet).toBe(true);
    expect(shifted?.detail[0]).toContain('[8] → [9]');
  });

  it('reports no changes when a model is compared with itself', () => {
    expect(unify(base, base).changes).toHaveLength(0);
  });
});

describe('groups', () => {
  const u = unify(base);

  it('uses subtopologies as groups and nests them', () => {
    const t = buildGroups(u);
    const labels = t.root.children.map(g => g.label);
    expect(labels).toEqual(expect.arrayContaining(['CdhCore', 'ComCcsds', 'DataProducts', 'Eps', 'FileHandling', 'Gnc']));
    expect(t.groupOf.get('ComCcsds.framer')?.label).toBe('TmTcFraming');
    expect(t.groupOf.get('ComCcsds.framer')?.parent?.parent?.label).toBe('ComCcsds');
  });

  it('groups deployment-level instances by namespace and connectivity', () => {
    const t = buildGroups(u);
    expect(t.groupOf.get('Kestrel.thermalController')?.label).toBe('Thermal');
    expect(t.groupOf.get('Kestrel.heaterBatteryGpio')?.label).toBe('Thermal');
    expect(t.groupOf.get('Kestrel.frameBufferManager')?.label).toBe('Payload');
    expect(t.groupOf.get('Kestrel.rg1Hz')?.label).toBe('Rate groups');
    expect(t.root.instances).toHaveLength(0);
  });

  it('applies sidecar rules before the heuristics', () => {
    const sidecar: Sidecar = {
      version: 1,
      groups: [
        { name: 'Heaters', match: [{ instance: 'heater*' }] },
        { name: 'Fault protection', match: [{ component: 'Fsw.*' }, { connectedTo: 'watchdog' }] },
      ],
    };
    const t = buildGroups(u, sidecar);
    expect(t.groupOf.get('Kestrel.heaterPayload')?.label).toBe('Heaters');
    expect(t.groupOf.get('Kestrel.heaterPayloadGpio')?.label).toBe('Heaters');
    expect(t.groupOf.get('Kestrel.watchdogGpio')?.label).toBe('Fault protection');
    expect(t.groupOf.get('Kestrel.thermalController')?.label).toBe('Thermal');
    // Rules never pull instances out of a subtopology
    expect(t.groupOf.get('Gnc.imu')?.label).toBe('Gnc');
  });

  it('round-trips the automatic grouping through a sidecar file', () => {
    const auto = buildGroups(u);
    const again = buildGroups(u, { ...toSidecar(auto, u), auto: false });
    for (const i of u.instances) {
      expect(again.groupOf.get(i.name)?.label, i.name).toBe(auto.groupOf.get(i.name)?.label);
    }
  });
});

describe('view', () => {
  const u = unify(base);
  const tree = buildGroups(u);
  const infrastructure = u.layers.filter(l => l.kind !== 'graph').map(l => l.name);

  it('shows one box per group at the top level and bundles connections', () => {
    const v = buildView(u, tree, state([], infrastructure));
    expect(v.root.children.every(n => n.kind === 'group' && n.collapsed)).toBe(true);
    expect(v.root.children).toHaveLength(tree.root.children.length);
    // One line per pair of ends, however many connections it carries. An end is a
    // group, or one topology port of a subtopology.
    const pairs = new Set(v.edges.map(e => [endId(e.from), endId(e.to)].sort().join('|')));
    expect(pairs.size).toBe(v.edges.length);
    const plain = v.edges.filter(e => !e.from.tport && !e.to.tport);
    expect(plain.length).toBeGreaterThan(0);
    expect(new Set(plain.map(e => [e.from.node, e.to.node].sort().join('|'))).size).toBe(plain.length);
    const total = new Set(v.edges.flatMap(e => e.connections)).size;
    expect(total).toBeGreaterThan(v.edges.length);
  });

  it('opens a group into components without ports at level 1', () => {
    const gnc = tree.root.children.find(g => g.label === 'Gnc')!;
    const v = buildView(u, tree, state([[gnc.id, 1]], infrastructure));
    const node = v.nodes.get(gnc.id)!;
    expect(node.collapsed).toBe(false);
    expect(node.children).toHaveLength(19);
    expect(node.children.every(c => c.ports.length === 0)).toBe(true);
    const between = v.edges.filter(e => e.from.node === 'Gnc.attitudeController' && e.to.node === 'Gnc.magnetorquers');
    expect(between).toHaveLength(1);
    expect(between[0].connections).toHaveLength(3);
  });

  it('draws individual port-to-port connections at level 2', () => {
    const gnc = tree.root.children.find(g => g.label === 'Gnc')!;
    const v = buildView(u, tree, state([[gnc.id, 2]], infrastructure));
    const controller = v.nodes.get('Gnc.attitudeController')!;
    expect(controller.ports.map(p => p.name)).toEqual(expect.arrayContaining(['torqueOut', 'dipoleOut', 'attitudeIn']));
    // Infrastructure ports stay hidden while their layers are off
    expect(controller.ports.some(p => p.name === 'cmdIn')).toBe(false);
    const e = v.edges.find(x => x.from.port === 'Gnc.attitudeController::torqueOut' && x.to.port === 'Gnc.rw2::torqueIn');
    expect(e?.connections).toHaveLength(1);
  });

  it('lays out every visible node and edge', async () => {
    const levels = [...tree.byId.values()].map(g => [g.id, 2] as [string, Level]);
    const v = buildView(u, tree, state(levels, infrastructure));
    const l = await layoutGraph(v);
    for (const id of v.nodes.keys()) expect(l.boxes.has(id), id).toBe(true);
    for (const e of v.edges) expect(l.routes.get(e.id)?.length ?? 0, e.id).toBeGreaterThanOrEqual(2);
    // Children sit inside their parents
    for (const n of v.nodes.values()) {
      if (!n.parent) continue;
      const b = l.boxes.get(n.id)!, p = l.boxes.get(n.parent.id)!;
      expect(b.x >= p.x && b.y >= p.y && b.x + b.w <= p.x + p.w + 0.5 && b.y + b.h <= p.y + p.h + 0.5, n.id).toBe(true);
    }
  });
});

describe('custom view', () => {
  const u = unify(base);
  const tree = buildGroups(u);
  const infrastructure = u.layers.filter(l => l.kind !== 'graph').map(l => l.name);
  const all = new Map([...tree.byId.values()].map(g => [g.id, 2 as Level]));
  const full = buildView(u, tree, { ...state([], infrastructure), levels: all });
  // A component with several peers, and one of those peers
  const busy = [...full.nodes.values()].filter(n => n.kind === 'instance')
    .map(n => ({ n, peers: new Set(full.edges.filter(e => e.from.node === n.id || e.to.node === n.id).map(e => e.from.node === n.id ? e.to.node : e.from.node)) }))
    .sort((a, b) => b.peers.size - a.peers.size)[0];
  const peer = [...busy.peers][0];
  const only = new Set([busy.n.id, peer]);
  const v = buildView(u, tree, { ...state([], infrastructure), levels: all, only });

  it('draws only the chosen components and the groups that hold them', () => {
    expect([...v.nodes.values()].filter(n => n.kind === 'instance').map(n => n.id).sort()).toEqual([...only].sort());
    for (const n of v.nodes.values()) if (n.kind === 'group' && n !== v.root) expect(n.children.length).toBeGreaterThan(0);
    for (const e of v.edges) expect(only.has(e.from.node) && only.has(e.to.node)).toBe(true);
  });

  it('counts the connections that leave the view, and keeps their ports', () => {
    const between = (c: { from: { instance: string }; to: { instance: string } }) => only.has(c.from.instance) && only.has(c.to.instance);
    const shown = u.connections.filter(c => !infrastructure.includes(c.layer));
    const touching = shown.filter(c => only.has(c.from.instance) || only.has(c.to.instance));
    const leaving = touching.filter(c => !between(c));
    expect(leaving.length).toBeGreaterThan(0);
    expect([...v.outside.values()].flat()).toHaveLength(leaving.length);
    const node = v.nodes.get(busy.n.id)!;
    expect(node.outside).toBe(leaving.filter(c => c.from.instance === busy.n.id || c.to.instance === busy.n.id).length);
    expect(node.ports.reduce((n, p) => n + p.outside, 0)).toBe(node.outside);
    expect(node.ports.map(p => p.name).sort()).toEqual(full.nodes.get(busy.n.id)!.ports.map(p => p.name).sort());
  });

  it('rolls them up into a collapsed group', () => {
    const closed = buildView(u, tree, { ...state([], infrastructure), only });
    expect([...closed.nodes.values()].reduce((n, x) => n + x.outside, 0)).toBe([...v.outside.values()].flat().length);
    expect(buildView(u, tree, state([], infrastructure)).outside.size).toBe(0);
  });
});

describe('comparison view', () => {
  const u = unify(next, base);
  const tree = buildGroups(u);
  const infrastructure = u.layers.filter(l => l.kind !== 'graph').map(l => l.name);

  it('rolls changes up into group badges', () => {
    const v = buildView(u, tree, state([], infrastructure));
    const badge = (label: string) => v.root.children.find(n => n.label === label)!.badge;
    expect(badge('Prop').added).toBe(2);
    expect(badge('Comms').removed).toBe(2);
    expect(badge('Gnc').changed).toBeGreaterThanOrEqual(3);
  });

  it('hides added elements on the before side and removed ones on the after side', () => {
    const before = buildView(u, tree, { ...state([], infrastructure), side: 'before' });
    const after = buildView(u, tree, { ...state([], infrastructure), side: 'after' });
    expect(before.root.children.some(n => n.label === 'Prop')).toBe(false);
    expect(after.root.children.some(n => n.label === 'Prop')).toBe(true);
    expect(after.repOf.has('Kestrel.antennaDeployer')).toBe(false);
  });

  it('keeps only changed elements in changes-only mode', () => {
    const levels = [...tree.byId.values()].map(g => [g.id, 1] as [string, Level]);
    const v = buildView(u, tree, { ...state(levels, infrastructure), changesOnly: true });
    const shown = [...v.nodes.values()].filter(n => n.kind === 'instance').map(n => n.id);
    expect(shown).toContain('Kestrel.thrusterController');
    expect(shown).toContain('Gnc.sunSensor');
    expect(shown).not.toContain('Gnc.rw0');
  });
});

describe('lunar lander system', () => {
  const u = unify(loadModel('heron-next'), loadModel('heron'));
  const tree = buildGroups(u);
  const loud = u.changes.filter(c => !c.quiet);

  it('nests the navigation subtopology inside guidance and control', () => {
    const nav = tree.groupOf.get('Nav.navFilter')!;
    expect(nav.label).toBe('Nav');
    expect(nav.parent?.label).toBe('Gnc');
    expect(tree.root.instances).toHaveLength(0);
  });

  it('reports a move to a newly added bus as a rewire', () => {
    const rewired = loud.filter(c => c.kind === 'rewired').map(c => c.title).sort();
    expect(rewired).toHaveLength(2);
    expect(rewired[0]).toContain('Nav.hazardCamera.spiOut[0]: Nav.navSpi.SpiWriteRead[0] → Nav.cameraSpi.SpiWriteRead[0]');
  });

  it('reports the added, removed and changed components', () => {
    const titles = (kind: string) => loud.filter(c => c.category === 'instance' && c.kind === kind).map(c => c.title).sort();
    expect(titles('added')).toEqual(['Nav.altimeterB', 'Nav.cameraSpi']);
    expect(titles('removed')).toEqual(['Payloads.adhesionExperiment']);
    expect(titles('changed')).toEqual(['Gnc.descentGuidance', 'Nav.navFilter']);
    expect(loud.some(c => c.category === 'topology' && c.detail.includes('port added: rcsInhibitIn'))).toBe(true);
  });

  it('lays out the whole system with ports', async () => {
    const levels = [...tree.byId.values()].map(g => [g.id, 2] as [string, Level]);
    const hidden = u.layers.filter(l => l.kind !== 'graph').map(l => l.name);
    const v = buildView(u, tree, state(levels, hidden));
    const l = await layoutGraph(v);
    for (const e of v.edges) expect(l.routes.get(e.id)?.length ?? 0, e.id).toBeGreaterThanOrEqual(2);
  });
});

describe('port sides', () => {
  const u = unify(loadModel('base'));
  const tree = buildGroups(u);
  const hidden = u.layers.filter(l => l.kind !== 'graph').map(l => l.name);
  const levels = [...tree.byId.values()].map(g => [g.id, 2] as [string, Level]);

  it('puts a reply port on the side facing its peer so the line runs directly', async () => {
    const v = buildView(u, tree, state(levels, hidden));
    const { layout, moved } = await layoutWithPortSides(v);
    expect(moved).toBeGreaterThan(0);
    // imageCompressor talks to dpMgr on its right; the reply port must face it
    const compressor = v.nodes.get('Kestrel.imageCompressor')!;
    const dpMgr = v.nodes.get('DataProducts.dpMgr')!;
    const a = layout.boxes.get(compressor.id)!, b = layout.boxes.get(dpMgr.id)!;
    // The reply comes in through a topology port of DataProducts: the last part of the
    // line runs from that port's dot on the group's border to the compressor
    const reply = v.edges.find(e => e.to.port === 'Kestrel.imageCompressor::productRecvIn')!;
    expect(reply.from.tport).toBeDefined();
    const route = layout.routes.get(reply.id)!;
    const leftmost = Math.min(a.x, b.x), rightmost = Math.max(a.x + a.w, b.x + b.w);
    // The whole route stays between the two components
    for (const p of route) expect(p.x >= leftmost - 1 && p.x <= rightmost + 1, JSON.stringify(p)).toBe(true);
    const recv = compressor.ports.find(p => p.name === 'productRecvIn')!;
    expect(recv.edge).toBe(a.x < b.x ? 'right' : 'left');
    // All four connections between the pair are drawn
    const between = new Set(v.edges.flatMap(e => e.connections).filter(c =>
      [c.from.instance, c.to.instance].sort().join() === [compressor.id, dpMgr.id].sort().join()));
    expect(between.size).toBe(4);
  });

  it('keeps every port on a row of its own', async () => {
    const v = buildView(u, tree, state(levels, hidden));
    await layoutWithPortSides(v);
    for (const n of v.nodes.values()) {
      for (const edge of ['left', 'right']) {
        const ys = n.ports.filter(p => p.edge === edge).map(p => p.y);
        expect(new Set(ys).size, n.id).toBe(ys.length);
        for (const y of ys) expect(y < n.height, n.id).toBe(true);
      }
    }
  });
});

describe('layout robustness', () => {
  it('lays out every single-group ports view of both systems', async () => {
    for (const side of ['base', 'heron'] as const) {
      const u = unify(loadModel(side));
      const tree = buildGroups(u);
      const hidden = u.layers.filter(l => l.kind !== 'graph').map(l => l.name);
      for (const g of tree.root.children) {
        // Open one top-level group and everything inside it
        const inside: [string, Level][] = [];
        const open = (x: typeof g) => { inside.push([x.id, 2]); x.children.forEach(open); };
        open(g);
        const v = buildView(u, tree, state(inside, hidden));
        const { layout } = await layoutWithPortSides(v);
        for (const e of v.edges) expect(layout.routes.get(e.id)?.length ?? 0, `${side} ${g.label} ${e.id}`).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe('group depth', () => {
  const u = unify(base);
  const tree = buildGroups(u);
  const view = (depth: number) => {
    const d = groupDepthView(tree, depth);
    return buildView(u, tree, { ...state(d.open.map(id => [id, 1] as [string, Level])), bundled: new Set(d.bundled) });
  };
  const count = (v: ReturnType<typeof view>, kind: string) => [...v.nodes.values()].filter(n => n.kind === kind && n.id !== v.root.id).length;

  it('finds the nesting of the Kestrel subtopologies', () => {
    expect(maxGroupDepth(tree)).toBe(3);
    const framing = [...tree.byId.values()].find(g => g.label === 'FramingSubtopology')!;
    expect(depthOf(framing)).toBe(2);
  });

  it('shows only top-level groups at depth 1', () => {
    const v = view(1);
    expect(count(v, 'instance')).toBe(0);
    expect([...v.nodes.values()].every(n => n.id === v.root.id || n.collapsed)).toBe(true);
  });

  it('opens one more level of groups per step, never showing components', () => {
    const v2 = view(2), v3 = view(3);
    expect(count(v2, 'instance')).toBe(0);
    expect(count(v3, 'instance')).toBe(0);
    expect(v2.nodes.get([...tree.byId.values()].find(g => g.label === 'ComCcsds')!.id)!.collapsed).toBe(false);
    expect([...v2.nodes.values()].find(n => n.label === 'FramingSubtopology')!.collapsed).toBe(true);
    expect([...v3.nodes.values()].find(n => n.label === 'FramingSubtopology')!.collapsed).toBe(false);
    expect([...v3.nodes.values()].some(n => n.label === 'TmTcFraming' && n.collapsed)).toBe(true);
    // A group with no nested groups stays one box however deep the view goes
    expect([...v3.nodes.values()].find(n => n.label === 'CdhCore')!.collapsed).toBe(true);
  });

  it('bundles the components an open group holds directly', () => {
    const v = view(2);
    const comCcsds = [...tree.byId.values()].find(g => g.label === 'ComCcsds')!;
    expect(comCcsds.rest?.instances.length).toBeGreaterThan(0);
    const rest = v.nodes.get(comCcsds.rest!.id)!;
    expect(rest.collapsed).toBe(true);
    expect(rest.sublabel).toBe(`${comCcsds.instances.length} component${comCcsds.instances.length === 1 ? '' : 's'}`);
    // Every instance is still represented, so no connection is lost
    for (const i of u.instances) expect(v.repOf.get(i.name), i.name).toBeDefined();
    // Without bundling the same components are drawn one by one
    const plain = buildView(u, tree, state([[comCcsds.id, 1]]));
    expect(plain.nodes.has(comCcsds.rest!.id)).toBe(false);
    expect(plain.nodes.has(comCcsds.instances[0])).toBe(true);
  });
});

describe('fixed port sides', () => {
  it('keeps inputs on the left and outputs on the right when asked', async () => {
    const u = unify(base);
    const tree = buildGroups(u);
    const levels = [...tree.byId.values()].map(g => [g.id, 2] as [string, Level]);
    const hidden = u.layers.filter(l => l.kind !== 'graph').map(l => l.name);
    const free = buildView(u, tree, state(levels, hidden));
    expect((await layoutWithPortSides(free)).moved).toBeGreaterThan(0);
    const fixed = buildView(u, tree, state(levels, hidden));
    const { layout, moved } = await layoutWithPortSides(fixed, undefined, true);
    expect(moved).toBe(0);
    for (const n of fixed.nodes.values()) {
      for (const p of n.ports) expect(p.edge, p.id).toBe(p.side === 'in' ? 'left' : 'right');
    }
    for (const e of fixed.edges) expect(layout.routes.get(e.id)?.length ?? 0, e.id).toBeGreaterThanOrEqual(2);
  });
});

describe('one component opened to its ports', () => {
  const u = unify(base);
  const tree = buildGroups(u);
  const infrastructure = u.layers.filter(l => l.kind !== 'graph').map(l => l.name);
  const all = new Map([...tree.byId.values()].map(g => [g.id, 1 as Level]));
  const name = 'Kestrel.imageCompressor';
  const v = buildView(u, tree, { ...state([], infrastructure), levels: all, ports: new Set([name]) });

  it('shows ports on that component only', () => {
    expect(v.nodes.get(name)!.ports.length).toBeGreaterThan(0);
    for (const n of v.nodes.values()) if (n.id !== name) expect(n.ports).toHaveLength(0);
    for (const e of v.edges) {
      if (e.from.port) expect(e.from.node).toBe(name);
      if (e.to.port) expect(e.to.node).toBe(name);
    }
  });

  it('joins lines that run the same way to the same neighbour, away from every port row', async () => {
    // Two components of one subtopology: lines between them pass through no topology port
    const name = 'ComCcsds.spacePacketFramer', neighbour = 'ComCcsds.comQueue';
    const v = buildView(u, tree, { ...state([], infrastructure), levels: all, ports: new Set([name]) });
    const { layout } = await layoutWithPortSides(v);
    const node = v.nodes.get(name)!, box = layout.boxes.get(name)!;
    const out = v.edges.filter(e => e.from.node === name && e.to.node === neighbour);
    expect(out.length).toBeGreaterThan(1);
    const routes = out.map(e => layout.routes.get(e.id)!);
    // Each starts at its own port, and all share the stretch that reaches the neighbour
    expect(new Set(routes.map(r => r[0].y)).size).toBe(out.length);
    const tail = (r: { x: number; y: number }[]) => JSON.stringify(r.slice(2));
    expect(new Set(routes.map(tail)).size).toBe(1);
    const join = routes[0][2].y - box.y;
    for (const p of node.ports) expect(Math.abs(p.y - join)).toBeGreaterThan(4);
    // The line the other way keeps to itself
    const back = v.edges.filter(e => e.to.node === name && e.from.node === neighbour);
    expect(back.length).toBeGreaterThan(0);
    for (const e of back) expect(tail(layout.routes.get(e.id)!)).not.toBe(tail(routes[0]));
    for (const e of v.edges) expect(layout.routes.get(e.id)!.length).toBeGreaterThan(1);
  });
});

describe('topology ports', () => {
  const u = unify(base);
  const tree = buildGroups(u);
  const infrastructure = u.layers.filter(l => l.kind !== 'graph').map(l => l.name);
  const gnc = 'top:Gnc.Subtopology', dot = 'tp:Gnc.Subtopology.attitudeOut';

  it('are rows of dots on a closed subtopology, where its lines end', async () => {
    const v = buildView(u, tree, state([], infrastructure));
    const group = v.nodes.get(gnc)!;
    expect(group.collapsed).toBe(true);
    expect(group.tports.map(t => t.id)).toContain(dot);
    // Only subtopologies have them
    for (const n of v.nodes.values()) if (n.group?.kind !== 'subtopology') expect(n.tports).toHaveLength(0);
    // Nothing is drawn inside a closed group: every line at the dot leads away from it
    const lines = v.edges.filter(e => e.from.tport === dot || e.to.tport === dot);
    expect(lines.length).toBeGreaterThan(0);
    for (const e of lines) expect(e.from.node === gnc && e.to.node === gnc).toBe(false);
    for (const e of v.edges) expect(e.from.node === gnc && !e.from.tport && e.to.tport && e.to.node === gnc).toBeFalsy();

    const { layout } = await layoutWithPortSides(v);
    const box = layout.boxes.get(gnc)!;
    // Each dot has a row of its own under the title, on the left or right border
    const rows = new Set<string>();
    for (const t of group.tports) {
      const place = layout.dots.get(t.id)!;
      expect(['left', 'right']).toContain(place.side);
      expect(place.at).toBeGreaterThan(SIZES.closedHeader);
      expect(place.at).toBeLessThan(box.h);
      rows.add(`${place.side}${Math.round(place.at)}`);
    }
    expect(rows.size).toBe(group.tports.length);
    for (const e of v.edges) expect(layout.routes.get(e.id)?.length ?? 0, e.id).toBeGreaterThanOrEqual(2);
  });

  it('split a connection at a dot on the open subtopology\'s border, where both parts meet', async () => {
    const closed = buildView(u, tree, state([], infrastructure));
    const v = buildView(u, tree, state([[gnc, 1]], infrastructure));
    const group = v.nodes.get(gnc)!;
    expect(group.tports.map(t => t.id)).toContain(dot);
    expect(v.tports.get(dot)).toMatchObject({ name: 'attitudeOut', target: 'attitudeEstimator.attitudeOut', direction: 'output' });
    // One line from the component behind the port to the dot, and lines on from the dot
    const inner = v.edges.filter(e => e.to.tport === dot), outer = v.edges.filter(e => e.from.tport === dot);
    expect(inner).toHaveLength(1);
    expect(inner[0].from.node).toBe('Gnc.attitudeEstimator');
    expect(outer.length).toBeGreaterThan(0);
    for (const e of outer) for (const c of e.connections) expect(inner[0].connections).toContain(c);
    // Nothing is lost: the same connections are drawn as with the group closed, plus those inside it
    const drawn = new Set(v.edges.flatMap(e => e.connections));
    for (const c of closed.edges.flatMap(e => e.connections)) expect(drawn.has(c)).toBe(true);

    const { layout } = await layoutWithPortSides(v);
    const box = layout.boxes.get(gnc)!, place = layout.dots.get(dot)!;
    expect(place.group).toBe(gnc);
    const at = dotPoint(place, box);
    const onBorder = [at.x - box.x, box.x + box.w - at.x, at.y - box.y, box.y + box.h - at.y].some(d => Math.abs(d) < 0.5);
    expect(onBorder).toBe(true);
    const near = (p: { x: number; y: number }) => Math.hypot(p.x - at.x, p.y - at.y);
    const last = layout.routes.get(inner[0].id)!.at(-1)!;
    expect(near(last)).toBeLessThan(1);
    for (const e of outer) expect(near(layout.routes.get(e.id)![0])).toBeLessThan(1);
  });

  it('carry a line through every open subtopology on its way, and to ports', async () => {
    const levels = [...tree.byId.values()].map(g => [g.id, 2] as [string, Level]);
    const v = buildView(u, tree, state(levels, infrastructure));
    const { layout } = await layoutWithPortSides(v);
    expect(layout.dots.size).toBe(v.tports.size);
    for (const e of v.edges) expect(layout.routes.get(e.id)?.length ?? 0, e.id).toBeGreaterThanOrEqual(2);
    // A connection with topology ports at both ends is drawn in three parts
    const both = v.edges.flatMap(e => e.connections).find(c => c.from.via?.length === 1 && c.to.via?.length === 1)!;
    expect(v.edges.filter(e => e.connections.includes(both))).toHaveLength(3);
  });
});
