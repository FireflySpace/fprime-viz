import { mkdtempSync, realpathSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHost, type VersionSummary } from '../bin/host.ts';
import type { VersionFile } from '../src/core/version.ts';
import { renameModel } from '../src/core/align.ts';
import { loadModel } from './helpers.ts';

const BASE = '1111111111111111111111111111111111111111';
const NEXT = '2222222222222222222222222222222222222222';

function versionFile(commit: string, extra: Partial<VersionFile> = {}): VersionFile {
  const model = loadModel(commit === NEXT ? 'next' : 'base');
  return {
    format: 'fprime-viz/version', formatVersion: 1, repo: 'github.com/jameshollyer/fprime-viz', commit,
    branch: commit === BASE ? 'main' : 'add-propulsion', tags: commit === BASE ? ['v1.0.0'] : [],
    committedAt: commit === BASE ? '2026-12-01T10:00:00Z' : '2026-12-02T10:00:00Z', author: 'Hue Park',
    message: commit === BASE ? 'First flight build' : 'Add cold-gas propulsion', fppVersion: '4.0.0a2',
    exporter: { fprimeViz: 'test', fpp: '4.0.0a2' }, exportedAt: '2026-12-02T10:00:00Z',
    deployments: { [model.topology]: { path: 'Kestrel', model } },
    ...extra,
  };
}

const json = (v: unknown) => Buffer.from(JSON.stringify(v));

async function start(token?: string) {
  const host = createHost({ dataDir: realpathSync(mkdtempSync(join(tmpdir(), 'fprime-viz-host-'))), port: 0, listen: '127.0.0.1', token, maxUpload: 1 << 20 });
  await new Promise<void>(r => host.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${(host.server.address() as AddressInfo).port}`;
  const upload = (b: Buffer, auth?: string) => fetch(`${url}/api/versions`, { method: 'POST', body: new Uint8Array(b), headers: { 'content-type': 'application/json', ...(auth ? { authorization: `Bearer ${auth}` } : {}) } });
  const get = async <T>(path: string) => (await fetch(`${url}${path}`)).json() as Promise<T>;
  return { host, url, upload, get, stop: () => new Promise<void>(r => host.server.close(() => r())) };
}

describe('host', () => {
  let h: Awaited<ReturnType<typeof start>>;
  beforeAll(async () => {
    h = await start();
    expect((await h.upload(json(versionFile(BASE)))).status).toBe(201);
    expect((await h.upload(json(versionFile(NEXT)))).status).toBe(201);
  });
  afterAll(() => h.stop());

  it('stores each uploaded commit, newest first', async () => {
    const { total, versions } = await h.get<{ total: number; versions: VersionSummary[] }>('/api/versions');
    expect(total).toBe(2);
    expect(versions.map(v => v.commit)).toEqual([NEXT, BASE]);
    expect(versions[1]).toMatchObject({ repo: 'github.com/jameshollyer/fprime-viz', branch: 'main', tags: ['v1.0.0'], deployments: [{ name: 'Kestrel.Kestrel', path: 'Kestrel' }] });
  });

  it('stores a commit once, and takes the branch and tags of a later upload', async () => {
    const r = await h.upload(json(versionFile(BASE, { branch: 'release/1.0', tags: ['v1.0.1'], message: 'not stored again' })));
    expect(r.status).toBe(200);
    const body = await r.json() as { version: VersionSummary; alreadyStored: boolean };
    expect(body.alreadyStored).toBe(true);
    expect(body.version).toMatchObject({ id: 1, branch: 'release/1.0', tags: ['v1.0.0', 'v1.0.1'], message: 'First flight build' });
    const { total, versions } = await h.get<{ total: number; versions: VersionSummary[] }>('/api/versions');
    expect(total).toBe(2);
    expect(versions.find(v => v.commit === BASE)).toMatchObject({ branch: 'release/1.0', tags: ['v1.0.0', 'v1.0.1'] });
    const find = async (q: string) => (await h.get<{ versions: VersionSummary[] }>(`/api/versions?q=${encodeURIComponent(q)}`)).versions.map(v => v.commit);
    expect(await find('release')).toEqual([BASE]);
    expect(await find('v1.0.1')).toEqual([BASE]);
  });

  it('keeps the stored branch when a later upload has none', async () => {
    expect((await h.upload(json(versionFile(BASE, { branch: null })))).status).toBe(200);
    expect((await h.get<{ version: VersionSummary }>('/api/versions/1')).version.branch).toBe('release/1.0');
  });

  it('searches commit messages, branches, tags and commit ids, and filters by repository', async () => {
    const find = async (q: string) => (await h.get<{ versions: VersionSummary[] }>(`/api/versions?q=${encodeURIComponent(q)}`)).versions.map(v => v.commit);
    expect(await find('propulsion')).toEqual([NEXT]);
    expect(await find('v1.0.0')).toEqual([BASE]);
    expect(await find('add-prop')).toEqual([NEXT]);
    expect(await find('2222222')).toEqual([NEXT]);
    expect(await find('Kestrel.Kestrel')).toHaveLength(2);
    expect((await h.get<{ total: number }>('/api/versions?repo=github.com/other/repo')).total).toBe(0);
    expect((await h.get<{ repos: { repo: string; versions: number }[] }>('/api/repos')).repos).toEqual([{ repo: 'github.com/jameshollyer/fprime-viz', versions: 2, latest: '2026-12-02T10:00:00.000Z' }]);
  });

  it('compares two different deployments, of one version or of two', async () => {
    // A commit with two deployments: the flight one, and a near copy in a module of its own
    const sil = renameModel(loadModel('next'), n => (n === 'Kestrel.Kestrel' ? 'KestrelSil.Sil' : n.startsWith('Kestrel.') ? `KestrelSil.${n.slice(8)}` : n));
    const flight = loadModel('base');
    const file = versionFile('3333333333333333333333333333333333333333', {
      branch: 'sil', tags: [], deployments: { 'Kestrel.Kestrel': { path: 'Kestrel', model: flight }, 'KestrelSil.Sil': { path: 'KestrelSil', model: sil } },
    });
    // A host of its own, so the versions the other tests count stay as they are
    const h = await start();
    expect((await h.upload(json(versionFile(BASE)))).status).toBe(201);
    const r = await h.upload(json(file));
    expect(r.status).toBe(201);
    const id = ((await r.json()) as { version: VersionSummary }).version.id;
    type Session = { before: { topology: string; instances: { name: string }[] }; after: { topology: string }; labels: { before: string; after: string }; home: string };
    const within = await h.get<Session>(`/c/${id}/Kestrel.Kestrel/${id}/KestrelSil.Sil/session.json`);
    expect(within.labels).toEqual({ before: 'Kestrel.Kestrel', after: 'KestrelSil.Sil' });
    // The flight side's names are lined up with the other deployment's
    expect(within.before.topology).toBe('KestrelSil.Sil');
    expect(within.before.instances.some(i => i.name === 'KestrelSil.thermalController')).toBe(true);
    expect(within.home).toBe('../../../../../?repo=github.com%2Fjameshollyer%2Ffprime-viz');
    const across = await h.get<Session>(`/c/1/Kestrel.Kestrel/${id}/KestrelSil.Sil/session.json`);
    expect(across.labels.before).toMatch(/^Kestrel\.Kestrel \(/);
    expect(across.labels.after).toMatch(/^KestrelSil\.Sil \(/);
    const md = await (await fetch(`${h.url}/c/${id}/Kestrel.Kestrel/${id}/KestrelSil.Sil/summary.md`)).text();
    expect(md).toContain('Kestrel.Kestrel → KestrelSil.Sil');
    expect(md).not.toContain('No topology changes');
    expect((await fetch(`${h.url}/c/${id}/Kestrel.Kestrel/${id}/KestrelSil.Sil`, { redirect: 'manual' })).status).toBe(301);
    expect((await fetch(`${h.url}/c/${id}/Nope.Nope/${id}/KestrelSil.Sil/session.json`)).status).toBe(404);
    expect((await fetch(`${h.url}/c/${id}/Kestrel.Kestrel/999/KestrelSil.Sil/session.json`)).status).toBe(404);
    await h.stop();
  });

  it('gives the viewer one version, or two to compare', async () => {
    const one = await h.get<{ after: { topology: string }; before?: unknown; labels: object; home: string }>('/v/1/Kestrel.Kestrel/session.json');
    expect(one.after.topology).toBe('Kestrel.Kestrel');
    expect(one.before).toBeUndefined();
    expect(one.labels).toEqual({ after: 'v1.0.0' });
    expect(one.home).toBe('../../../?repo=github.com%2Fjameshollyer%2Ffprime-viz');
    const two = await h.get<{ after: object; before: object; labels: object }>('/c/1/2/Kestrel.Kestrel/session.json');
    expect(two.before).toEqual(loadModel('base'));
    expect(two.after).toEqual(loadModel('next'));
    expect(two.labels).toEqual({ before: 'v1.0.0', after: '222222222 (add-propulsion)' });
  });

  it('writes the Markdown summary of a comparison', async () => {
    const md = await (await fetch(`${h.url}/c/1/2/Kestrel.Kestrel/summary.md`)).text();
    expect(md).toMatch(/^## Topology changes: Kestrel\.Kestrel \(v1\.0\.0 → 222222222 \(add-propulsion\)\)/);
  });

  it('serves the whole version file', async () => {
    const r = await fetch(`${h.url}/api/versions/2/file`);
    const v = await r.json() as VersionFile;
    expect(v.commit).toBe(NEXT);
    expect(Object.keys(v.deployments)).toEqual(['Kestrel.Kestrel']);
  });

  it('says what is missing, and refuses a path it cannot decode', async () => {
    expect((await fetch(`${h.url}/v/1/Nope/session.json`)).status).toBe(404);
    expect((await fetch(`${h.url}/v/99/Kestrel.Kestrel/session.json`)).status).toBe(404);
    expect((await fetch(`${h.url}/api/jobs`)).status).toBe(404);
    const bad = await fetch(`${h.url}/assets/%zz`);
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: 'bad path' });
  });

  it('refuses files that are not version files, saying why and not what they hold', async () => {
    const refuse = async (b: Buffer) => {
      const r = await h.upload(b);
      expect(r.status).toBe(400);
      return (await r.json() as { error: string }).error;
    };
    expect(await refuse(Buffer.from('/home/huejpark/secret is not JSON'))).toBe('the version file is not JSON');
    expect(await refuse(json(versionFile('not-a-commit')))).toBe('commit is not a git commit id');
    expect(await refuse(json(versionFile('3333333', { deployments: { K: { path: '/home/huejpark/kestrel', model: loadModel('base') } } }))))
      .toBe('deployment "K" has a path that is not inside the project');
    expect((await h.get<{ total: number }>('/api/versions')).total).toBe(2);
  });

  it('says what it takes', async () => {
    expect(await h.get('/api/info')).toEqual({ version: expect.any(String), uploadsNeedToken: false, maxUploadMiB: 1 });
  });

  it('refuses a file larger than the limit', async () => {
    expect((await h.upload(Buffer.alloc(2 << 20))).status).toBe(413);
  });
});

describe('host with an upload token', () => {
  it('takes uploads only with the token, and still lets anyone read', async () => {
    const h = await start('s3cret');
    try {
      expect((await h.upload(json(versionFile(BASE)))).status).toBe(401);
      expect((await h.upload(json(versionFile(BASE)), 'wrong')).status).toBe(401);
      expect((await h.upload(json(versionFile(BASE)), 's3cret')).status).toBe(201);
      expect((await h.get<{ total: number }>('/api/versions')).total).toBe(1);
      expect((await h.get<{ uploadsNeedToken: boolean }>('/api/info')).uploadsNeedToken).toBe(true);
    } finally {
      await h.stop();
    }
  });
});
