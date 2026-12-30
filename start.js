/* ---------- saving on this phone, used only by the hosted website ---------- */
function localDb() {
  const prefix = 'lambfarm:', subs = [];
  try { localStorage.setItem(prefix + 'test', '1'); localStorage.removeItem(prefix + 'test'); } catch { return null; }
  const read = (path) => { const t = localStorage.getItem(prefix + path); return t ? JSON.parse(t) : undefined; };
  const snap = (path) => { const d = read(path); return { id: path.split('/').pop(), exists: d !== undefined, data: () => d }; };
  const emit = () => subs.forEach((f) => f());
  window.addEventListener('storage', emit);
  const watch = (f) => { subs.push(f); setTimeout(f, 0); };
  const collection = (path) => {
    const q = { limit: () => q, orderBy: () => q, onSnapshot(cb) {
      const depth = path.split('/').length + 1;
      watch(() => cb({ docs: Object.keys(localStorage).filter((k) => k.startsWith(prefix + path + '/'))
        .map((k) => k.slice(prefix.length)).filter((p) => p.split('/').length === depth).map(snap) }));
    } };
    return q;
  };
  return { collection, doc: (path) => ({
    async set(d) { try { localStorage.setItem(prefix + path, JSON.stringify(d)); } catch { throw new Error('This phone has no space left to save.'); } emit(); },
    async delete() { localStorage.removeItem(prefix + path); emit(); },
    onSnapshot(cb) { watch(() => cb(snap(path))); },
  }) };
}
const browserDownloads = { async save({ filename, data }) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
} };

/* ---------- restoring a backup ---------- */
document.addEventListener('change', async (ev) => {
  if (ev.target.id !== 'restore' || !ev.target.files[0]) return;
  const input = ev.target;
  try {
    if (ledger().length || Object.keys(state.animals).length) throw new Error('This register already has records. A backup can only fill an empty one.');
    let data;
    try { data = JSON.parse(await input.files[0].text()); } catch { throw new Error('This file cannot be read.'); }
    const problem = checkBackup(data);
    if (problem) throw new Error(problem);
    toast('Restoring. Keep this page open.');
    input.disabled = true;
    await write('settings/main', data.settings || {});
    for (const a of Object.values(data.animals)) await write('animals/' + a.id, a);
    for (const [date, day] of Object.entries(data.days || {})) await write('days/' + date, day);
    for (const p of Object.values(data.papers || {})) await write('papers/' + p.id, p);
    for (const f of Object.values(data.feeds || {})) await write('feeds/' + f.id, f);
    // money first and in the order it was entered, so the online database can check each step
    for (const e of [...data.ledger].sort((a, b) => (a.at || 0) - (b.at || 0))) await write(entryPath(e), e);
    for (const m of [...(data.moves || [])].sort((a, b) => (a.at || 0) - (b.at || 0))) await write(`stock/${m.date.slice(0, 4)}/moves/${m.id}`, m);
    toast('Backup restored');
  } catch (err) { input.disabled = false; input.value = ''; toast(err.code || err.message === 'timeout' ? 'Restore did not finish. Check your internet.' : err.message); }
});

/* ---------- keep a half-typed form when the page is updated ---------- */
const formFields = () => [...document.querySelectorAll('#form input, #form select, #form textarea')];
window.claude?.hot?.snapshot(() => ({ tab: state.tab, sheet: state.sheet,
  values: state.sheet ? formFields().map((f) => [f.id, f.type === 'checkbox' ? f.checked : f.value]) : [] }));
let kept = null;
function restore() {
  if (!kept) return;
  const { tab, sheet, values } = kept;
  kept = null;
  if (VIEWS[tab]) { state.tab = tab; render(); }
  if (!sheet || !SHEETS[sheet.name]) return;
  openSheet(sheet.name, sheet.arg);
  state.sheet.id = sheet.id; // same id, so pressing Save again cannot make a second entry
  for (const [id, v] of values) { const f = $(id); if (f) f[f.type === 'checkbox' ? 'checked' : 'value'] = v; }
}

/* ---------- start ---------- */
function fail(text) { if (!state.ready) $('view').innerHTML = `<p class="note">${esc(text)}</p>`; }

async function start() {
  const slow = setTimeout(() => fail('Still loading. Check your internet connection.'), 10000);
  const use = async (name) => (window.claude?.use ? window.claude.use(name) : null);
  if (!HOSTED) {
    use('downloads').then((d) => { state.downloads = d; render(); }).catch(() => {});
    use('mcp').then((m) => { state.mcp = m; render(); }).catch(() => {});
  }
  if (!(await gate())) { clearTimeout(slow); return; }
  if (cloud?.refresh) state.role = cloud.role;
  state.db = HOSTED ? (needsAccounts() ? cloudDb() : localDb()) : await use('db').catch(() => null);
  if (HOSTED) state.downloads = browserDownloads;
  if (!state.db) { clearTimeout(slow); return fail(HOSTED ? 'This browser cannot save records. Turn off private browsing and reload.' : 'This page cannot reach its saved records here. Open it from your Claude account, signed in. Nothing can be entered until then.'); }

  const waiting = new Set();
  const listen = (key, ref, apply) => {
    waiting.add(key);
    ref.onSnapshot((snap) => {
      apply(snap); waiting.delete(key);
      if (!state.ready && !waiting.size) { state.ready = true; clearTimeout(slow); render(); restore(); if (needsAccounts()) askToPay(); return; }
      render();
    }, () => { if (state.ready) toast('Lost connection to your records.'); else fail('Could not read your records. Reload the page to try again.'); });
  };
  const rows = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  listen('settings', state.db.doc('settings/main'), (snap) => { state.saved = snap.exists ? snap.data() : {}; });
  listen('animals', state.db.collection('animals').limit(1000), (snap) => { state.animals = Object.fromEntries(rows(snap).map((a) => [a.id, a])); });
  for (let year = 2026; year <= Number(today().slice(0, 4)); year++) {
    listen('books' + year, state.db.collection(`books/${year}/entries`).limit(1000), (snap) => { state.ledger[year] = rows(snap); });
  }
  listen('papers', state.db.collection('papers').limit(500), (snap) => { state.papers = Object.fromEntries(rows(snap).map((p) => [p.id, p])); });
  listen('feeds', state.db.collection('feeds').limit(200), (snap) => { state.feeds = Object.fromEntries(rows(snap).map((f) => [f.id, f])); });
  for (let year = 2026; year <= Number(today().slice(0, 4)); year++) {
    listen('stock' + year, state.db.collection(`stock/${year}/moves`).limit(1000), (snap) => { state.moves[year] = rows(snap); });
  }
  listen('days', state.db.collection('days').orderBy('date', 'desc').limit(400), (snap) => { state.days = Object.fromEntries(rows(snap).map((d) => [d.date, d])); });
}
const boot = (data) => { kept = data?.tab ? data : null; start(); };
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
if (HOSTED && 'serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
