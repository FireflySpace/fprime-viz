// VS Code extension for fprime-viz. It is a thin shell: the bundled command-line tool
// (tool/lib/cli.mjs) finds the FPP files and runs the compiler, and the bundled viewer
// (tool/lib/viewer) draws the result in a panel.

import { type ChildProcess, execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';

/** What `fprime-viz session` writes */
interface Session {
  after: { topology: string };
  before?: unknown;
  labels?: { before?: string; after?: string };
  sidecar?: unknown;
  /** Source tree roots that file names in the model are relative to */
  roots?: string[];
  /** The same for the older side of a comparison */
  baseRoots?: string[];
  projectRoot?: string;
  /** Present instead of a model when the folder holds several deployments */
  choose?: string[];
}

interface Request {
  folder: string;
  /** Git revision to compare against */
  base?: string;
  /** How the revision is shown to the user */
  baseLabel?: string;
  deployment?: string;
  /** Compare against a checkout of the revision generated for the purpose */
  full?: boolean;
  /** The newer side of a comparison, when that is a revision too and not the files as they are */
  head?: string;
}

const PANEL = 'fprimeViz.topology';
/** The tool's exit code when comparing with a revision needs that revision generated */
const NEEDS_FULL = 3;
let log: vscode.OutputChannel;
let toolDir = '';
const panels = new Set<TopologyPanel>();
/** Local viewers started for "Open in browser"; they end with the window */
const servers = new Set<ChildProcess>();

export function activate(context: vscode.ExtensionContext): void {
  log = vscode.window.createOutputChannel('F Prime Topology');
  toolDir = path.join(context.extensionPath, 'tool');
  // The launchers are shell scripts and must be executable; unpacking can drop that
  for (const name of ['fprime-viz', 'fpp-to-model', 'java-for-fpp']) {
    try { fs.chmodSync(path.join(toolDir, 'bin', name), 0o755); } catch { /* reported when the tool runs */ }
  }
  // So must the native exporters, where the package has them
  try {
    const native = path.join(toolDir, 'lib', 'native');
    for (const name of fs.readdirSync(native)) fs.chmodSync(path.join(native, name), 0o755);
  } catch { /* a package without them runs the exporter with Java */ }
  context.subscriptions.push(
    log,
    vscode.commands.registerCommand('fprimeViz.visualize', (uri?: vscode.Uri) => open(uri, false)),
    vscode.commands.registerCommand('fprimeViz.compare', (uri?: vscode.Uri) => open(uri, true)),
    vscode.commands.registerCommand('fprimeViz.refresh', () => [...panels].find(p => p.active)?.reload()),
    vscode.commands.registerCommand('fprimeViz.openInBrowser', () => [...panels].find(p => p.active)?.openInBrowser()),
    vscode.commands.registerCommand('fprimeViz.clean', clean),
  );
  startControl(context);
}

export function deactivate(): void {
  for (const p of panels) p.dispose();
  for (const s of servers) s.kill();
  stopControl();
}

// ---------------------------------------------------------------------------
// Requests from a coding agent (the "fprime-viz mcp" server)
// ---------------------------------------------------------------------------
//
// The MCP server runs as a separate process, started by the agent. So that it can put a
// diagram in this window, and ask what a diagram shows, the extension listens on this
// machine only (127.0.0.1) and leaves a note saying where: one small file per window in
// ~/.cache/fprime-viz/editors, holding the port and a token that requests must carry.

let control: { server: http.Server; record: string } | undefined;

function startControl(context: vscode.ExtensionContext): void {
  const token = randomBytes(16).toString('hex');
  const dir = path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'fprime-viz', 'editors');
  const record = path.join(dir, `${process.pid}.json`);
  const server = http.createServer((req, res) => {
    const answer = (code: number, body: unknown) => {
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.headers['x-fprime-viz-token'] !== token) { answer(403, { error: 'not allowed' }); return; }
    if (req.method === 'GET' && req.url === '/state') {
      answer(200, [...panels].map(p => p.screen()).filter(Boolean));
      return;
    }
    if (req.method === 'POST' && req.url === '/show') {
      let text = '';
      req.on('data', d => { if (text.length < 1 << 20) text += String(d); });
      req.on('end', () => {
        try {
          showForAgent(JSON.parse(text) as AgentRequest);
          answer(200, { shown: true });
        } catch (e) {
          log.appendLine(`A request from the fprime-viz MCP server failed: ${(e as Error).message}`);
          answer(500, { error: (e as Error).message });
        }
      });
      return;
    }
    answer(404, { error: 'not found' });
  });
  const write = () => {
    const address = server.address();
    if (!address || typeof address === 'string') return;
    const folders = (vscode.workspace.workspaceFolders ?? []).filter(f => f.uri.scheme === 'file').map(f => {
      try { return fs.realpathSync(f.uri.fsPath); } catch { return f.uri.fsPath; }
    });
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(record, JSON.stringify({ pid: process.pid, port: address.port, token, folders }), { mode: 0o600 });
    } catch (e) {
      log.appendLine(`Could not write ${record}, so coding agents cannot reach this window: ${(e as Error).message}`);
    }
  };
  server.on('error', e => log.appendLine(`Could not listen for the fprime-viz MCP server: ${e.message}`));
  server.listen(0, '127.0.0.1', write);
  control = { server, record };
  context.subscriptions.push(
    vscode.workspace.onDidChangeWorkspaceFolders(write),
    { dispose: stopControl },
  );
}

function stopControl(): void {
  if (!control) return;
  control.server.close();
  try { fs.rmSync(control.record, { force: true }); } catch { /* already gone */ }
  control = undefined;
}

/** What the MCP server sends to have a view shown */
interface AgentRequest {
  folder: string;
  /** Topology name, as in the model */
  deployment?: string;
  /** The model the MCP server already read, as written by "fprime-viz session" */
  sessionFile?: string;
  command: unknown;
  /** Tells diagrams apart: a comparison of two revisions is not the plain topology */
  key?: string;
  /** For a comparison: the revisions, and how the older one is named to the user */
  base?: string;
  baseLabel?: string;
  head?: string;
}

/** Shows a view chosen by a coding agent: in the panel that has that topology, else in a new one */
function showForAgent(request: AgentRequest): void {
  const folder = path.resolve(request.folder);
  let panel = [...panels].find(p => (request.key !== undefined && p.agentKey === request.key) || (!request.base && p.shows(folder, request.deployment)));
  const model = () => {
    if (!request.sessionFile || !fs.existsSync(request.sessionFile)) throw new Error('no panel shows that topology and no model was sent');
    return JSON.parse(fs.readFileSync(request.sessionFile, 'utf8')) as Session;
  };
  if (!panel) {
    const session = model();
    panel = new TopologyPanel(
      { folder, deployment: session.after.topology, base: request.base, baseLabel: request.baseLabel, head: request.head },
      session, vscode.ViewColumn.Beside);
    panel.agentKey = request.key;
    panels.add(panel);
  } else if (request.base && !request.head) {
    // A comparison with the files as they are now: the agent has just read them again
    panel.replace(model());
  }
  panel.command(request.command);
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

async function open(uri: vscode.Uri | undefined, compare: boolean): Promise<void> {
  try {
    const folder = await targetFolder(uri);
    if (!folder) return;
    const request: Request = { folder };
    if (compare) {
      const picked = await pickRevision(folder);
      if (!picked) return;
      request.base = picked.ref;
      request.baseLabel = picked.label;
    }
    const session = await loadSession(request);
    if (session) panels.add(new TopologyPanel(request, session));
  } catch (e) {
    void vscode.window.showErrorMessage(`F Prime topology: ${(e as Error).message}`);
  }
}

/** Removes the checkouts kept from comparisons that had to generate an old revision */
async function clean(): Promise<void> {
  const result = await runTool(['clean', '--all'], os.homedir(), 'Removing generated checkouts…');
  const said = result.stderr.replace(/^fprime-viz: /gm, '').trim();
  if (result.code === 0) void vscode.window.showInformationMessage(`F Prime topology: ${said || 'done'}`);
  else void vscode.window.showErrorMessage(`F Prime topology: ${said || 'the checkouts could not be removed'}`);
}

/** The folder to visualize: the one clicked, else the open file's, else the workspace's */
async function targetFolder(uri?: vscode.Uri): Promise<string | undefined> {
  const asFolder = (p: string) => (fs.statSync(p).isDirectory() ? p : path.dirname(p));
  if (uri?.scheme === 'file') return asFolder(uri.fsPath);
  const doc = vscode.window.activeTextEditor?.document;
  if (doc?.uri.scheme === 'file' && /\.fppi?$/.test(doc.fileName)) return path.dirname(doc.fileName);
  const folders = vscode.workspace.workspaceFolders ?? [];
  if (folders.length === 1) return folders[0].uri.fsPath;
  if (folders.length > 1) {
    return (await vscode.window.showWorkspaceFolderPick({ placeHolder: 'Project to visualize' }))?.uri.fsPath;
  }
  const picked = await vscode.window.showOpenDialog({
    canSelectFolders: true, canSelectFiles: false, canSelectMany: false, openLabel: 'Visualize Topology',
    title: 'Choose a deployment folder of a generated F Prime project',
  });
  return picked?.[0]?.fsPath;
}

function git(cwd: string, ...args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('git', ['-C', cwd, ...args], { maxBuffer: 1 << 24 }, (err, stdout) => (err ? reject(err) : resolve(stdout)));
  });
}

/** Asks which revision to compare the working tree against */
async function pickRevision(folder: string): Promise<{ ref: string; label: string } | undefined> {
  let listing: string;
  try {
    listing = await git(folder, 'for-each-ref', '--sort=-committerdate',
      '--format=%(refname)%09%(refname:short)%09%(committerdate:relative)', 'refs/heads', 'refs/remotes', 'refs/tags');
  } catch {
    throw new Error(`${folder} is not in a git repository, so there is nothing to compare against.`);
  }
  type Item = vscode.QuickPickItem & { ref?: string; custom?: boolean };
  const items: Item[] = [{ label: 'HEAD', description: 'the last commit: shows changes not yet committed', ref: 'HEAD' }];

  const refs = listing.split('\n').filter(Boolean).map(l => l.split('\t')).filter(([full]) => !full.endsWith('/HEAD'));
  // The point where this branch left a main line shows what the branch itself changes,
  // whatever has landed on that line since. Offered for every likely main line.
  const mainLines = new Set<string>();
  try {
    mainLines.add((await git(folder, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD')).trim());
  } catch { /* the remote's default branch is not recorded */ }
  for (const name of ['dev', 'develop', 'devel', 'development', 'main', 'master', 'trunk']) {
    for (const candidate of [`origin/${name}`, name]) {
      if (refs.some(([, short]) => short === candidate)) { mainLines.add(candidate); break; }
    }
  }
  let head = '';
  try { head = (await git(folder, 'rev-parse', 'HEAD')).trim(); } catch { /* no commits yet */ }
  const points = new Set<string>();
  for (const line of mainLines) {
    try {
      const point = (await git(folder, 'merge-base', 'HEAD', line)).trim();
      if (!point || point === head || points.has(point)) continue;
      points.add(point);
      items.push({ label: `Branch point with ${line}`, description: `${point.slice(0, 9)}: only what this branch changes`, ref: point });
    } catch { /* unrelated histories */ }
  }
  const kind = (full: string) => (full.startsWith('refs/heads/') ? 'branch' : full.startsWith('refs/tags/') ? 'tag' : 'remote branch');
  items.push({ label: 'Branches and tags', kind: vscode.QuickPickItemKind.Separator });
  for (const [full, short, when] of refs) items.push({ label: short, description: `${kind(full)}, ${when}`, ref: short });
  items.push({ label: '', kind: vscode.QuickPickItemKind.Separator });
  items.push({ label: '$(edit) Enter a commit or revision…', alwaysShow: true, custom: true });

  const picked = await vscode.window.showQuickPick(items, {
    title: 'Compare the topology with…', placeHolder: 'The older version to compare the working tree against', matchOnDescription: true,
  });
  if (!picked) return undefined;
  if (picked.custom) {
    const ref = (await vscode.window.showInputBox({ title: 'Compare the topology with…', prompt: 'A commit, branch, tag or any git revision', placeHolder: 'for example HEAD~3 or a1b2c3d' }))?.trim();
    return ref ? { ref, label: ref } : undefined;
  }
  return { ref: picked.ref!, label: picked.label.startsWith('Branch point') ? picked.label.replace('Branch point with ', 'branch point with ') : picked.ref! };
}

// ---------------------------------------------------------------------------
// Running the tool
// ---------------------------------------------------------------------------

interface ToolResult {
  code: number;
  stderr: string;
  cancelled: boolean;
}

function runTool(args: string[], cwd: string, title: string): Promise<ToolResult> {
  const javaHome = vscode.workspace.getConfiguration('fprimeViz').get<string>('javaHome')?.trim();
  const env: NodeJS.ProcessEnv = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
  if (javaHome) env.FPP_JAVA_HOME = javaHome.replace(/^~(?=$|\/)/, os.homedir());
  return Promise.resolve(vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title, cancellable: true },
    (progress, token) => new Promise<ToolResult>(resolve => {
      // VS Code's own runtime runs the tool, so no separate Node installation is needed
      const child = spawn(process.execPath, [path.join(toolDir, 'lib', 'cli.mjs'), ...args], { cwd, env });
      let stderr = '', cancelled = false;
      child.stderr.on('data', d => {
        stderr += String(d);
        // The tool says what it is doing during the slow steps: show the latest
        const steps = String(d).split('\n').map(l => /^fprime-viz: (.+ …)$/.exec(l.trim())?.[1]).filter(Boolean);
        // Without the long folder names
        if (steps.length) progress.report({ message: steps[steps.length - 1]!.replace(/ (into|in) \/\S+/g, '') });
      });
      child.stdout.resume();
      token.onCancellationRequested(() => { cancelled = true; child.kill(); });
      child.on('error', e => resolve({ code: 1, stderr: `${stderr}${e.message}`, cancelled }));
      child.on('close', code => resolve({ code: code ?? 1, stderr, cancelled }));
    }),
  ));
}

/** Turns the tool's error text into something to show in a notification */
function explain(stderr: string): string {
  const text = stderr.replace(/^fprime-viz: /gm, '').trim();
  if (/no F Prime checkout|no F Prime build cache|has no FPP modules/.test(text)) {
    return 'This folder is not part of a generated F Prime project. Run "fprime-util generate" in the project, then choose a deployment folder.';
  }
  if (/has no deployment topology/.test(text)) {
    return 'No deployment topology was found in this folder. Choose a deployment folder (the one that holds the Top folder).';
  }
  if (/java/i.test(text) && /not found|no Java|23 or newer/i.test(text)) {
    return 'Java 23 or newer was not found. Install it, or set "fprimeViz.javaHome" in the settings.';
  }
  const lines = text.split('\n').filter(l => l.trim() && !/^warning:/.test(l));
  return lines.slice(0, 4).join(' ').slice(0, 400) || 'The topology could not be read.';
}

async function loadSession(request: Request): Promise<Session | undefined> {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fprime-viz-vscode-')), 'session.json');
  const args = ['session', request.folder, '-o', out];
  if (request.base) args.push('--base', request.base);
  if (request.base && request.head) args.push('--head', request.head);
  if (request.deployment) args.push('--deployment', request.deployment);
  const platform = vscode.workspace.getConfiguration('fprimeViz', vscode.Uri.file(request.folder)).get<string>('buildPlatform')?.trim();
  if (platform) args.push('--build', platform);
  if (request.full) {
    args.push('--full');
    const generate = vscode.workspace.getConfiguration('fprimeViz', vscode.Uri.file(request.folder)).get<string>('generateCommand')?.trim();
    if (generate) args.push('--generate-command', generate);
  }

  const title = request.base ? 'Comparing the F Prime topology…' : 'Reading the F Prime topology…';
  const result = await runTool(args, request.folder, title);
  if (result.stderr.trim()) log.appendLine(`[${new Date().toLocaleTimeString()}] ${request.folder}\n${result.stderr.trim()}\n`);
  if (result.cancelled) return undefined;
  if (result.code === NEEDS_FULL && request.base && !request.full) {
    // The quick way (the current build's file list applied to the old revision) failed
    const rebuild = 'Generate That Revision';
    const choice = await vscode.window.showErrorMessage(
      `The quick comparison with ${request.baseLabel ?? request.base} did not work, which happens when the change adds, removes or moves modules or generated files. `
      + 'The revision can be checked out in a folder of its own and generated there. That takes as long as "fprime-util generate"; later comparisons with the same revision are quick.',
      rebuild, 'Show Log');
    if (choice === rebuild) {
      request.full = true;
      return loadSession(request);
    }
    if (choice) log.show();
    return undefined;
  }
  if (result.code !== 0 || !fs.existsSync(out)) {
    const choice = await vscode.window.showErrorMessage(explain(result.stderr), 'Show Log');
    if (choice) log.show();
    return undefined;
  }
  const session = JSON.parse(fs.readFileSync(out, 'utf8')) as Session;
  fs.rmSync(path.dirname(out), { recursive: true, force: true });
  if (session.choose) {
    const deployment = await vscode.window.showQuickPick(session.choose, {
      title: 'This folder holds several deployments', placeHolder: 'Deployment to show',
    });
    if (!deployment) return undefined;
    request.deployment = deployment;
    return loadSession(request);
  }
  return session;
}

// ---------------------------------------------------------------------------
// The panel
// ---------------------------------------------------------------------------

class TopologyPanel {
  private readonly panel: vscode.WebviewPanel;
  private readonly viewerDir = path.join(toolDir, 'lib', 'viewer');
  private loads = 0;
  /** The local viewer serving this panel's diagram to a browser, once asked for */
  private browser?: { child: ChildProcess; url: string };
  /** The custom view the page is showing, as URL parameters for a browser window */
  private viewQuery = '';
  /** What the page last said it shows, for a coding agent's "what am I looking at?" */
  private state?: { at?: number };
  /** The page is up and has its model */
  private started = false;
  /** Requests from a coding agent that arrived before the page was up */
  private waiting: unknown[] = [];
  /** Set on a panel opened for a coding agent: which diagram it asked for */
  agentKey?: string;

  constructor(private readonly request: Request, private session: Session, column: vscode.ViewColumn = vscode.ViewColumn.Active) {
    const name = session.after.topology.split('.').pop() ?? 'Topology';
    this.panel = vscode.window.createWebviewPanel(
      PANEL,
      request.base ? `${name}: ${request.baseLabel ?? request.base} ↔ ${session.labels?.after && request.head ? session.labels.after : 'now'}` : `${name} topology`,
      // A panel opened for a coding agent appears beside the chat without taking the keyboard
      { viewColumn: column, preserveFocus: column !== vscode.ViewColumn.Active },
      { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [vscode.Uri.file(this.viewerDir)] },
    );
    this.panel.webview.onDidReceiveMessage(m => this.receive(m as { type?: string; file?: string; line?: number; col?: number; side?: string }));
    this.panel.onDidDispose(() => panels.delete(this));
    this.panel.webview.html = this.html();
  }

  get active(): boolean {
    return this.panel.active;
  }

  /** Whether this panel shows the given deployment as it is now (not a comparison) */
  shows(folder: string, topology?: string): boolean {
    // The panel may have been opened on the project folder and the agent given the
    // deployment's own folder, or the other way round: one inside the other is the same
    const mine = path.resolve(this.request.folder);
    const inside = (a: string, b: string) => a === b || a.startsWith(b + path.sep);
    return !this.request.base && (inside(mine, folder) || inside(folder, mine))
      && (!topology || this.session.after.topology === topology);
  }

  /** Shows another reading of the same thing: the page loads again with the new model */
  replace(session: Session): void {
    this.session = session;
    this.started = false;
    this.stopViewer();
    this.panel.webview.html = this.html();
  }

  /** Changes the view as a coding agent asked, and brings the panel into sight */
  command(command: unknown): void {
    if (this.started) void this.panel.webview.postMessage({ type: 'command', command });
    else this.waiting.push(command);
    if (!this.panel.visible) this.panel.reveal(undefined, true);
  }

  /** What the panel shows, with the folder it was opened on */
  screen(): object | undefined {
    return this.state && { ...this.state, folder: this.request.folder };
  }

  dispose(): void {
    this.panel.dispose();
  }

  /**
   * Shows the same diagram in a browser window, where there is more room. The tool
   * serves it from this machine (127.0.0.1 only) until the VS Code window closes;
   * nothing is read or analysed again.
   */
  async openInBrowser(): Promise<void> {
    try {
      if (!this.browser) this.browser = await this.startViewer();
      // In a remote window (WSL, SSH) this also forwards the port to the local machine
      // The browser window starts on the custom view that the panel is showing
      const address = await vscode.env.asExternalUri(vscode.Uri.parse(this.browser.url + (this.viewQuery ? `?${this.viewQuery}` : '')));
      await vscode.env.openExternal(address);
    } catch (e) {
      void vscode.window.showErrorMessage(`F Prime topology: could not open the browser: ${(e as Error).message}`);
    }
  }

  private startViewer(): Promise<{ child: ChildProcess; url: string }> {
    const { after, before, labels, sidecar } = this.session;
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fprime-viz-vscode-')), 'session.json');
    fs.writeFileSync(file, JSON.stringify({ after, before, labels, sidecar }));
    return new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [path.join(toolDir, 'lib', 'cli.mjs'), 'open', file, '--no-open'],
        { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } });
      servers.add(child);
      let said = '';
      const listen = (d: unknown) => {
        said += String(d);
        const url = /viewer at (http:\/\/\S+)/.exec(said)?.[1];
        if (url) resolve({ child, url });
      };
      child.stdout.on('data', listen);
      child.stderr.on('data', listen);
      child.on('error', reject);
      child.on('close', () => {
        servers.delete(child);
        if (this.browser?.child === child) this.browser = undefined;
        reject(new Error(said.trim() || 'the viewer stopped'));
      });
    });
  }

  private stopViewer(): void {
    this.browser?.child.kill();
    this.browser = undefined;
  }

  /** Reads the project again and redraws */
  async reload(): Promise<void> {
    const session = await loadSession(this.request);
    if (!session) return;
    this.session = session;
    // A browser window opened earlier keeps what it has; the next one gets the new reading
    this.stopViewer();
    this.panel.webview.html = this.html();
  }

  private html(): string {
    const webview = this.panel.webview;
    const base = webview.asWebviewUri(vscode.Uri.file(this.viewerDir)).toString();
    const csp = [
      "default-src 'none'",
      `script-src ${webview.cspSource}`,
      `style-src ${webview.cspSource} 'unsafe-inline'`,
      `img-src ${webview.cspSource} data:`,
      `font-src ${webview.cspSource}`,
      `connect-src ${webview.cspSource}`,
      'worker-src blob:',
    ].join('; ');
    const page = fs.readFileSync(path.join(this.viewerDir, 'index.html'), 'utf8');
    // The page refers to its files by relative address; point those at the extension's copy.
    // The comment changes on every load so that a refresh really reloads the page.
    return page.replace(/<head>/, `<head>\n<!-- load ${++this.loads} -->\n<base href="${base}/">\n<meta http-equiv="Content-Security-Policy" content="${csp}">`);
  }

  private receive(message: { type?: string; query?: string; state?: { at?: number }; file?: string; line?: number; col?: number; side?: string }): void {
    if (message.type === 'ready') {
      const { after, before, labels, sidecar } = this.session;
      void this.panel.webview.postMessage({ type: 'session', session: { after, before, labels, sidecar } });
      this.started = true;
      for (const command of this.waiting.splice(0)) void this.panel.webview.postMessage({ type: 'command', command });
    } else if (message.type === 'state') {
      this.state = message.state;
    } else if (message.type === 'view') {
      this.viewQuery = typeof message.query === 'string' ? message.query : '';
    } else if (message.type === 'browser') {
      void this.openInBrowser();
    } else if (message.type === 'open' && message.file) {
      void this.openSource(message.file, message.line, message.col, message.side === 'before');
    }
  }

  /** Opens a location from the model beside the diagram */
  private async openSource(file: string, line = 1, col = 1, older: boolean): Promise<void> {
    // Names in the model are relative to a source tree root. The older side of a
    // comparison is read from a copy of that revision, so line numbers match.
    const roots = older ? [...(this.session.baseRoots ?? []), ...(this.session.roots ?? [])] : this.session.roots ?? [];
    const found = path.isAbsolute(file) ? file : roots.map(r => path.join(r, file)).find(f => fs.existsSync(f));
    if (!found || !fs.existsSync(found)) {
      void vscode.window.showWarningMessage(`Could not find ${file} in the project.`);
      return;
    }
    const position = new vscode.Position(Math.max(0, line - 1), Math.max(0, col - 1));
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(found));
    await vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.Beside, selection: new vscode.Range(position, position), preview: true });
  }
}
