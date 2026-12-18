import { timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { gunzipSync, gzipSync } from 'node:zlib';
import { alignTopologies } from '../src/core/align.ts';
import { summarise } from '../src/core/summary.ts';
import { unify } from '../src/core/unified.ts';
import { parseVersionFile, shortLabel, type VersionFile } from '../src/core/version.ts';
import { dist, toolVersion } from './exporter.ts';

export interface HostOptions {
  dataDir: string;
  port: number;
  listen: string;
  token?: string;
  maxUpload: number;
}

export interface DeploymentSummary {
  name: string;
  path: string;
  instances: number;
  connections: number;
}

export interface VersionSummary {
  id: number;
  repo: string;
  commit: string;
  branch: string | null;
  tags: string[];
  committedAt: string;
  author: string;
  message: string;
  fppVersion: string | null;
  exportedAt: string;
  deployments: DeploymentSummary[];
  bytes: number;
  url: string;
}

interface Row {
  id: number;
  repo: string;
  commit_id: string;
  branch: string | null;
  tags: string;
  committed_at: string;
  author: string;
  message: string;
  fpp_version: string | null;
  exported_at: string;
  deployments: string;
  bytes: number;
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml',
};

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function summary(r: Row): VersionSummary {
  return {
    id: r.id, repo: r.repo, commit: r.commit_id, branch: r.branch, tags: JSON.parse(r.tags) as string[],
    committedAt: r.committed_at, author: r.author, message: r.message, fppVersion: r.fpp_version,
    exportedAt: r.exported_at, deployments: JSON.parse(r.deployments) as DeploymentSummary[], bytes: r.bytes,
    url: `/v/${r.id}/`,
  };
}

function ftsQuery(q: string): string | undefined {
  const words = q.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];
  return words.length ? words.map(w => `"${w}"*`).join(' ') : undefined;
}

export class Store {
  readonly db: DatabaseSync;
  readonly files: string;

  constructor(dataDir: string) {
    mkdirSync(dataDir, { recursive: true });
    this.files = join(dataDir, 'versions');
    mkdirSync(this.files, { recursive: true });
    const sqlite = process.getBuiltinModule?.('node:sqlite') as typeof import('node:sqlite') | undefined;
    if (!sqlite) throw new Error(`the host needs Node 22.13 or newer for its database; this is Node ${process.versions.node}`);
    this.db = new sqlite.DatabaseSync(join(dataDir, 'fprime-viz.db'));
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS versions (
        id INTEGER PRIMARY KEY,
        repo TEXT NOT NULL,
        commit_id TEXT NOT NULL,
        branch TEXT,
        tags TEXT NOT NULL,
        committed_at TEXT NOT NULL,
        author TEXT NOT NULL,
        message TEXT NOT NULL,
        fpp_version TEXT,
        exported_at TEXT NOT NULL,
        deployments TEXT NOT NULL,
        bytes INTEGER NOT NULL,
        UNIQUE (repo, commit_id)
      );
      CREATE VIRTUAL TABLE IF NOT EXISTS versions_fts USING fts5(repo, commit_id, branch, tags, author, message, deployments);
    `);
  }

  find(repo: string, commit: string): VersionSummary | undefined {
    const r = this.db.prepare('SELECT * FROM versions WHERE repo = ? AND commit_id = ?').get(repo, commit) as Row | undefined;
    return r && summary(r);
  }

  get(id: number): VersionSummary | undefined {
    const r = this.db.prepare('SELECT * FROM versions WHERE id = ?').get(id) as Row | undefined;
    return r && summary(r);
  }

  put(v: VersionFile): { version: VersionSummary; created: boolean } {
    const stored = this.find(v.repo, v.commit);
    if (stored) return { version: this.refresh(stored, v), created: false };
    return { version: this.add(v), created: true };
  }

  private refresh(stored: VersionSummary, v: VersionFile): VersionSummary {
    const branch = v.branch ?? stored.branch;
    const tags = [...new Set([...stored.tags, ...v.tags])];
    this.db.exec('BEGIN');
    try {
      this.db.prepare('UPDATE versions SET branch = ?, tags = ? WHERE id = ?').run(branch, JSON.stringify(tags), stored.id);
      this.db.prepare('UPDATE versions_fts SET branch = ?, tags = ? WHERE rowid = ?').run(branch ?? '', tags.join(' '), stored.id);
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
    return this.get(stored.id)!;
  }

  private add(v: VersionFile): VersionSummary {
    const deployments: DeploymentSummary[] = Object.entries(v.deployments).map(([name, d]) => ({
      name, path: d.path, instances: d.model.instances.length, connections: d.model.connections.length,
    }));
    const gz = gzipSync(JSON.stringify(v));
    const tmp = join(this.files, `.upload-${process.pid}-${Date.now()}.json.gz`);
    writeFileSync(tmp, gz);
    try {
      this.db.exec('BEGIN');
      const { lastInsertRowid } = this.db.prepare(`INSERT INTO versions
        (repo, commit_id, branch, tags, committed_at, author, message, fpp_version, exported_at, deployments, bytes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        v.repo, v.commit, v.branch, JSON.stringify(v.tags), v.committedAt, v.author, v.message,
        v.fppVersion, v.exportedAt, JSON.stringify(deployments), gz.length);
      const id = Number(lastInsertRowid);
      this.db.prepare('INSERT INTO versions_fts (rowid, repo, commit_id, branch, tags, author, message, deployments) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
        id, v.repo, v.commit, v.branch ?? '', v.tags.join(' '), v.author, v.message,
        deployments.map(d => `${d.name} ${d.path}`).join(' '));
      renameSync(tmp, join(this.files, `${id}.json.gz`));
      this.db.exec('COMMIT');
      return this.get(id)!;
    } catch (e) {
      this.db.exec('ROLLBACK');
      rmSync(tmp, { force: true });
      throw e;
    }
  }

  list(opts: { q?: string; repo?: string; limit?: number; offset?: number }): { total: number; versions: VersionSummary[] } {
    const where: string[] = [], params: string[] = [];
    if (opts.repo) { where.push('repo = ?'); params.push(opts.repo); }
    const q = opts.q?.trim();
    if (q) {
      const fts = ftsQuery(q);
      const hex = /^[0-9a-f]{4,64}$/i.test(q) ? q.toLowerCase() : undefined;
      const parts: string[] = [];
      if (fts) { parts.push('id IN (SELECT rowid FROM versions_fts WHERE versions_fts MATCH ?)'); params.push(fts); }
      if (hex) { parts.push('commit_id LIKE ?'); params.push(`${hex}%`); }
      if (!parts.length) return { total: 0, versions: [] };
      where.push(`(${parts.join(' OR ')})`);
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = (this.db.prepare(`SELECT count(*) AS n FROM versions ${clause}`).get(...params) as { n: number }).n;
    const limit = Math.min(Math.max(1, opts.limit ?? 50), 200), offset = Math.max(0, opts.offset ?? 0);
    const rows = this.db.prepare(`SELECT * FROM versions ${clause} ORDER BY committed_at DESC, id DESC LIMIT ${limit} OFFSET ${offset}`).all(...params) as unknown as Row[];
    return { total, versions: rows.map(summary) };
  }

  repos(): { repo: string; versions: number; latest: string }[] {
    return this.db.prepare('SELECT repo, count(*) AS versions, max(committed_at) AS latest FROM versions GROUP BY repo ORDER BY repo')
      .all() as unknown as { repo: string; versions: number; latest: string }[];
  }

  gz(id: number): Buffer {
    const file = join(this.files, `${id}.json.gz`);
    if (!existsSync(file)) throw new HttpError(404, `version ${id} does not exist`);
    return readFileSync(file);
  }
}

export function createHost(opts: HostOptions): { server: Server; store: Store } {
  const store = new Store(opts.dataDir);
  const cache = new Map<number, VersionFile>();

  const load = (id: number): VersionFile => {
    const hit = cache.get(id);
    if (hit) { cache.delete(id); cache.set(id, hit); return hit; }
    const v = JSON.parse(gunzipSync(store.gz(id)).toString('utf8')) as VersionFile;
    cache.set(id, v);
    while (cache.size > 4) cache.delete(cache.keys().next().value!);
    return v;
  };

  const parse = (raw: Buffer): VersionFile => {
    let doc: unknown;
    try { doc = JSON.parse(raw.toString('utf8')); } catch { throw new HttpError(400, 'the version file is not JSON'); }
    try { return parseVersionFile(doc); } catch (e) { throw new HttpError(400, (e as Error).message); }
  };

  const authorized = (req: IncomingMessage): boolean => {
    if (!opts.token) return true;
    const given = Buffer.from(/^Bearer\s+(.+)$/i.exec(req.headers.authorization ?? '')?.[1] ?? '');
    const want = Buffer.from(opts.token);
    return given.length === want.length && timingSafeEqual(given, want);
  };

  const body = (req: IncomingMessage): Promise<Buffer> => new Promise((done, fail) => {
    const declared = Number(req.headers['content-length'] ?? 0);
    if (declared > opts.maxUpload) { fail(new HttpError(413, `the version file is larger than ${opts.maxUpload >> 20} MiB`)); req.resume(); return; }
    const parts: Buffer[] = [];
    let size = 0;
    req.on('data', (d: Buffer) => {
      size += d.length;
      if (size > opts.maxUpload) { fail(new HttpError(413, `the version file is larger than ${opts.maxUpload >> 20} MiB`)); req.destroy(); return; }
      parts.push(d);
    });
    req.on('end', () => done(Buffer.concat(parts)));
    req.on('error', fail);
  });

  const send = (res: ServerResponse, status: number, data: unknown): void => {
    res.writeHead(status, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' });
    res.end(JSON.stringify(data));
  };

  const file = (res: ServerResponse, path: string, root = dist): void => {
    const f = resolve(root, `.${path}`);
    if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) throw new HttpError(404, 'not found');
    const immutable = /\/assets\//.test(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache' });
    res.end(readFileSync(f));
  };

  const deploymentOf = (v: VersionFile, name: string) => {
    const d = v.deployments[name];
    if (!d) throw new HttpError(404, `${v.repo} @ ${v.commit.slice(0, 12)} has no deployment ${name}`);
    return d;
  };

  const viewer = (res: ServerResponse, rest: string, session: () => object): void => {
    if (rest === '' || rest === 'index.html') return file(res, '/index.html');
    if (rest === 'session.json') return send(res, 200, session());
    if (rest === 'events') { res.writeHead(204).end(); return; }
    file(res, `/${rest}`);
  };

  const route = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const url = new URL(req.url ?? '/', 'http://host');
    const path = url.pathname;
    let seg: string[];
    try { seg = path.split('/').slice(1).map(decodeURIComponent); } catch { throw new HttpError(400, 'bad path'); }
    const method = req.method ?? 'GET';
    if (path === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }).end('ok\n'); return; }
    if (seg[0] === 'api') {
      if (path === '/api/info') return send(res, 200, { version: toolVersion(), uploadsNeedToken: !!opts.token, maxUploadMiB: opts.maxUpload >> 20 });
      if (path === '/api/repos') return send(res, 200, { repos: store.repos() });
      if (path === '/api/versions' && method === 'GET') {
        return send(res, 200, store.list({
          q: url.searchParams.get('q') ?? undefined, repo: url.searchParams.get('repo') ?? undefined,
          limit: Number(url.searchParams.get('limit') ?? 50), offset: Number(url.searchParams.get('offset') ?? 0),
        }));
      }
      if (path === '/api/versions' && method === 'POST') {
        if (!authorized(req)) throw new HttpError(401, 'uploads need a token: send it as Authorization: Bearer <token>');
        const { version, created } = store.put(parse(await body(req)));
        return send(res, created ? 201 : 200, created ? { version } : { version, alreadyStored: true });
      }
      if (seg[1] === 'versions' && /^\d+$/.test(seg[2] ?? '') && method === 'GET') {
        const id = Number(seg[2]);
        if (seg.length === 3) {
          const v = store.get(id);
          if (!v) throw new HttpError(404, `version ${id} does not exist`);
          return send(res, 200, { version: v });
        }
        if (seg[3] === 'file' && seg.length === 4) {
          const v = store.get(id);
          if (!v) throw new HttpError(404, `version ${id} does not exist`);
          res.writeHead(200, {
            'content-type': TYPES['.json'], 'content-encoding': 'gzip',
            'content-disposition': `attachment; filename="${v.repo.split('/').pop()}-${v.commit.slice(0, 12)}.version.json"`,
          });
          res.end(store.gz(id));
          return;
        }
      }
      throw new HttpError(404, `no API at ${method} ${path}`);
    }
    if (seg[0] === 'v' && /^\d+$/.test(seg[1] ?? '') && seg.length >= 3) {
      const id = Number(seg[1]);
      if (!store.get(id)) throw new HttpError(404, `version ${id} does not exist`);
      if (seg.length === 3 && seg[2] === '') return file(res, '/hub.html');
      if (seg[2] === 'assets') return file(res, `/${seg.slice(2).join('/')}`);
      if (seg.length === 3) { res.writeHead(301, { location: `${path}/` }).end(); return; }
      const name = seg[2], rest = seg.slice(3).join('/');
      return viewer(res, rest, () => {
        const v = load(id), d = deploymentOf(v, name);
        return { after: d.model, sidecar: d.groups, labels: { after: shortLabel(store.get(id)!) }, home: `../../../?repo=${encodeURIComponent(v.repo)}` };
      });
    }
    // A comparison: /c/<base>/<head>/<deployment>/ for one deployment in two versions, or
    // /c/<base>/<deployment>/<head>/<deployment>/ for two different deployments, which may
    // be of one version. A deployment's name never starts with a digit.
    if (seg[0] === 'c' && /^\d+$/.test(seg[1] ?? '')) {
      const cross = !/^\d+$/.test(seg[2] ?? '') && /^\d+$/.test(seg[3] ?? '');
      const lead = cross ? 5 : 4;
      if (seg.length >= lead && (cross || /^\d+$/.test(seg[2] ?? ''))) {
        const a = Number(seg[1]), b = Number(cross ? seg[3] : seg[2]);
        const nameA = cross ? seg[2] : seg[3], nameB = cross ? seg[4] : seg[3];
        for (const id of [a, b]) if (!store.get(id)) throw new HttpError(404, `version ${id} does not exist`);
        if (seg.length === lead) { res.writeHead(301, { location: `${path}/` }).end(); return; }
        const rest = seg.slice(lead).join('/');
        const pair = () => {
          const va = load(a), vb = load(b);
          const before = deploymentOf(va, nameA), after = deploymentOf(vb, nameB);
          // Two different deployments: say which is which, and line their names up
          const label = (v: VersionSummary, name: string) =>
            nameA === nameB ? shortLabel(v) : a === b ? name : `${name} (${shortLabel(v)})`;
          return {
            before: alignTopologies(before.model, after.model).before, after: after.model, groups: after.groups ?? before.groups,
            labels: { before: label(store.get(a)!, nameA), after: label(store.get(b)!, nameB) }, repo: vb.repo,
          };
        };
        if (rest === 'summary.md') {
          const { before, after, labels } = pair();
          res.writeHead(200, { 'content-type': 'text/markdown; charset=utf-8' });
          res.end(summarise(unify(after, before), labels));
          return;
        }
        return viewer(res, rest, () => {
          const { before, after, groups, labels, repo } = pair();
          return { before, after, sidecar: groups, labels, home: `${'../'.repeat(lead)}?repo=${encodeURIComponent(repo)}` };
        });
      }
    }
    if (path === '/' || path === '/index.html') return file(res, '/hub.html');
    if (seg[0] === 'assets') return file(res, path);
    throw new HttpError(404, 'not found');
  };

  const server = createServer((req, res) => {
    route(req, res).catch((e: unknown) => {
      const err = e instanceof HttpError ? e : new HttpError(500, (e as Error).message);
      if (!res.headersSent) send(res, err.status, { error: err.message });
      else res.end();
    });
  });
  server.on('close', () => store.db.close());
  return { server, store };
}

export function runHost(opts: HostOptions): void {
  if (!existsSync(join(dist, 'hub.html'))) {
    console.error(`fprime-viz: the viewer is not built; run "npm run build" in ${resolve(dist, '..')}`);
    process.exit(1);
  }
  const { server } = createHost(opts);
  server.on('error', e => { console.error(`fprime-viz: ${e.message}`); process.exit(1); });
  server.listen(opts.port, opts.listen, () => {
    console.log(`fprime-viz: host at http://${opts.listen}:${opts.port}/, data in ${opts.dataDir}${opts.token ? ', uploads need the token' : ''}`);
  });
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
