import { describe, expect, it } from 'vitest';
import { alignTopologies, renameModel } from '../src/core/align.ts';
import { unify } from '../src/core/unified.ts';
import { loadModel } from './helpers.ts';

const base = loadModel('base');
const next = loadModel('next');
/** The "next" system as a deployment of its own: module KestrelSil, topology KestrelSil.Sil */
const sil = renameModel(next, n => (n === 'Kestrel.Kestrel' ? 'KestrelSil.Sil' : n.startsWith('Kestrel.') ? `KestrelSil.${n.slice(8)}` : n));

const loud = (after: typeof base, before: typeof base) => unify(after, before).changes.filter(c => !c.quiet).map(c => `${c.category} ${c.kind}`).sort();

describe('comparing two different topologies', () => {
  it('leaves two versions of one topology alone', () => {
    const { before, renamed } = alignTopologies(base, next);
    expect(before).toBe(base);
    expect(renamed.size).toBe(0);
  });

  it('matches nothing in the deployment\'s own module unless the names are lined up', () => {
    const own = base.instances.filter(i => i.name.startsWith('Kestrel.')).length;
    expect(own).toBeGreaterThan(10);
    const u = unify(sil, base);
    expect(u.instances.filter(i => i.status === 'removed').length).toBeGreaterThanOrEqual(own);
  });

  it('lines up names that differ only by the deployment\'s module', () => {
    const { before, renamed } = alignTopologies(base, sil);
    expect(before.topology).toBe('KestrelSil.Sil');
    expect(renamed.get('Kestrel.Kestrel')).toBe('KestrelSil.Sil');
    expect(renamed.get('Kestrel.thermalController')).toBe('KestrelSil.thermalController');
    // Subtopologies both deployments share keep their names
    expect([...renamed.keys()].every(n => n.startsWith('Kestrel.'))).toBe(true);
    // The comparison then finds what a comparison of the two versions finds
    expect(loud(sil, before)).toEqual(loud(next, base));
    // What has no counterpart keeps its own name and shows as removed
    const gone = unify(next, base).instances.filter(i => i.status === 'removed' && i.name.startsWith('Kestrel.')).map(i => i.name);
    const u = unify(sil, before);
    for (const name of gone) expect(u.instances.find(i => i.name === name)?.status).toBe('removed');
    // The input is not changed
    expect(base.topology).toBe('Kestrel.Kestrel');
  });

  it('renames every place a name is used', () => {
    const { before } = alignTopologies(base, sil);
    const names = new Set(before.instances.map(i => i.name));
    const tops = new Set(before.topologies.map(t => t.name));
    for (const c of before.connections) {
      expect(names.has(c.from.instance) && names.has(c.to.instance)).toBe(true);
      for (const v of [...c.from.via ?? [], ...c.to.via ?? []]) expect(tops.has(v.topology)).toBe(true);
    }
    for (const i of before.instances) expect(tops.has(i.topology)).toBe(true);
    for (const t of before.topologies) for (const n of t.instances) expect(names.has(n)).toBe(true);
  });
});
