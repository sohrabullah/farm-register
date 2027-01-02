const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n < 0 ? '−' : '') + 'Rs ' + Math.abs(Math.round(n)).toLocaleString('en-US');
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const niceDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const SLOTS = [['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']];
const DEFAULT_TASKS = [
  ['morning', 'Count all animals'], ['morning', 'Give clean water'], ['morning', 'Give feed'],
  ['morning', 'Look for sick or limping animals'], ['morning', 'Clean the shed'],
  ['afternoon', 'Check water and shade'], ['evening', 'Give feed'],
  ['evening', 'Count animals again'], ['evening', 'Close and lock the shed'],
].map(([slot, title], i) => ({ id: 'd' + i, slot, title, from: '', until: '' }));
const METHODS = { cash: 'Cash', bank: 'Bank', easypaisa: 'Easypaisa', jazzcash: 'JazzCash' };
const TYPES = { capital: 'Money received', purchase: 'Animal bought', expense: 'Expense', sale: 'Animal sold', death: 'Animal died', distribution: 'Profit paid', capital_return: 'Capital returned', reinvest: 'Profit kept as capital', reversal: 'Reversal' };
const CATEGORIES = ['Feed', 'Vet and medicine', 'Transport', 'Shed and tools', 'Other'];

const state = { db: null, ready: false, ledger: {}, animals: {}, days: {}, papers: {}, feeds: {}, moves: {}, saved: {}, tab: 'today', todayView: 'list', day: today(), sheet: null };
const settings = () => normalizeSettings(state.saved);
const tasks = () => state.saved.tasks || DEFAULT_TASKS;
const ledger = () => Object.values(state.ledger).flat();
const books = () => summary(ledger(), settings());
const tagOf = (id) => state.animals[id]?.tag || '?';
const speciesOf = (a) => a?.species || 'sheep';
const kindAndTag = (a) => SPECIES[speciesOf(a)] + ' tag ' + a.tag;
const groupName = (k) => ({ sheep: 'Sheep only', goat: 'Goats only', cattle: 'Cattle only' })[k];
const groupOptions = () => [['', 'All animals (shared)'], ['group:sheep', 'Sheep only'], ['group:goat', 'Goats only'], ['group:cattle', 'Cattle only']];
const partnerName = (id) => settings().partners.find((p) => p.id === id)?.name || id;

let toastTimer;
function toast(text) {
  $('toast').textContent = text; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5000);
}

/* ---------- saving ---------- */
const queues = {};
const NOT_ALLOWED = 'Your role cannot change this.';
const mayWrite = (path) => {
  if (!state.role) return true;
  const area = path.startsWith('animals/') ? 'animals' : path.startsWith('days/') ? 'operations' : /^(feeds|stock)\//.test(path) ? 'feed' : path.startsWith('papers/') ? 'documents' : 'finance';
  return can(area + '.edit') || (area === 'animals' && can('animals.health'));
};
function write(path, data) {
  if (!mayWrite(path)) return Promise.reject(new Error(NOT_ALLOWED));
  const copy = JSON.parse(JSON.stringify(data)); // drops empty values the database refuses
  const job = (queues[path] || Promise.resolve()).catch(() => {}).then(() => Promise.race([
    state.db.doc(path).set(copy),
    new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 15000)),
  ]));
  queues[path] = job;
  return job;
}
const entryPath = (e) => `books/${e.date.slice(0, 4)}/entries/${e.id}`;
async function removeRecord(path) {
  if (!mayWrite(path)) throw new Error(NOT_ALLOWED);
  await (queues[path] || Promise.resolve()).catch(() => {}); // a save still on its way finishes first
  await state.db.doc(path).delete();
}
// deleting takes two separate taps, so one slip of the finger cannot do it
function sure(b) {
  if (b.dataset.sure) return Date.now() - Number(b.dataset.sure) > 400;
  const text = b.textContent;
  b.dataset.sure = Date.now(); b.textContent = 'Tap again to confirm';
  setTimeout(() => { delete b.dataset.sure; b.textContent = text; }, 6000);
  return false;
}
const delButton = (what, id, label, n = '') => `<button type="button" class="danger" data-do="del" data-what="${what}" data-id="${esc(id)}" data-n="${esc(n)}">${label}</button>`;
// an animal entered by mistake has only its purchase, nothing after it
const onlyBought = (id) => {
  const own = activeEntries(ledger()).filter((e) => e.animalId === id);
  return own.length === 1 && own[0].type === 'purchase' ? own[0] : null;
};
const DELETES = {
  async animal(id) {
    const buy = onlyBought(id);
    if (!buy) throw new Error('This animal has other entries. Cancel them on the Money tab first.');
    await addEntry({ id: uid(), type: 'reversal', reverses: buy.id, amount: 0, date: today(), note: 'Added by mistake: tag ' + tagOf(id) });
    closeSheet(); toast('Animal removed. Its price is back in money in hand.');
  },
  async weight(id, date) {
    const a = state.animals[id];
    await saveAnimal({ ...a, weights: (a.weights || []).filter((w) => w.date !== date) });
    openSheet('lamb', id);
  },
  // the note is marked deleted and no longer shown; its place is kept so follow-up jobs stay matched
  async health(id, n) {
    const a = state.animals[id];
    await saveAnimal({ ...a, health: (a.health || []).map((h, i) => (String(i) === n ? { ...h, deleted: today() } : h)) });
    openSheet('lamb', id);
  },
};
async function addEntry(entry) {
  const e = { at: Date.now(), ...entry };
  const problem = checkEntry(e, ledger(), settings(), today());
  if (problem) throw new Error(problem);
  if (e.type === 'reversal' && !stockHolds(moves(), [...ledger(), e])) throw new Error('This feed has already been used. Reverse the later use first.');
  await write(entryPath(e), e);
  const year = e.date.slice(0, 4);
  state.ledger[year] = [...(state.ledger[year] || []).filter((x) => x.id !== e.id), e];
}
async function saveSettings(patch) {
  // a manager may change the job list, but never partners, shares or the Eid date
  if (state.role && !can('finance.edit')) {
    if (Object.keys(patch).join() !== 'tasks') throw new Error(NOT_ALLOWED);
    await rest('rpc/save_tasks', { body: { p_tasks: patch.tasks } });
    state.saved = { ...state.saved, tasks: patch.tasks };
    return;
  }
  // a change to the jobs list alone leaves the partner settings exactly as stored
  const next = Object.keys(patch).join() === 'tasks' && state.saved.partners ? { ...state.saved, ...patch }
    : { ...settings(), tasks: state.saved.tasks, history: state.saved.history,
      farmAt: state.saved.farmAt, feedPrices: state.saved.feedPrices, medPrices: state.saved.medPrices, ...patch };
  await write('settings/main', next);
  state.saved = JSON.parse(JSON.stringify(next));
}
async function saveAnimal(a) {
  await write('animals/' + a.id, a);
  state.animals[a.id] = a;
}

/* ---------- screens ---------- */
function render() {
  if (!state.ready) return;
  const s = books();
  const farm = [...s.animals.values()].filter((a) => a.status === 'farm');
  $('f-cash').textContent = money(s.cash);
  $('f-lambs').textContent = farm.length;
  const left = daysBetween(today(), settings().eidDate);
  $('f-eid').textContent = left >= 0 ? left : 'Passed';
  tabsForRole();
  for (const b of $('tabs').children) b.setAttribute('aria-current', b.dataset.tab === state.tab ? 'page' : 'false');
  $('view').innerHTML = (HOSTED && needsAccounts() ? banner() : '') + VIEWS[state.tab](s);
  trim($('view'));
}

// only the tabs this role may use; without accounts the app keeps its simple tabs
const TAB_PERMS = { today: 'operations.view', lambs: 'animals.view', money: 'finance.view', feed: 'feed.view', partners: 'finance.view', forms: 'documents.view' };
function tabsForRole() {
  const roles = Boolean(state.role);
  const allowed = { home: roles, team: roles && (can('team.manage') || can('tasks.manage')), more: true,
    ...Object.fromEntries(Object.entries(TAB_PERMS).map(([tab, perm]) => [tab, !roles || can(perm)])) };
  for (const b of $('tabs').children) b.hidden = !allowed[b.dataset.tab] || (roles && ['partners', 'forms'].includes(b.dataset.tab));
  document.body.classList.toggle('no-money', roles && !can('finance.view'));
  const extra = { investors: roles && state.role === 'FARM_ADMIN', myinvest: roles && Boolean(access()?.investor), medicines: true, feeding: true, bazar: true };
  if (!(allowed[state.tab] || extra[state.tab])) state.tab = roles ? 'home' : 'today';
}
function dayTasks(date) {
  const record = state.days[date]?.items || {};
  const list = planJobs().filter((t) => isDue(t, date))
    .map((t) => ({ ...t, ...record[t.id], id: t.id }));
  for (const [id, item] of Object.entries(record)) if (!list.some((t) => t.id === id)) list.push({ id, ...item });
  return list;
}

const VIEWS = {
  today() {
    const seg = `<div class="seg">${[['list', 'Checklist'], ['plan', 'Plan']].map(([k, t]) => `<button data-do="todayView" data-id="${k}" aria-pressed="${state.todayView === k}">${t}</button>`).join('')}</div>`;
    if (state.todayView === 'plan') return seg + planView();
    const date = state.day, now = today(), list = dayTasks(date);
    const done = list.filter((t) => t.status === 'done').length;
    const first = Object.keys(state.days).sort()[0];
    const yesterday = addDays(now, -1);
    const missed = first && first <= yesterday ? dayTasks(yesterday).filter((t) => !t.status).length : 0;
    let html = seg + `<h2>${date === now ? 'Today’s farm checklist' : 'Checklist'}</h2>
      <div class="row"><button data-do="day" data-n="-1" aria-label="Previous day">‹</button>
      <div style="text-align:center"><b>${esc(niceDate(date))}</b><br><small>${done} of ${list.length} done</small></div>
      <button data-do="day" data-n="1" aria-label="Next day" ${date >= now ? 'disabled' : ''}>›</button></div>`;
    if (date === now && missed) html += `<p class="note">${missed} job${missed > 1 ? 's were' : ' was'} not done yesterday. Tap ‹ to see.</p>`;
    if (date === now) html += todayNotes();
    for (const [slot, label] of SLOTS) {
      const rows = list.filter((t) => t.slot === slot);
      if (!rows.length) continue;
      html += `<h2>${label}</h2>` + rows.map((t) => {
        const chip = t.status === 'skipped' ? '<span class="chip">Skipped</span>'
          : t.status === 'attention' ? '<span class="chip bad">Needs attention</span>'
          : !t.status && date < now ? '<span class="chip warn">Not done</span>' : '';
        return `<div class="task ${t.status === 'done' ? 'done' : ''}">
          <button class="tick" data-do="tick" data-id="${esc(t.id)}" aria-pressed="${t.status === 'done'}">
            <span class="box">${t.status === 'done' ? '✓' : ''}</span>
            <span><span class="title">${esc(t.title)}</span> ${chip}${t.note ? `<br><small>${esc(t.note)}</small>` : ''}</span></button>
          <button class="more" data-do="open" data-sheet="task" data-id="${esc(date + '|' + t.id)}" aria-label="Note or skip">⋯</button></div>`;
      }).join('');
    }
    return html;
  },
  lambs(s) {
    const all = [...s.animals.values()].sort((a, b) => (a.status === 'farm' ? 0 : 1) - (b.status === 'farm' ? 0 : 1) || tagOf(a.id).localeCompare(tagOf(b.id), 'en', { numeric: true }));
    const kinds = Object.keys(SPECIES).filter((k) => all.some((a) => a.species === k));
    const pick = kinds.length > 1 && kinds.includes(state.kind) ? state.kind : '';
    const list = pick ? all.filter((a) => a.species === pick) : all;
    let html = `<div class="actions"><button class="primary" data-do="open" data-sheet="buy">Add a bought animal</button></div>`;
    if (!all.length) return html + `<div class="card">No animals yet. First record the money received on the Money tab, then add each sheep, goat or calf here.</div>`;
    if (kinds.length > 1) html += `<div class="seg">${['', ...kinds].map((k) => `<button data-do="kind" data-id="${k}" aria-pressed="${pick === k}">${k ? SPECIES[k] : 'All'} ${all.filter((a) => a.status === 'farm' && (!k || a.species === k)).length}</button>`).join('')}</div><br>`;
    return html + list.map((a) => {
      const info = state.animals[a.id] || {};
      const chip = a.status === 'sold' ? '<span class="chip">Sold</span>' : a.status === 'dead' ? '<span class="chip bad">Died</span>' : eidChip(info);
      return `<button class="card list-button" data-do="open" data-sheet="lamb" data-id="${esc(a.id)}">
        <span class="row"><b>${esc(SPECIES[a.species])} tag ${esc(info.tag)}</b>${chip}</span>
        <span class="row"><small>${esc(info.breed || 'Breed not written')} · ${esc(info.gender || '')}</small>
        <small class="num">${!can('finance.view') ? '' : a.status === 'farm' ? 'Cost ' + money(a.cost) : a.status === 'sold' ? (a.profit >= 0 ? 'Profit ' : 'Loss ') + money(Math.abs(a.profit)) : 'Loss ' + money(a.cost)}</small></span></button>`;
    }).join('');
  },
  money(s) {
    const all = ledger().sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
    const undone = new Set(all.filter((e) => e.type === 'reversal').map((e) => e.reverses));
    return `<div class="actions"><button class="primary" data-do="open" data-sheet="capital">Money received</button>
      <button class="primary" data-do="open" data-sheet="expense">Add expense</button></div>
      <div class="card">${Object.entries(METHODS).map(([k, v]) => `<div class="row"><span class="muted">${v}</span><span class="num">${money(s.byMethod[k] || 0)}</span></div>`).join('')}</div>
      <h2>All entries</h2>${cancelledToggle(undone.size)}` + (Object.values(state.ledger).some((y) => y.length >= 1000) ? '<p class="note">This year has reached the limit of this version, so totals may be incomplete. Ask for an upgrade before adding more.</p>' : '') + (all.length ? all.filter((e) => state.showCancelled || (e.type !== 'reversal' && !undone.has(e.id))).map((e) => {
        const what = e.type === 'expense' ? (e.category || 'Expense') : TYPES[e.type];
        const who = e.animalId ? 'Tag ' + tagOf(e.animalId) : e.partnerId ? partnerName(e.partnerId) : e.group ? groupName(e.group) : '';
        const sign = ['capital', 'sale'].includes(e.type) ? '+' : OUTFLOWS.includes(e.type) ? '−' : '';
        const off = undone.has(e.id);
        return `<button class="card list-button" data-do="open" data-sheet="entry" data-id="${esc(e.id)}">
          <span class="row ${off ? 'struck' : ''}"><b>${esc(what)}</b><span class="num">${e.amount ? sign + money(e.amount) : ''}</span></span>
          <small>${esc(niceDate(e.date))}${who ? ' · ' + esc(who) : ''}${e.note ? ' · ' + esc(e.note) : ''}${off ? ' · reversed' : ''}</small></button>`;
      }).join('') : '<div class="card">No entries yet. Start with “Money received”.</div>');
  },
  more() {
    const go = (tab, label) => `<button type="button" data-team="tab" data-id="${tab}">${label}</button>`;
    const menu = !state.role ? '' : [state.role === 'FARM_ADMIN' ? go('investors', 'Investors') : '', access()?.investor ? go('myinvest', 'My investments') : '',
      can('finance.view') ? go('partners', 'Partners') : '', can('documents.view') ? go('forms', 'Forms') : ''].join('');
    return `<div class="actions">${go('medicines', 'Medicines')}${go('feeding', 'Feeding planner')}${go('bazar', 'Bazar and prices')}</div>
      ${menu ? `<div class="actions">${menu}</div>` : ''}<div class="actions"><button data-do="open" data-sheet="eid">Eid date</button>
      <button data-do="open" data-sheet="tasks">Change the daily checklist</button></div>
      ${state.downloads && can('finance.view') ? '<h2>Save copies</h2><div class="actions"><button data-do="statement">Account statement (PDF)</button><button data-do="csv">Money list (CSV)</button><button data-do="backup">Full backup</button></div>' : ''}
      ${can('finance.view') && sendButtons('statement') ? '<h2>Send the account statement</h2><div class="actions">' + sendButtons('statement') + '</div>' : ''}
      ${state.mcp ? '<div class="actions"><button type="button" data-do="drive" data-id="backup">Save backup to Google Drive</button></div>' : ''}
      <div class="card"><label for="restore" style="margin-top:0">Restore from a backup file</label><input id="restore" type="file" accept=".json,application/json"><small>Works only while the register has no money entries or animals.</small></div>
      ${HOSTED && !state.role ? '<p class="note">Records are saved only in this browser on this phone. Save a full backup often.</p>' : ''}
      ${sharedCard()}
      `;
  },
};

const cancelledToggle = (n) => (n ? `<div class="actions"><button data-do="cancelled">${state.showCancelled ? 'Hide' : 'Show'} cancelled (${n})</button></div>` : '');

function eidChip(info) {
  if (info.scholar) return info.scholar.ok ? '<span class="chip good">Scholar: fit for Qurbani</span>' : '<span class="chip bad">Scholar: not fit</span>';
  const r = eidAge(info.born, settings().eidDate, speciesOf(info));
  if (r.level === 'too-young') return '<span class="chip bad">Too young for Eid</span>';
  if (r.level === 'unknown') return '<span class="chip">Age not known</span>';
  return '<span class="chip warn">Eid: scholar to check</span>';
}

/* ---------- forms ---------- */
const field = (id, label, type = 'text', value = '', extra = '') => `<label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(value)}" ${extra}>`;
const amountField = (label, value = '') => field('amount', label, 'text', value, 'inputmode="numeric" autocomplete="off"');
const dateField = (label = 'Date', value = today()) => field('date', label, 'date', value, `max="${today()}" min="2026-01-01"`);
const select = (id, label, options, value) => `<label for="${id}">${label}</label><select id="${id}">${options.map(([v, t]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const method = () => select('method', 'Paid by', Object.entries(METHODS), 'cash');
const val = (id) => $(id)?.value.trim() ?? '';
const num = (id) => { const t = val(id).replace(/[,\s]/g, ''); return /^\d+$/.test(t) ? Number(t) : NaN; };

// Each form: title, body(arg) and optional save(arg, ids). Returning false keeps the sheet open.
// 'group:goat' is a shared cost for goats only, '' for all animals, anything else one animal
const target = (choice, days) => (choice && !choice.startsWith('group:') ? { animalId: choice }
  : { days: Number(days || 1), ...(choice ? { group: choice.slice(6) } : {}) });
const SHEETS = {
  capital: { title: 'Money received', body: () => select('partner', 'From', settings().partners.filter((p) => !p.left).map((p) => [p.id, p.name]), '') + amountField('Amount in rupees') + dateField() + method() + field('note', 'Note (optional)'),
    save: (_, id) => addEntry({ id, type: 'capital', partnerId: val('partner'), amount: num('amount'), date: val('date'), method: val('method'), note: val('note') }) },
  expense: { title: 'Add expense', body: (lamb) => select('category', 'What for', CATEGORIES.map((c) => [c, c]), 'Feed') + '<small>To also count feed stock, use “Feed bought” on the Feed tab.</small>' + amountField('Amount in rupees') + dateField() +
      select('animal', 'For which animals', [...groupOptions(), ...[...books().animals.values()].map((a) => [a.id, SPECIES[a.species] + ' tag ' + tagOf(a.id)])], lamb || '') +
      field('days', 'Shared cost lasts how many days?', 'number', '1', 'min="1" max="366"') + '<small>For one month of feed, write 30.</small>' + method() + field('note', 'Note (optional)'),
    save: (_, id) => addEntry({ id, type: 'expense', category: val('category'), amount: num('amount'), date: val('date'), ...target(val('animal'), val('days')), method: val('method'), note: val('note') }) },
  buy: { title: 'Add a bought animal',
    body: () => { const l = state.last || {}; return select('species', 'Animal', Object.entries(SPECIES), l.species || 'sheep') + '<small>A calf is added as Cattle.</small>' + field('tag', 'Ear tag number') + field('born', 'Born on (guess if not known)', 'date', '', `max="${today()}"`) +
      '<label class="inline"><input id="guess" type="checkbox" checked> This birth date is a guess</label>' +
      select('gender', 'Male or female', [['Male', 'Male'], ['Female', 'Female']], 'Male') + field('breed', 'Breed', 'text', l.breed || '') +
      (state.role ? locationSelect(l.loc) : '') + amountField('Price in rupees', l.amount || '') + dateField('Bought on', l.date || today()) + method() + field('seller', 'Bought from', 'text', l.seller || '') + field('kg', 'Weight in kg (optional)', 'text', '', 'inputmode="decimal"'); },
    async save(_, id) {
      const tag = val('tag');
      if (!tag) throw new Error('Write the ear tag number.');
      const species = val('species');
      if ([...books().animals.keys()].some((k) => k !== id && tagOf(k).toLowerCase() === tag.toLowerCase())) throw new Error('Another animal already has this tag.');
      if (!val('born')) throw new Error('Enter the birth date, or your best guess. It decides the Eid age check.');
      if (val('born') > val('date')) throw new Error('Birth date is after the buying date.');
      const kg = val('kg') ? Number(val('kg')) : null;
      if (kg !== null && !(kg > 0 && kg < MAX_KG[species])) throw new Error('Check the weight.');
      const entry = { id: 'buy-' + id, type: 'purchase', animalId: id, species, amount: num('amount'), date: val('date'), method: val('method'), note: val('seller'), at: Date.now() };
      const problem = checkEntry(entry, ledger(), settings(), today());
      if (problem) throw new Error(problem);
      await saveAnimal({ id, species, tag, ...(val('loc') ? { loc: val('loc') } : {}), born: val('born'), guess: $('guess').checked, gender: val('gender'), breed: val('breed'), seller: val('seller'), weights: kg ? [{ date: val('date'), kg }] : [], health: [] });
      await addEntry(entry);
      state.last = { species, loc: val('loc'), breed: val('breed'), amount: val('amount'), date: val('date'), seller: val('seller') };
    } },
  lamb: { title: (id) => SPECIES[speciesOf(state.animals[id])] + ' tag ' + tagOf(id), body(id) {
      const a = books().animals.get(id), info = state.animals[id];
      if (!a || !info) return '<p>This animal is no longer on the register.</p>';
      const kind = speciesOf(info), age = eidAge(info.born, settings().eidDate, kind);
      const advice = { 'too-young': { sheep: 'Under 6 months on Eid day, so not for Qurbani this year.', goat: 'Under 1 year on Eid day. A goat must be a full year old.', cattle: 'Under 2 years on Eid day. Cattle must be two full years old.' }[kind],
        'six-months': 'Between 6 and 12 months on Eid day. Allowed for sheep only if it looks a full year old.',
        'full-year': kind === 'cattle' ? 'Two years or more on Eid day. Age is met. Up to 7 people can share one.' : 'A year or more on Eid day. Age is met.', unknown: 'Birth date is missing.' }[age.level];
      const w = [...(info.weights || [])].sort((x, y) => x.date.localeCompare(y.date));
      const change = w.length > 1 && w.at(-1).date > w[0].date ? `${(w.at(-1).kg - w[0].kg).toFixed(1)} kg change in ${daysBetween(w[0].date, w.at(-1).date)} days` : '';
      return `<p>${eidChip(info)}</p><p><small>${advice}${age.months === null ? '' : ` About ${age.months} months old on Eid.`}${info.guess ? ' Birth date is a guess.' : ''} A scholar must also check health and defects.</small></p>
        <dl ${can('finance.view') ? '' : 'class="no-money-rows"'}><dt>Born</dt><dd>${esc(info.born ? niceDate(info.born) : '?')}</dd><dt>Price</dt><dd>${money(a.price)}</dd><dt>Own expenses</dt><dd>${money(a.own)}</dd>
        <dt>Share of shared costs</dt><dd>${money(a.shared)}</dd><dt><b>Total cost</b></dt><dd><b>${money(a.cost)}</b></dd>
        ${a.status === 'sold' ? `<dt>Sold for</dt><dd>${money(a.sale)}</dd><dt><b>${a.profit >= 0 ? 'Profit' : 'Loss'}</b></dt><dd><b>${money(Math.abs(a.profit))}</b></dd>` : ''}</dl>
        ${a.status === 'farm' ? `<div class="actions"><button class="primary" data-do="open" data-sheet="sale" data-id="${esc(id)}">Sell</button><button data-do="open" data-sheet="expense" data-id="${esc(id)}">Add expense</button></div>` : ''}
        <div class="actions"><button data-do="open" data-sheet="editAnimal" data-id="${esc(id)}">Edit details</button></div>
        ${planSection(id, info)}
        <h2>Weight</h2>${w.map((x) => `<div class="row"><span>${esc(niceDate(x.date))} · <b>${esc(x.kg)} kg</b></span>${delButton('weight', id, 'Delete', x.date)}</div>`).join('') || '<small>Not weighed yet.</small>'}<div><small>${esc(change)}</small></div>
        <h2>Health and vet notes</h2>${(info.health || []).map((h, i) => (h.deleted ? '' : `<div class="card"><small>${esc(niceDate(h.date))} · ${esc(h.kind)}</small><br>${esc(h.text)}${h.follow ? `<br><small>Follow-up ${esc(niceDate(h.follow))}</small>` : ''}<div class="actions">${delButton('health', id, 'Delete note', i)}</div></div>`)).join('') || '<small>No notes.</small>'}
        <div class="actions"><button data-do="open" data-sheet="weight" data-id="${esc(id)}">Add weight</button><button data-do="open" data-sheet="health" data-id="${esc(id)}">Add health note</button>
        <button data-do="open" data-sheet="scholar" data-id="${esc(id)}">Record scholar’s check</button>
        ${a.status === 'farm' ? `<button class="danger" data-do="open" data-sheet="death" data-id="${esc(id)}">Animal died</button>` : ''}</div>
        ${onlyBought(id) ? `<h2>Added by mistake?</h2><div class="actions">${delButton('animal', id, 'Remove this animal')}</div><small>Its purchase is cancelled and the price goes back to money in hand.</small>` : ''}`;
    } },
  editAnimal: { title: (id) => 'Edit tag ' + tagOf(id), quiet: false,
    body(id) {
      const a = state.animals[id] || {};
      return field('tag', 'Ear tag number', 'text', a.tag) + field('born', 'Born on', 'date', a.born, `max="${today()}"`) +
        `<label class="inline"><input id="guess" type="checkbox" ${a.guess ? 'checked' : ''}> This birth date is a guess</label>` +
        select('gender', 'Male or female', [['Male', 'Male'], ['Female', 'Female']], a.gender) + field('breed', 'Breed', 'text', a.breed) + field('seller', 'Bought from', 'text', a.seller) + (state.role ? locationSelect(a.loc) : '');
    },
    async save(id) {
      const tag = val('tag'), bought = books().animals.get(id)?.bought || today();
      if (!tag) throw new Error('Write the ear tag number.');
      if ([...books().animals.keys()].some((k) => k !== id && tagOf(k).toLowerCase() === tag.toLowerCase())) throw new Error('Another animal already has this tag.');
      if (!val('born')) throw new Error('Enter the birth date, or your best guess.');
      if (val('born') > bought) throw new Error('Birth date is after the buying date.');
      await saveAnimal({ ...state.animals[id], ...($('loc') ? { loc: val('loc') } : {}), tag, born: val('born'), guess: $('guess').checked, gender: val('gender'), breed: val('breed'), seller: val('seller') });
      return ['lamb', id];
    } },
  sale: { title: (id) => 'Sell tag ' + tagOf(id), body: (id) => `<p><small>Cost so far ${money(books().animals.get(id)?.cost || 0)}.</small></p>` + amountField('Sale price in rupees') + dateField() + method() + field('note', 'Buyer name'),
    save: (animalId, id) => addEntry({ id, type: 'sale', animalId, amount: num('amount'), date: val('date'), method: val('method'), note: val('note') }) },
  death: { title: (id) => 'Record death of tag ' + tagOf(id), body: () => '<p><small>Its full cost will count as a loss.</small></p>' + dateField() + field('note', 'What happened'),
    save: (animalId, id) => addEntry({ id, type: 'death', animalId, amount: 0, date: val('date'), note: val('note') }) },
  weight: { title: (id) => 'Weight of tag ' + tagOf(id), body: () => field('kg', 'Weight in kg', 'text', '', 'inputmode="decimal"') + dateField(),
    async save(animalId) {
      const kg = Number(val('kg'));
      if (!(kg > 0 && kg < MAX_KG[speciesOf(state.animals[animalId])]) || !val('date') || val('date') > today()) throw new Error('Enter a weight and a date that is not in the future.');
      const a = state.animals[animalId];
      await saveAnimal({ ...a, weights: [...(a.weights || []).filter((w) => w.date !== val('date')), { date: val('date'), kg }] });
    } },
  health: { title: (id) => 'Health note for tag ' + tagOf(id), body: () => select('kind', 'Type', ['Vet visit', 'Vaccination', 'Deworming', 'Sickness', 'Note'].map((k) => [k, k]), 'Note') + dateField() + '<label for="text">What the vet said or what you saw</label><textarea id="text" rows="3"></textarea>' + field('follow', 'Follow-up date the vet gave (optional)', 'date'),
    async save(animalId) {
      if (!val('text') || !val('date')) throw new Error('Write the note and date.');
      if (val('follow') && val('follow') < val('date')) throw new Error('The follow-up date is before the note date.');
      const a = state.animals[animalId];
      await saveAnimal({ ...a, health: [...(a.health || []), { date: val('date'), kind: val('kind'), text: val('text'), follow: val('follow') }] });
    } },
  scholar: { title: (id) => 'Scholar’s check, tag ' + tagOf(id), body: () => select('ok', 'Scholar’s answer', [['', 'Not checked'], ['yes', 'Fit for Qurbani'], ['no', 'Not fit']], '') + field('who', 'Scholar’s name') + dateField('Checked on'),
    async save(animalId) {
      const ok = val('ok');
      if (ok && (!val('who') || !val('date'))) throw new Error('Write the scholar’s name and date.');
      await saveAnimal({ ...state.animals[animalId], scholar: ok ? { ok: ok === 'yes', who: val('who'), date: val('date') } : null });
    } },
  distribution: payout('distribution', 'Pay profit to '),
  reinvest: payout('reinvest', 'Keep profit as capital: '),
  capital_return: payout('capital_return', 'Return capital to '),
  entry: { title: () => 'Entry', body(id) {
      const e = ledger().find((x) => x.id === id);
      if (!e) return '';
      const can = activeEntries(ledger()).some((x) => x.id === id);
      return `<p><b>${esc(TYPES[e.type])}</b> · ${esc(niceDate(e.date))} · ${money(e.amount || 0)}</p><p><small>${esc(e.note)}</small></p>` +
        (can ? '<p class="note">Money entries are never erased. If this one is wrong, cancel it and enter it again. Cancelled entries are hidden from the list.</p>' + field('why', 'Why is it wrong?') : '');
    }, saveLabel: 'Cancel this entry',
    canSave: (id) => activeEntries(ledger()).some((x) => x.id === id),
    save: (target, id) => addEntry({ id, type: 'reversal', reverses: target, amount: 0, date: today(), note: val('why') }) },
  task: { title: (arg) => jobOn(arg).title || 'Job',
    body(arg) { const t = jobOn(arg); return `<p><small>${esc(niceDate(arg.split('|')[0]))}</small></p>` + select('status', 'Status', [['', 'Not done yet'], ['done', 'Done'], ['skipped', 'Skipped'], ['attention', 'Needs attention']], t.status || '') + field('note', 'Note', 'text', t.note || ''); },
    save: (arg) => mark(arg.split('|')[1], val('status'), val('note'), arg.split('|')[0]) },
  tasks: { title: () => 'Jobs', saveLabel: 'Add job',
    body: () => field('title', 'New job') + select('every', 'How often', Object.entries(EVERY), 'day') + field('first', 'First date (sets the weekday or day of month)', 'date', today(), `min="${today()}"`) + select('slot', 'When in the day', SLOTS, 'morning') +
      '<h2>Current jobs</h2>' + tasks().filter((t) => !t.until).map((t) => `<div class="row card"><span>${esc(t.title)}<br><small>${esc(EVERY[t.every || 'day'])}, ${esc(t.slot)}${t.date ? ', from ' + esc(niceDate(t.date)) : ''}</small></span><button data-do="drop" data-id="${esc(t.id)}">Remove</button></div>`).join(''),
    async save(_, id) {
      const every = val('every');
      if (!val('title')) throw new Error('Write the job.');
      if (every !== 'day' && !(val('first') >= today())) throw new Error('Choose a first date from today onward.');
      await saveSettings({ tasks: [...tasks().filter((t) => t.id !== id), { id, slot: val('slot'), title: val('title'), from: today(), until: '', every, date: every === 'day' ? '' : val('first') }] });
    } },
};
const jobOn = (arg) => dayTasks(arg.split('|')[0]).find((t) => t.id === arg.split('|')[1]) || {};

function payout(type, title) {
  return { title: (id) => title + partnerName(id),
    body(id) {
      const p = books().partners.find((x) => x.id === id);
      const max = type === 'capital_return' ? p.capitalNow : p.due;
      return `<p><small>Most allowed now: ${money(Math.max(max, 0))}.</small></p>` + amountField('Amount in rupees') + dateField() + (type === 'reinvest' ? '' : method()) + field('note', 'Note (optional)');
    },
    save: (partnerId, id) => addEntry({ id, type, partnerId, amount: num('amount'), date: val('date'), method: val('method') || 'cash', note: val('note') }) };
}

async function mark(id, status, note, date = state.day) {
  const t = dayTasks(date).find((x) => x.id === id);
  if (!t) return;
  const items = { ...(state.days[date]?.items || {}), [id]: { title: t.title, slot: t.slot, status, note: note ?? t.note ?? '', at: Date.now() } };
  const before = state.days[date];
  state.days[date] = { date, items };
  render();
  try { await write('days/' + date, state.days[date]); }
  catch (err) { state.days[date] = before; if (!before) delete state.days[date]; render(); throw new Error(err.message === 'timeout' || err.code || err.offline ? 'Not saved. Check your internet and try again.' : err.message); }
}

function openSheet(name, arg) {
  const def = SHEETS[name];
  state.sheet = { name, arg, id: uid() };
  const kept = state.sheet;
  const title = typeof def.title === 'function' ? def.title(arg) : def.title;
  const canSave = def.save && maySheet(name) && maySave(name) && (!def.canSave || def.canSave(arg));
  $('sheet').innerHTML = `<div class="row"><h2 style="margin:0">${esc(title)}</h2><button data-do="close">Close</button></div>
    <form id="form" novalidate>${def.body(arg)}<p id="error" role="alert"></p>
    ${canSave ? `<div class="actions"><button type="submit" class="primary" id="save">${def.saveLabel || 'Save'}</button></div>` : ''}</form>`;
  // only the Save button may submit, so the Enter key never presses another button
  $('sheet').querySelectorAll('button:not(#save)').forEach((b) => { b.type = 'button'; });
  $('veil').hidden = false;
  $('sheet').scrollTop = 0;
  trim($('sheet'));
  def.after?.(arg, kept);
}
function closeSheet() { state.sheet = null; $('sheet').innerHTML = ''; $('veil').hidden = true; render(); }

/* ---------- events ---------- */
document.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const { name, arg, id } = state.sheet;
  const button = $('save');
  if (!button || button.disabled) return;
  if (!checkForm(name)) return; // marks the boxes; nothing typed is lost
  button.disabled = true; $('error').textContent = '';
  try {
    const then = await SHEETS[name].save(arg, id);
    closeSheet(); if (!SHEETS[name].quiet) toast('Saved');
    if (then) openSheet(...then);
  } catch (err) {
    button.disabled = false;
    const unsure = err.message === 'timeout' || err.code;
    $('error').textContent = unsure ? 'Could not confirm the save. Check your internet, then press Save again.' : err.message;
    if (!unsure && !err.offline) pointAt(err.message);
  }
});

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (ev.target === $('veil')) return closeSheet();
  if (!b) return;
  if (b.dataset.tab) { state.tab = b.dataset.tab; state.day = today(); window.scrollTo(0, 0); return render(); }
  const { do: action, id } = b.dataset;
  if (!action) return;
  if (action === 'close') return closeSheet();
  if (!state.ready) return;
  try {
    if (action === 'open') openSheet(b.dataset.sheet, id);
    else if (action === 'kind') { state.kind = id; render(); }
    else if (action === 'del') { if (!sure(b)) return; b.disabled = true; await DELETES[b.dataset.what](id, b.dataset.n); }
    else if (action === 'cancelled') { state.showCancelled = !state.showCancelled; render(); }
    else if (action === 'day') { state.day = addDays(state.day, Number(b.dataset.n)); render(); }
    else if (action === 'tick') await mark(id, dayTasks(state.day).find((t) => t.id === id)?.status === 'done' ? '' : 'done');
    else if (action === 'drop') {
      b.disabled = true;
      await saveSettings({ tasks: tasks().map((t) => (t.id === id ? { ...t, until: today() } : t)) });
      openSheet('tasks');
    } else if (action === 'todayView') {
      state.todayView = id; state.day = today(); render();
    } else if (action === 'reviews') {
      b.disabled = true;
      const extra = REVIEWS.map(([every, rid, title]) => ({ id: rid, slot: 'evening', title, from: today(), until: '', every, date: today() }));
      await saveSettings({ tasks: [...tasks().filter((t) => !extra.some((x) => x.id === t.id)), ...extra] });
      render(); toast('Reviews added');
    } else if (action === 'monthPdf') {
      await state.downloads.save({ filename: `farm-month-${id}.pdf`, data: pdfBlob(monthBlocks(id), 'Month summary ' + id) });
    } else if (action === 'statement') {
      await state.downloads.save({ filename: `farm-statement-${today()}.pdf`, data: pdfBlob(statement(), 'Account statement') });
    } else if (action === 'leave') {
      const next = leavePartner(id, ledger(), settings(), today());
      await saveSettings({ partners: next.partners, terms: next.terms });
      closeSheet(); toast('Partner marked as left');
    } else if (action === 'pdf') {
      const paper = state.papers[id];
      await state.downloads.save({ filename: `${paper.type}-v${paper.version}-${paper.made}.pdf`, data: pdfBlob(paper.blocks, paperFooter(paper)) });
    } else if (action === 'cancelPaper') {
      b.disabled = true;
      await savePaper({ ...state.papers[id], status: 'cancelled' });
      openSheet('paper', id);
    } else if (action === 'csv') {
      const q = (v) => { let t = String(v ?? ''); if (/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
      const rows = [['id', 'date', 'type', 'amount', 'method', 'animal', 'partner', 'category', 'note', 'reverses']]
        .concat(ledger().sort((a, c) => a.date.localeCompare(c.date)).map((e) => [e.id, e.date, e.type, e.amount, e.method, e.animalId ? tagOf(e.animalId) : e.group ? groupName(e.group) : '', e.partnerId ? partnerName(e.partnerId) : '', e.category, e.note, e.reverses]));
      await state.downloads.save({ filename: `farm-money-${today()}.csv`, data: rows.map((r) => r.map(q).join(',')).join('\n') });
    } else if (action === 'backup') {
      await state.downloads.save({ filename: `farm-backup-${today()}.json`, data: backupText() });
    }
  } catch (err) { toast(err.code ? 'Not done. Please try again.' : err.message); if (b.isConnected) b.disabled = false; }
});


/* ---------- partners ---------- */
const signedAgreement = () => Object.values(state.papers).filter((p) => p.type === 'partnership' && p.status === 'signed')
  .sort((a, b) => a.version - b.version).pop();
const shareText = (term) => Object.entries(term.shares).map(([id, v]) => `${partnerName(id)} ${v}%`).join(', ');

function agreementNote() {
  const paper = signedAgreement();
  if (!paper) return '<p class="note">These are proposed terms. There is no signed agreement in the app yet. Make one on the Forms tab.</p>';
  return termsMatch(paper, latestTerms(settings()))
    ? `<p class="card"><span class="chip good">Terms match signed agreement version ${esc(paper.version)}</span></p>`
    : `<p class="note">The terms in the app differ from signed agreement version ${esc(paper.version)}. Make a new version on the Forms tab and have everyone sign it.</p>`;
}

VIEWS.partners = (s) => {
  const cfg = settings();
  const card = (p) => `<div class="card"><div class="row"><h3>${esc(p.name)}</h3><span class="chip">${p.left ? 'Left ' + esc(niceDate(p.left)) : esc(p.share) + '% profit'}</span></div>
    <small>${esc(KINDS[p.kind])}</small>
    <dl><dt>Money put in</dt><dd>${money(p.capital)}</dd><dt>Profit share earned</dt><dd>${money(p.profit)}</dd>
    <dt>Profit taken</dt><dd>${money(p.paid)}</dd><dt>Profit kept as capital</dt><dd>${money(p.reinvested)}</dd>
    <dt>Loss carried</dt><dd>${money(p.loss)}</dd><dt>Capital returned</dt><dd>${money(p.returned)}</dd>
    <dt>Capital now</dt><dd>${money(p.capitalNow)}</dd>
    <dt><b>${p.due < 0 ? 'Taken too much' : 'Profit due now'}</b></dt><dd><b>${money(Math.abs(p.due))}</b></dd></dl>
    ${p.left ? (partnerUnused(p.id) ? `<div class="actions">${delButton('partner', p.id, 'Delete')}</div>` : '') : `<div class="actions">
      <button data-do="open" data-sheet="distribution" data-id="${esc(p.id)}">Pay profit</button>
      <button data-do="open" data-sheet="reinvest" data-id="${esc(p.id)}">Keep as capital</button>
      <button data-do="open" data-sheet="capital_return" data-id="${esc(p.id)}">Return capital</button>
      <button data-do="open" data-sheet="partner" data-id="${esc(p.id)}">Details</button></div>`}</div>`;
  return `${agreementNote()}
    <div class="card"><div class="row"><b>${s.realized < 0 ? 'Loss so far' : 'Profit so far'}</b><b class="num">${money(Math.abs(s.realized))}</b></div>
    <small>Counts sold and dead animals only. ${money(s.stockCost)} is still tied up in animals on the farm.${s.reserve ? ` Reserve held: ${money(s.reserve)}.` : ''}</small></div>
    <div class="actions"><button class="primary" data-do="open" data-sheet="addPartner">Add partner</button>
    <button data-do="open" data-sheet="shares">Change shares and rules</button></div>
    ${[...s.partners].sort((a, b) => (a.left ? 1 : 0) - (b.left ? 1 : 0)).map(card).join('')}
    <h2>Terms history</h2>${cfg.terms.map((t) => `<div class="card"><b>${t.from ? 'Animals bought from ' + esc(niceDate(t.from)) : 'From the start'}</b><br>
      <small>${esc(shareText(t))}. Money loss: ${t.lossRule === 'capital' ? 'by money put in' : 'like profit'}. Reserve ${esc(t.reserve || 0)}%.</small></div>`).join('')}`;
};

// added by mistake: no money ever recorded and no share in any terms still in use
const partnerUnused = (id) => !ledger().some((e) => e.partnerId === id) && settings().terms.every((t) => !t.shares[id])
  && settings().partners.filter((p) => p.id !== id && !p.left).length > 0;
DELETES.partner = async (id) => {
  if (!partnerUnused(id)) throw new Error('This partner has a share or money entries, so the record is kept.');
  const cfg = settings();
  const partners = cfg.partners.filter((p) => p.id !== id);
  const terms = cfg.terms.map((t) => { const shares = { ...t.shares }; delete shares[id]; return { ...t, shares }; });
  const problem = checkSettings({ ...cfg, partners, terms });
  if (problem) throw new Error(problem);
  await saveSettings({ partners, terms });
  closeSheet(); toast('Partner deleted');
};

const nextStart = () => {
  const last = lastDealDate(ledger());
  const after = last ? addDays(last, 1) : today();
  return after > today() ? after : today();
};

const personFields = (p = {}) => field('pname', 'Full name', 'text', p.name || '') + field('pfather', 'Father’s name (optional)', 'text', p.fatherName || '') +
  field('paddress', 'Address (optional)', 'text', p.address || '') + field('pphone', 'Phone (optional)', 'tel', p.phone || '') +
  field('pemail', 'Email (optional)', 'email', p.email || '') +
  select('pkind', 'What this partner does', Object.entries(KINDS), p.kind || 'money');
const readPerson = () => ({ name: val('pname'), fatherName: val('pfather'), address: val('paddress'), phone: val('pphone'), email: val('pemail'), kind: val('pkind') });

function termFields(newRow) {
  const cfg = settings(), now = latestTerms(cfg), last = lastDealDate(ledger());
  const rows = cfg.partners.filter((p) => !p.left).map((p) => field('share_' + p.id, esc(p.name) + ' share %', 'text', now.shares[p.id] || 0, 'inputmode="decimal" data-share'));
  if (newRow) rows.push(field('share_new', 'New partner share %', 'text', '0', 'inputmode="decimal" data-share'));
  return `<h2>Profit shares</h2>${rows.join('')}<p><b id="total" aria-live="polite"></b></p>
    ${select('loss', 'If there is a money loss', [['capital', 'Partners who gave money carry it'], ['shares', 'Split like the profit']], now.lossRule)}
    <small>Many scholars hold that money loss must follow the money put in. Ask yours before choosing the second.</small>
    ${field('reserve', 'Reserve kept from profit %', 'text', now.reserve || 0, 'inputmode="decimal"')}
    ${last ? field('from', 'New terms apply to animals bought from', 'date', nextStart(), `min="${addDays(last, 1)}"`) + '<small>Animals already bought keep their old shares.</small>' : ''}`;
}

function showTotal() {
  const inputs = [...document.querySelectorAll('[data-share]')];
  if (!inputs.length) return;
  const total = Math.round(inputs.reduce((s, i) => s + (Number(i.value) || 0), 0) * 100) / 100;
  $('total').textContent = `Total ${total}%` + (total === 100 ? '' : ' (must be 100%)');
}
document.addEventListener('input', (e) => { if (e.target.matches('[data-share]')) showTotal(); });

async function saveTerms(partners, newId) {
  const cfg = settings(), now = latestTerms(cfg);
  const num = (id) => (val(id) === '' ? 0 : Number(val(id)));
  const shares = {};
  for (const p of partners) if (!p.left) shares[p.id] = num(p.id === newId ? 'share_new' : 'share_' + p.id);
  const term = { from: val('from') || today(), shares, lossRule: val('loss'), reserve: num('reserve') };
  const same = termsMatch({ terms: now }, term) && Object.keys(shares).join() === Object.keys(now.shares).join();
  const next = { partners, terms: cfg.terms, eidDate: cfg.eidDate };
  // check the numbers first, then work out which animals they apply to
  const problem = checkSettings({ ...next, terms: [{ ...term, from: '' }] });
  if (problem) throw new Error(problem);
  if (!same) next.terms = applyTerms(cfg, ledger(), term);
  await saveSettings({ ...next, history: [...(state.saved.history || []), { at: Date.now(), partners, terms: next.terms }] });
}

Object.assign(SHEETS, {
  addPartner: { title: () => 'Add partner', saveLabel: 'Add partner', body: () => personFields() + termFields(true), after: showTotal,
    async save(_, id) {
      const partner = { id, ...readPerson(), joined: today() };
      await saveTerms([...settings().partners.filter((p) => p.id !== id), partner], id);
    } },
  shares: { title: () => 'Shares and rules', body: () => termFields(false), after: showTotal,
    save: () => saveTerms(settings().partners) },
  partner: { title: (id) => partnerName(id),
    body: (id) => personFields(settings().partners.find((p) => p.id === id)) +
      `<div class="actions"><button type="button" class="danger" data-do="leave" data-id="${esc(id)}">Mark as left</button>${partnerUnused(id) ? delButton('partner', id, 'Delete partner') : ''}</div><small>“Mark as left” needs 0% share and all money settled, and keeps the record. “Delete” appears only for a partner added by mistake: 0% share and no money entries.</small>`,
    async save(id) {
      const partners = settings().partners.map((p) => (p.id === id ? { ...p, ...readPerson() } : p));
      const problem = checkSettings({ ...settings(), partners });
      if (problem) throw new Error(problem);
      await saveSettings({ partners });
    } },
  eid: { title: () => 'Eid-ul-Adha date', body: () => field('eidDay', 'Expected date', 'date', settings().eidDate) + '<small>Change it when the moon is sighted.</small>',
    async save() {
      const problem = checkSettings({ ...settings(), eidDate: val('eidDay') });
      if (problem) throw new Error(problem);
      await saveSettings({ eidDate: val('eidDay') });
    } },
});

/* ---------- agreements and forms ---------- */
const WITNESSES = [['witness1', 'Witness 1 name'], ['witness2', 'Witness 2 name']];
const COMMON = [['place', 'Place'], ['business', 'Business name']];
const DEAL = [['ourName', 'Who signs for the business'], ['name', 'Name of the other person'], ['father', 'Their father’s name'], ['address', 'Their address'], ['phone', 'Their phone'],
  ['advance', 'Advance paid'], ['balance', 'Balance left'], ['due', 'Balance to be paid by'], ['delivery', 'Delivery date'], ['deliveryPlace', 'Delivery place'], ['defects', 'Known sickness or defects'], ['cancel', 'If cancelled, the advance is']];
const FIELDS = {
  partnership: [...COMMON, ['start', 'Business starts on'], ['until', 'Runs until'], ['premises', 'Who provides land, water and fodder'], ['capital', 'Planned capital'], ['payWhen', 'When is profit shared'],
    ['salary', 'Salary of the working partner'], ['reimburse', 'Is own money spent for the business repaid'], ['limit', 'Most one partner may spend alone'], ['report', 'Report a death or theft within'],
    ['notice', 'Notice before leaving'], ['mediator', 'Who settles disputes'], ['court', 'Courts of which place'], ...WITNESSES],
  purchase: [...COMMON, ...DEAL, ...WITNESSES],
  sale: [...COMMON, ...DEAL, ...WITNESSES],
  receipt: [...COMMON, ['ourName', 'Received by'], ...WITNESSES],
  exit: [...COMMON, ['leaveDate', 'Leaving date'], ['unsold', 'What happens with unsold animals'], ['due', 'Money to be paid by'], ...WITNESSES],
};
const paperList = () => Object.values(state.papers).sort((a, b) => b.at - a.at);
const paperFooter = (p) => `${PAPERS[p.type]}, version ${p.version}${p.status === 'signed' ? ', marked signed ' + p.signedOn : p.status === 'cancelled' ? ', CANCELLED' : ''}`;
const statusChip = (p) => (p.status === 'signed' ? '<span class="chip good">Signed</span>' : p.status === 'cancelled' ? '<span class="chip">Cancelled</span>' : '<span class="chip warn">Draft</span>');
const pdfBlob = (blocks, footer) => new Blob([makePdf(blocks, footer)], { type: 'application/pdf' });
async function savePaper(p) { await write('papers/' + p.id, p); state.papers[p.id] = p; }

function statement() {
  const s = books(), b = [];
  const add = (t, text) => b.push({ t, text });
  add('title', 'Account statement');
  add('p', `Date ${niceDate(today())}. Money in hand ${money(s.cash)}. ${s.realized < 0 ? 'Loss' : 'Profit'} from sold and dead animals ${money(Math.abs(s.realized))}. Cost of animals on the farm ${money(s.stockCost)}.`);
  add('h', 'Partners');
  for (const p of s.partners) add('li', `${p.name}: put in ${money(p.capital)}, profit earned ${money(p.profit)}, taken ${money(p.paid)}, kept as capital ${money(p.reinvested)}, loss ${money(p.loss)}, returned ${money(p.returned)}, capital now ${money(p.capitalNow)}, ${p.due < 0 ? 'taken too much' : 'due'} ${money(Math.abs(p.due))}.`);
  add('h', 'Entries');
  const undone = new Set(ledger().filter((e) => e.type === 'reversal').map((e) => e.reverses));
  for (const e of ledger().sort((a, c) => a.date.localeCompare(c.date) || a.at - c.at)) {
    add('li', `${e.date}  ${TYPES[e.type]}${e.amount ? '  ' + money(e.amount) : ''}${e.animalId ? '  Tag ' + tagOf(e.animalId) : ''}${e.partnerId ? '  ' + partnerName(e.partnerId) : ''}${e.note ? '  (' + e.note + ')' : ''}${undone.has(e.id) ? '  [reversed]' : ''}`);
  }
  return b;
}

VIEWS.forms = () => {
  const list = paperList();
  return `${agreementNote()}<h2>New form</h2><div class="actions">${Object.entries(PAPERS).map(([k, t]) => `<button data-do="open" data-sheet="newPaper" data-id="${k}">${t}</button>`).join('')}</div>
    <p class="note">In Pakistan a partnership deed is usually written on stamp paper, and the firm can be registered with the Registrar of Firms. Ask your lawyer.</p>
    <h2>Saved forms</h2>` + (list.map((p) => `<button class="card list-button" data-do="open" data-sheet="paper" data-id="${esc(p.id)}">
      <span class="row"><b>${esc(PAPERS[p.type])}</b>${statusChip(p)}</span><small>Version ${esc(p.version)} · ${esc(niceDate(p.made))}${p.label ? ' · ' + esc(p.label) : ''}</small></button>`).join('') || '<div class="card">No forms yet.</div>');
};

function paperChoices(type) {
  const s = books();
  if (type === 'purchase' || type === 'sale') {
    return [...s.animals.values()].filter((a) => type === 'purchase' || a.status !== 'dead').map((a) => [a.id, SPECIES[a.species] + ' tag ' + tagOf(a.id)]);
  }
  if (type === 'receipt') return activeEntries(ledger()).filter((e) => e.type === 'capital').reverse().map((e) => [e.id, `${partnerName(e.partnerId)}, ${money(e.amount)}, ${niceDate(e.date)}`]);
  if (type === 'exit') return settings().partners.map((p) => [p.id, p.name]);
  return null;
}
const PICK = { purchase: 'Which animal', sale: 'Which animal', receipt: 'Which money received', exit: 'Which partner' };

function paperData(type, fields, pick) {
  const s = books(), cfg = settings();
  const data = { date: niceDate(today()), fields, terms: latestTerms(cfg), partners: s.partners.filter((p) => !p.left) };
  if (type === 'purchase' || type === 'sale') {
    const info = state.animals[pick], a = s.animals.get(pick);
    data.animal = { ...info, born: info.born ? niceDate(info.born) : '', kg: [...(info.weights || [])].sort((x, y) => x.date.localeCompare(y.date)).pop()?.kg };
    data.price = type === 'purchase' ? a.price : num('price');
  }
  if (type === 'receipt') {
    const e = ledger().find((x) => x.id === pick);
    data.entry = { ...e, date: niceDate(e.date), method: METHODS[e.method] || e.method };
    data.partner = s.partners.find((p) => p.id === e.partnerId);
  }
  if (type === 'exit') {
    data.partner = s.partners.find((p) => p.id === pick);
    data.others = s.partners.filter((p) => p.id !== pick && !p.left);
  }
  return data;
}

DELETES.paper = async (id) => {
  if (state.papers[id]?.status === 'signed') throw new Error('A signed form is kept.');
  await removeRecord('papers/' + id);
  delete state.papers[id];
  closeSheet(); toast('Form deleted');
};

Object.assign(SHEETS, {
  newPaper: { saveLabel: 'Make the form',
    title: (arg) => PAPERS[arg.split('|')[0]],
    body(arg) {
      const [type, copyOf] = arg.split('|');
      const choices = paperChoices(type);
      if (choices && !choices.length) return `<p class="note">${type === 'receipt' ? 'Record money received first.' : 'Add an animal first.'}</p>`;
      // a new version starts from the old answers; a new deal keeps only our own details
      const old = copyOf ? state.papers[copyOf]?.fields : paperList().find((p) => p.type === type)?.fields;
      const keep = copyOf || type === 'partnership' ? null : ['place', 'business', 'ourName', 'witness1', 'witness2'];
      const base = paperList().find((p) => p.fields.business)?.fields || {};
      const value = (k) => (old && (!keep || keep.includes(k)) ? old[k] : ['place', 'business'].includes(k) ? base[k] : '') || '';
      return '<p><small>Leave empty what is not decided. It prints as a blank line. ID card numbers and signatures are written by hand on paper.</small></p>' +
        (choices ? select('pick', PICK[type], choices, state.papers[copyOf]?.pick) : '') +
        (type === 'sale' ? field('price', 'Sale price in rupees', 'text', '', 'inputmode="numeric"') : '') +
        FIELDS[type].map(([k, label]) => field('f_' + k, label, 'text', value(k), 'maxlength="200"')).join('');
    },
    async save(arg, id) {
      const type = arg.split('|')[0];
      if (paperChoices(type) && !$('pick')) throw new Error('There is nothing to make this form for yet.');
      const fields = Object.fromEntries(FIELDS[type].map(([k]) => [k, val('f_' + k)]));
      if (Object.values(fields).some((v) => latin(v).includes('?') && !v.includes('?'))) throw new Error('Please write in English letters. Urdu letters cannot be printed yet.');
      if (type === 'sale' && val('price') && !(num('price') > 0)) throw new Error('Check the sale price.');
      const pick = val('pick');
      const data = paperData(type, fields, pick);
      if (latin(JSON.stringify([data.partners, data.animal || {}])).includes('?')) throw new Error('A partner or animal detail has letters that cannot be printed. Use English letters.');
      const version = paperList().filter((p) => p.type === type && p.id !== id).reduce((m, p) => Math.max(m, p.version), 0) + 1;
      const label = type === 'partnership' ? '' : type === 'exit' || type === 'receipt' ? data.partner.name : 'Tag ' + data.animal.tag;
      await savePaper({ id, type, version, label, pick, made: today(), at: Date.now(), status: 'draft', fields, blocks: buildPaper(type, data), ...(type === 'partnership' ? { terms: data.terms } : {}) });
      return ['paper', id];
    } },
  paper: { title: (id) => PAPERS[state.papers[id]?.type] || 'Form',
    body(id) {
      const p = state.papers[id];
      if (!p) return '';
      return `<p>${statusChip(p)} <small>Version ${esc(p.version)}${p.signedOn ? ', signed ' + esc(niceDate(p.signedOn)) : ''}</small></p>
        <div class="actions">${state.downloads ? `<button type="button" class="primary" data-do="pdf" data-id="${esc(id)}">Save PDF to print</button>` : ''}${sendButtons('paper:' + id)}
        ${p.status === 'draft' ? `<button type="button" data-do="open" data-sheet="signPaper" data-id="${esc(id)}">Mark as signed</button><button type="button" class="danger" data-do="cancelPaper" data-id="${esc(id)}">Cancel draft</button>` : ''}
        ${p.status !== 'signed' ? delButton('paper', id, p.status === 'draft' ? 'Delete draft' : 'Delete for good') : ''}
        <button type="button" data-do="open" data-sheet="newPaper" data-id="${esc(p.type + '|' + id)}">Make new version</button></div>
        <div class="paper">${p.blocks.map((b) => (b.t === 'title' ? `<h2>${esc(b.text)}</h2>` : b.t === 'h' ? `<h3>${esc(b.text)}</h3>` : b.t === 'li' ? `<p class="li">${esc(b.text)}</p>` : b.t === 'sign' ? `<p class="sign">${esc(b.text)}<br>Signature ____________</p>` : b.t === 'note' ? `<p class="note">${esc(b.text)}</p>` : `<p>${esc(b.text)}</p>`)).join('')}</div>`;
    } },
  signPaper: { title: () => 'Mark as signed', body: () => '<p class="note">Do this only after everyone has signed the paper. A signed form can no longer be cancelled or changed here.</p>' + dateField('Signed on'),
    async save(id) {
      if (!val('date') || val('date') > today()) throw new Error('Enter the signing date.');
      await savePaper({ ...state.papers[id], status: 'signed', signedOn: val('date') });
      return ['paper', id];
    } },
});
