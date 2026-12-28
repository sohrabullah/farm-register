const HOSTED = true;
const PROJECT = {"url":"https://aprcvamdiekqfzbtrfqs.supabase.co","key":"sb_publishable_w0k6qIl1z-YkgOYy-t8b9A_VPtwLGk_"};
// Money rules. All amounts are whole rupees (PKR). The ledger is append-only:
// a mistake is fixed by adding a 'reversal' entry, never by editing or deleting.

const DEFAULT_SETTINGS = {
  partners: [
    { id: 'p1', name: 'Partner 1', kind: 'money' },
    { id: 'p2', name: 'Partner 2', kind: 'work' },
  ],
  // Profit terms by date. 'from' '' means from the start. An animal keeps the terms of its buying date.
  terms: [{ from: '', shares: { p1: 50, p2: 50 }, lossRule: 'capital', reserve: 0 }],
  eidDate: '2027-05-16', // expected; moon sighting decides
};
const KINDS = { money: 'Gives money', work: 'Does the work', both: 'Gives money and works' };

const SPECIES = { sheep: 'Sheep', goat: 'Goat', cattle: 'Cattle' };
// Highest believable weight in kg, only to catch typing mistakes.
const MAX_KG = { sheep: 200, goat: 200, cattle: 1500 };
const OUTFLOWS = ['purchase', 'expense', 'distribution', 'capital_return'];
const PARTNER_TYPES = ['capital', 'capital_return', 'distribution', 'reinvest'];

const dayNumber = (d) => Math.round(Date.parse(d + 'T00:00:00Z') / 86400000);
const addDays = (d, n) => new Date((dayNumber(d) + n) * 86400000).toISOString().slice(0, 10);
const daysBetween = (a, b) => dayNumber(b) - dayNumber(a);

const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') &&
  !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

function activeEntries(ledger) {
  const reversed = new Set(ledger.filter((e) => e.type === 'reversal').map((e) => e.reverses));
  return ledger
    .filter((e) => e.type !== 'reversal' && !reversed.has(e.id))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.at || 0) - (b.at || 0));
}

// Split a whole-rupee total by weights so the parts add up exactly.
function splitExact(total, weights) {
  const sum = weights.reduce((s, w) => s + w, 0);
  if (!weights.length || sum <= 0) return weights.map(() => 0);
  const sign = total < 0 ? -1 : 1;
  const raw = weights.map((w) => (Math.abs(total) * w) / sum);
  const parts = raw.map(Math.floor);
  let left = Math.abs(total) - parts.reduce((s, p) => s + p, 0);
  const order = raw.map((r, i) => [r - parts[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; left > 0; k++, left--) parts[order[k][1]] += 1;
  return parts.map((p) => p * sign);
}

// Each animal's true cost: price + its own expenses + its part of shared expenses.
// Shared expenses are split by animal-days inside the period they cover, among all animals
// or among one kind only when the expense names a group.
function animalBooks(ledger) {
  const live = activeEntries(ledger);
  const books = new Map();
  for (const e of live) {
    if (e.type === 'purchase') {
      books.set(e.animalId, { id: e.animalId, species: e.species || 'sheep', bought: e.date, exit: null, status: 'farm',
        price: e.amount, own: 0, shared: 0, sale: 0 });
    }
  }
  for (const e of live) {
    const a = books.get(e.animalId);
    if (!a) continue;
    if (e.type === 'expense') a.own += e.amount;
    if (e.type === 'sale') Object.assign(a, { status: 'sold', exit: e.date, sale: e.amount });
    if (e.type === 'death') Object.assign(a, { status: 'dead', exit: e.date });
  }
  const overheads = []; // shared cost for days with no animals
  const all = [...books.values()];
  for (const e of live) {
    if (e.type !== 'expense' || e.animalId) continue;
    const from = dayNumber(e.date);
    const to = from + (e.days || 1) - 1;
    const weights = all.map((a) => {
      if (e.group && a.species !== e.group) return 0; // a cost for one kind of animal only
      const start = Math.max(from, dayNumber(a.bought));
      const end = Math.min(to, a.exit ? dayNumber(a.exit) : to);
      return Math.max(0, end - start + 1);
    });
    if (weights.every((w) => w === 0)) { overheads.push({ date: e.date, amount: e.amount }); continue; }
    splitExact(e.amount, weights).forEach((part, i) => { all[i].shared += part; });
  }
  for (const a of all) {
    a.cost = a.price + a.own + a.shared;
    a.profit = a.status === 'sold' ? a.sale - a.cost : a.status === 'dead' ? -a.cost : null;
  }
  return { books, overheads, overhead: overheads.reduce((s, o) => s + o.amount, 0) };
}

// Reads saved settings, including ones saved by the first version of the app.
function normalizeSettings(saved = {}) {
  const list = saved.partners || DEFAULT_SETTINGS.partners;
  const kind = (p) => p.kind || (/money/i.test(p.role || '') ? 'money' : /work/i.test(p.role || '') ? 'work' : 'both');
  const terms = saved.terms || (saved.partners
    ? [{ from: '', shares: Object.fromEntries(saved.partners.map((p) => [p.id, p.share])), lossRule: saved.lossRule || 'capital', reserve: 0 }]
    : DEFAULT_SETTINGS.terms);
  return {
    partners: list.map(({ share, role, ...p }) => ({ ...p, kind: kind({ ...p, role }) })),
    terms: [...terms].sort((a, b) => a.from.localeCompare(b.from)),
    eidDate: saved.eidDate || DEFAULT_SETTINGS.eidDate,
  };
}

const termIndex = (terms, date) => terms.reduce((found, t, i) => (t.from <= date ? i : found), 0);
const termsAt = (settings, date) => settings.terms[termIndex(settings.terms, date)];
const latestTerms = (settings) => settings.terms[settings.terms.length - 1];

function summary(ledger, settings) {
  const live = activeEntries(ledger);
  const { books, overheads, overhead } = animalBooks(ledger);
  const now = latestTerms(settings);
  const partners = settings.partners.map((p) => ({ ...p, share: now.shares[p.id] || 0,
    capital: 0, returned: 0, paid: 0, reinvested: 0, profit: 0, loss: 0 }));
  const byId = new Map(partners.map((p) => [p.id, p]));
  let cash = 0;
  const byMethod = {};

  for (const e of live) {
    const signed = e.type === 'capital' || e.type === 'sale' ? e.amount
      : OUTFLOWS.includes(e.type) ? -e.amount : 0;
    cash += signed;
    if (signed) byMethod[e.method || 'cash'] = (byMethod[e.method || 'cash'] || 0) + signed;
    const p = byId.get(e.partnerId);
    if (!p) continue;
    if (e.type === 'capital') p.capital += e.amount;
    if (e.type === 'capital_return') p.returned += e.amount;
    if (e.type === 'distribution') p.paid += e.amount;
    if (e.type === 'reinvest') p.reinvested += e.amount;
  }

  const animals = [...books.values()];
  const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);
  // Profit and loss are pooled by the terms they belong to: an animal's buying date, an overhead's date.
  const pools = settings.terms.map(() => 0);
  for (const a of animals) if (a.status !== 'farm') pools[termIndex(settings.terms, a.bought)] += a.profit;
  for (const o of overheads) pools[termIndex(settings.terms, o.date)] -= o.amount;

  let reserve = 0;
  settings.terms.forEach((term, k) => {
    const members = partners.filter((p) => p.id in term.shares);
    if (!members.length) return;
    const shares = members.map((p) => term.shares[p.id]);
    const net = pools[k];
    const held = Math.round((Math.max(net, 0) * (term.reserve || 0)) / 100);
    reserve += held;
    splitExact(Math.max(net, 0) - held, shares).forEach((v, i) => { members[i].profit += v; });
    let weights = shares;
    if (term.lossRule === 'capital') {
      const money = members.map((p) => p.capital + p.reinvested);
      if (money.some((m) => m > 0)) weights = money;
    }
    splitExact(Math.max(-net, 0), weights).forEach((v, i) => { members[i].loss += v; });
  });

  for (const p of partners) {
    p.due = p.profit - p.paid - p.reinvested; // below zero = already took too much
    p.capitalNow = p.capital + p.reinvested - p.returned - p.loss;
  }
  const realized = sum(pools, (v) => v);
  const stockCost = sum(animals.filter((a) => a.status === 'farm'), (a) => a.cost);
  return { cash, byMethod, realized, reserve, stockCost, overhead, partners, animals: books };
}

// Newest date that already belongs to a deal. New terms must start after it.
function lastDealDate(ledger) {
  const dates = activeEntries(ledger).filter((e) => e.type === 'purchase').map((e) => e.date)
    .concat(animalBooks(ledger).overheads.map((o) => o.date));
  return dates.sort().pop() || '';
}

// Returns the new list of terms. Animals already bought keep their old terms.
function applyTerms(settings, ledger, term) {
  const last = lastDealDate(ledger);
  if (!last) return [{ ...term, from: '' }];
  if (!isDate(term.from) || term.from <= last) {
    throw new Error(`New terms must start after ${last}, because animals or costs up to that day keep the old terms.`);
  }
  return [...settings.terms.filter((t) => t.from < term.from), term];
}

// Why a partner cannot be marked as left yet, or null.
function cannotLeave(id, ledger, settings, today = '9999-12-31') {
  const s = summary(ledger, settings);
  const p = s.partners.find((x) => x.id === id);
  if (!p) return 'Partner not found.';
  if (p.share > 0) return 'First change the shares so this partner has 0%.';
  if (lastDealDate(ledger) >= today) return 'A purchase or cost is dated today. Try again tomorrow.';
  const tied = (a) => {
    const t = termsAt(settings, a.bought);
    return t.shares[id] > 0 || (id in t.shares && t.lossRule === 'capital' && p.capital + p.reinvested > 0);
  };
  if ([...s.animals.values()].some((a) => a.status === 'farm' && tied(a))) {
    return 'This partner still has a share in animals on the farm. Sell them first.';
  }
  if (p.due !== 0) return p.due > 0 ? `Pay the profit due first: ${rs(p.due)}.` : `This partner took ${rs(-p.due)} too much. Settle that first.`;
  if (p.capitalNow !== 0) return `Return the capital first: ${rs(p.capitalNow)} is left.`;
  return null;
}

function checkSettings(settings) {
  const ids = settings.partners.map((p) => p.id);
  if (settings.partners.some((p) => !String(p.name || '').trim())) return 'Each partner needs a name.';
  const names = settings.partners.filter((p) => !p.left).map((p) => p.name.trim().toLowerCase());
  if (new Set(names).size !== names.length) return 'Two partners have the same name.';
  for (const t of settings.terms) {
    const shares = Object.values(t.shares);
    if (Object.keys(t.shares).some((id) => !ids.includes(id))) return 'A share belongs to an unknown partner.';
    if (shares.some((s) => !Number.isFinite(s) || s < 0 || s > 100)) return 'Each share must be from 0 to 100.';
    if (Math.abs(shares.reduce((a, b) => a + b, 0) - 100) > 1e-6) return 'Shares must add up to 100%.';
    if (!(t.reserve >= 0 && t.reserve <= 100)) return 'Reserve must be from 0 to 100%.';
  }
  if (!isDate(settings.eidDate)) return 'Enter the Eid date.';
  return null;
}

const rs = (n) => 'Rs ' + n.toLocaleString('en-US');

// Returns an error message, or null when the entry may be saved.
function checkEntry(entry, ledger, settings, today) {
  const e = entry;
  if (e.type === 'reversal') return checkReversal(e, ledger, settings);
  if (!['capital', 'purchase', 'expense', 'sale', 'death', 'distribution', 'capital_return', 'reinvest'].includes(e.type)) {
    return 'Unknown entry type.';
  }
  if (!isDate(e.date)) return 'Enter a date.';
  if (e.date > today) return 'The date cannot be in the future.';
  if (e.date < '2026-01-01') return 'The date must be in 2026 or later.';
  if (e.type !== 'death' && !(Number.isSafeInteger(e.amount) && e.amount > 0)) {
    return 'Enter an amount in whole rupees, more than 0.';
  }
  const s = summary(ledger, settings);
  const partner = s.partners.find((p) => p.id === e.partnerId);
  if (PARTNER_TYPES.includes(e.type) && !partner) return 'Choose a partner.';
  if (e.type === 'capital' && partner.left) return `${partner.name} has left the partnership.`;

  if (e.type === 'purchase') {
    if (!e.animalId) return 'The animal is missing.';
    if (s.animals.has(e.animalId)) return 'This animal already has a purchase.';
    if (e.species !== undefined && !(e.species in SPECIES)) return 'Choose sheep, goat or cattle.';
  }
  if (e.group !== undefined && (e.type !== 'expense' || e.animalId || !(e.group in SPECIES))) return 'Choose which animals this cost is for.';
  if (e.type === 'sale' || e.type === 'death' || (e.type === 'expense' && e.animalId)) {
    const a = s.animals.get(e.animalId);
    if (!a) return 'Choose an animal.';
    if (e.date < a.bought) return 'The date is before this animal was bought.';
    if (e.type === 'expense' && a.exit && e.date > a.exit) return 'This animal had already left the farm on that date.';
    if (e.type !== 'expense') {
      if (a.status !== 'farm') return 'This animal is already ' + (a.status === 'sold' ? 'sold.' : 'recorded as dead.');
      const later = activeEntries(ledger).some((x) => x.animalId === e.animalId && x.type === 'expense' && x.date > e.date);
      if (later) return 'This animal has an expense after that date. Check the date.';
    }
  }
  if (e.type === 'expense' && e.days !== undefined && !(Number.isInteger(e.days) && e.days >= 1 && e.days <= 366)) {
    return 'Days covered must be from 1 to 366.';
  }

  if ((e.type === 'distribution' || e.type === 'reinvest') && e.amount > Math.max(partner.due, 0)) {
    return partner.due > 0
      ? `${partner.name} can take at most ${rs(partner.due)} of profit.`
      : `There is no profit for ${partner.name} yet. Only profit from sold animals can be shared.`;
  }
  if (e.type === 'capital_return' && e.amount > Math.max(partner.capitalNow, 0)) {
    return `${partner.name} has ${rs(Math.max(partner.capitalNow, 0))} of capital left.`;
  }
  if (OUTFLOWS.includes(e.type) && e.amount > s.cash) {
    return `Only ${rs(Math.max(s.cash, 0))} is recorded in hand. Add the money received first.`;
  }
  return null;
}

function checkReversal(e, ledger, settings) {
  const live = activeEntries(ledger);
  const target = live.find((x) => x.id === e.reverses);
  if (!target) return 'That entry is already reversed or missing.';
  if (!String(e.note || '').trim()) return 'Write why this is being reversed.';
  if (target.type === 'purchase' && live.some((x) => x.animalId === target.animalId && x.id !== target.id)) {
    return 'Reverse this animal’s sale, death or expenses first.';
  }
  const after = summary([...ledger, e], settings);
  if (after.cash < 0) return 'Reversing this would leave less than zero money in hand.';
  return null;
}

// Settings after a partner has left: later animals no longer involve that partner.
function leavePartner(id, ledger, settings, today) {
  const problem = cannotLeave(id, ledger, settings, today);
  if (problem) throw new Error(problem);
  const last = latestTerms(settings);
  const shares = { ...last.shares };
  delete shares[id];
  const terms = applyTerms(settings, ledger, { ...last, shares, from: today > last.from ? today : last.from });
  return { ...settings, terms, partners: settings.partners.map((p) => (p.id === id ? { ...p, left: today } : p)) };
}

// A backup is only accepted when every record has a safe, complete shape and the books add up.
function checkBackup(data) {
  const id = (x) => typeof x === 'string' && /^[\w-]{1,80}$/.test(x);
  if (!data || !Array.isArray(data.ledger) || typeof data.animals !== 'object') return 'This is not a backup file from this app.';
  const types = ['capital', 'purchase', 'expense', 'sale', 'death', 'distribution', 'capital_return', 'reinvest', 'reversal'];
  if (!data.ledger.every((e) => e && id(e.id) && types.includes(e.type) && isDate(e.date) && Number.isSafeInteger(e.amount) && e.amount >= 0)) {
    return 'A money entry in this file is damaged.';
  }
  if (new Set(data.ledger.map((e) => e.id)).size !== data.ledger.length) return 'The file has the same entry twice.';
  if (!Object.values(data.animals).every((a) => a && id(a.id) && typeof a.tag === 'string')) return 'An animal record in this file is damaged.';
  if (!Object.keys(data.days || {}).every(isDate) || !Object.keys(data.papers || {}).every(id)) return 'This file is damaged.';
  if (!Object.keys(data.feeds || {}).every(id) || !(data.moves || []).every((m) => m && id(m.id) && isDate(m.date) && Number.isFinite(m.qty) && m.qty >= 0)) return 'A feed record in this file is damaged.';
  const settings = normalizeSettings(data.settings || {});
  if (checkSettings(settings)) return 'The partner settings in this file are damaged.';
  if (summary(data.ledger, settings).cash < 0) return 'The money in this file does not add up.';
  return null;
}

// Youngest age for Qurbani on Eid day (Hanafi view): goat one year, cattle two years, sheep one
// year, or six months if it looks a full year old. A scholar must still check the animal.
function eidAge(born, eidDate, species = 'sheep') {
  if (!isDate(born) || !isDate(eidDate)) return { level: 'unknown', months: null };
  const days = daysBetween(born, eidDate);
  const months = Math.round((days / 30.44) * 10) / 10;
  if (days >= (species === 'cattle' ? 709 : 355)) return { level: 'full-year', months };
  if (species === 'sheep' && days >= 178) return { level: 'six-months', months };
  return { level: 'too-young', months };
}

// Agreement and receipt texts. A missing answer prints as a blank line to fill by hand;
// nothing is assumed. ID card numbers and signatures are written on paper, never stored.
const BLANK = '______________';
const PAPERS = {
  partnership: 'Partnership agreement',
  purchase: 'Animal purchase agreement',
  sale: 'Animal sale agreement',
  receipt: 'Money receipt',
  exit: 'Partner leaving settlement',
};

const v = (x) => (String(x ?? '').trim() ? String(x).trim() : BLANK);
const cash = (n) => (Number.isFinite(n) ? 'Rs ' + Math.round(n).toLocaleString('en-US') : 'Rs ' + BLANK);
const DOES = { money: 'provides money', work: 'does the work of the business', both: 'provides money and also works' };

function buildPaper(type, d) {
  const b = [];
  const add = (t, text) => b.push({ t, text });
  const p = (text) => add('p', text);
  const li = (text) => add('li', text);
  let n = 0;
  const h = (text) => add('h', `${++n}. ${text}`);
  const person = (who) => `${v(who.name)}, son/daughter of ${v(who.fatherName)}, address ${v(who.address)}, phone ${v(who.phone)}, CNIC ${BLANK}`;
  const sign = (label, name) => add('sign', `${label}: ${v(name)}`);
  const f = d.fields || {};

  add('title', PAPERS[type]);
  add('note', 'Draft. Have a Pakistani lawyer and a Shariah scholar check it before anyone signs.');
  p(`Made on ${v(d.date)} at ${v(f.place)}.`);

  if (type === 'partnership') {
    const t = d.terms;
    const money = d.partners.filter((x) => x.kind !== 'work').map((x) => x.name).join(', ');
    h('Partners');
    for (const x of d.partners) li(`${person(x)}. This partner ${DOES[x.kind]}.`);
    h('Business');
    p(`Name: ${v(f.business)}. The business buys, rears and sells sheep and lambs. Goats, cattle, breeding, fodder or trading are added only when all partners agree in writing.`);
    p(`It starts on ${v(f.start)} and continues until ${v(f.until)}. Land, shed, water and fodder are provided by ${v(f.premises)}.`);
    h('Capital');
    p(`Planned capital: ${v(f.capital)}. Money actually received and recorded in the register up to the date of this agreement:`);
    for (const x of d.partners) li(`${x.name}: ${cash(x.capital)}`);
    p('Capital stays the property of the partner who gave it and is not profit. Any further capital is recorded with a receipt. Land, animals, tools or labour are not counted as capital unless their value is agreed here in writing.');
    h('Profit');
    for (const x of d.partners) li(`${x.name}: ${t.shares[x.id] || 0}% of net profit`);
    p('Net profit means money actually received from sales, less the price of the animals and all business expenses, after earlier losses of the same period of terms are covered. Value of unsold animals is not profit and is not shared.');
    p(`Profit is calculated and shared ${v(f.payWhen)}.` + (t.reserve ? ` Before sharing, ${t.reserve}% of net profit is kept in the business as a reserve.` : ' No reserve is kept unless all partners agree in writing.'));
    p('A partner may leave profit in the business as capital; this is recorded for that partner only. No partner is promised a fixed amount or a guaranteed return.');
    p('The profit or loss on each animal follows the terms in force on the day it was bought.');
    h('Loss');
    p(t.lossRule === 'capital'
      ? `A loss of money is carried by the partners who put in money (${v(money)}), in proportion to the money each put in. A partner who only works loses the value of that work and pays no money.`
      : 'A loss is shared by the partners in the same percentages as profit.');
    p('A loss caused by a partner’s negligence, dishonesty or breach of this agreement is paid by that partner. A death or theft must first be looked into fairly, hearing that partner.');
    h('Work and duties');
    p('The working partner looks after the animals daily, keeps the register and receipts, gets veterinary care when needed and uses business money only for the business.');
    p(`Salary for the working partner: ${v(f.salary)}. Own money spent for the business is repaid: ${v(f.reimburse)}.`);
    p(`One partner alone may spend up to ${v(f.limit)} at a time. A larger amount, a loan, or a sale on credit needs written consent of the others.`);
    p(`A death, theft or serious sickness of an animal is reported to all partners within ${v(f.report)}.`);
    h('Records');
    p('Every partner may see the register, receipts and animals at any reasonable time. Entries are not deleted; a mistake is reversed and entered again.');
    h('New partner, leaving, death or incapacity');
    p('A new partner joins only with written consent of all partners and a new version of this agreement. New shares apply only to animals bought after the date written in it.');
    p(`A partner who wishes to leave gives ${v(f.notice)} written notice. Accounts are settled from actual sales and records. On death or incapacity of a partner, the accounts are settled with the lawful heirs or representative according to law and Shariah.`);
    h('Disputes and law');
    p(`Partners first try to settle a dispute by talking, then before ${v(f.mediator)}. Otherwise the courts at ${v(f.court)} have jurisdiction. This agreement follows the law of Pakistan and the principles of Shariah.`);
    h('Changes');
    p('A change is valid only when written and signed by all partners. Signed earlier versions are kept.');
    add('gap', '');
    for (const x of d.partners) sign('Partner', x.name);
  } else if (type === 'purchase' || type === 'sale') {
    const buying = type === 'purchase';
    const other = { name: f.name, fatherName: f.father, address: f.address, phone: f.phone };
    const us = `${v(f.ourName)} for ${v(f.business)}`;
    h('Parties');
    li(`Seller: ${buying ? person(other) : us}`);
    li(`Buyer: ${buying ? us : person(other)}`);
    h('Animal');
    const a = d.animal || {};
    p(`Ear tag ${v(a.tag)}, ${a.species || 'sheep'}, breed ${v(a.breed)}, ${v(a.gender)}, born ${v(a.born)}${a.guess ? ' (estimate)' : ''}, weight ${v(a.kg ? a.kg + ' kg' : '')}.`);
    h('Price and delivery');
    p(`Price ${cash(d.price)}. Advance paid ${v(f.advance)}. Balance ${v(f.balance)}, to be paid by ${v(f.due)}. Delivery on ${v(f.delivery)} at ${v(f.deliveryPlace)}.`);
    h('Promises and risk');
    p('The seller states that the animal is the seller’s own, is not stolen or pledged, and that every known sickness, injury or defect is written here: ' + v(f.defects) + '.');
    p('The buyer has seen the animal. Care and risk pass to the buyer when the animal is handed over. If the sale is cancelled before that, the advance is dealt with as follows: ' + v(f.cancel) + '.');
    p('This paper is not a veterinary certificate or a ruling that the animal is fit for Qurbani. The buyer should ask a qualified scholar.');
    add('gap', '');
    sign('Seller', buying ? f.name : f.ourName);
    sign('Buyer', buying ? f.ourName : f.name);
  } else if (type === 'receipt') {
    const e = d.entry || {};
    h('Receipt');
    p(`Received ${cash(e.amount)} from ${v(d.partner?.name)} as capital for ${v(f.business)}, on ${v(e.date)}, by ${v(e.method)}. Register reference: ${v(e.id)}.`);
    p('This money is capital of the partner named above. It is not a loan with interest and no fixed return is promised.');
    add('gap', '');
    sign('Given by', d.partner?.name);
    sign('Received by', f.ourName);
  } else if (type === 'exit') {
    const x = d.partner || {};
    h('Settlement');
    p(`${person(x)} leaves ${v(f.business)} on ${v(f.leaveDate)}.`);
    li(`Capital put in: ${cash(x.capital)}`);
    li(`Profit kept as capital: ${cash(x.reinvested)}`);
    li(`Capital already returned: ${cash(x.returned)}`);
    li(`Loss carried: ${cash(x.loss)}`);
    li(`Capital still owed to the partner: ${cash(x.capitalNow)}`);
    li(`Profit earned: ${cash(x.profit)}; already paid: ${cash(x.paid)}; ${x.due < 0 ? 'taken too much: ' + cash(-x.due) : 'still due: ' + cash(x.due)}`);
    p(`These figures come from the register on the date above. Animals still unsold and their treatment: ${v(f.unsold)}. Payment of the amount owed will be made by ${v(f.due)}.`);
    p('When the amounts above are paid and received in full, the leaving partner has no further claim except as written here.');
    add('gap', '');
    sign('Leaving partner', x.name);
    for (const o of d.others || []) sign('Partner', o.name);
  }
  sign('Witness 1', f.witness1);
  sign('Witness 2', f.witness2);
  return b;
}

// Differences between the app's current terms and the last signed partnership agreement.
function termsMatch(paper, terms) {
  const s = paper?.terms;
  if (!s) return false;
  const ids = new Set([...Object.keys(s.shares), ...Object.keys(terms.shares)]);
  return [...ids].every((id) => (s.shares[id] || 0) === (terms.shares[id] || 0))
    && s.lossRule === terms.lossRule && (s.reserve || 0) === (terms.reserve || 0);
}

// A small A4 PDF writer (Helvetica, Latin letters only). Works offline with no libraries.
const WIDTHS = ('278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 ' +
  '1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 ' +
  '556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584').split(' ').map(Number);

const latin = (s) => String(s ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
  .replace(/[–—−]/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');

const width = (text, size, bold) => [...text].reduce((s, c) => s + (WIDTHS[c.charCodeAt(0) - 32] || 556), 0) * size * (bold ? 1.08 : 1) / 1000;

function wrap(text, size, bold, max) {
  const lines = [];
  let line = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (width(word, size, bold) > max) { // very long word
      let cut = word.length - 1;
      while (width(word.slice(0, cut), size, bold) > max) cut--;
      if (line) { lines.push(line); line = ''; }
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    const next = line ? line + ' ' + word : word;
    if (width(next, size, bold) > max) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function makePdf(blocks, footer = '') {
  const W = 595, H = 842, M = 56, pages = [[]];
  let y = H - M;
  const room = (need) => { if (y - need < M + 24) { pages.push([]); y = H - M; } };
  const out = (text, x, size, bold) => pages[pages.length - 1].push(
    `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y.toFixed(1)} Td (${text.replace(/[\\()]/g, '\\$&')}) Tj ET`);
  const styles = { title: [17, true, 0, 10], h: [12, true, 0, 4], p: [11, false, 0, 6], li: [11, false, 14, 3], note: [9.5, false, 0, 8] };
  const signHeight = (b) => wrap(latin(b.text), 11, true, W - 2 * M).length * 15 + 62;
  for (const [i, b] of blocks.entries()) {
    if (b.t === 'sign' && blocks[i - 1]?.t !== 'sign') {
      const all = blocks.slice(i).filter((x) => x.t === 'sign').reduce((s, x) => s + signHeight(x), 0);
      if (all <= H - 2 * M - 24) room(all);
    }
    if (b.t === 'gap') { y -= 10; continue; }
    if (b.t === 'sign') { // keep a whole signature block on one page
      const name = wrap(latin(b.text), 11, true, W - 2 * M);
      room(name.length * 15 + 62);
      y -= 8;
      for (const l of name) { y -= 15; out(l, M, 11, true); }
      y -= 24; out('Signature: ____________________     Thumb mark: __________', M, 10.5, false);
      y -= 22; out('CNIC: ________________________     Date: ________________', M, 10.5, false);
      continue;
    }
    const [size, bold, indent, after] = styles[b.t] || styles.p;
    const lines = wrap(latin(b.text), size, bold, W - 2 * M - indent);
    if (b.t === 'h') room(size * 4); // never leave a heading alone at the foot
    lines.forEach((l, i) => {
      room(size * 1.4);
      y -= size * 1.4;
      if (b.t === 'li' && i === 0) out('-', M + 3, size, false);
      out(l, M + indent, size, bold);
    });
    y -= after;
  }
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ];
  pages.forEach((ops, i) => {
    const foot = latin(`${footer}   Page ${i + 1} of ${pages.length}`).replace(/[\\()]/g, '\\$&');
    const stream = ops.join('\n') + `\nBT /F1 8.5 Tf ${M} 32 Td (${foot}) Tj ET`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => { const at = pdf.length; pdf += `${i + 1} 0 obj\n${body}\nendobj\n`; return at; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Uint8Array.from(pdf, (c) => c.charCodeAt(0));
}

// Feed stock. Movements are only added, never edited. Money is counted once, in the ledger,
// when feed is bought; using feed changes stock only.
const FEED_KINDS = { bought: 'Bought', grown: 'Grown on own land', used: 'Fed to animals', waste: 'Wasted or spoiled', count_up: 'Count correction (more)', count_down: 'Count correction (less)' };
const INWARD = ['bought', 'grown', 'count_up'];
const units = (q) => Math.round(q * 100); // work in hundredths so decimals add up exactly

function activeMoves(moves, ledger) {
  const undone = new Set(moves.filter((m) => m.kind === 'reversal').map((m) => m.reverses));
  const reversedMoney = new Set(ledger.filter((e) => e.type === 'reversal').map((e) => e.reverses));
  const money = new Set(ledger.map((e) => e.id));
  return moves.filter((m) => m.kind !== 'reversal' && !undone.has(m.id)
    && (!m.entryId || (money.has(m.entryId) && !reversedMoney.has(m.entryId))))
    .sort((a, b) => a.date.localeCompare(b.date) || (INWARD.includes(b.kind) - INWARD.includes(a.kind)) || (a.at || 0) - (b.at || 0));
}

function stockOf(moves, ledger, feedId) {
  return activeMoves(moves, ledger).filter((m) => m.feedId === feedId)
    .reduce((s, m) => s + (INWARD.includes(m.kind) ? units(m.qty) : -units(m.qty)), 0) / 100;
}

// True when, in date order, no feed is ever used before it was there.
function stockHolds(moves, ledger) {
  const have = {};
  for (const m of activeMoves(moves, ledger)) {
    have[m.feedId] = (have[m.feedId] || 0) + (INWARD.includes(m.kind) ? units(m.qty) : -units(m.qty));
    if (have[m.feedId] < 0) return false;
  }
  return true;
}

function checkMove(move, moves, ledger, today) {
  const m = move;
  if (m.kind === 'reversal') {
    if (!activeMoves(moves, ledger).some((x) => x.id === m.reverses)) return 'That record is already reversed or missing.';
    if (!String(m.note || '').trim()) return 'Write why this is being reversed.';
    return stockHolds([...moves, m], ledger) ? null : 'This feed has already been used. Reverse the later use first.';
  }
  if (!(m.kind in FEED_KINDS)) return 'Unknown kind of record.';
  if (!m.feedId) return 'Choose a feed.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(m.date || '') || m.date > today || m.date < '2026-01-01') return 'Enter a date from 2026 up to today.';
  if (!(m.qty > 0 && m.qty <= 1000000) || Math.abs(m.qty * 100 - units(m.qty)) > 1e-6) return 'Enter a quantity above 0, with at most 2 decimals.';
  if (['waste', 'count_up', 'count_down'].includes(m.kind) && !String(m.note || '').trim()) return 'Write the reason.';
  if (!INWARD.includes(m.kind)) {
    // the money entry of a bought record is checked separately, so only outward moves can break stock
    if (!stockHolds([...moves, m], ledger)) {
      return `Not enough in stock on that date. In stock now: ${stockOf(moves, ledger, m.feedId)}.`;
    }
  }
  return null;
}

// Days of stock left at the recent rate. Returns null until there is enough real data.
function daysLeft(moves, ledger, feedId, today) {
  const day = (d) => Date.parse(d + 'T00:00:00Z') / 86400000;
  const used = activeMoves(moves, ledger).filter((m) => m.feedId === feedId && m.kind === 'used' && day(today) - day(m.date) < 14 && m.date <= today);
  if (new Set(used.map((m) => m.date)).size < 5) return null;
  const span = day(today) - day(used[0].date) + 1;
  const perDay = used.reduce((s, m) => s + m.qty, 0) / span;
  return Math.floor(stockOf(moves, ledger, feedId) / perDay);
}

// Totals by feed for one month ('2027-01').
function monthFeed(moves, ledger, month) {
  const out = {};
  for (const m of activeMoves(moves, ledger)) {
    if (!m.date.startsWith(month)) continue;
    const row = (out[m.feedId] ||= { bought: 0, grown: 0, used: 0, waste: 0, count_up: 0, count_down: 0 });
    row[m.kind] = (units(row[m.kind]) + units(m.qty)) / 100;
  }
  return out;
}

// Repeating jobs and animal growth plans.
const EVERY = { day: 'Every day', week: 'Every week', month: 'Every month', year: 'Every year', once: 'Only once' };
const utc = (d) => new Date(d + 'T00:00:00Z');
const plus = (d, n) => new Date(utc(d).getTime() + n * 86400000).toISOString().slice(0, 10);

// Is this job due on this date? 'date' on the job is its first date and fixes the weekday or day.
function isDue(job, date) {
  if (job.from && date < job.from) return false;
  if (job.until && date >= job.until) return false;
  const every = job.every || 'day';
  if (every === 'day') return true;
  if (every === 'once') return date === job.date;
  if (date < job.date) return false;
  const a = utc(job.date), b = utc(date);
  if (every === 'week') return a.getUTCDay() === b.getUTCDay();
  const last = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + 1, 0)).getUTCDate();
  if (b.getUTCDate() !== Math.min(a.getUTCDate(), last)) return false;
  return every === 'month' || a.getUTCMonth() === b.getUTCMonth();
}

// Every due date of the non-daily jobs between two dates.
function occurrences(jobs, from, to) {
  const list = [];
  const periodic = jobs.filter((j) => j.every && j.every !== 'day');
  for (let d = from; d <= to; d = plus(d, 1)) {
    for (const job of periodic) if (isDue(job, d)) list.push({ date: d, job });
  }
  return list;
}

// The six management stages from the business brief. No feed amounts or medicines on purpose.
const STAGES = [
  ['Arrival and adaptation', 'Record purchase and first weight, inspect on arrival, follow the vet’s quarantine steps, watch appetite, give clean water, set up a feeding plan.'],
  ['Early growth', 'Watch appetite, record feeding, check body condition, weigh, watch health, check feed stock.'],
  ['Growth development', 'Feed to the approved plan, check weight gain and body condition, record vet visits, keep the shed clean.'],
  ['Continued growth', 'Review development, feed use, weight gain, health records and cost of each animal.'],
  ['Market preparation', 'Check body condition and weight, check health, find out market prices and buyer demand, compare sale timing.'],
  ['Final assessment and sale decision', 'Final health check and weight, work out total cost, decide on sale, record the real sale.'],
];
const PLAN_LENGTHS = [30, 90, 120, 150, 180, 270, 365];

const stageDates = (start, days) => STAGES.map((_, i) => plus(start, Math.floor((i * days) / STAGES.length)));
const planEnd = (plan) => plus(plan.start, plan.days);

function checkPlan(plan) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(plan.start || '')) return 'Enter the start date.';
  if (!(Number.isInteger(plan.days) && plan.days >= 6 && plan.days <= 730)) return 'Length must be from 6 to 730 days.';
  if (plan.targetKg !== null && !(plan.targetKg > 0 && plan.targetKg < 1500)) return 'Check the target weight.';
  const d = plan.stages;
  if (d.length !== STAGES.length || d.some((x) => !/^\d{4}-\d{2}-\d{2}$/.test(x || ''))) return 'Every stage needs a date.';
  if (d[0] !== plan.start || d.some((x, i) => i && x <= d[i - 1]) || d[d.length - 1] >= planEnd(plan)) return 'Stage dates must be in order, starting on the start date and ending inside the plan.';
  return null;
}

// -1 before the plan starts, 0..5 during it, 6 when finished.
function stageAt(plan, date) {
  if (date >= planEnd(plan)) return STAGES.length;
  return plan.stages.reduce((found, d, i) => (d <= date ? i : found), -1);
}
