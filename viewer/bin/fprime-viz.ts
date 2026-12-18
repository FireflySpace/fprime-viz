#!/usr/bin/env node
// fprime-viz: export topology models, open the viewer, and summarise changes.

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, type ServerResponse } from 'node:http';
import { homedir, release, tmpdir } from 'node:os';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import type { Sidecar } from '../src/core/groups.ts';
import type { Model } from '../src/core/model.ts';
import { alignTopologies } from '../src/core/align.ts';
import { summarise } from '../src/core/summary.ts';
import { unify } from '../src/core/unified.ts';
import { deploymentsOf, discover, findBuildDir, under } from './discover.ts';
import { runMcp, type ScreenState, type Viewer } from './mcp.ts';
import { dist, exporterFppVersion, exporterTool, fppVersionFile, here, packaged, repo, toolVersion } from './exporter.ts';
import { runHost } from './host.ts';
import { provenance } from './provenance.ts';
import { isVersionFile, parseVersionFile, pickDeployment, type Provenance, shortLabel, VERSION_FORMAT, type VersionFile } from '../src/core/version.ts';

const USAGE = `fprime-viz: topology viewer for F Prime

Usage:
  fprime-viz view <deployment-dir | model.json> [--groups file]
  fprime-viz diff <before> <after> [--groups file]
      <before> and <after> are deployment directories or model files
  fprime-viz diff --base <git-ref> [deployment-dir] [--groups file]
      compare the deployment as it is now against a git revision
  fprime-viz diff --since <branch> [deployment-dir] [--groups file]
      compare against the point where the current branch left <branch>: what this
      branch changes, whatever has happened on <branch> since
      Add --head <git-ref> to either form to compare two revisions with each other
      (what a commit or a branch changed) instead of with the files as they are now.
      Add --full when the quick comparison fails or the build generates FPP files:
      the revision is checked out in a folder of its own and "fprime-util generate"
      is run there. Slow the first time; the folder is kept and reused.
  fprime-viz summary <before> <after>             Markdown summary of the changes
  fprime-viz summary --base <git-ref> | --since <branch> [deployment-dir]
  fprime-viz export <deployment-dir> [-o out-dir] write the model JSON
  fprime-viz version <project-dir> [-o file] [--repo name] [--branch name]
      export every deployment of the project's commit into one version file, with
      where it came from; for uploading to a host. The working tree must be committed.
      --repo names the repository (default: from origin); --branch names the branch,
      for a CI checkout that is detached (default: the current branch)
  fprime-viz host [--data dir] [--port n] [--listen address]
      serve stored versions: take version files, search, view and compare (see README)
  fprime-viz open <session.json>                  show a document written by "session"
  fprime-viz clean [dir] | clean --all            remove the checkout that --full keeps
      for the repository holding <dir> (default: here), or for every repository
  fprime-viz mcp [deployment-dir]                 MCP server for coding agents: tools to
      read the topology and to show a chosen part of it (VS Code panel or browser)

A deployment directory is any directory inside an F Prime project that has been
generated (fprime-util generate): the deployment's own directory, or the project root.
The FPP files are found through the project's build cache, exactly as the build sees them.
A plain directory of .fpp files with no build cache is scanned instead.
<before>, <after> and the file given to view can also be version files written by
"version"; pick the deployment with --deployment when there are several.

Options:
  --deployment <name>  which deployment to show when the directory holds several
  --before-deployment <name>  with diff or summary of two inputs: the deployment to take
                       from <before>, to compare two different topologies. Components
                       are matched by name, leaving out each deployment's own module
  --build <platform>   which build cache to read (build-fprime-automatic-<platform>), or its path
  --fprime <dir>       F Prime checkout; only needed for a directory with no build cache
                       (default: $FPRIME_ROOT, or upstream/fprime next to this tool)
  --groups <file>      groups file (YAML); defaults to <Deployment>.viz.yaml in the project
  --full               with --base or --since: generate the old revision (see above)
  --generate-command <cmd>  command that --full runs in the old revision's project
                       folder, in place of "fprime-util generate"
  --port <n>           port for the viewer (default 4470)
  --no-open            do not open a browser
`;

interface Args {
  positional: string[];
  flags: Map<string, string | true>;
}

function parseArgs(argv: string[]): Args {
  const positional: string[] = [], flags = new Map<string, string | true>();
  const valued = new Set(['--groups', '--port', '--fprime', '--base', '--since', '--head', '--build', '--deployment', '--before-deployment', '--generate-command', '-o', '--data', '--listen', '--repo', '--branch']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (valued.has(a)) flags.set(a, argv[++i] ?? '');
    else if (a.startsWith('-')) flags.set(a, true);
    else positional.push(a);
  }
  return { positional, flags };
}

/** Exit code when the quick comparison with a revision fails and --full would help */
const NEEDS_FULL = 3;

function die(message: string, code = 1): never {
  console.error(`fprime-viz: ${message}`);
  process.exit(code);
}

// ---------------------------------------------------------------------------
// Exporting models
// ---------------------------------------------------------------------------

function note(message: string): void {
  console.error(`fprime-viz: ${message}`);
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.') || name.startsWith('build-')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.fpp')) out.push(p);
  }
  return out;
}

function fprimeRoot(args: Args): string {
  const root = (args.flags.get('--fprime') as string | undefined) ?? process.env.FPRIME_ROOT ?? join(repo, 'upstream/fprime');
  if (!existsSync(join(root, 'Fw'))) die(`no F Prime checkout at ${root}; pass --fprime <dir> or set FPRIME_ROOT`);
  return resolve(root);
}

/** What the exporter needs to analyse one version of a project */
interface Inputs {
  /** Every FPP file to analyse */
  files: string[];
  /** Source tree roots, used to shorten file names in the model */
  roots: string[];
  /** The F Prime checkout the project builds against, when known */
  fprime?: string;
  /** Where to look for the groups file */
  projectRoot: string;
  /** Set when the files came from an F Prime build cache */
  buildDir?: string;
  /** Out-of-date build cache copies among the files, with the source file each came from */
  copies?: Record<string, string>;
}

/**
 * The FPP files for a project or deployment directory. A generated F Prime project is
 * read through its build cache, which lists exactly the files the build uses. A plain
 * directory of FPP files (no build cache) is scanned, and the framework is added from
 * an F Prime checkout.
 */
function inputsFor(project: string, args: Args): Inputs {
  const dir = resolve(project);
  let found: ReturnType<typeof discover>;
  try {
    found = discover(dir, args.flags.get('--build') as string | undefined);
  } catch (e) {
    die((e as Error).message);
  }
  if (found) {
    for (const n of found.notes) note(n);
    const fprime = (args.flags.get('--fprime') as string | undefined)
      ?? found.roots.find(r => existsSync(join(r, 'Fw')) && existsSync(join(r, 'Svc')));
    return { files: found.files, roots: found.roots, fprime, projectRoot: found.projectRoot, buildDir: found.buildDir, copies: found.copies };
  }
  if (existsSync(join(dir, 'settings.ini')) || existsSync(join(dir, '..', 'settings.ini'))) {
    note(`no F Prime build cache found for ${dir}; scanning for .fpp files, which can miss or double-count files.\n`
      + '  Run "fprime-util generate" in the project for exact results.');
  }
  const fprime = fprimeRoot(args);
  const projectFiles = walk(dir);
  // A project's own configuration files replace the framework's files of the same name
  const overrides = new Set(projectFiles.filter(f => f.split(sep).includes('config')).map(f => basename(f)));
  const framework = ['Fpp', 'Fw', 'Svc', 'Drv', 'Os', 'Utils', 'CFDP', 'default/config', 'cmake/platform/unix/Platform']
    .map(d => join(fprime, d)).filter(existsSync).flatMap(d => walk(d))
    .filter(f => !/\/(test|ut|docs)\//i.test(f) && !/Tester/.test(f))
    .filter(f => !overrides.has(basename(f)));
  return { files: [...framework, ...projectFiles], roots: [fprime, dir], fprime, projectRoot: dir };
}

function fppPin(fprime: string | undefined): string | null {
  const file = fprime && join(fprime, 'requirements.txt');
  if (!file || !existsSync(file)) return null;
  return /^fprime-fpp==([^\s;]+)/m.exec(readFileSync(file, 'utf8'))?.[1] ?? null;
}

/** The exporter uses JPL's FPP compiler as a library, so it must match the FPP version
 *  the project builds with. Returns a note for the user when the two differ. */
function fppVersionNote(fprime: string | undefined): string | undefined {
  if (!fprime) return undefined;
  const built = existsSync(fppVersionFile) ? readFileSync(fppVersionFile, 'utf8').trim() : '';
  const pinned = fppPin(fprime);
  if (!pinned || built === pinned) return undefined;
  const what = built ? `was built on FPP ${built}` : 'does not record which FPP version it was built on';
  return `the exporter ${what}, but ${fprime} uses FPP ${pinned}.\n`
    + (packaged
      ? '  Use a release built for that FPP version, or build one from source (tools/build-exporter.sh, then tools/package.sh).'
      : `  To rebuild it to match: tools/build-exporter.sh --fprime ${fprime}`);
}

/** Runs the exporter; returns the model files written, or the compiler's error text */
function runExporter(inputs: Inputs, outDir: string): { models: string[] } | { error: string } {
  const tool = exporterTool;
  if (!existsSync(tool)) die(`exporter not found at ${tool}`);
  mkdirSync(outDir, { recursive: true });
  // The file list can be thousands of long paths: hand it over in a file
  const listFile = join(mkdtempSync(join(tmpdir(), 'fprime-viz-files-')), 'files.txt');
  writeFileSync(listFile, inputs.files.join('\n'));
  try {
    execFileSync(tool, ['-d', outDir, ...inputs.roots.flatMap(r => ['-r', r]), '-f', listFile], {
      stdio: ['ignore', 'ignore', 'pipe'], maxBuffer: 1 << 26,
    });
  } catch (e) {
    const err = e as { stderr?: Buffer };
    return { error: err.stderr?.toString() ?? String(e) };
  }
  return { models: readdirSync(outDir).filter(f => f.endsWith('.model.json')).map(f => join(outDir, f)) };
}

function exportInputs(inputs: Inputs, what: string, outDir: string): string[] {
  const version = fppVersionNote(inputs.fprime);
  if (version) note(`warning: ${version}`);
  const result = runExporter(inputs, outDir);
  if ('error' in result) {
    die(`could not analyse ${what}:\n${result.error}${version ? `\nThis may be the cause: ${version}` : ''}`);
  }
  if (!result.models.length) die(`${what} has no deployment topology`);
  return result.models;
}

/** Picks one deployment's model out of those exported */
function chooseModel(models: string[], what: string, args: Args): Model {
  const all = models.map(f => JSON.parse(readFileSync(f, 'utf8')) as Model);
  const wanted = args.flags.get('--deployment') as string | undefined;
  const names = all.map(m => m.topology);
  let model = all[0];
  if (wanted) {
    const match = all.filter(m => m.topology === wanted || m.topology.split('.').pop() === wanted);
    if (match.length !== 1) die(`${what} has no deployment "${wanted}"; it has: ${names.join(', ')}`);
    model = match[0];
  } else if (all.length > 1) {
    die(`${what} holds ${all.length} deployments: ${names.join(', ')}.\n`
      + '  Point at one deployment\'s directory, or pass --deployment <name>.');
  }
  if (model.schema !== 1) die(`${what} did not give a topology model (schema ${model.schema})`);
  return model;
}

/** Loads a model from a JSON file, or exports one from a project directory */
function loadModel(source: string, args: Args): { model: Model; inputs?: Inputs; groups?: Sidecar; label?: string } {
  if (!existsSync(source)) die(`${source} does not exist`);
  if (!statSync(source).isDirectory()) {
    const doc = JSON.parse(readFileSync(source, 'utf8')) as Model | VersionFile;
    if (isVersionFile(doc)) {
      try {
        const { deployment } = pickDeployment(doc, args.flags.get('--deployment') as string | undefined);
        return { model: deployment.model, groups: deployment.groups, label: shortLabel(doc) };
      } catch (e) {
        die(`${source}: ${(e as Error).message}`);
      }
    }
    const model = doc as Model;
    if (model.schema !== 1) die(`${source} is not a topology model (schema ${model.schema})`);
    return { model };
  }
  const inputs = inputsFor(source, args);
  const models = exportInputs(inputs, source, mkdtempSync(join(tmpdir(), 'fprime-viz-')));
  return { model: chooseModel(models, source, args), inputs };
}

/** The groups file: --groups, or <Deployment>.viz.yaml in the given directory or the project root */
function loadSidecar(args: Args, model: Model, project?: string, inputs?: Inputs): Sidecar | undefined {
  let file = args.flags.get('--groups') as string | undefined;
  if (!file && project && statSync(project).isDirectory()) {
    const name = `${model.topology.split('.').pop()}.viz.yaml`;
    file = [resolve(project), inputs?.projectRoot].filter((d): d is string => !!d)
      .map(d => join(d, name)).find(existsSync);
  }
  if (!file) return undefined;
  if (!existsSync(file)) die(`groups file ${file} does not exist`);
  return parse(readFileSync(file, 'utf8')) as Sidecar;
}

// ---------------------------------------------------------------------------
// Another revision of the same project
// ---------------------------------------------------------------------------

function git(dir: string, ...argv: string[]): string {
  return execFileSync('git', ['-C', dir, ...argv], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
}

/**
 * The same project at a git revision. Only the working tree has a build cache, so the
 * revision's file list is derived from the current one: each file is taken from the
 * revision, files that did not exist then are dropped, and FPP files deleted since are
 * added back when they sat beside files that are part of the build.
 */
function inputsAtRevision(project: string, ref: string, current: Inputs): { inputs: Inputs; restored: string[] } {
  let top: string;
  try {
    top = realpathSync(git(project, 'rev-parse', '--show-toplevel').trim());
    git(top, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`);
  } catch {
    die(`${project} is not in a git repository that has a revision named "${ref}"`);
  }
  // FPP sources at the revision, including files that are only ever included (.fppi)
  const old = mkdtempSync(join(tmpdir(), 'fprime-viz-base-'));
  const archive = execFileSync('git', ['-C', top, 'archive', ref, '--', '*.fpp', '*.fppi'], { maxBuffer: 1 << 29 });
  execFileSync('tar', ['-x', '-C', old], { input: archive });
  // Generated include files (git-ignored, written into the source tree by the build)
  // are not in the archive, but files at the revision include them. The revision's own
  // version cannot be had without building it, so the current one stands in.
  const generated = git(top, 'ls-files', '--others', '--ignored', '--exclude-standard', '--', '*.fppi')
    .split('\n').filter(rel => rel.endsWith('.fppi') && !/(^|\/)build-(fprime-automatic-[^/]*|artifacts)\//.test(rel));
  for (const rel of generated) {
    const to = join(old, rel);
    if (existsSync(to)) continue;
    mkdirSync(dirname(to), { recursive: true });
    try { copyFileSync(join(top, rel), to); } catch { /* unreadable: the analysis reports it if it matters */ }
  }

  // Submodules (usually the framework) are not part of the archive: their files are read
  // from the working tree, which is only right if the revision pins the same commit
  const submodules = git(top, 'ls-files', '--stage').split('\n')
    .filter(l => l.startsWith('160000')).map(l => l.split('\t')[1]);
  const inSubmodule = (rel: string) => submodules.find(s => rel === s || rel.startsWith(`${s}/`));
  const used = new Set<string>();

  const within = (f: string) => !relative(top, f).startsWith('..');
  // Files git knows in the working tree: tracked, or new and not ignored. An FPP file
  // inside the repository directory that is neither (an ignored or separately cloned
  // framework or library checkout) is outside this repository's history: read it as it is.
  const known = new Set([
    ...git(top, 'ls-files', '--', '*.fpp', '*.fppi').split('\n'),
    ...git(top, 'ls-files', '--others', '--exclude-standard', '--', '*.fpp', '*.fppi').split('\n'),
  ].filter(Boolean));
  const files: string[] = [];
  for (const listed of current.files) {
    // A build cache copy stands for a source file; the revision has its own version of that
    const f = current.copies?.[listed] ?? listed;
    const rel = relative(top, f);
    if (!within(f)) files.push(f);
    else if (inSubmodule(rel)) { used.add(inSubmodule(rel)!); files.push(f); }
    else if (existsSync(join(old, rel))) files.push(join(old, rel));
    else if (current.buildDir && !relative(current.buildDir, f).startsWith('..')) files.push(f);
    else if (!known.has(rel)) files.push(f);
    // otherwise the file was added after the revision
  }
  for (const s of used) {
    const then = /^160000 commit ([0-9a-f]+)/.exec(git(top, 'ls-tree', ref, '--', s))?.[1];
    let now = '';
    try { now = git(join(top, s), 'rev-parse', 'HEAD').trim(); } catch { /* not checked out */ }
    if (then && now && then !== now) {
      note(`warning: ${s} is at a different commit in ${ref} (${then.slice(0, 9)}) than now (${now.slice(0, 9)}); `
        + `its files are read as they are now, so changes inside ${s} will not show.`);
    }
  }

  // FPP files deleted since the revision, when they sat in or beside a directory of the build
  const dirs = new Set(current.files.filter(within).map(f => dirname(relative(top, f))));
  const beside = (rel: string) => {
    const d = dirname(rel), parent = dirname(d);
    return [...dirs].some(x => x === d || (parent !== '.' && (x === parent || x.startsWith(`${parent}/`))));
  };
  const restored = git(top, 'diff', '--name-status', '--no-renames', ref, '--', '*.fpp').split('\n')
    .filter(l => l.startsWith('D\t')).map(l => l.slice(2))
    .filter(rel => !/(^|\/)(test|ut|docs)\//i.test(rel) && !inSubmodule(rel) && beside(rel))
    .map(rel => join(old, rel)).filter(existsSync);

  const roots = current.roots.flatMap(r => (within(r) && !inSubmodule(relative(top, r)) ? [join(old, relative(top, r)), r] : [r]));
  return { inputs: { ...current, files: [...files, ...restored], roots }, restored };
}

function loadModelAtRevision(project: string, ref: string, current: Inputs, args: Args, rootsOut?: string[]): Model {
  if (args.flags.has('--full')) return loadModelByGenerating(project, ref, current, args, rootsOut);
  const what = `${project} at ${ref}`;
  const { inputs, restored } = inputsAtRevision(project, ref, current);
  rootsOut?.push(...inputs.roots);
  const out = () => mkdtempSync(join(tmpdir(), 'fprime-viz-'));
  let result = runExporter(inputs, out());
  if ('error' in result && restored.length) {
    // The deleted files were a guess: without them the rest may still stand
    const without = { ...inputs, files: inputs.files.filter(f => !restored.includes(f)) };
    const retry = runExporter(without, out());
    if (!('error' in retry)) {
      note(`warning: ${restored.length} FPP file(s) deleted since ${ref} could not be included, so what they defined will not show as removed.`);
      result = retry;
    }
  }
  if ('error' in result) {
    die(`could not analyse ${what}:\n${result.error}\n`
      + `The file list for ${ref} is derived from the current build cache, which goes wrong when modules or generated files `
      + `were added, removed or moved since ${ref}.\n`
      + 'Run the comparison again with --full: the revision is then checked out in a folder of its own and '
      + '"fprime-util generate" is run there (slow the first time).', NEEDS_FULL);
  }
  if (!result.models.length) die(`${what} has no deployment topology`);
  return chooseModel(result.models, what, args);
}

// ---------------------------------------------------------------------------
// A revision generated in a checkout of its own (--full)
// ---------------------------------------------------------------------------

const BUILD_PREFIX = 'build-fprime-automatic-';

/** Runs a command, adding its output to a log file; returns whether it succeeded */
function logged(log: string, cwd: string, command: string, argv: string[], env?: NodeJS.ProcessEnv): boolean {
  writeFileSync(log, `\n$ ${[command, ...argv].join(' ')}   (in ${cwd})\n`, { flag: 'a' });
  const done = spawnSync(command, argv, { cwd, env, encoding: 'utf8', maxBuffer: 1 << 28 });
  writeFileSync(log, `${done.stdout ?? ''}${done.stderr ?? ''}${done.error ? `${done.error.message}\n` : ''}`, { flag: 'a' });
  return done.status === 0;
}

function tail(file: string, count = 25): string {
  return readFileSync(file, 'utf8').trimEnd().split('\n').slice(-count).join('\n');
}

/** Where the checkouts made for --full are kept */
function checkoutCache(): string {
  return join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'fprime-viz', 'worktrees');
}

/** The one checkout kept for the repository at `top` */
function checkoutFor(top: string): string {
  return join(checkoutCache(), `${basename(top)}-${createHash('sha1').update(top).digest('hex').slice(0, 8)}`);
}

/** Removes a checkout made for --full, and git's record of it; returns whether there was one */
function removeCheckout(dir: string): boolean {
  if (dirname(dir) !== checkoutCache()) return false;
  const had = existsSync(dir);
  if (had) {
    try {
      // The repository the checkout belongs to keeps a record of it: remove it through git
      const common = git(dir, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim();
      execFileSync('git', [`--git-dir=${common}`, 'worktree', 'remove', '--force', '--force', dir], { stdio: 'ignore' });
    } catch { /* not a usable checkout any more: delete the folder */ }
    rmSync(dir, { recursive: true, force: true });
  }
  rmSync(`${dir}.json`, { force: true });
  rmSync(`${dir}.log`, { force: true });
  return had;
}

/**
 * Brings the submodules of the checkout `wt` to the commits it pins, nested ones too.
 * `main` is the same directory in the user's working tree: a submodule already cloned
 * there is cloned from that copy, and only what it lacks is fetched from its remote.
 * Returns the path of a submodule that could not be updated.
 */
function updateSubmodules(log: string, wt: string, main: string | undefined): string | undefined {
  const links = git(wt, 'ls-files', '--stage').split('\n').filter(l => l.startsWith('160000'))
    .map(l => ({ path: l.split('\t')[1], sha: l.split(' ')[1] }));
  if (!links.length) return undefined;
  const names = new Map<string, string>();
  try {
    for (const line of git(wt, 'config', '-f', '.gitmodules', '--get-regexp', '^submodule\\..*\\.path$').split('\n')) {
      const found = /^submodule\.(.+)\.path (.+)$/.exec(line);
      if (found) names.set(found[2], found[1]);
    }
  } catch { /* no .gitmodules: names equal paths */ }
  for (const { path, sha } of links) {
    const local = main && existsSync(join(main, path, '.git')) ? join(main, path) : undefined;
    const plain = ['submodule', 'update', '--init', '--', path];
    let ok = false;
    if (local) {
      const fromLocal = ['-c', 'protocol.file.allow=always', '-c', `submodule.${names.get(path) ?? path}.url=${local}`, ...plain];
      ok = logged(log, wt, 'git', fromLocal);
      if (!ok && existsSync(join(wt, path, '.git'))) {
        // The local clone does not have the commit: fetch just that from where the clone came from
        let url = '';
        try { url = git(local, 'remote', 'get-url', 'origin').trim(); } catch { /* no remote */ }
        if (url && logged(log, join(wt, path), 'git', ['fetch', url, sha])) ok = logged(log, wt, 'git', fromLocal);
      }
    }
    if (!ok) ok = logged(log, wt, 'git', plain);
    if (!ok) return path;
    const nested = updateSubmodules(log, join(wt, path), local);
    if (nested) return join(path, nested);
  }
  return undefined;
}

/** One setting from the build cache's CMakeCache.txt */
function cmakeSetting(buildDir: string, name: string): string | undefined {
  const file = join(buildDir, 'CMakeCache.txt');
  if (!existsSync(file)) return undefined;
  // Lines are NAME:TYPE=value
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.startsWith(`${name}:`)) continue;
    const eq = line.indexOf('=');
    const type = line.slice(name.length + 1, eq);
    if (eq < 0 || !/^[A-Z]+$/.test(type)) continue;
    const value = line.slice(eq + 1).trim();
    if (value) return value;
  }
  return undefined;
}

/**
 * A checkout of the repository at `sha`, generated the way the current build cache was.
 * One checkout per repository is kept under the user's cache directory and reused: it
 * is moved to the revision asked for, and generated again only when that changes.
 * Returns the checkout's directory.
 */
function generatedCheckout(top: string, sha: string, current: Inputs, args: Args): string {
  const cache = checkoutCache();
  const dir = checkoutFor(top);
  const marker = `${dir}.json`, log = `${dir}.log`;
  const buildName = basename(current.buildDir!);
  const projectRel = relative(top, current.projectRoot);
  const override = args.flags.get('--generate-command') as string | undefined;
  const state = JSON.stringify({ sha, build: buildName, command: override ?? '' });
  if (existsSync(marker) && readFileSync(marker, 'utf8') === state && existsSync(join(dir, projectRel, buildName))) {
    note(`using the checkout of ${sha.slice(0, 9)} generated earlier (${dir})`);
    return dir;
  }

  mkdirSync(cache, { recursive: true });
  rmSync(marker, { force: true });
  writeFileSync(log, `fprime-viz: generating ${sha} of ${top}\n`);
  const fail = (step: string): never => die(`${step} failed for ${sha.slice(0, 9)}. The end of the log (${log}):\n${tail(log)}`);

  note(`checking out ${sha.slice(0, 9)} into ${dir} …`);
  if (existsSync(join(dir, '.git'))) {
    // Reuse the checkout, without anything the last revision generated or built
    if (!logged(log, dir, 'git', ['checkout', '--detach', '--force', sha])) fail('git checkout');
    logged(log, dir, 'git', ['clean', '-ffdxq']);
    logged(log, dir, 'git', ['submodule', 'foreach', '--recursive', 'git clean -ffdxq']);
  } else {
    rmSync(dir, { recursive: true, force: true });
    logged(log, top, 'git', ['worktree', 'prune']);
    if (!logged(log, top, 'git', ['worktree', 'add', '--detach', '--force', dir, sha])) fail('git worktree add');
  }

  // Submodules, from the clones the working tree already has wherever possible, so that
  // nothing has to be fetched (and no credentials are needed)
  note('updating submodules …');
  const failed = updateSubmodules(log, dir, top);
  if (failed) {
    die(`the submodule ${failed} could not be updated for ${sha.slice(0, 9)}. The end of the log (${log}):\n${tail(log)}\n`
      + 'If git could not reach or log in to the remote, run the comparison once from a terminal where git works, with --full; '
      + 'the checkout it makes is reused here.');
  }

  // Source trees the build uses that sit inside the repository but outside its history
  // (a framework or library checkout that git ignores): the same ones serve the old revision
  for (const root of current.roots) {
    const rel = relative(top, root);
    if (!rel || rel.startsWith('..') || isAbsolutePath(rel) || existsSync(join(dir, rel))) continue;
    if (git(top, 'ls-files', '--', rel).trim()) continue;
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    symlinkSync(root, join(dir, rel));
  }

  const where = join(dir, projectRel);
  if (!existsSync(where)) die(`${projectRel || 'the project'} does not exist at ${sha.slice(0, 9)}, so it cannot be generated`);
  // The F Prime tools that generated the current build cache, found through it
  const fputil = cmakeSetting(current.buildDir!, 'FPUTIL');
  const toolDirs = ['FPUTIL', 'FPP_DEPEND', 'FPP_LOCATE_DEFS', 'PYTHON']
    .map(n => cmakeSetting(current.buildDir!, n)).filter((f): f is string => !!f && existsSync(f)).map(f => dirname(f));
  const env = { ...process.env, PATH: [...new Set(toolDirs), process.env.PATH ?? ''].join(':') };
  const platform = buildName.slice(BUILD_PREFIX.length);
  const ut = platform.endsWith('-ut');
  const name = ut ? platform.slice(0, -3) : platform;
  note(`running ${override ?? 'fprime-util generate'} there (this takes as long as a generate) …`);
  const ok = override
    ? logged(log, where, 'sh', ['-c', override], env)
    : logged(log, where, fputil && existsSync(fputil) ? fputil : 'fprime-util',
      ['generate', ...(ut ? ['--ut'] : []), ...(name && name !== 'native' && name !== 'default' ? [name] : [])], env);
  if (!ok) fail(override ?? 'fprime-util generate');
  writeFileSync(marker, state);
  return dir;
}

function isAbsolutePath(p: string): boolean {
  return resolve(p) === p;
}

/** The project at a revision, from a checkout of that revision generated for the purpose */
function loadModelByGenerating(project: string, ref: string, current: Inputs, args: Args, rootsOut?: string[]): Model {
  let top: string, sha: string;
  try {
    top = realpathSync(git(project, 'rev-parse', '--show-toplevel').trim());
    sha = git(top, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`).trim();
  } catch {
    die(`${project} is not in a git repository that has a revision named "${ref}"`);
  }
  const checkout = generatedCheckout(top, sha, current, args);
  const target = join(checkout, relative(top, realpathSync(resolve(project))));
  const what = `${project} at ${ref}`;
  if (!existsSync(target)) die(`${what}: the folder does not exist at that revision`);
  let found: ReturnType<typeof discover>;
  try {
    found = discover(target, basename(current.buildDir!).slice(BUILD_PREFIX.length));
  } catch (e) {
    die(`${what}: ${(e as Error).message}`);
  }
  if (!found) die(`${what}: no build cache was generated in ${checkout}`);
  for (const n of found.notes) note(`${ref}: ${n}`);
  const inputs: Inputs = { files: found.files, roots: found.roots, projectRoot: found.projectRoot, buildDir: found.buildDir, copies: found.copies };
  rootsOut?.push(...inputs.roots);
  const result = runExporter(inputs, mkdtempSync(join(tmpdir(), 'fprime-viz-')));
  if ('error' in result) {
    die(`could not analyse ${what}, generated in ${checkout}:\n${result.error}\n`
      + 'If files are missing that the build makes after generating, pass --generate-command with a command that also builds them.');
  }
  if (!result.models.length) die(`${what} has no deployment topology`);
  return chooseModel(result.models, what, args);
}

/** Checks a plain directory of FPP files out of git at a revision, into a temporary directory */
function atRevision(project: string, ref: string): string {
  const top = execFileSync('git', ['-C', project, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const rel = relative(top, resolve(project)) || '.';
  const out = mkdtempSync(join(tmpdir(), 'fprime-viz-base-'));
  const archive = execFileSync('git', ['-C', top, 'archive', ref, '--', rel], { maxBuffer: 1 << 28 });
  execFileSync('tar', ['-x', '-C', out], { input: archive });
  return join(out, rel);
}

/** The revision to compare against: --base <ref>, or --since <branch> for the commit
 *  where the current branch left that branch */
function baseRevision(args: Args, project: string): { ref: string; label: string } | undefined {
  const since = args.flags.get('--since') as string | undefined;
  if (since) {
    let point: string;
    try {
      point = git(resolve(project), 'merge-base', (args.flags.get('--head') as string | undefined) ?? 'HEAD', since).trim();
    } catch {
      die(`could not find where ${args.flags.has('--head') ? `"${args.flags.get('--head')}"` : 'the current branch'} left "${since}" (is ${project} in a git repository that has both?)`);
    }
    return { ref: point, label: `branch point with ${since} (${point.slice(0, 9)})` };
  }
  const base = args.flags.get('--base') as string | undefined;
  return base ? { ref: base, label: base } : undefined;
}

// ---------------------------------------------------------------------------
// Viewer server
// ---------------------------------------------------------------------------

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml',
};


/** Opens the viewer in a browser. Failing to is not an error: the address has been printed. */
function openBrowser(url: string): void {
  // Under WSL the browser is on the Windows side
  const wsl = process.platform === 'linux' && (!!process.env.WSL_DISTRO_NAME || /microsoft/i.test(release()));
  const openers: [string, string[]][] = process.platform === 'darwin' ? [['open', [url]]]
    : process.platform === 'win32' ? [['cmd', ['/c', 'start', '', url]]]
    : wsl ? [['wslview', [url]], ['explorer.exe', [url]], ['xdg-open', [url]]]
    : [['xdg-open', [url]]];
  const attempt = (i: number): void => {
    if (i >= openers.length) return;
    const child = spawn(openers[i][0], openers[i][1], { stdio: 'ignore', detached: true });
    child.on('error', () => attempt(i + 1));
    child.unref();
  };
  attempt(0);
}

/**
 * Serves the viewer and a session on this machine. `quiet` is for the MCP server, whose
 * standard output carries protocol messages: nothing is printed, no browser is opened
 * and a failure is reported through the returned promise instead of ending the command.
 */
function serve(session: object, args: Args, quiet = false): Viewer {
  const fail = (message: string): never => {
    if (quiet) throw new Error(message);
    die(message);
  };
  if (!existsSync(join(dist, 'index.html'))) fail(`the viewer is not built; run "npm run build" in ${resolve(here, '..')}`);
  const body = JSON.stringify(session);
  // Pages that are open listen here for changes to the view (see main.ts)
  const pages = new Set<ServerResponse>();
  const waiters = new Set<() => void>();
  let state: ScreenState | undefined;
  const server = createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
    if (path === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(': connected\n\n');
      pages.add(res);
      req.on('close', () => { pages.delete(res); if (!pages.size) state = undefined; });
      for (const w of [...waiters]) w();
      return;
    }
    if (path === '/state' && req.method === 'POST') {
      // A page saying what it shows, for "what am I looking at?" (see mcp.ts)
      let text = '';
      req.on('data', d => { if (text.length < 1 << 20) text += String(d); });
      req.on('end', () => {
        try { state = JSON.parse(text) as ScreenState; } catch { /* not a report */ }
        res.writeHead(204).end();
      });
      return;
    }
    if (path === '/session.json') {
      res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' });
      res.end(body);
      return;
    }
    const file = resolve(dist, `.${path === '/' ? '/index.html' : path}`);
    if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404).end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  let port = Number(args.flags.get('--port') ?? 4470);
  const url = new Promise<string>((ready, failed) => {
    server.on('error', (e: NodeJS.ErrnoException) => {
      if (e.code === 'EADDRINUSE' && !args.flags.has('--port')) server.listen(++port, '127.0.0.1');
      else if (quiet) failed(e);
      else die(e.message);
    });
    server.on('listening', () => {
      const address = `http://127.0.0.1:${port}/`;
      if (!quiet) {
        console.log(`fprime-viz: viewer at ${address}  (Ctrl+C to stop)`);
        if (!args.flags.has('--no-open')) openBrowser(address);
      }
      ready(address);
    });
  });
  url.catch(() => { /* reported to whoever asked for the viewer */ });
  server.listen(port, '127.0.0.1');
  return {
    url,
    push(command) {
      for (const res of pages) res.write(`data: ${JSON.stringify(command)}\n\n`);
      return pages.size;
    },
    state: () => (pages.size ? state : undefined),
    connected(ms) {
      if (pages.size) return Promise.resolve(true);
      return new Promise(done => {
        const finish = (ok: boolean) => { clearTimeout(timer); waiters.delete(arrived); done(ok); };
        const arrived = () => finish(true);
        const timer = setTimeout(() => finish(false), ms);
        waiters.add(arrived);
      });
    },
  };
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

function main(): void {
  const [command, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  const [a, b] = args.positional;

  switch (command) {
    case 'view': {
      if (!a) die('usage: fprime-viz view <model.json | version.json | project-dir>');
      const { model: after, inputs, groups } = loadModel(a, args);
      serve({ after, sidecar: loadSidecar(args, after, a, inputs) ?? groups }, args);
      break;
    }
    case 'diff':
    case 'summary': {
      let before: Model, after: Model, labels: { before: string; after: string }, project: string | undefined;
      let inputs: Inputs | undefined, groups: Sidecar | undefined;
      const base = baseRevision(args, a ?? '.');
      if (base) {
        project = a ?? '.';
        ({ model: after, inputs } = loadModel(project, args));
        before = inputs?.buildDir
          ? loadModelAtRevision(project, base.ref, inputs, args)
          : loadModel(atRevision(project, base.ref), args).model;
        // --head: the newer side is a revision too, instead of the files as they are now
        const head = args.flags.get('--head') as string | undefined;
        if (head) {
          after = inputs?.buildDir
            ? loadModelAtRevision(project, head, inputs, args)
            : loadModel(atRevision(project, head), args).model;
        }
        labels = { before: base.label, after: head ?? 'working tree' };
      } else {
        if (!a || !b) die(`usage: fprime-viz ${command} <before> <after>`);
        // --before-deployment picks another deployment for the first of the two, to
        // compare two different topologies; --deployment alone names it on both sides
        const first = args.flags.get('--before-deployment');
        const old = loadModel(a, first === undefined ? args : { ...args, flags: new Map(args.flags).set('--deployment', first) });
        const now = loadModel(b, args);
        ({ model: before } = old);
        ({ model: after, inputs, groups } = now);
        // Name each side by the first path segment that tells them apart
        const pa = resolve(a).split(sep).reverse(), pb = resolve(b).split(sep).reverse();
        const i = pa.findIndex((part, k) => part !== pb[k]);
        labels = { before: old.label ?? pa[Math.max(0, i)], after: now.label ?? pb[Math.max(0, i)] };
        if (before.topology !== after.topology) {
          // Two different topologies: say which is which, and line their names up
          const same = labels.before === labels.after;
          labels = {
            before: same ? before.topology : `${before.topology} (${labels.before})`,
            after: same ? after.topology : `${after.topology} (${labels.after})`,
          };
          const aligned = alignTopologies(before, after);
          if (aligned.renamed.size > 1) note(`matched ${aligned.renamed.size - 1} names of ${before.topology} with the same names in ${after.topology}`);
          before = aligned.before;
        }
        project = b;
      }
      if (command === 'summary') {
        process.stdout.write(summarise(unify(after, before), labels));
        break;
      }
      serve({ before, after, labels, sidecar: loadSidecar(args, after, project, inputs) ?? groups }, args);
      break;
    }
    case 'session': {
      // For tools that show the viewer themselves (the VS Code extension): everything the
      // viewer needs, as one JSON document. With several deployments and none chosen,
      // the document lists them instead.
      const project = a ?? '.';
      if (!existsSync(project) || !statSync(project).isDirectory()) die(`${project} is not a directory`);
      const emit = (doc: object) => {
        const out = args.flags.get('-o') as string | undefined;
        if (out) writeFileSync(out, JSON.stringify(doc)); else process.stdout.write(JSON.stringify(doc));
      };
      const inputs = inputsFor(project, args);
      const models = exportInputs(inputs, project, mkdtempSync(join(tmpdir(), 'fprime-viz-')));
      if (models.length > 1 && !args.flags.has('--deployment')) {
        emit({ choose: models.map(f => (JSON.parse(readFileSync(f, 'utf8')) as Model).topology) });
        break;
      }
      let after = chooseModel(models, project, args);
      const base = baseRevision(args, project);
      const baseRoots: string[] = [], headRoots: string[] = [];
      let before: Model | undefined;
      const head = base ? args.flags.get('--head') as string | undefined : undefined;
      if (base) {
        before = inputs.buildDir
          ? loadModelAtRevision(project, base.ref, inputs, args, baseRoots)
          : loadModel(atRevision(project, base.ref), args).model;
        // The older side is read first: with --full both sides use the one kept checkout
        if (head) {
          after = inputs.buildDir
            ? loadModelAtRevision(project, head, inputs, args, headRoots)
            : loadModel(atRevision(project, head), args).model;
        }
      }
      emit({
        after, before, labels: base ? { before: base.label, after: head ?? 'working tree' } : undefined,
        sidecar: loadSidecar(args, after, project, inputs),
        roots: headRoots.length ? headRoots : inputs.roots, baseRoots: baseRoots.length ? baseRoots : undefined, projectRoot: inputs.projectRoot,
      });
      break;
    }
    case 'open': {
      // Shows a document written by "session" in the browser: how the VS Code extension
      // hands the diagram in its panel to a browser window, with nothing read again
      if (!a || !existsSync(a)) die('usage: fprime-viz open <session.json>');
      serve(JSON.parse(readFileSync(a, 'utf8')) as object, args);
      break;
    }
    case 'mcp': {
      // A Model Context Protocol server on standard input and output, for coding agents
      const defaultDir = resolve(a ?? '.');
      const passFlags = ['--build', '--fprime', '--groups', '--generate-command'].flatMap(f => args.flags.has(f) ? [f, String(args.flags.get(f))] : []);
      runMcp({
        defaultDir, passFlags, version: toolVersion(),
        self: [process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)]],
        startViewer: session => serve(session, args, true),
        openBrowser: url => { if (!args.flags.has('--no-open')) openBrowser(url); },
      });
      break;
    }
    case 'clean': {
      let dirs: string[];
      if (args.flags.has('--all')) {
        const cache = checkoutCache();
        dirs = existsSync(cache)
          ? readdirSync(cache).map(n => join(cache, n)).filter(d => statSync(d).isDirectory())
          : [];
      } else {
        let top: string;
        try {
          top = realpathSync(git(resolve(a ?? '.'), 'rev-parse', '--show-toplevel').trim());
        } catch {
          die(`${resolve(a ?? '.')} is not in a git repository; use "fprime-viz clean --all" to remove every kept checkout`);
        }
        dirs = [checkoutFor(top)];
      }
      const removed = dirs.filter(removeCheckout);
      // Records of checkouts whose folders are gone
      if (!args.flags.has('--all')) { try { git(resolve(a ?? '.'), 'worktree', 'prune'); } catch { /* nothing to prune */ } }
      note(removed.length
        ? `removed ${removed.length === 1 ? removed[0] : `${removed.length} checkouts from ${checkoutCache()}`}`
        : 'there is no generated checkout to remove');
      break;
    }
    case 'export': {
      if (!a) die('usage: fprime-viz export <project-dir> [-o out-dir]');
      const files = exportInputs(inputsFor(a, args), a, (args.flags.get('-o') as string | undefined) ?? '.');
      for (const f of files) console.log(f);
      break;
    }
    case 'version': {
      const start = resolve(a ?? '.');
      let found: ReturnType<typeof findBuildDir>;
      try {
        found = findBuildDir(start, args.flags.get('--build') as string | undefined);
      } catch (e) {
        die((e as Error).message);
      }
      if (!found) die(`${start} is not inside a generated F Prime project; run "fprime-util generate" first`);
      const { buildDir } = found;
      const projectRoot = dirname(buildDir);
      const paths = deploymentsOf(buildDir, projectRoot);
      if (!paths.length) die(`found no deployment in the build cache at ${buildDir}`);
      const all = paths.map(path => ({ path, inputs: inputsFor(join(projectRoot, path), args) }));
      let meta: Provenance;
      try {
        const sources = [...new Set(all.flatMap(d => d.inputs.files))].filter(f => !under(f, buildDir));
        meta = provenance(projectRoot, sources, { repo: args.flags.get('--repo') as string | undefined, branch: args.flags.get('--branch') as string | undefined });
      } catch (e) {
        die((e as Error).message);
      }
      const deployments: VersionFile['deployments'] = {};
      for (const { path, inputs } of all) {
        for (const f of exportInputs(inputs, path, mkdtempSync(join(tmpdir(), 'fprime-viz-')))) {
          const model = JSON.parse(readFileSync(f, 'utf8')) as Model;
          if (deployments[model.topology]) continue;
          deployments[model.topology] = { path, model, groups: loadSidecar(args, model, join(projectRoot, path), inputs) };
        }
      }
      let version: VersionFile;
      try {
        version = parseVersionFile({
          format: VERSION_FORMAT, formatVersion: 1, ...meta, fppVersion: fppPin(all[0].inputs.fprime),
          exporter: { fprimeViz: toolVersion(), fpp: exporterFppVersion() }, exportedAt: new Date().toISOString(), deployments,
        });
      } catch (e) {
        die((e as Error).message);
      }
      const out = (args.flags.get('-o') as string | undefined) ?? `${version.repo.split('/').pop()}-${version.commit.slice(0, 12)}.version.json`;
      writeFileSync(out, `${JSON.stringify(version)}\n`);
      note(`${version.repo} @ ${version.commit.slice(0, 12)}${version.branch ? ` (${version.branch})` : ''}: ${Object.keys(deployments).join(', ')}`);
      console.log(out);
      break;
    }
    case 'host': {
      runHost({
        dataDir: resolve((args.flags.get('--data') as string | undefined) ?? process.env.FPVIZ_DATA ?? 'fprime-viz-data'),
        port: Number(args.flags.get('--port') ?? process.env.PORT ?? 8080),
        listen: (args.flags.get('--listen') as string | undefined) ?? process.env.FPVIZ_LISTEN ?? '127.0.0.1',
        token: process.env.FPVIZ_UPLOAD_TOKEN || undefined,
        maxUpload: Number(process.env.FPVIZ_MAX_UPLOAD_MB ?? 64) << 20,
      });
      break;
    }
    default:
      process.stdout.write(USAGE);
      process.exit(command && command !== 'help' && command !== '--help' && command !== '-h' ? 1 : 0);
  }
}

main();
