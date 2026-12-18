// Makes two different topologies comparable.
//
// A comparison matches components by qualified instance name. Two deployments that are
// near copies of each other usually sit in modules of their own (Flight.rateGroup1 and
// Sil.rateGroup1), so nothing would match and everything would show as removed and
// added. Before comparing, names on the "before" side that differ only by the
// deployment's module are given the "after" side's module.

import type { Model } from './model.ts';

function moduleOf(qualified: string): string {
  const i = qualified.lastIndexOf('.');
  return i < 0 ? '' : qualified.slice(0, i);
}

/** A copy of the model with every topology and instance name passed through `rename` */
export function renameModel(model: Model, rename: (name: string) => string): Model {
  return {
    ...model,
    topology: rename(model.topology),
    topologies: model.topologies.map(t => ({
      ...t, name: rename(t.name), imports: t.imports.map(rename), instances: t.instances.map(rename),
      ports: t.ports.map(p => ({ ...p, instance: rename(p.instance) })),
    })),
    instances: model.instances.map(i => ({ ...i, name: rename(i.name), topology: rename(i.topology) })),
    connections: model.connections.map(c => ({
      ...c,
      from: { ...c.from, instance: rename(c.from.instance), ...(c.from.via ? { via: c.from.via.map(v => ({ ...v, topology: rename(v.topology) })) } : {}) },
      to: { ...c.to, instance: rename(c.to.instance), ...(c.to.via ? { via: c.to.via.map(v => ({ ...v, topology: rename(v.topology) })) } : {}) },
      ...(c.definedIn ? { definedIn: rename(c.definedIn) } : {}),
    })),
    unconnected: model.unconnected.map(u => ({ ...u, instance: rename(u.instance) })),
  };
}

export interface Alignment {
  /** The "before" model, renamed where that makes it line up with "after" */
  before: Model;
  /** Names on the before side that were given the after side's module, old to new */
  renamed: Map<string, string>;
}

/**
 * Lines `before` up with `after` when they are different topologies. The deployment
 * topology takes the other's name. When the two deployments are in different modules,
 * an instance or subtopology of the before deployment's module takes the after
 * deployment's module if that name exists there and its own name does not: so
 * Flight.rateGroup1 is compared with Sil.rateGroup1, and what has no counterpart keeps
 * its name and shows as removed.
 */
export function alignTopologies(before: Model, after: Model): Alignment {
  const renamed = new Map<string, string>();
  if (before.topology === after.topology) return { before, renamed };
  renamed.set(before.topology, after.topology);
  const from = moduleOf(before.topology), to = moduleOf(after.topology);
  if (from && to && from !== to) {
    const consider = (name: string, taken: Set<string>) => {
      if (!name.startsWith(`${from}.`) || taken.has(name) || renamed.has(name)) return;
      const other = `${to}${name.slice(from.length)}`;
      if (taken.has(other)) renamed.set(name, other);
    };
    const instances = new Set(after.instances.map(i => i.name));
    for (const i of before.instances) consider(i.name, instances);
    const topologies = new Set(after.topologies.map(t => t.name));
    for (const t of before.topologies) consider(t.name, topologies);
  }
  return { before: renameModel(before, name => renamed.get(name) ?? name), renamed };
}
