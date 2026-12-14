// Builds the logical group tree that drives the zoom levels.
//
// Sources, in priority order:
//   1. Subtopologies from the FPP model (authoritative).
//   2. Rules from a sidecar file, for instances declared directly in the deployment.
//   3. Heuristics for whatever is left: component namespace, then connectivity.

import { namespaceOf } from './model.ts';
import type { Status, UInstance, Unified } from './unified.ts';

export interface Group {
  id: string;
  label: string;
  kind: 'root' | 'subtopology' | 'rule' | 'auto';
  /** Why the group exists, shown in the details panel */
  origin: string;
  description?: string;
  topology?: string;
  parent?: Group;
  children: Group[];
  /** Instances directly in this group (not in a child group) */
  instances: string[];
  status: Status;
  /** For a group that has both nested groups and components of its own: a stand-in
   *  group for those components, so a view of groups only can draw them as one box */
  rest?: Group;
  /** Set on a stand-in group: the group whose own components it holds */
  restOf?: Group;
}

export interface GroupTree {
  root: Group;
  byId: Map<string, Group>;
  /** Innermost group of each instance */
  groupOf: Map<string, Group>;
  /** Stand-in groups (see Group.rest), by id. They are not in byId or in any children list. */
  rests: Map<string, Group>;
}

// ---------------------------------------------------------------------------
// Sidecar file
// ---------------------------------------------------------------------------

/** One matcher; every field given must match. Strings are globs (* and ?). */
export interface Matcher {
  /** Instance name, qualified or short */
  instance?: string;
  /** Qualified component type */
  component?: string;
  /** Has a non-infrastructure connection to an instance matching this glob */
  connectedTo?: string;
}

export interface GroupRule {
  name: string;
  description?: string;
  /** An instance joins the group if any matcher matches. A bare string is an instance glob. */
  match?: (Matcher | string)[];
  /** Nested groups; an instance matching a nested rule goes to the nested group */
  groups?: GroupRule[];
}

export interface Sidecar {
  version: 1;
  groups?: GroupRule[];
  /** Group leftovers automatically (default true) */
  auto?: boolean;
  layers?: { hidden?: string[]; shown?: string[] };
}

/**
 * Whether `text` matches `glob` as a whole, where `*` is any run of characters and `?`
 * is one character. Groups files come from uploaded version files too, so this does not
 * build a regular expression: a glob such as `*a*a*a*a*a*a*a*a*b` makes a backtracking
 * regex take exponential time. This walks both strings once, going back only to the
 * last `*`, so it takes at most glob length × text length steps.
 */
export function globMatch(glob: string, text: string): boolean {
  let g = 0, t = 0, star = -1, resume = 0;
  while (t < text.length) {
    if (g < glob.length && (glob[g] === '?' || (glob[g] !== '*' && glob[g] === text[t]))) {
      g++; t++;
    } else if (g < glob.length && glob[g] === '*') {
      star = g++; resume = t;
    } else if (star >= 0) {
      g = star + 1; t = ++resume;
    } else {
      return false;
    }
  }
  while (g < glob.length && glob[g] === '*') g++;
  return g === glob.length;
}

// ---------------------------------------------------------------------------
// Heuristics
// ---------------------------------------------------------------------------

/** Namespaces that hold framework components rather than a project subsystem */
const GENERIC_NAMESPACES = new Set(['Svc', 'Drv', 'Fw', 'Os', 'Utils', 'Ccsds', '']);

const SCHEDULING_COMPONENTS = new Set([
  'Svc.ActiveRateGroup', 'Svc.PassiveRateGroup', 'Svc.RateGroupDriver', 'Svc.LinuxTimer',
]);

const GENERIC_LABELS: Record<string, string> = { Svc: 'Services', Drv: 'Drivers' };

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

export function buildGroups(u: Unified, sidecar?: Sidecar): GroupTree {
  const byId = new Map<string, Group>();
  const groupOf = new Map<string, Group>();
  const instances = new Map(u.instances.map(i => [i.name, i]));

  const make = (g: Omit<Group, 'children' | 'instances' | 'status'> & { status?: Status }): Group => {
    let id = g.id;
    for (let n = 2; byId.has(id); n++) id = `${g.id}~${n}`;
    const group: Group = { ...g, id, children: [], instances: [], status: g.status ?? 'same' };
    byId.set(id, group);
    g.parent?.children.push(group);
    return group;
  };
  const assign = (name: string, g: Group) => {
    const old = groupOf.get(name);
    if (old) old.instances.splice(old.instances.indexOf(name), 1);
    g.instances.push(name);
    groupOf.set(name, g);
  };

  // 1. Subtopology groups
  const deployment = u.topologies.find(t => t.depth === 0)!;
  const root = make({
    id: `top:${deployment.name}`, label: u.name.split('.').pop()!, kind: 'root',
    origin: 'Deployment topology', description: deployment.annotation, topology: deployment.name,
  });
  const topGroup = new Map<string, Group>([[deployment.name, root]]);
  for (const t of u.topologies) {
    if (t === deployment) continue;
    const parent = topGroup.get(t.parent ?? deployment.name) ?? root;
    const module = namespaceOf(t.name);
    const local = t.name.slice(module.length + 1);
    // "CdhCore.Subtopology" reads better as "CdhCore"; nested ones keep their own name
    const label = local === 'Subtopology' || local === '' ? module : local;
    topGroup.set(t.name, make({
      id: `top:${t.name}`, label, kind: 'subtopology', origin: `Subtopology ${t.name}`,
      description: t.annotation, topology: t.name, parent, status: t.status,
    }));
  }
  for (const i of u.instances) assign(i.name, topGroup.get(i.topology) ?? root);

  // Non-infrastructure neighbours, used by connectedTo rules and the heuristics
  const neighbours = new Map<string, string[]>();
  for (const c of u.connections) {
    if (c.pattern || c.layer === 'Scheduling') continue;
    if (c.from.instance === c.to.instance) continue;
    neighbours.set(c.from.instance, [...(neighbours.get(c.from.instance) ?? []), c.to.instance]);
    neighbours.set(c.to.instance, [...(neighbours.get(c.to.instance) ?? []), c.from.instance]);
  }

  // 2. Sidecar rules, applied to instances declared directly in the deployment
  const matches = (i: UInstance, m: Matcher | string): boolean => {
    const matcher: Matcher = typeof m === 'string' ? { instance: m } : m;
    if (matcher.instance !== undefined) {
      const glob = matcher.instance;
      if (!globMatch(glob, i.name) && !globMatch(glob, i.short)) return false;
    }
    if (matcher.component !== undefined && !globMatch(matcher.component, i.component)) return false;
    if (matcher.connectedTo !== undefined) {
      const glob = matcher.connectedTo;
      const hit = (neighbours.get(i.name) ?? []).some(n => globMatch(glob, n) || globMatch(glob, instances.get(n)!.short));
      if (!hit) return false;
    }
    return matcher.instance !== undefined || matcher.component !== undefined || matcher.connectedTo !== undefined;
  };
  const applyRules = (rules: GroupRule[], parent: Group, pool: () => string[], path: string) => {
    for (const rule of rules) {
      const id = `${path}/${rule.name}`;
      const g = make({
        id: `rule:${id}`, label: rule.name, kind: 'rule', origin: 'Rule in the groups file',
        description: rule.description, parent,
      });
      for (const name of pool()) {
        if ((rule.match ?? []).some(m => matches(instances.get(name)!, m))) assign(name, g);
      }
      // Nested rules pick from this group's members first, then from the wider pool
      if (rule.groups) applyRules(rule.groups, g, () => [...g.instances, ...pool()], id);
    }
  };
  if (sidecar?.groups) applyRules(sidecar.groups, root, () => [...root.instances], '');

  // 3. Heuristics for what is still directly in the deployment
  if (sidecar?.auto !== false) {
    const autoGroups = new Map<string, Group>();
    const auto = (key: string, label: string, origin: string) => {
      let g = autoGroups.get(key);
      if (!g) {
        // Reuse a rule group with the same name so rules and heuristics can share one
        g = root.children.find(c => c.kind === 'rule' && c.label === label)
          ?? make({ id: `auto:${key}`, label, kind: 'auto', origin, parent: root });
        autoGroups.set(key, g);
      }
      return g;
    };

    // 3a. Project components: group by component namespace
    for (const name of [...root.instances]) {
      const ns = namespaceOf(instances.get(name)!.component);
      if (!GENERIC_NAMESPACES.has(ns)) {
        assign(name, auto(ns, ns, `Components from module ${ns}`));
      }
    }

    // 3b. Framework components: join the group they mostly talk to
    const targets = () => root.children.filter(g => g.kind !== 'subtopology');
    for (let pass = 0; pass < 2; pass++) {
      for (const name of [...root.instances]) {
        const tally = new Map<Group, number>();
        let total = 0;
        for (const n of neighbours.get(name) ?? []) {
          total++;
          let g = groupOf.get(n);
          while (g && g.parent && g.parent !== root) g = g.parent;
          if (g && g !== root && targets().includes(g)) tally.set(g, (tally.get(g) ?? 0) + 1);
        }
        const best = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];
        if (best && best[1] / total >= 0.5) assign(name, best[0]);
      }
    }

    // 3c. The rest: scheduling components together, then by framework namespace
    for (const name of [...root.instances]) {
      const component = instances.get(name)!.component;
      if (SCHEDULING_COMPONENTS.has(component)) {
        assign(name, auto('scheduling', 'Rate groups', 'Rate group and timer components'));
      } else {
        const ns = namespaceOf(component);
        assign(name, auto(`ns:${ns}`, GENERIC_LABELS[ns] ?? (ns || 'Other'), `Framework components from ${ns || 'the global scope'}`));
      }
    }
  }

  // Drop empty groups, set status, and order children
  const prune = (g: Group): boolean => {
    g.children = g.children.filter(prune);
    if (g !== root && g.children.length === 0 && g.instances.length === 0) {
      byId.delete(g.id);
      return false;
    }
    g.instances.sort();
    if (g.status === 'same') {
      const members = allInstances(g).map(n => instances.get(n)!.status);
      if (members.length && members.every(s => s === 'added')) g.status = 'added';
      else if (members.length && members.every(s => s === 'removed')) g.status = 'removed';
    }
    return true;
  };
  prune(root);

  const rests = new Map<string, Group>();
  for (const g of byId.values()) {
    if (g.kind === 'root' || !g.children.length || !g.instances.length) continue;
    g.rest = {
      id: `${g.id}#rest`, label: 'Other components', kind: 'auto',
      origin: `Components of ${g.label} that are not in a nested group`,
      parent: g, children: [], instances: g.instances, status: 'same', restOf: g,
    };
    rests.set(g.rest.id, g.rest);
  }
  return { root, byId, groupOf, rests };
}

/** Every instance in a group, including nested groups */
export function allInstances(g: Group): string[] {
  return [...g.instances, ...g.children.flatMap(allInstances)];
}

/** How many groups deep a group sits: 1 for the top-level groups, 0 for the deployment */
export function depthOf(g: Group): number {
  let d = 0;
  for (let p = g.parent; p; p = p.parent) d++;
  return d;
}

/** Group levels for a view of groups only, `depth` levels deep: groups above that depth
 *  are open if they have nested groups to show, and their own components are bundled. */
export function groupDepthView(tree: GroupTree, depth: number): { open: string[]; bundled: string[] } {
  const open: string[] = [], bundled: string[] = [];
  for (const g of tree.byId.values()) {
    if (g.kind === 'root' || depthOf(g) >= depth || !g.children.length) continue;
    open.push(g.id);
    if (g.rest) bundled.push(g.id);
  }
  return { open, bundled };
}

/** The deepest level of nested groups */
export function maxGroupDepth(tree: GroupTree): number {
  return Math.max(1, ...[...tree.byId.values()].map(depthOf));
}

/** Ancestors from the root down to the group's parent */
export function ancestors(g: Group): Group[] {
  const out: Group[] = [];
  for (let p = g.parent; p; p = p.parent) out.unshift(p);
  return out;
}

// ---------------------------------------------------------------------------
// Export the current grouping as a sidecar file
// ---------------------------------------------------------------------------

/** Turns the non-subtopology groups into rules a person can then edit.
 *  A group whose members share a component namespace gets a component glob;
 *  other members are listed by instance name. */
export function toSidecar(tree: GroupTree, u: Unified): Sidecar {
  const instances = new Map(u.instances.map(i => [i.name, i]));
  const rule = (g: Group): GroupRule => {
    const members = g.instances.map(n => instances.get(n)!);
    const byNs = new Map<string, UInstance[]>();
    for (const m of members) {
      const ns = namespaceOf(m.component);
      byNs.set(ns, [...(byNs.get(ns) ?? []), m]);
    }
    const match: (Matcher | string)[] = [];
    for (const [ns, list] of byNs) {
      if (!GENERIC_NAMESPACES.has(ns)) match.push({ component: `${ns}.*` });
      else match.push(...list.map(m => m.short));
    }
    const out: GroupRule = { name: g.label };
    if (g.description) out.description = g.description;
    if (match.length) out.match = match;
    const nested = g.children.filter(c => c.kind !== 'subtopology').map(rule);
    if (nested.length) out.groups = nested;
    return out;
  };
  return {
    version: 1,
    groups: tree.root.children.filter(g => g.kind !== 'subtopology').map(rule),
    auto: true,
  };
}
