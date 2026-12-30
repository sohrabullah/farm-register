/* ---------- feed stock ---------- */
const CATS = ['Green fodder', 'Dry fodder', 'Concentrate', 'Other'];
const UNITS = ['kg', 'bundle', 'bag', 'litre'];
const moves = () => Object.values(state.moves).flat();
const feedName = (id) => state.feeds[id]?.name || '?';
const amountOf = (q, id) => `${q} ${state.feeds[id]?.unit || ''}`;
const stock = (id) => stockOf(moves(), ledger(), id);
const shownFeeds = () => Object.values(state.feeds).filter((f) => !f.hidden);
const lowFeeds = () => shownFeeds().filter((f) => f.lowAt > 0 && stock(f.id) <= f.lowAt);

async function addMove(move) {
  const m = { at: Date.now(), ...move };
  const problem = checkMove(m, moves(), ledger(), today());
  if (problem) throw new Error(problem);
  const year = m.date.slice(0, 4);
  await write(`stock/${year}/moves/${m.id}`, m);
  state.moves[year] = [...(state.moves[year] || []).filter((x) => x.id !== m.id), m];
}
async function saveFeed(f) { await write('feeds/' + f.id, f); state.feeds[f.id] = f; }

const decimal = (id) => { const t = val(id).replace(/,/g, ''); return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN; };
const qtyField = (id) => field('qty', `Quantity (${esc(state.feeds[id]?.unit || 'units')})`, 'text', '', 'inputmode="decimal"');
const feedSelect = (id) => select('feed', 'Feed', shownFeeds().map((f) => [f.id, `${f.name} (${f.unit})`]), id);
const feedFields = (f = {}) => field('fname', 'Feed name', 'text', f.name || '') + select('fcat', 'Type', CATS.map((c) => [c, c]), f.category || CATS[0]) +
  field('flow', 'Warn me when stock is at or below', 'text', f.lowAt || '', 'inputmode="decimal"') + field('fplace', 'Where it is kept (optional)', 'text', f.location || '');
function readFeed() {
  if (!val('fname')) throw new Error('Write the feed name.');
  const low = val('flow') ? decimal('flow') : 0;
  if (Number.isNaN(low)) throw new Error('Check the warning quantity.');
  return { name: val('fname'), category: val('fcat'), lowAt: low, location: val('fplace') };
}

// a feed with no history can be deleted; one with history can only be hidden, once its stock is used up
function feedRemoval(f, have) {
  if (f.hidden) return delButton('unhideFeed', f.id, 'Bring back');
  if (!moves().some((m) => m.feedId === f.id)) return delButton('feed', f.id, 'Delete');
  return have === 0 ? delButton('hideFeed', f.id, 'Hide') : '';
}
Object.assign(DELETES, {
  async feed(id) {
    if (moves().some((m) => m.feedId === id)) throw new Error('This feed has history, so it is kept. You can hide it.');
    await removeRecord('feeds/' + id);
    delete state.feeds[id];
    render(); toast('Feed deleted');
  },
  async hideFeed(id) { await saveFeed({ ...state.feeds[id], hidden: true }); render(); toast('Feed hidden'); },
  async unhideFeed(id) { await saveFeed({ ...state.feeds[id], hidden: false }); render(); },
});
document.addEventListener('click', (ev) => {
  if (ev.target.closest('button[data-do="hidden"]')) { state.showHidden = !state.showHidden; render(); }
});

VIEWS.feed = () => {
  const hidden = Object.values(state.feeds).filter((f) => f.hidden).length;
  const feeds = Object.values(state.feeds).filter((f) => state.showHidden || !f.hidden).sort((a, b) => a.name.localeCompare(b.name));
  const live = new Set(activeMoves(moves(), ledger()).map((m) => m.id));
  const off = moves().filter((m) => m.kind !== 'reversal' && !live.has(m.id)).length;
  const history = moves().filter((m) => m.kind !== 'reversal' && (state.showCancelled || live.has(m.id))).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at).slice(0, 60);
  const act = (sheet, id, label) => `<button data-do="open" data-sheet="${sheet}" data-id="${esc(id)}">${label}</button>`;
  return `<div class="actions">${act('newFeed', '', 'New feed')}${shownFeeds().length ? '<button class="primary" data-do="open" data-sheet="feedBuy">Feed bought</button>' : ''}</div>` +
    (feeds.length ? feeds.map((f) => {
      const have = stock(f.id), left = daysLeft(moves(), ledger(), f.id, today());
      return `<div class="card"><div class="row"><h3>${esc(f.name)}</h3><b class="num">${esc(have)} ${esc(f.unit)}</b></div>
        <small>${esc(f.category)}${f.location ? ' · ' + esc(f.location) : ''}${left === null ? '' : ` · about ${left} days left at the recent rate`}</small>
        ${f.lowAt > 0 && have <= f.lowAt ? '<div><span class="chip bad">Low stock</span></div>' : ''}
        <div class="actions">${act('feedUse', f.id, 'Feed used')}${act('feedGrow', f.id, 'Own fodder added')}${act('feedFix', f.id, 'Waste or count fix')}${act('feedEdit', f.id, 'Edit')}${feedRemoval(f, have)}</div></div>`;
    }).join('') : '<div class="card">No feed yet. Tap “New feed” and name each kind you store.</div>') +
    (hidden ? `<div class="actions"><button data-do="hidden">${state.showHidden ? 'Hide' : 'Show'} hidden feeds (${hidden})</button></div>` : '') +
    (history.length || off ? '<h2>Stock history</h2>' + cancelledToggle(off) + history.map((m) => `<button class="card list-button" data-do="open" data-sheet="move" data-id="${esc(m.id)}">
      <span class="row ${live.has(m.id) ? '' : 'struck'}"><b>${esc(feedName(m.feedId))}</b><span class="num">${['bought', 'grown', 'count_up'].includes(m.kind) ? '+' : '−'}${esc(amountOf(m.qty, m.feedId))}</span></span>
      <small>${esc(FEED_KINDS[m.kind])} · ${esc(niceDate(m.date))}${m.animalId ? ' · Tag ' + esc(tagOf(m.animalId)) : ''}${m.note ? ' · ' + esc(m.note) : ''}${live.has(m.id) ? '' : ' · reversed'}</small></button>`).join('') : '');
};

Object.assign(SHEETS, {
  newFeed: { title: () => 'New feed', body: () => feedFields() + select('funit', 'Counted in', UNITS.map((u) => [u, u]), 'kg'),
    async save(_, id) {
      const f = { id, unit: val('funit'), ...readFeed() };
      if (Object.values(state.feeds).some((x) => x.id !== id && x.name.toLowerCase() === f.name.toLowerCase())) throw new Error('This feed is already listed. It may be hidden.');
      await saveFeed(f);
    } },
  feedEdit: { title: (id) => 'Edit ' + feedName(id), body: (id) => feedFields(state.feeds[id]),
    save: (id) => saveFeed({ ...state.feeds[id], ...readFeed() }) },
  feedBuy: { title: () => 'Feed bought',
    body: () => feedSelect('') + field('qty', 'Quantity', 'text', '', 'inputmode="decimal"') + amountField('Total price in rupees') + dateField() + method() +
      field('days', 'How many days will it last?', 'number', '30', 'min="1" max="366"') + '<small>The cost is shared among the animals over these days.</small>' +
      field('note', 'Bought from (optional)') + field('expiry', 'Expiry date (optional)', 'date'),
    async save(_, id) {
      const feedId = val('feed'), entryId = 'feed-' + id;
      const move = { id: entryId, entryId, feedId, kind: 'bought', qty: decimal('qty'), date: val('date'), note: val('note'), expiry: val('expiry') };
      const entry = { id: entryId, type: 'expense', category: 'Feed', amount: num('amount'), date: val('date'), days: Number(val('days') || 1), method: val('method'),
        note: `${feedName(feedId)}, ${val('qty')} ${state.feeds[feedId]?.unit || ''}` };
      const problem = checkEntry(entry, ledger(), settings(), today()) || checkMove(move, moves(), ledger(), today());
      if (problem) throw new Error(problem);
      await addMove(move); // counts only once the money entry below exists
      await addEntry(entry);
    } },
  feedGrow: { title: (id) => 'Own fodder: ' + feedName(id), body: (id) => qtyField(id) + dateField() + field('note', 'Note (optional)') + '<small>Own fodder has no money cost here.</small>',
    save: (feedId, id) => addMove({ id, feedId, kind: 'grown', qty: decimal('qty'), date: val('date'), note: val('note') }) },
  feedUse: { title: (id) => 'Feed used: ' + feedName(id),
    body: (id) => `<p><small>In stock: ${esc(amountOf(stock(id), id))}. The money was counted when it was bought.</small></p>` + qtyField(id) + dateField() +
      select('animal', 'For', [['', 'All animals'], ...[...books().animals.values()].filter((a) => a.status === 'farm').map((a) => [a.id, SPECIES[a.species] + ' tag ' + tagOf(a.id)])], '') + field('note', 'Note (optional)'),
    save: (feedId, id) => addMove({ id, feedId, kind: 'used', qty: decimal('qty'), date: val('date'), animalId: val('animal'), note: val('note') }) },
  feedFix: { title: (id) => 'Waste or count fix: ' + feedName(id),
    body: (id) => `<p><small>In stock: ${esc(amountOf(stock(id), id))}.</small></p>` + select('kind', 'What happened', ['waste', 'count_down', 'count_up'].map((k) => [k, FEED_KINDS[k]]), 'waste') + qtyField(id) + dateField() + field('note', 'Reason'),
    save: (feedId, id) => addMove({ id, feedId, kind: val('kind'), qty: decimal('qty'), date: val('date'), note: val('note') }) },
  move: { title: () => 'Stock record', saveLabel: 'Cancel this record',
    canSave: (id) => activeMoves(moves(), ledger()).some((m) => m.id === id),
    body(id) {
      const m = moves().find((x) => x.id === id);
      if (!m) return '';
      const can = activeMoves(moves(), ledger()).some((x) => x.id === id);
      return `<p><b>${esc(FEED_KINDS[m.kind])}</b> · ${esc(feedName(m.feedId))} · ${esc(amountOf(m.qty, m.feedId))} · ${esc(niceDate(m.date))}</p><p><small>${esc(m.note)}${m.expiry ? ' · expires ' + esc(niceDate(m.expiry)) : ''}</small></p>` +
        (can ? (m.entryId ? '<p class="note">This also reverses the money paid for it.</p>' : '') + field('why', 'Why is it wrong?') : '');
    },
    save(target, id) {
      const m = moves().find((x) => x.id === target);
      if (m.entryId) return addEntry({ id, type: 'reversal', reverses: m.entryId, amount: 0, date: today(), note: val('why') });
      return addMove({ id, kind: 'reversal', reverses: target, feedId: m.feedId, qty: 0, date: today(), note: val('why') });
    } },
});

/* ---------- planning ---------- */
const REVIEWS = [
  ...['Weekly review: animal health', 'Weekly review: weights', 'Weekly review: feeding and feed stock', 'Weekly review: expenses and missed jobs'].map((t, i) => ['week', 'rw' + i, t]),
  ...['Monthly review: expenses and cash', 'Monthly review: feed use', 'Monthly review: animal growth', 'Monthly review: partner accounts'].map((t, i) => ['month', 'rm' + i, t]),
];
const onFarm = () => [...books().animals.values()].filter((a) => a.status === 'farm').map((a) => state.animals[a.id]).filter(Boolean);

function followUps() {
  return onFarm().flatMap((a) => (a.health || []).map((h, i) => !h.deleted && h.follow && {
    id: `fu-${a.id}-${i}`, every: 'once', date: h.follow, from: '', until: '', slot: 'morning', title: `Vet follow-up for tag ${a.tag} (${h.kind})` }).filter(Boolean));
}
const planJobs = () => [...tasks(), ...followUps()];
const isMarked = (o) => Boolean(state.days[o.date]?.items?.[o.job.id]?.status);
const overdueJobs = () => occurrences(planJobs(), addDays(today(), -31), addDays(today(), -1)).filter((o) => !isMarked(o));

// Stage starts and plan ends between two dates, grouped by day.
function milestones(from, to) {
  const found = {};
  const add = (date, text, tag) => { if (date >= from && date <= to) (found[date + '|' + text] ||= []).push(tag); };
  for (const a of onFarm()) {
    if (!a.plan) continue;
    a.plan.stages.forEach((d, i) => add(d, `Stage ${i + 1} starts: ${STAGES[i][0]}`, a.tag));
    add(planEnd(a.plan), 'Growth plan ends', a.tag);
  }
  return Object.entries(found).map(([k, tags]) => ({ date: k.split('|')[0], text: `${k.split('|')[1]} (tag ${tags.join(', ')})` }));
}

function todayNotes() {
  const now = today();
  const late = overdueJobs().length;
  return (late ? `<p class="note">${late} planned job${late > 1 ? 's are' : ' is'} overdue. Open Plan.</p>` : '') +
    lowFeeds().map((f) => `<p class="note">Low stock: ${esc(f.name)}, ${esc(amountOf(stock(f.id), f.id))} left.</p>`).join('') +
    milestones(now, now).map((m) => `<p class="note">Today: ${esc(m.text)}</p>`).join('');
}

const eventRow = (date, text, button = '') => `<div class="card row"><span><small>${esc(niceDate(date))}</small><br>${esc(text)}</span>${button}</div>`;
function planView() {
  const now = today(), eid = settings().eidDate;
  const openBtn = (o) => `<button data-do="open" data-sheet="task" data-id="${esc(o.date + '|' + o.job.id)}">Mark</button>`;
  const events = (from, to, jobs) => [
    ...occurrences(jobs, from, to).map((o) => ({ date: o.date, html: eventRow(o.date, o.job.title + (isMarked(o) ? ` (${state.days[o.date].items[o.job.id].status})` : ''), o.date <= now ? openBtn(o) : '') })),
    ...milestones(from, to).map((m) => ({ date: m.date, html: eventRow(m.date, m.text) })),
    ...(eid >= from && eid <= to ? [{ date: eid, html: eventRow(eid, 'Eid-ul-Adha (expected)') }] : []),
  ].sort((a, b) => a.date.localeCompare(b.date)).map((e) => e.html).join('');
  const late = overdueJobs();
  const soon = events(now, addDays(now, 30), planJobs());
  const later = events(addDays(now, 31), addDays(now, 365), planJobs().filter((j) => j.every === 'year' || j.every === 'once'));
  const hasReviews = tasks().some((t) => t.id.startsWith('rw') && !t.until);
  return `<div class="actions"><button class="primary" data-do="open" data-sheet="tasks">Add or remove jobs</button>
    <button data-do="open" data-sheet="month" data-id="${now.slice(0, 7)}">Month summary</button>
    ${hasReviews ? '' : '<button data-do="reviews">Add weekly and monthly reviews</button>'}</div>
    ${late.length ? '<h2>Overdue</h2>' + late.slice(-20).map((o) => eventRow(o.date, o.job.title, openBtn(o))).join('') : ''}
    <h2>Next 30 days</h2>${soon || '<div class="card">Nothing planned. Add jobs, or set a growth plan on an animal.</div>'}
    ${later ? '<h2>Later this year</h2>' + later : ''}`;
}

function monthBlocks(month) {
  const b = [], add = (t, text) => b.push({ t, text });
  const name = new Date(month + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const live = activeEntries(ledger()).filter((e) => e.date.startsWith(month));
  const total = (list) => money(list.reduce((s, e) => s + e.amount, 0));
  const of = (type) => live.filter((e) => e.type === type);
  add('title', 'Month summary: ' + name);
  add('h', 'Money');
  add('li', `Sales ${total(of('sale'))}; money received from partners ${total(of('capital'))}`);
  add('li', `Animals bought ${total(of('purchase'))}`);
  for (const c of CATEGORIES) {
    const list = of('expense').filter((e) => (e.category || 'Other') === c);
    if (list.length) add('li', `${c}: ${total(list)}`);
  }
  add('li', `Profit paid ${total(of('distribution'))}; capital returned ${total(of('capital_return'))}`);
  add('li', `Money in hand now ${money(books().cash)}`);
  add('h', 'Animals');
  add('li', `Bought ${of('purchase').length}, sold ${of('sale').length}, died ${of('death').length}`);
  const here = [...books().animals.values()].filter((a) => a.status === 'farm');
  if (here.length) add('li', 'On the farm now: ' + Object.entries(SPECIES).map(([k, v]) => [v, here.filter((a) => a.species === k).length]).filter((x) => x[1]).map((x) => `${x[0]} ${x[1]}`).join(', '));
  for (const a of Object.values(state.animals).filter((x) => books().animals.has(x.id))) {
    const w = (a.weights || []).filter((x) => x.date.startsWith(month)).sort((x, y) => x.date.localeCompare(y.date));
    if (w.length > 1) add('li', `Tag ${a.tag}: ${w[0].kg} kg to ${w[w.length - 1].kg} kg`);
  }
  add('h', 'Feed');
  const feed = Object.entries(monthFeed(moves(), ledger(), month));
  for (const [id, r] of feed) add('li', `${feedName(id)}: bought ${r.bought}, grown ${r.grown}, fed ${r.used}, wasted ${r.waste}, corrections +${r.count_up} and -${r.count_down} (${state.feeds[id]?.unit || ''})`);
  if (!feed.length) add('li', 'No feed records.');
  add('h', 'Jobs');
  const count = { done: 0, skipped: 0, attention: 0, open: 0 };
  const first = Object.keys(state.days).sort()[0];
  if (first) {
    for (let d = month + '-01'; d.startsWith(month) && d <= today(); d = addDays(d, 1)) {
      if (d < first) continue;
      for (const t of dayTasks(d)) {
        if (t.status) count[t.status] += 1;
        else if (d < today()) count.open += 1;
      }
    }
  }
  add('li', `Done ${count.done}, skipped ${count.skipped}, needs attention ${count.attention}, not done ${count.open}`);
  return b;
}

DELETES.plan = async (id) => {
  const a = state.animals[id];
  await saveAnimal({ ...a, plan: null, planHistory: [...(a.planHistory || []), ...(a.plan ? [{ ...a.plan, replaced: today() }] : [])] });
  openSheet('lamb', id);
};

const STAGE_IDS = STAGES.map((_, i) => 'stage' + i);
function fillStages() {
  if (!$('length')) return;
  const days = Number($('length').value || val('custom'));
  $('customBox').hidden = $('length').value !== '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(val('start')) && days >= 6 && days <= 730) stageDates(val('start'), days).forEach((d, i) => { $(STAGE_IDS[i]).value = d; });
}
document.addEventListener('input', (e) => { if (['length', 'custom', 'start'].includes(e.target.id) && state.sheet?.name === 'plan') fillStages(); });

function planSection(id, info) {
  const plan = info.plan, button = `<div class="actions"><button type="button" data-do="open" data-sheet="plan" data-id="${esc(id)}">${plan ? 'Change growth plan' : 'Set a growth plan'}</button>${plan ? delButton('plan', id, 'Remove plan') : ''}</div>`;
  if (!plan) return '<h2>Growth plan</h2><small>No plan yet.</small>' + button;
  const at = stageAt(plan, today());
  const latest = [...(info.weights || [])].sort((a, b) => a.date.localeCompare(b.date)).pop();
  const head = at < 0 ? `Starts ${niceDate(plan.start)}` : at >= STAGES.length ? 'Plan finished' : `Stage ${at + 1} of ${STAGES.length}: ${STAGES[at][0]}`;
  return `<h2>Growth plan</h2><div class="card"><b>${esc(head)}</b>${at >= 0 && at < STAGES.length ? `<br><small>${esc(STAGES[at][1])}</small>` : ''}
    <br><small>${esc(plan.days)} days, ends ${esc(niceDate(planEnd(plan)))}.${plan.targetKg ? ` Target ${esc(plan.targetKg)} kg; last weight ${latest ? esc(latest.kg) + ' kg' : 'not recorded'}.` : ''}</small></div>${button}`;
}

Object.assign(SHEETS, {
  plan: { title: (id) => 'Growth plan, tag ' + tagOf(id), after: fillStages,
    body(id) {
      const old = state.animals[id]?.plan;
      const start = old?.start || books().animals.get(id)?.bought || today();
      const days = old?.days || 180;
      const standard = PLAN_LENGTHS.includes(days);
      return select('length', 'Length', [...PLAN_LENGTHS.map((d) => [String(d), d + ' days']), ['', 'My own number of days']], standard ? String(days) : '') +
        `<div id="customBox">${field('custom', 'Number of days', 'number', standard ? '' : days, 'min="6" max="730"')}</div>` +
        field('start', 'Plan starts', 'date', start) + field('target', 'Target weight in kg (optional)', 'text', old?.targetKg || '', 'inputmode="decimal"') +
        '<h2>Stage start dates</h2>' + STAGES.map((s, i) => field(STAGE_IDS[i], `${i + 1}. ${s[0]}`, 'date')).join('') +
        `<label class="inline"><input id="all" type="checkbox"> Use this plan for all ${{ sheep: 'sheep', goat: 'goats', cattle: 'cattle' }[speciesOf(state.animals[id])]} on the farm</label>` + '<p><small>Ask a vet or livestock nutritionist for feed amounts and medicines. The plan does not set them.</small></p>';
    },
    async save(id) {
      const plan = { start: val('start'), days: Number(val('length') || val('custom')), targetKg: val('target') ? Number(val('target')) : null, stages: STAGE_IDS.map(val) };
      const problem = checkPlan(plan);
      if (problem) throw new Error(problem);
      const kind = speciesOf(state.animals[id]);
      for (const a of $('all').checked ? onFarm().filter((x) => speciesOf(x) === kind) : [state.animals[id]]) {
        await saveAnimal({ ...a, plan, planHistory: [...(a.planHistory || []), ...(a.plan ? [{ ...a.plan, replaced: today() }] : [])] });
      }
      return ['lamb', id];
    } },
  month: { title: () => 'Month summary', saveLabel: 'Show this month', quiet: true,
    body: (month) => field('month', 'Month', 'month', month, `max="${today().slice(0, 7)}" min="2026-01"`) +
      (state.downloads ? `<div class="actions"><button type="button" class="primary" data-do="monthPdf" data-id="${esc(month)}">Save this month as PDF</button>${sendButtons('month:' + month)}</div>` : '') +
      `<div class="paper">${monthBlocks(month).map((b) => (b.t === 'title' ? `<h2>${esc(b.text)}</h2>` : b.t === 'h' ? `<h3>${esc(b.text)}</h3>` : `<p class="li">${esc(b.text)}</p>`)).join('')}</div>`,
    async save() {
      if (!/^\d{4}-\d{2}$/.test(val('month'))) throw new Error('Choose a month.');
      return ['month', val('month')];
    } },
});

/* ---------- sending files: Gmail draft and Google Drive ---------- */
// Nothing is ever sent by the app: Gmail gets a draft that the person reads and sends.
// Drive files are new private files. No Google password is asked for or stored.
const backupText = () => JSON.stringify({ made: new Date().toISOString(), settings: state.saved, ledger: ledger(), animals: state.animals, days: state.days, papers: state.papers, feeds: state.feeds, moves: moves() }, null, 1);

function docFor(key) {
  const [kind, id] = key.split(':');
  const pdf = (blocks, footer, filename, subject) => ({ filename, subject, type: 'application/pdf', bytes: makePdf(blocks, footer) });
  if (kind === 'paper') {
    const p = state.papers[id];
    return pdf(p.blocks, paperFooter(p), `${p.type}-v${p.version}-${p.made}.pdf`, `${PAPERS[p.type]}, version ${p.version}${p.status === 'draft' ? ' (draft, not signed)' : p.status === 'cancelled' ? ' (cancelled)' : ''}`);
  }
  if (kind === 'statement') return pdf(statement(), 'Account statement', `farm-statement-${today()}.pdf`, 'Farm account statement ' + niceDate(today()));
  if (kind === 'month') return pdf(monthBlocks(id), 'Month summary ' + id, `farm-month-${id}.pdf`, 'Farm month summary ' + id);
  return { filename: `farm-backup-${today()}.json`, subject: 'Farm backup', type: 'application/json', bytes: new TextEncoder().encode(backupText()) };
}
const base64 = (bytes) => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 30000) text += String.fromCharCode(...bytes.subarray(i, i + 30000));
  return btoa(text);
};
const fileOf = (doc) => new File([doc.bytes], doc.filename, { type: doc.type });
const canShare = () => HOSTED && Boolean(navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }));

function sendButtons(key) {
  const id = esc(key);
  if (state.mcp) return `<button type="button" data-do="open" data-sheet="email" data-id="${id}">Email (Gmail draft)</button><button type="button" data-do="drive" data-id="${id}">Save to Google Drive</button>`;
  return canShare() ? `<button type="button" data-do="share" data-id="${id}">Share (Gmail, Drive)</button>` : '';
}

function connectorError(err, app) {
  const known = {
    needs_reauth: `Reconnect ${app} in Claude settings, under Connectors.`,
    server_not_connected: `${app} is not connected. Connect it in Claude settings, under Connectors.`,
    not_in_manifest: `${app} was not allowed for this page.`,
    approval_required: `${app} needs your permission. Try again and allow it.`,
    blocked_by_policy: `${app} is blocked for this account.`,
    selection_required: `Choose your ${app} account in the Claude message, then try again.`,
  };
  return new Error(known[err.code] || `Could not confirm. Look in ${app} before trying again. ${String(err.message || '').slice(0, 120)}`);
}

Object.assign(SHEETS, {
  email: { title: () => 'Email with Gmail', saveLabel: 'Create Gmail draft', quiet: true,
    body(key) {
      const doc = docFor(key);
      const known = settings().partners.filter((p) => p.email && !p.left);
      return field('to', 'To (email address)', 'email', state.lastTo || '', 'list="people" autocomplete="off"') +
        `<datalist id="people">${known.map((p) => `<option value="${esc(p.email)}">${esc(p.name)}</option>`).join('')}</datalist>` +
        field('subject', 'Subject', 'text', doc.subject) +
        `<label for="message">Message</label><textarea id="message" rows="5">Assalam o Alaikum,\n\nAttached: ${esc(doc.subject)}.\n\nThank you.</textarea>` +
        `<p><small>Attached file: ${esc(doc.filename)}. This only saves a draft in your Gmail. You read it there and press Send.</small></p>`;
    },
    async save(key) {
      const to = val('to');
      if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to)) throw new Error('Write one correct email address.');
      const doc = docFor(key);
      try {
        await state.mcp.callTool('Gmail', 'create_draft', { to: [to], subject: val('subject'), body: val('message'),
          attachments: [{ filename: doc.filename, mimeType: doc.type, content: base64(doc.bytes) }] });
      } catch (err) { throw connectorError(err, 'Gmail'); }
      state.lastTo = to;
      toast('Draft saved in Gmail. Open Gmail, read it, then press Send.');
    } },
});

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button');
  if (!b || !state.ready || (b.dataset.do !== 'drive' && b.dataset.do !== 'share')) return;
  b.disabled = true;
  try {
    const doc = docFor(b.dataset.id);
    if (b.dataset.do === 'share') await navigator.share({ files: [fileOf(doc)], title: doc.subject });
    else {
      try {
        await state.mcp.callTool('Google Drive', 'create_file', { title: doc.filename, base64Content: base64(doc.bytes), contentMimeType: doc.type, disableConversionToGoogleType: true });
      } catch (err) { throw connectorError(err, 'Google Drive'); }
      toast('Saved in your Google Drive: ' + doc.filename);
    }
  } catch (err) { if (err.name !== 'AbortError') toast(err.message); }
  if (b.isConnected) b.disabled = false;
});
