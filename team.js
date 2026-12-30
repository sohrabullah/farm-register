/* ---------- farm business: role dashboards, team, farm locations, daily work, staff ---------- */
// The database (db/tenants.sql) checks every action. These screens only show what the role may do.
const ROLE_NAMES = { FARM_ADMIN: 'Farm Admin', FARM_MANAGER: 'Farm Manager', INVESTOR: 'Investor', WORKER: 'Worker', VETERINARIAN: 'Veterinarian',
  PARTNER: 'Partner (view only)', CUSTOM: 'Custom role', PENDING_FARM_ADMIN: 'Waiting for activation' };
const EXTRA_PERMS = [['animals.view', 'See animals'], ['animals.edit', 'Change animals'], ['animals.health', 'Health notes and weights'], ['operations.view', 'See checklist'],
  ['operations.edit', 'Tick checklist'], ['feed.view', 'See feed'], ['feed.edit', 'Record feed'], ['finance.view', 'See money and profit'], ['finance.edit', 'Add money entries'],
  ['documents.view', 'See forms'], ['documents.edit', 'Make forms'], ['tasks.manage', 'Give tasks and see reports'], ['expenses.request', 'Request expenses']];
const REPORT_KINDS = { sick: 'Sick animal', observation: 'Observation', daily: 'Daily work report' };

const access = () => cloud?.info2 || null;
const can = (p) => !needsAccounts() || !access() || access().permissions.includes(p);
const myRole = () => access()?.role || '';

// server lists, kept for half a minute; the screen is drawn again when they arrive
const remote = {};
function pull(name) {
  const r = (remote[name] ||= {});
  if (!r.busy && (!r.at || Date.now() - r.at > 30000)) {
    r.busy = true;
    rpc(name).then((data) => { r.data = data; r.error = ''; }).catch((err) => { r.error = err.message; })
      .finally(() => { r.busy = false; r.at = Date.now(); render(); });
  }
  return r;
}
async function reload(...names) {
  await Promise.all(names.map(async (n) => { remote[n] = { at: Date.now(), data: await rpc(n) }; }));
  render();
}
// changing tab asks the server again, so new members and payments show at once
document.addEventListener('click', (ev) => {
  if (ev.target.closest('nav button')) for (const r of Object.values(remote)) r.at = 0;
}, true);
const waiting = (r) => (r.error ? `<p class="note">${esc(r.error)}</p>` : '<div class="card"><small>Loading…</small></div>');
const card = (body) => `<div class="card">${body}</div>`;
const none = (text) => `<small>${text}</small>`;
const roleName = (id) => ROLE_NAMES[id] || id;
const clock = (stamp) => (stamp ? new Date(stamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
const link = (tab, label) => `<button type="button" data-team="tab" data-id="${tab}">${label}</button>`;
const sheetButton = (sheet, label, id = '', cls = '') => `<button type="button" class="${cls}" data-do="open" data-sheet="${sheet}" data-id="${esc(id)}">${label}</button>`;
const locationName = (id) => (remote.team_data?.data?.locations || []).find((l) => l.id === id)?.name || '';

/* ---------- what a role sees first ---------- */
function subscriptionCard() {
  const a = access(), plan = a.plan || {};
  const left = plan.expires_at ? daysBetween(today(), String(plan.expires_at).slice(0, 10)) : null;
  const chip = a.state === 'expired' ? '<span class="chip bad">Ended</span>' : left !== null && left <= 7 ? `<span class="chip warn">${left} days left</span>` : '<span class="chip good">Active</span>';
  return card(`<div class="row"><b>${esc(a.business?.name || 'My farm')}</b>${chip}</div>
    <small>${esc(plan.name || '')} plan · ${plan.expires_at ? 'until ' + esc(niceDate(String(plan.expires_at).slice(0, 10))) : 'no end date'}</small>`) +
    (a.state === 'expired' ? '<p class="note">The subscription has ended. You can read and save copies of your records. Renew to make changes. Nothing is deleted.</p>' : '') +
    (myRole() === 'FARM_ADMIN' && !a.superAdmin && plan.expires_at && (left <= 14 || a.state === 'expired') ? '<div class="actions"><button type="button" class="primary" data-acc="pay">Renew subscription</button></div>' : '');
}
function newsBox() {
  const n = remote.inbox?.data || [];
  if (!remote.inbox || Date.now() - remote.inbox.at > 30000) {
    remote.inbox = { at: Date.now(), data: n };
    rest('notifications?select=body,created_at,read_at&order=created_at.desc&limit=20').then((data) => { remote.inbox.data = data; if (data.length) render(); }).catch(() => {});
  }
  const fresh = n.filter((x) => !x.read_at);
  return fresh.length ? `<h2>New messages</h2>${fresh.slice(0, 5).map((x) => card(`<small>${esc(when(x.created_at))}</small><br>${esc(x.body)}`)).join('')}
    <div class="actions"><button type="button" data-team="read">Mark as read</button></div>` : '';
}
function adminDashboard(s) {
  const w = pull('work_data'), t = pull('team_data'), inv = pull('investing_data'), staff = pull('staff_data');
  const animals = [...s.animals.values()].filter((a) => a.status === 'farm');
  const count = (kind) => animals.filter((a) => a.species === kind).length;
  const live = activeEntries(ledger());
  const total = (...types) => live.filter((e) => types.includes(e.type)).reduce((sum, e) => sum + e.amount, 0);
  const income = total('sale'), costs = total('purchase', 'expense');
  const done = [...s.animals.values()].filter((a) => a.status !== 'farm').reduce((sum, a) => sum + a.profit, 0) - animalBooks(ledger()).overheads.reduce((sum, o) => sum + o.amount, 0);
  const month = today().slice(0, 7);
  const feedUsed = moves().filter((m) => m.kind === 'used' && m.date.startsWith(month)).length;
  const active = (inv.data?.investments || []).filter((x) => ['awaiting_payment', 'awaiting_verification', 'verified'].includes(x.status));
  const capital = (inv.data?.investments || []).reduce((sum, x) => sum + Number(x.position.capital) - Number(x.position.returned) - Number(x.position.loss), 0);
  const tasksDone = (w.data?.tasks || []).filter((x) => x.status === 'done').length;
  const pending = (w.data?.expenses || []).filter((e) => e.status === 'pending').length;
  const toVerify = active.flatMap((x) => x.contributions).filter((c) => c.status === 'submitted').length;
  const places = t.data?.locations || [];
  const byPlace = places.map((l) => {
    const here = [...s.animals.values()].filter((a) => state.animals[a.id]?.loc === l.id);
    return [esc(l.name), `${here.filter((a) => a.status === 'farm').length} animals · ${money(here.filter((a) => a.status !== 'farm').reduce((sum, a) => sum + a.profit, 0))} profit`];
  });
  return `${subscriptionCard()}${newsBox()}
    ${pending || toVerify ? `<h2>Waiting for you</h2><div class="actions">${pending ? link('team', `${pending} expense request${pending > 1 ? 's' : ''}`) : ''}${toVerify ? link('investors', `${toVerify} investor payment${toVerify > 1 ? 's' : ''}`) : ''}</div>` : ''}
    <h2>Farm</h2>${figures([['Farm locations', places.length], ['Animals on farm', animals.length], ['Sheep · Goats · Cattle', `${count('sheep')} · ${count('goat')} · ${count('cattle')}`],
      ['Today’s tasks done', `${tasksDone} of ${(w.data?.tasks || []).length}`], ['Feed uses this month', feedUsed], ['Feed items low', lowFeeds().length], ['Employees', (staff.data?.employees || []).filter((e) => !e.left_on).length]])}
    <h2>Money</h2>${figures([['Money in hand', money(s.cash)], ['Sales income', money(income)], ['Buying and expenses', money(costs)], [done >= 0 ? 'Profit on finished sales' : 'Loss on finished sales', money(Math.abs(done))]])}
    <h2>Investors</h2>${figures([['Investors', (inv.data?.investors || []).length], ['Investment capital held', money(capital)]])}
    ${byPlace.length ? '<h2>By farm location</h2>' + figures(byPlace) : ''}
    <div class="actions">${link('team', 'Team and tasks')}${link('investors', 'Investors')}${sheetButton('business', 'Business profile')}</div>`;
}
function managerDashboard(s) {
  const w = pull('work_data');
  if (!w.data) return waiting(w);
  const d = w.data;
  return `${subscriptionCard()}${newsBox()}${access().location ? `<p><small>Your farm location: ${esc(locationName(access().location) || pull('team_data').data?.locations.find((l) => l.id === access().location)?.name || '')}</small></p>` : ''}
    ${figures([['Animals on farm', [...s.animals.values()].filter((a) => a.status === 'farm').length], ['Today’s tasks done', `${d.tasks.filter((t) => t.status === 'done').length} of ${d.tasks.length}`],
      ['Task done in 7 days', d.done7], ['Reports not seen', d.reports.filter((r) => !r.seen).length], ['Expenses waiting', d.expenses.filter((e) => e.status === 'pending').length],
      ['Present today', d.attendance.filter((a) => a.day === d.today).length]])}
    <div class="actions">${link('team', 'Team and tasks')}${sheetButton('expenseAsk', 'Request an expense')}</div>
    ${workerPart(d)}`;
}
// attendance, own tasks and reports: for workers, vets, custom roles and managers
function workerPart(d) {
  if (!can('tasks.work')) return '';
  const mine = d.tasks.filter((t) => t.assignee === cloud.userId);
  const att = d.attendance.find((a) => a.user_id === cloud.userId && a.day === d.today);
  const reports = d.reports.filter((r) => myRole() !== 'FARM_MANAGER');
  return `<h2>My attendance</h2>${card(att ? `<div class="row"><span>Arrived ${clock(att.in_at)}${att.out_at ? ' · left ' + clock(att.out_at) : ''}</span>${att.out_at ? '<span class="chip good">Done</span>' : '<button type="button" data-team="leave">I am leaving</button>'}</div>`
      : '<div class="actions"><button type="button" class="primary" data-team="arrive">I have arrived</button></div>')}
    <h2>My tasks</h2>${mine.map((t) => card(`<div class="row"><b>${esc(t.title)}</b><span class="chip ${t.status === 'done' ? 'good' : t.status === 'problem' ? 'bad' : 'warn'}">${t.status || esc(t.slot)}</span></div>
      <small>${t.daily ? 'Every day' : esc(niceDate(t.due))}${t.note ? ' · ' + esc(t.note) : ''}</small>
      <div class="actions">${t.status === 'done' ? `<button type="button" data-team="task" data-id="${t.id}" data-n="">Undo</button>` : `<button type="button" class="primary" data-team="task" data-id="${t.id}" data-n="done">Done</button>${sheetButton('taskProblem', 'Problem', t.id)}`}</div>`)).join('') || none('No tasks given to you.')}
    <h2>Report</h2><div class="actions">${sheetButton('report', 'Sick animal', 'sick', 'primary')}${sheetButton('report', 'Observation', 'observation')}${sheetButton('report', 'Daily report', 'daily')}</div>
    ${reports.length ? `<h2>${myRole() === 'VETERINARIAN' ? 'Sick animal reports' : 'My reports'}</h2>${reports.slice(0, 10).map((r) => reportCard(r, d.animals)).join('')}` : ''}
    <details class="card"><summary>My last days</summary>${d.attendance.filter((a) => a.user_id === cloud.userId).map((a) => `<div class="row"><span>${esc(niceDate(a.day))}</span><span>${clock(a.in_at)} – ${clock(a.out_at) || '…'}</span></div>`).join('') || none('Nothing yet.')}</details>`;
}
function reportCard(r, animals) {
  const animal = animals.find((a) => a.id === r.animal_id);
  return card(`<div class="row"><b>${REPORT_KINDS[r.kind]}${animal ? ' · tag ' + esc(animal.tag) : ''}</b><span class="chip ${r.seen ? 'good' : 'warn'}">${r.seen ? 'Seen' : 'New'}</span></div>
    <small>${esc(r.who || '')} · ${esc(when(r.created_at))}</small><br>${esc(r.body)}
    <div class="actions">${r.has_photo ? sheetButton('photo', 'Photo', r.id) : ''}${!r.seen && (can('tasks.manage') || can('animals.health')) ? `<button type="button" data-team="seen" data-id="${r.id}">Mark as seen</button>` : ''}</div>`);
}
function staffDashboard() {
  const w = pull('work_data');
  if (!w.data) return waiting(w);
  return `${card(`<b>${esc(access().business?.name || '')}</b><br><small>${esc(cloud.name)} · ${esc(roleName(myRole()))}</small>`)}${newsBox()}${workerPart(w.data)}
    ${can('expenses.request') ? `<div class="actions">${sheetButton('expenseAsk', 'Request an expense')}</div>` : ''}`;
}

VIEWS.home = (s) => {
  if (!needsAccounts() || !access()) return '<p class="note">Home works after you log in.</p>';
  if (myRole() === 'FARM_ADMIN') return adminDashboard(s);
  if (myRole() === 'FARM_MANAGER') return managerDashboard(s);
  if (myRole() === 'PARTNER') return `${subscriptionCard()}${newsBox()}${figures([['Money in hand', money(s.cash)], ['Animals on farm', [...s.animals.values()].filter((a) => a.status === 'farm').length]])}`;
  return staffDashboard();
};

/* ---------- team screen ---------- */
VIEWS.team = () => {
  const boss = can('team.manage'), t = pull('team_data'), w = pull('work_data');
  if (!t.data || !w.data) return waiting(t.data ? w : t);
  const { members, invites, locations, seats } = t.data, d = w.data;
  return `${boss ? `<h2>Members</h2><p><small>${seats.used} of ${seats.limit} member places used. Investors do not use a place.</small></p>
      <div class="actions">${sheetButton('memberInvite', 'Invite a member', '', 'primary')}</div>` : '<h2>Workers</h2>'}
    ${members.filter((m) => m.user_id !== access().farm).map((m) => `<button type="button" class="card list-button" ${boss ? `data-do="open" data-sheet="member" data-id="${m.user_id}"` : ''}>
      <span class="row"><b>${esc(m.name)}</b><span class="chip ${m.status === 'active' ? 'good' : 'warn'}">${m.status === 'active' ? esc(roleName(m.role)) : 'Stopped'}</span></span>
      <small>${esc(m.phone || '')}${m.location_id ? ' · ' + esc(locationName(m.location_id)) : ''}</small></button>`).join('') || none('No members yet.')}
    ${invites.length ? '<h2>Invitations waiting</h2>' + invites.map((i) => card(`<div class="row"><b>${esc(i.name)}</b><span class="chip warn">${esc(roleName(i.role))}</span></div>
      <small>Until ${esc(when(i.expires))}${new Date(i.expires) < new Date() ? ' · too old, resend' : ''}</small>
      <div class="actions">${sheetButton('invited', 'Show link', i.code)}<button type="button" data-team="resend" data-id="${i.id}">Resend</button><button type="button" class="danger" data-team="uninvite" data-two="1" data-id="${i.id}">Cancel</button></div>`)).join('') : ''}
    <h2>Tasks</h2><div class="actions">${sheetButton('assign', 'Give a task', '', 'primary')}</div>
    ${d.tasks.map((x) => card(`<div class="row"><span><b>${esc(x.title)}</b><br><small>${esc(x.who || 'Removed member')} · ${x.daily ? 'every day' : esc(niceDate(x.due))} · ${esc(x.slot)}${x.note ? ' · ' + esc(x.note) : ''}</small></span>
      <span class="chip ${x.status === 'done' ? 'good' : x.status === 'problem' ? 'bad' : 'warn'}">${x.status || 'Waiting'}</span></div>
      <div class="actions"><button type="button" class="danger" data-team="untask" data-two="1" data-id="${x.id}">Remove task</button></div>`)).join('') || none('No tasks yet.')}
    <h2>Attendance today</h2>${card(d.attendance.filter((a) => a.day === d.today).map((a) => `<div class="row"><span>${esc(a.who || '')}</span><span>${clock(a.in_at)} – ${clock(a.out_at) || '…'}</span></div>`).join('') || none('Nobody marked yet.'))}
    <h2>Reports</h2>${d.reports.map((r) => reportCard(r, d.animals)).join('') || none('No reports.')}
    <h2>Expense requests</h2>${d.expenses.map((e) => card(`<div class="row"><b>${esc(e.category)} ${money(Number(e.amount))}</b><span class="chip ${e.status === 'approved' ? 'good' : e.status === 'rejected' ? 'bad' : 'warn'}">${esc(e.status)}</span></div>
      <small>${esc(e.who || '')} · ${esc(niceDate(e.spent_on))}${e.note ? ' · ' + esc(e.note) : ''}${e.reason ? ' · ' + esc(e.reason) : ''}</small>
      ${e.status === 'pending' && can('finance.edit') ? `<div class="actions">${sheetButton('expenseDecide', 'Decide', e.id, 'primary')}</div>` : ''}`)).join('') || none('No requests.')}
    ${boss ? `<h2>Farm locations</h2><p><small>${locations.filter((l) => l.active).length} of ${t.data.farmLimit} in your plan.</small></p>
      ${locations.map((l) => `<button type="button" class="card list-button" data-do="open" data-sheet="location" data-id="${l.id}"><b>${esc(l.name)}</b>${l.active ? '' : ' (closed)'}<br><small>${esc(l.city)}</small></button>`).join('')}
      <div class="actions">${sheetButton('location', 'Add farm location')}${sheetButton('business', 'Business profile')}${sheetButton('log', 'Activity log')}</div>` : ''}
    ${can('finance.view') ? staffPart() : ''}`;
};
function staffPart() {
  const r = pull('staff_data');
  if (!r.data) return waiting(r);
  const month = today().slice(0, 7);
  return `<h2>Employees and salaries</h2>${r.data.employees.map((e) => {
    const paid = r.data.payments.filter((p) => p.employee_id === e.id);
    const now = paid.some((p) => p.month === month && !p.cancelled);
    return card(`<div class="row"><b>${esc(e.name)}</b><span class="chip ${e.left_on ? '' : now ? 'good' : 'warn'}">${e.left_on ? 'Left' : now ? 'Paid this month' : 'Not paid yet'}</span></div>
      <small>${esc(e.job)}${e.phone ? ' · ' + esc(e.phone) : ''} · salary ${money(Number(e.salary))}</small>
      ${paid.slice(0, 3).map((p) => `<br><small>${esc(p.month)}: ${money(Number(p.amount))}${p.cancelled ? ' (cancelled)' : ''}</small>`).join('')}
      ${can('finance.edit') ? `<div class="actions">${e.left_on ? '' : sheetButton('salary', 'Pay salary', e.id, 'primary')}${sheetButton('employee', 'Edit', e.id)}</div>` : ''}`);
  }).join('') || none('No employees written yet.')}
    ${can('finance.edit') ? `<div class="actions">${sheetButton('employee', 'Add employee')}</div>` : ''}`;
}

/* ---------- forms ---------- */
const locationSelect = (value) => select('loc', 'Farm location', [['', 'Any / not chosen'], ...(remote.team_data?.data?.locations || []).filter((l) => l.active).map((l) => [l.id, l.name])], value || '');
const permBoxes = (chosen = []) => `<details><summary>Extra permissions (optional)</summary>${EXTRA_PERMS.map(([id, label]) => `<label class="inline"><input type="checkbox" class="perm" value="${id}" ${chosen.includes(id) ? 'checked' : ''}> ${label}</label>`).join('')}</details>`;
const chosenPerms = () => [...document.querySelectorAll('#form input.perm:checked')].map((x) => x.value);
const inviteText = (code) => `${inviteLink(code)}\n\nInvitation code: ${code}`;
const STAFF_ROLES = ['FARM_MANAGER', 'WORKER', 'VETERINARIAN', 'PARTNER', 'CUSTOM'].map((r) => [r, ROLE_NAMES[r]]);
const teamDone = async (...more) => { await reload('team_data', ...more); };

Object.assign(SHEETS, {
  memberInvite: { title: () => 'Invite a member', saveLabel: 'Make invitation', quiet: true,
    body: () => field('pname', 'Full name') + field('mail', 'Email (optional: then only this email can use it)', 'email') + field('mobile', 'Mobile number', 'tel') +
      select('role', 'Role', STAFF_ROLES, 'WORKER') + locationSelect() + field('days', 'Link works for how many days?', 'number', '7', 'min="1" max="30"') + permBoxes(),
    async save() {
      const code = await rpc('make_invite', { p_name: val('pname'), p_email: val('mail'), p_phone: val('mobile'), p_role: val('role'), p_location: val('loc') || null, p_extra: chosenPerms(), p_days: Number(val('days')) || 7 });
      await teamDone();
      return ['invited', code];
    } },
  invited: { title: () => 'Invitation', body: (code) => `<p>Send this only to that person. It works once.</p><textarea id="link" rows="6" readonly>${esc(inviteText(code))}</textarea>
    <div class="actions"><button type="button" class="primary" data-do="copylink">Copy</button><a class="button" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent('Join ' + (access()?.business?.name || 'our farm') + ': ' + inviteLink(code))}">Send on WhatsApp</a></div>` },
  member: { title: (id) => remote.team_data.data.members.find((m) => m.user_id === id)?.name || 'Member',
    body(id) {
      const m = remote.team_data.data.members.find((x) => x.user_id === id);
      if (!m) return '<p>This member was removed.</p>';
      const investor = m.role === 'INVESTOR';
      return `<p><small>${esc(m.phone || '')} · ${esc(m.email || '')}</small></p>` +
        (investor ? '<p class="note">An investor only sees their own investment.</p>' : select('role', 'Role', STAFF_ROLES, m.role) + locationSelect(m.location_id) + permBoxes(m.extra)) +
        select('mstatus', 'Access', [['active', 'Active'], ['inactive', 'Stopped for now']], m.status) +
        `<div class="actions">${sheetButton('activity', 'Activity', id)}<button type="button" class="danger" data-team="remove" data-two="1" data-id="${id}">Remove from business</button></div>`;
    },
    async save(id) {
      const m = remote.team_data.data.members.find((x) => x.user_id === id), investor = m.role === 'INVESTOR';
      await rpc('set_member', { p_user: id, p_role: investor ? 'INVESTOR' : val('role'), p_extra: investor ? [] : chosenPerms(), p_location: investor ? null : val('loc') || null, p_status: val('mstatus') });
      await teamDone();
    } },
  activity: { title: () => 'Member activity', body: () => '<div id="act"><small>Loading…</small></div>',
    async after(id) {
      try {
        const a = await rpc('member_activity', { p_user: id });
        if (!$('act')) return;
        const line = (at, what) => `<div class="row"><small>${esc(when(at))} ${clock(at)}</small><small>${esc(what)}</small></div>`;
        $('act').innerHTML = `<h3>Records saved</h3>${a.records.map((r) => line(r.at, r.path.split('/')[0])).join('') || none('None.')}
          <h3>Actions</h3>${a.changes.map((r) => line(r.at, r.action.replace('.', ' ').replace(/_/g, ' '))).join('') || none('None.')}
          <h3>Attendance</h3>${a.attendance.map((r) => `<div class="row"><small>${esc(niceDate(r.day))}</small><small>${clock(r.in_at)} – ${clock(r.out_at)}</small></div>`).join('') || none('None.')}`;
      } catch (err) { if ($('act')) $('act').textContent = err.message; }
    } },
  log: { title: () => 'Activity log', body: () => '<div id="act"><small>Loading…</small></div>',
    async after(platform) {
      try {
        const rows = await rpc('audit_list', { p_platform: platform === 'platform' });
        if ($('act')) $('act').innerHTML = rows.map((r) => `<div class="card"><small>${esc(when(r.at))} ${clock(r.at)} · ${esc(r.who || 'System')}${r.business ? ' · ' + esc(r.business) : ''}</small><br>${esc(r.action.replace('.', ': ').replace(/_/g, ' '))}${r.status ? ' · ' + esc(r.status) : ''}</div>`).join('') || none('Nothing yet.');
      } catch (err) { if ($('act')) $('act').textContent = err.message; }
    } },
  location: { title: (id) => (id ? 'Farm location' : 'Add farm location'),
    body(id) {
      const l = remote.team_data?.data?.locations.find((x) => x.id === id) || { active: true };
      return field('lname', 'Farm name or place', 'text', l.name || '') + field('city', 'City or village', 'text', l.city || '') + `<label class="inline"><input type="checkbox" id="lon" ${l.active ? 'checked' : ''}> This farm is in use</label>`;
    },
    async save(id) { await rpc('save_location', { p_id: id || null, p_name: val('lname'), p_city: val('city'), p_active: $('lon').checked }); await teamDone(); } },
  business: { title: () => 'Business profile',
    body() {
      const b = access().business;
      return field('bname', 'Business name', 'text', b.name) + field('city', 'City', 'text', b.city) + field('address', 'Address', 'text', b.address) +
        `<label for="payto">Where investors send money (account name and number)</label><textarea id="payto" rows="3" maxlength="300">${esc(b.pay_details)}</textarea>`;
    },
    async save() {
      const b = { p_name: val('bname'), p_city: val('city'), p_address: val('address'), p_pay: val('payto') };
      await rpc('save_business', b);
      Object.assign(access().business, { name: b.p_name, city: b.p_city, address: b.p_address, pay_details: b.p_pay }); keep();
    } },
  assign: { title: () => 'Give a task', saveLabel: 'Give task',
    body: () => select('who', 'To', (remote.team_data?.data?.members || []).filter((m) => m.status === 'active' && m.role !== 'INVESTOR').sort((a, b) => (a.user_id === cloud.userId) - (b.user_id === cloud.userId))
      .map((m) => [m.user_id, m.user_id === cloud.userId ? 'Me' : `${m.name} (${roleName(m.role)})`]), '') +
      field('title', 'Task') + `<div class="actions">${['Feed the animals', 'Give clean water', 'Clean the shed', 'Inspect all animals'].map((t) => `<button type="button" data-team="quick" data-id="${t}">${t}</button>`).join('')}</div>` +
      select('slot', 'When', SLOTS, 'morning') + field('first', 'Date', 'date', today(), `min="${today()}"`) + '<label class="inline"><input type="checkbox" id="daily"> Every day from this date</label>',
    async save() {
      if (!val('who')) throw new Error('Invite a member first.');
      await rpc('assign_task', { p_user: val('who'), p_title: val('title'), p_slot: val('slot'), p_due: val('first'), p_daily: $('daily').checked });
      await reload('work_data');
    } },
  taskProblem: { title: () => 'Problem with task', saveLabel: 'Send', body: () => select('tstatus', 'What happened', [['problem', 'There is a problem'], ['skipped', 'Skipped']], 'problem') + field('note', 'Explain'),
    async save(id) { await rpc('complete_task', { p_id: id, p_day: remote.work_data.data.today, p_status: val('tstatus'), p_note: val('note') }); await reload('work_data'); } },
  report: { title: (kind) => REPORT_KINDS[kind], saveLabel: 'Send report',
    body: (kind) => (kind === 'daily' ? '' : select('ranimal', 'Animal', [['', 'Not about one animal'], ...(remote.work_data?.data?.animals || []).map((a) => [a.id, SPECIES[a.species] + ' tag ' + a.tag])], '')) +
      `<label for="rbody">${kind === 'daily' ? 'What work was done today' : 'What did you see'}</label><textarea id="rbody" rows="4" maxlength="1000"></textarea>
      <label for="shot">Photo (optional)</label><input id="shot" type="file" accept="image/*">`,
    async save(kind) {
      const file = $('shot').files[0];
      await rpc('submit_report', { p_kind: kind, p_animal: kind === 'daily' ? '' : val('ranimal'), p_body: val('rbody'), p_photo: file ? await shrink(file) : '' });
      await reload('work_data');
    } },
  photo: { title: () => 'Photo', body: () => '<div id="pic"><small>Loading…</small></div>',
    async after(id) { showPicture('report_photo', id); } },
  expenseAsk: { title: () => 'Request an expense', saveLabel: 'Send for approval',
    body: () => amountField('Amount in rupees') + select('category', 'What for', [...CATEGORIES, 'Salary'].map((c) => [c, c]), 'Feed') + dateField() + field('note', 'Details'),
    async save() { await rpc('request_expense', { p_amount: num('amount'), p_category: val('category'), p_note: val('note'), p_date: val('date') }); await reload('work_data'); } },
  expenseDecide: { title: () => 'Expense request',
    body(id) {
      const e = remote.work_data.data.expenses.find((x) => x.id === id);
      return `<p><b>${esc(e.category)} ${money(Number(e.amount))}</b><br><small>${esc(e.who || '')} · ${esc(e.note)}</small></p>` +
        select('decision', 'Decision', [['yes', 'Approve and add to the money book'], ['no', 'Refuse']], 'yes') + method() + field('reason', 'Reason (needed to refuse)');
    },
    async save(id) { await rpc('decide_expense', { p_id: id, p_approve: val('decision') === 'yes', p_method: val('method'), p_reason: val('reason') }); await reload('work_data'); } },
  employee: { title: (id) => (id ? 'Employee' : 'Add employee'),
    body(id) {
      const e = remote.staff_data?.data?.employees.find((x) => x.id === id) || {};
      return field('pname', 'Full name', 'text', e.name || '') + field('job', 'Job', 'text', e.job || '') + field('mobile', 'Mobile number', 'tel', e.phone || '') +
        field('salary', 'Monthly salary (rupees)', 'text', e.salary || '', 'inputmode="numeric"') + (id ? `<label class="inline"><input type="checkbox" id="left" ${e.left_on ? 'checked' : ''}> Has left</label>` : '');
    },
    async save(id) {
      if (!(num('salary') >= 0)) throw new Error('Write the salary in whole rupees.');
      await rpc('save_employee', { p_id: id || null, p_name: val('pname'), p_job: val('job'), p_phone: val('mobile'), p_salary: num('salary'), p_left: Boolean($('left')?.checked) });
      await reload('staff_data');
    } },
  salary: { title: () => 'Pay salary', saveLabel: 'Record payment',
    body(id) {
      const e = remote.staff_data.data.employees.find((x) => x.id === id);
      return `<p>${esc(e.name)}</p>` + field('month', 'For month', 'month', today().slice(0, 7)) + amountField('Amount in rupees', e.salary || '') + dateField('Paid on') + method() +
        '<small>This is added to the money book as a Salary expense.</small>';
    },
    async save(id) { await rpc('pay_salary', { p_employee: id, p_month: val('month'), p_amount: num('amount'), p_method: val('method'), p_date: val('date') }); await reload('staff_data'); } },

  support: { title: () => 'Help and support', saveLabel: 'Send question', quiet: true,
    body: () => '<label for="ask">Your question for the platform admin</label><textarea id="ask" rows="3" maxlength="2000"></textarea><div id="act"></div>',
    async after() {
      try {
        const rows = await rpc('my_support');
        if ($('act')) $('act').innerHTML = rows.map((r) => card(`<small>${esc(when(r.at))}</small><br>${esc(r.body)}${r.reply ? `<p class="note">${esc(r.reply)}</p>` : ''}`)).join('');
      } catch (err) { if ($('act')) $('act').textContent = err.message; }
    },
    async save() { await rpc('ask_support', { p_body: val('ask') }); toast('Sent'); return ['support']; } },
  join: { title: () => 'Join with an invitation', saveLabel: 'Join', quiet: true,
    body: () => field('code', 'Invitation code', 'text', invited?.c || '', 'autocomplete="off"') + '<div id="act"></div>',
    async after() {
      if (!val('code')) return;
      const info = await rpc('invite_info', { p_code: val('code') }).catch(() => null);
      if ($('act')) $('act').innerHTML = info ? `<p>You are invited to <b>${esc(info.business)}</b> as <b>${esc(info.role)}</b>.</p>` : '<p class="note">This invitation is used, cancelled or too old.</p>';
    },
    async save() {
      await rpc('join_invite', { p_code: val('code') });
      location.reload();
    } },
});

async function showPicture(fn, id) {
  try {
    const data = await rpc(fn, { p_id: id });
    if ($('pic')) $('pic').innerHTML = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data || '') ? `<img class="proof" alt="Attached picture" src="${data}">` : none('No picture.');
  } catch (err) { if ($('pic')) $('pic').textContent = err.message; }
}

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button[data-team]');
  if (!b || b.disabled || (b.dataset.two && !sure(b))) return;
  const { team: action, id, n } = b.dataset;
  if (action === 'quick') { $('title').value = id; return; }
  if (action === 'tab') { if (state.sheet) closeSheet(); state.tab = id; window.scrollTo(0, 0); return render(); }
  b.disabled = true;
  try {
    if (action === 'task') { await rpc('complete_task', { p_id: id, p_day: remote.work_data.data.today, p_status: n }); await reload('work_data'); }
    else if (action === 'arrive' || action === 'leave') { await rpc('mark_attendance', { p_leaving: action === 'leave' }); await reload('work_data'); }
    else if (action === 'seen') { await rpc('see_report', { p_id: id }); await reload('work_data'); }
    else if (action === 'untask') { await rpc('cancel_task', { p_id: id }); await reload('work_data'); }
    else if (action === 'uninvite') { await rpc('cancel_invite', { p_id: id }); await reload('team_data'); }
    else if (action === 'resend') { const code = await rpc('resend_invite', { p_id: id }); await reload('team_data'); openSheet('invited', code); }
    else if (action === 'remove') { await rpc('remove_member', { who: id }); closeSheet(); await reload('team_data'); toast('Removed'); }
    else if (action === 'read') { await rpc('mark_read'); remote.inbox = null; render(); }
  } catch (err) { b.disabled = false; toast(err.message); }
});
