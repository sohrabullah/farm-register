/* ---------- shared register with separate logins, website version only ---------- */
// Data lives in the owner's own Supabase project. The password is sent only to Supabase and is
// never stored; the phone keeps a session token. Roles are enforced by the database (db/supabase.sql).
const CLOUD = 'farmcloud', CACHE = 'farmcloud:cache';
const ROLES = { owner: 'Owner: everything, including partner logins', manager: 'Manager: records daily work and money', viewer: 'View only: sees everything, changes nothing' };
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
      const [role, account] = await Promise.all([rest('rpc/my_role', { body: {} }), rest('accounts?select=status,name&user_id=eq.' + cloud.userId)]);
      if (!role || account[0]?.status !== 'approved') { localStorage.removeItem(CACHE); location.reload(); return; } // removed or blocked
      const me = { role, name: account[0].name };
      const next = new Map();
      for (let offset = 0; ; offset += 1000) {
        const page = await rest(`records?select=path,data&order=path&limit=1000&offset=${offset}`);
        for (const r of page) next.set(r.path, r.data);
        if (page.length < 1000) break;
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
const VIEW_SHEETS = ['lamb', 'paper', 'entry', 'month'];
const OWNER_SHEETS = ['addPartner', 'shares', 'partner', 'eid', 'invite'];
const maySheet = (name) => (['tour', 'password', 'pay', 'choose', 'send', 'mypayments', 'news'].includes(name) || ACCOUNT_SHEETS.includes(name) ? true : state.role === 'viewer' ? VIEW_SHEETS.includes(name) : state.role === 'manager' ? !OWNER_SHEETS.includes(name) : true);
function trim(root) {
  if (!state.role || state.role === 'owner') return;
  root.querySelectorAll('[data-do="open"]').forEach((b) => { if (!maySheet(b.dataset.sheet)) b.remove(); });
  const gone = state.role === 'viewer' ? '[data-do="reviews"],[data-do="drop"],[data-do="leave"],[data-do="cancelPaper"],[data-do="del"],#restore' : '[data-do="leave"],[data-what="partner"],[data-what="invites"],#restore';
  root.querySelectorAll(gone).forEach((el) => (el.id === 'restore' ? el.closest('.card') : el).remove());
}

function sharedCard() {
  if (!HOSTED) return '<div class="card"><h3>Separate partner logins</h3><small>Logins work on the website version. Save a Full backup here, open the website, sign up, then restore the backup there.</small></div>';
  return needsAccounts() && acc.me ? accountCard() : '';
}

const inviteLink = (code) => `${location.origin}${location.pathname}#join=${btoa(JSON.stringify({ u: cloud.url, k: cloud.key, c: code }))}`;
let invited = null;
if (HOSTED && location.hash.startsWith('#join=')) {
  try { invited = JSON.parse(atob(location.hash.slice(6))); } catch { invited = null; }
  history.replaceState(null, '', location.pathname);
}

DELETES.invites = async () => {
  const n = Number(await rest('rpc/cancel_invites', { body: {} }));
  toast(n ? `${n} invite link${n > 1 ? 's' : ''} cancelled` : 'There were no unused invite links');
  openSheet('logins');
};

Object.assign(SHEETS, {
  invite: { title: () => 'Add partner login', saveLabel: 'Make invite',
    body: () => select('role', 'What this person may do', [['viewer', ROLES.viewer], ['manager', ROLES.manager]], 'viewer') + '<small>The invite works once, for one person, for 7 days.</small>', quiet: true,
    async save() {
      const code = await rest('rpc/make_invite', { body: { for_role: val('role') } });
      return ['invited', code];
    } },
  invited: { title: () => 'Invite link', body: (code) => `<p>Send this link only to that person.</p><textarea id="link" rows="5" readonly>${esc(inviteLink(code))}</textarea>
    <div class="actions"><button type="button" class="primary" data-do="copylink">Copy link</button></div>` },
  logins: { title: () => 'Who can sign in', body: () => '<div id="people-list"><small>Loading…</small></div>',
    async after() {
      try {
        const list = await rest('members?select=user_id,name,role&order=role');
        if (!$('people-list')) return;
        $('people-list').innerHTML = `<div class="actions">${delButton('invites', '', 'Cancel unused invite links')}</div>` + list.map((m) => `<div class="row card"><span><b>${esc(m.name)}</b><br><small>${esc(ROLES[m.role])}</small></span>${m.role === 'owner' ? '' : `<button type="button" class="danger" data-do="unlink" data-id="${esc(m.user_id)}">Remove</button>`}</div>`).join('');
      } catch (err) { if ($('people-list')) $('people-list').textContent = err.message; }
    } },
});

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (!b || !['signout', 'copylink', 'unlink'].includes(b.dataset.do)) return;
  try {
    if (b.dataset.do === 'signout') { forget(); location.reload(); }
    else if (b.dataset.do === 'copylink') {
      $('link').select();
      try { await navigator.clipboard.writeText($('link').value); } catch { document.execCommand('copy'); }
      toast('Link copied');
    } else { if (!sure(b)) return; b.disabled = true; await rest('rpc/remove_member', { body: { who: b.dataset.id } }); openSheet('logins'); }
  } catch (err) { b.disabled = false; toast(err.message); }
});
