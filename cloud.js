/* ---------- shared register with separate logins, website version only ---------- */
// Data lives in the owner's own Supabase project. The password is sent only to Supabase and is
// never stored; the phone keeps a session token. Roles are enforced by the database (db/tenants.sql).
const CLOUD = 'farmcloud', CACHE = 'farmcloud:cache';
const stored = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
let cloud = HOSTED ? stored(CLOUD) : null;
const keep = () => localStorage.setItem(CLOUD, JSON.stringify(cloud));

// Only real Supabase addresses, so a false invite link cannot collect passwords.
const goodProject = (url) => /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)
  || (['localhost', '127.0.0.1'].includes(location.hostname) && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url));

async function call(path, { body, token, prefer, method } = {}) {
  let res;
  try {
    res = await fetch(cloud.url + path, { method: method || (body ? 'POST' : 'GET'), body: body && JSON.stringify(body),
      headers: { apikey: cloud.key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(prefer ? { Prefer: prefer } : {}) } });
  } catch { throw Object.assign(new Error('No internet. Nothing was saved.'), { offline: true }); }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (!res.ok) {
    const said = data?.message || data?.msg || data?.error_description || 'The online database refused this (' + res.status + ').';
    throw Object.assign(new Error(data?.code === '42501' ? 'Your login is not allowed to change this.' : said), { status: res.status });
  }
  return data;
}

function session(reply) {
  Object.assign(cloud, { access: reply.access_token, refresh: reply.refresh_token, userId: reply.user.id, email: reply.user.email,
    expires: Date.now() + (reply.expires_in - 60) * 1000 });
}
let renewing;
async function token() {
  if (Date.now() < cloud.expires) return cloud.access;
  renewing ||= call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: cloud.refresh } })
    .then((reply) => { session(reply); keep(); }).finally(() => { renewing = null; });
  await renewing;
  return cloud.access;
}
const rest = async (path, options = {}) => call('/rest/v1/' + path, { ...options, token: await token() });

function forget() {
  localStorage.removeItem(CLOUD);
  localStorage.removeItem(CACHE);
}

function cloudDb() {
  const subs = [];
  let rows = new Map(Object.entries(stored(CACHE) || {}));
  let loaded = rows.size > 0, writes = 0, busy = false;
  const saveCache = () => { try { localStorage.setItem(CACHE, JSON.stringify(Object.fromEntries(rows))); } catch { /* no room: keep working online */ } };
  const emit = () => subs.forEach((f) => f());

  async function load() {
    if (busy) return;
    busy = true;
    try {
      const before = writes;
      const access = await rest('rpc/my_access', { body: {} });
      // removed, blocked, suspended or moved to another business: start again from the sign-in checks
      if (!access.farm || access.farm !== cloud.info2?.farm || access.role !== cloud.role) { localStorage.removeItem(CACHE); location.reload(); return; }
      const me = { role: access.role, name: access.account.name, info2: access };
      const next = new Map();
      for (let offset = 0; ; offset += 1000) {
        const page = await rest(`records?select=path,data&order=path&limit=1000&offset=${offset}`);
        for (const r of page) next.set(r.path, r.data);
        if (page.length < 1000) break;
      }
      // people without money access get the job list, the Eid date and which animals are on the farm
      if (!access.permissions.includes('finance.view')) {
        const ops = await rest('rpc/farm_ops', { body: {} });
        if (ops) {
          next.set('settings/main', { ...(ops.tasks ? { tasks: ops.tasks } : {}), ...(ops.eidDate ? { eidDate: ops.eidDate } : {}) });
          for (const e of ops.entries) next.set(`books/${e.date.slice(0, 4)}/entries/${e.id}`, { ...e, amount: 0, note: '' });
        }
      }
      if (before !== writes) return; // something was saved meanwhile: the next round brings it
      Object.assign(cloud, me); keep();
      state.role = me.role;
      rows = next; loaded = true; saveCache(); emit();
    } catch (err) {
      if (err.status === 400 || err.status === 401) { forget(); location.reload(); }
      else if (!loaded) fail('Cannot reach the shared register. Check your internet and reload.');
      else if (!state.offlineSaid) { state.offlineSaid = true; toast('No internet: showing the last copy. Saving needs internet.'); }
    } finally { busy = false; }
  }
  load();
  setInterval(() => { if (!document.hidden) load(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });

  const watch = (f) => { subs.push(f); setTimeout(() => { if (loaded) f(); }, 0); };
  const snap = (path) => ({ id: path.split('/').pop(), exists: rows.has(path), data: () => rows.get(path) });
  return {
    collection(path) {
      const depth = path.split('/').length + 1;
      const q = { limit: () => q, orderBy: () => q, onSnapshot(cb) {
        watch(() => cb({ docs: [...rows.keys()].filter((p) => p.startsWith(path + '/') && p.split('/').length === depth).map(snap) }));
      } };
      return q;
    },
    doc: (path) => ({
      onSnapshot(cb) { watch(() => cb(snap(path))); },
      async set(data) {
        const history = /^(books|stock)\//.test(path);
        await rest('records?on_conflict=farm,path', { body: { path, data }, prefer: `resolution=${history ? 'ignore' : 'merge'}-duplicates,return=minimal` });
        writes += 1;
        rows.set(path, data); saveCache(); emit();
      },
      async delete() {
        const gone = await rest('records?path=eq.' + encodeURIComponent(path), { method: 'DELETE', prefer: 'return=representation' });
        if (!gone?.length && rows.has(path)) throw new Error('Not deleted. It may be signed or already used.');
        writes += 1;
        rows.delete(path); saveCache(); emit();
      },
    }),
  };
}

/* what each role may open; the database enforces the same rules */
const SHEET_PERMS = { capital: 'finance.edit', expense: 'finance.edit', buy: 'finance.edit', sale: 'finance.edit', death: 'finance.edit', distribution: 'finance.edit', reinvest: 'finance.edit',
  capital_return: 'finance.edit', entry: 'finance.view', eid: 'finance.edit', addPartner: 'finance.edit', shares: 'finance.edit', partner: 'finance.edit', weight: 'animals.health', health: 'animals.health',
  scholar: 'animals.edit', editAnimal: 'animals.edit', lamb: 'animals.view', plan: 'animals.edit', task: 'operations.edit', tasks: 'tasks.manage', newFeed: 'feed.edit', feedEdit: 'feed.edit',
  feedBuy: 'finance.edit', feedGrow: 'feed.edit', feedUse: 'feed.edit', feedFix: 'feed.edit', move: 'feed.view', newPaper: 'documents.edit', signPaper: 'documents.edit', paper: 'documents.view',
  month: 'finance.view', email: 'finance.view', feedPrices: 'finance.edit' };
// opening is one thing, saving another
const SAVE_PERMS = { entry: 'finance.edit', move: 'feed.edit', paper: 'documents.edit' };
const maySheet = (name) => !SHEET_PERMS[name] || can(SHEET_PERMS[name]);
const maySave = (name) => !SAVE_PERMS[name] || can(SAVE_PERMS[name]);
const DO_PERMS = [['[data-do="reviews"],[data-do="drop"]', 'tasks.manage'], ['[data-do="leave"],[data-what="partner"],[data-do="del"][data-what="animal"]', 'finance.edit'],
  ['[data-do="cancelPaper"],[data-do="del"][data-what="paper"]', 'documents.edit'], ['[data-do="del"][data-what="weight"],[data-do="del"][data-what="health"]', 'animals.health'],
  ['[data-do="del"][data-what="feed"]', 'feed.edit']];
function trim(root) {
  if (!state.role) return;
  root.querySelectorAll('[data-do="open"]').forEach((b) => { if (!maySheet(b.dataset.sheet)) b.remove(); });
  for (const [selector, perm] of DO_PERMS) if (!can(perm)) root.querySelectorAll(selector).forEach((el) => el.remove());
  if (!can('business.manage') || !can('finance.edit')) root.querySelector('#restore')?.closest('.card').remove();
}

function sharedCard() {
  if (!HOSTED) return '<div class="card"><h3>Separate partner logins</h3><small>Logins work on the website version. Save a Full backup here, open the website, sign up, then restore the backup there.</small></div>';
  return needsAccounts() && acc.me ? accountCard() : '';
}

const inviteLink = (code) => `${location.origin}${location.pathname}#join=${btoa(JSON.stringify({ u: cloud.url, k: cloud.key, c: code }))}`;
let invited = null;
// an invitation opened before logging in is remembered through the reload
if (HOSTED) { try { invited = JSON.parse(sessionStorage.getItem('invite')); sessionStorage.removeItem('invite'); } catch { /* none */ } }
if (HOSTED && location.hash.startsWith('#join=')) {
  try { invited = JSON.parse(atob(location.hash.slice(6))); } catch { invited = null; }
  history.replaceState(null, '', location.pathname);
}

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (!b || !['signout', 'copylink'].includes(b.dataset.do)) return;
  try {
    if (b.dataset.do === 'signout') { forget(); sessionStorage.clear(); location.reload(); }
    else {
      $('link').select();
      try { await navigator.clipboard.writeText($('link').value); } catch { document.execCommand('copy'); }
      toast('Copied');
    }
  } catch (err) { toast(err.message); }
});
