import type { DeploymentSummary, VersionSummary } from '../bin/host.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const root = new URL('./', document.baseURI.replace(/\/v\/\d+\/$/, '/')).href;
const api = (path: string) => new URL(`api/${path}`, root).href;

type Child = Node | string | null | undefined | false;
function h(tag: string, attrs: Record<string, string> = {}, ...children: Child[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) if (c) el.append(c);
  return el;
}

const state = {
  q: '', repo: '', offset: 0, total: 0,
  rows: [] as VersionSummary[],
  picked: [] as VersionSummary[],
  focus: undefined as number | undefined,
  needsToken: false,
};

async function json<T>(url: string, init?: RequestInit): Promise<{ status: number; body: T }> {
  const res = await fetch(url, init);
  return { status: res.status, body: await res.json() as T };
}

function ago(iso: string): string {
  const t = Date.parse(iso);
  if (!t) return '';
  const s = (Date.now() - t) / 1000;
  const units: [number, string][] = [[31536000, 'year'], [2592000, 'month'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
  for (const [n, u] of units) if (s >= n) { const k = Math.floor(s / n); return `${k} ${u}${k > 1 ? 's' : ''} ago`; }
  return 'just now';
}

const viewUrl = (v: VersionSummary, d: DeploymentSummary) => new URL(`v/${v.id}/${encodeURIComponent(d.name)}/`, root).href;

function deploymentLabel(d: DeploymentSummary): string {
  return d.path || d.name.split('.').pop()!;
}

function row(v: VersionSummary): HTMLElement {
  const box = h('input', { type: 'checkbox', title: 'Pick two versions to compare' }) as HTMLInputElement;
  box.checked = state.picked.some(p => p.id === v.id);
  box.onchange = () => pick(v, box.checked);
  const refs = [...v.tags.map(t => h('span', { class: 'chip tag' }, t)), v.branch ? h('span', { class: 'chip' }, v.branch) : null];
  const deps = h('div', { class: 'deps' }, ...v.deployments.map(d =>
    h('a', { href: viewUrl(v, d), title: `${d.name}: ${d.instances} instances, ${d.connections} connections` }, deploymentLabel(d))));
  const tr = h('tr', { 'data-id': String(v.id), class: state.focus === v.id ? 'focus' : '' },
    h('td', {}, box),
    h('td', {}, h('code', { title: v.commit }, v.commit.slice(0, 10)), h('div', { class: 'refs' }, ...refs)),
    h('td', { class: 'repo' }, v.repo),
    h('td', { class: 'msg' }, h('div', {}, v.message), h('div', { class: 'muted' }, v.author)),
    h('td', { title: v.committedAt }, ago(v.committedAt)),
    h('td', {}, deps));
  return tr;
}

function render(): void {
  const body = ($('versions') as HTMLTableElement).tBodies[0];
  body.replaceChildren(...state.rows.map(row));
  $('versions').hidden = !state.rows.length;
  $('more').hidden = state.rows.length >= state.total;
  $('count').textContent = state.total ? `${state.total} version${state.total > 1 ? 's' : ''}${state.q ? ` matching “${state.q}”` : ''}` : '';
  const empty = $('empty');
  empty.hidden = !!state.rows.length;
  empty.replaceChildren(state.q || state.repo
    ? h('p', {}, 'No version matches.')
    : h('div', {}, h('h2', {}, 'No versions yet'), h('p', {}, 'Upload the first one: '), uploadButton()));
}

function uploadButton(): HTMLElement {
  const b = h('button', { class: 'primary' }, 'Upload a version');
  b.onclick = openUpload;
  return b;
}

async function load(append = false): Promise<void> {
  const params = new URLSearchParams({ limit: '50', offset: String(append ? state.rows.length : 0) });
  if (state.q) params.set('q', state.q);
  if (state.repo) params.set('repo', state.repo);
  const { body } = await json<{ total: number; versions: VersionSummary[] }>(api(`versions?${params}`));
  state.total = body.total;
  state.rows = append ? [...state.rows, ...body.versions] : body.versions;
  render();
}

async function loadRepos(): Promise<void> {
  const { body } = await json<{ repos: { repo: string; versions: number }[] }>(api('repos'));
  const select = $('repo') as HTMLSelectElement;
  select.replaceChildren(h('option', { value: '' }, 'All repositories'),
    ...body.repos.map(r => h('option', { value: r.repo }, `${r.repo} (${r.versions})`)));
  select.value = state.repo;
}

function syncUrl(): void {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.repo) params.set('repo', state.repo);
  const qs = params.toString();
  history.replaceState(null, '', `${root}${qs ? `?${qs}` : ''}`);
}

function pick(v: VersionSummary, on: boolean): void {
  state.picked = state.picked.filter(p => p.id !== v.id);
  if (on) state.picked.push(v);
  if (state.picked.length > 2) state.picked = state.picked.slice(-2);
  render();
  renderCompare();
}

function renderCompare(): void {
  const bar = $('compare');
  const [x, y] = state.picked;
  bar.hidden = !x;
  if (!x) return;
  const one = $('compare-dep') as HTMLSelectElement;
  const from = $('compare-base-dep') as HTMLSelectElement, to = $('compare-head-dep') as HTMLSelectElement;
  const go = $('compare-go') as HTMLAnchorElement, md = $('compare-md') as HTMLAnchorElement;
  const cross = $('compare-cross') as HTMLInputElement;
  const show = (...ids: string[]) => {
    for (const id of ['compare-dep', 'compare-base-dep', 'compare-arrow', 'compare-head-dep', 'compare-cross-wrap', 'compare-go', 'compare-md']) $(id).hidden = !ids.includes(id);
  };
  // Two versions, older first; with one picked, both sides are that version
  const [base, head] = !y ? [x, x] : Date.parse(x.committedAt) <= Date.parse(y.committedAt) ? [x, y] : [y, x];
  const common = head.deployments.filter(d => base.deployments.some(b => b.name === d.name));
  // Comparing two different deployments is the exception, asked for with the checkbox.
  // It is offered when there is another deployment to choose on either side.
  const offer = y ? base.deployments.length > 1 || head.deployments.length > 1 || !common.length : x.deployments.length > 1;
  if (!offer) cross.checked = false;
  cross.onchange = renderCompare;
  const link = (path: string) => {
    go.href = new URL(path, root).href;
    md.href = new URL(`${path}summary.md`, root).href;
  };

  if (cross.checked) {
    $('compare-what').replaceChildren(h('code', {}, base.commit.slice(0, 10)), ...(y ? [' → ', h('code', {}, head.commit.slice(0, 10))] : [' : two of its deployments']));
    const fill = (select: HTMLSelectElement, v: VersionSummary, wanted: string | undefined) => {
      const keep = select.dataset.version === String(v.id) ? select.value : undefined;
      select.replaceChildren(...v.deployments.map(d => h('option', { value: d.name }, deploymentLabel(d))));
      select.dataset.version = String(v.id);
      const pick = [keep, wanted].find(n => n && v.deployments.some(d => d.name === n));
      if (pick) select.value = pick;
    };
    fill(from, base, y ? common[0]?.name : base.deployments[0].name);
    fill(to, head, y ? common[0]?.name : head.deployments[1]?.name);
    // Within one version, never start on the same deployment twice
    if (!y && from.value === to.value) to.value = head.deployments.find(d => d.name !== from.value)?.name ?? to.value;
    const update = () => {
      const a = encodeURIComponent(from.value), b = encodeURIComponent(to.value);
      // One deployment in two versions keeps the short address
      link(from.value === to.value ? `c/${base.id}/${head.id}/${b}/` : `c/${base.id}/${a}/${head.id}/${b}/`);
      go.hidden = md.hidden = base.id === head.id && from.value === to.value;
    };
    from.onchange = to.onchange = update;
    show('compare-base-dep', 'compare-arrow', 'compare-head-dep', 'compare-cross-wrap', 'compare-go', 'compare-md');
    update();
    return;
  }
  if (!y) {
    $('compare-what').textContent = `${x.commit.slice(0, 10)} picked. Pick one more version to compare with.`;
    show(...(offer ? ['compare-cross-wrap'] : []));
    return;
  }
  // The usual comparison: one deployment, in the two versions
  $('compare-what').replaceChildren(h('code', {}, base.commit.slice(0, 10)), ' → ', h('code', {}, head.commit.slice(0, 10)));
  if (!common.length) {
    $('compare-what').append('  These two versions share no deployment.');
    show('compare-cross-wrap');
    return;
  }
  const keep = one.value;
  one.replaceChildren(...common.map(d => h('option', { value: d.name }, deploymentLabel(d))));
  if (common.some(d => d.name === keep)) one.value = keep;
  const update = () => link(`c/${base.id}/${head.id}/${encodeURIComponent(one.value)}/`);
  one.onchange = update;
  show('compare-dep', ...(offer ? ['compare-cross-wrap'] : []), 'compare-go', 'compare-md');
  update();
}

function command(): string {
  const origin = root.replace(/\/$/, '');
  const auth = state.needsToken ? ' -H "Authorization: Bearer $FPVIZ_UPLOAD_TOKEN"' : '';
  return `curl --fail -H 'content-type: application/json'${auth} --data-binary @version.json ${origin}/api/versions`;
}

function openUpload(): void {
  $('upload').hidden = false;
  $('cmd').textContent = command();
  $('token-wrap').hidden = !state.needsToken;
  ($('token') as HTMLInputElement).value = localStorage.getItem('fprime-viz:token') ?? '';
}

function report(ok: boolean, title: string, text: string, version?: VersionSummary): void {
  $('results').prepend(h('div', { class: `job ${ok ? 'done' : 'failed'}` },
    h('div', { class: 'job-head' }, h('span', { class: 'dot' }), h('b', {}, title), ` ${text}`,
      version ? h('a', { href: new URL(version.url.slice(1), root).href }, 'Show it') : null)));
}

async function upload(file: File): Promise<void> {
  if (!/\.json$/i.test(file.name)) {
    report(false, 'Refused', `${file.name}: only version files (.json) are taken`);
    return;
  }
  const token = ($('token') as HTMLInputElement).value.trim();
  if (token) localStorage.setItem('fprime-viz:token', token);
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  let answer: { status: number; body: { version?: VersionSummary; alreadyStored?: boolean; error?: string } };
  try {
    answer = await json(api('versions'), { method: 'POST', body: file, headers });
  } catch {
    report(false, 'Refused', `${file.name}: the host did not answer`);
    return;
  }
  const { status, body } = answer;
  const v = body.version;
  if (!v || (status !== 200 && status !== 201)) {
    report(false, 'Refused', `${file.name}: ${body.error ?? `status ${status}`}`);
    return;
  }
  const what = `${v.repo} @ ${v.commit.slice(0, 10)}${v.branch ? ` (${v.branch})` : ''}`;
  report(true, body.alreadyStored ? 'Updated existing' : 'Stored', body.alreadyStored ? `${what}: already stored; branch and tags updated` : what, v);
  state.focus = v.id;
  await Promise.all([loadRepos(), load()]);
}

function bind(): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const q = $('q') as HTMLInputElement;
  q.value = state.q;
  q.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.q = q.value.trim(); syncUrl(); void load(); }, 200);
  };
  const repo = $('repo') as HTMLSelectElement;
  repo.onchange = () => { state.repo = repo.value; syncUrl(); void load(); };
  $('more').onclick = () => void load(true);
  $('upload-open').onclick = openUpload;
  $('upload-close').onclick = () => { $('upload').hidden = true; };
  $('compare-clear').onclick = () => { state.picked = []; ($('compare-cross') as HTMLInputElement).checked = false; render(); renderCompare(); };
  $('copy').onclick = () => {
    void navigator.clipboard?.writeText(command());
    $('copy').textContent = 'Copied';
    setTimeout(() => { $('copy').textContent = 'Copy'; }, 1500);
  };
  const file = $('file') as HTMLInputElement;
  file.onchange = () => { if (file.files?.[0]) void upload(file.files[0]); file.value = ''; };
  const zone = $('dropzone');
  document.addEventListener('dragover', ev => { ev.preventDefault(); if ($('upload').hidden) openUpload(); zone.classList.add('over'); });
  document.addEventListener('dragleave', ev => { if (!ev.relatedTarget) zone.classList.remove('over'); });
  document.addEventListener('drop', ev => {
    ev.preventDefault();
    zone.classList.remove('over');
    const f = ev.dataTransfer?.files[0];
    if (f) void upload(f);
  });
}

async function boot(): Promise<void> {
  const params = new URLSearchParams(location.search);
  state.q = params.get('q') ?? '';
  state.repo = params.get('repo') ?? '';
  const focus = /\/v\/(\d+)\/$/.exec(location.pathname);
  const info = (await json<{ uploadsNeedToken: boolean }>(api('info'))).body;
  state.needsToken = info.uploadsNeedToken;
  if (focus) {
    const { status, body } = await json<{ version: VersionSummary }>(api(`versions/${focus[1]}`));
    if (status === 200) { state.repo = body.version.repo; state.focus = body.version.id; state.picked = [body.version]; }
  }
  bind();
  await Promise.all([loadRepos(), load()]);
  renderCompare();
  if (state.focus) document.querySelector(`tr[data-id="${state.focus}"]`)?.scrollIntoView({ block: 'center' });
}

void boot();
