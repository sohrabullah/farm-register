/* ---------- medicine guide and feeding planner ---------- */
const care = { tab: 'signs', species: 'goat', age: 'adult', signs: [], cat: '', find: '', feed: null, result: null };
const segment = (items, active, act) => `<div class="seg">${items.map(([k, t]) => `<button type="button" data-care="${act}" data-id="${k}" aria-pressed="${active === k}">${t}</button>`).join('')}</div>`;
const chips = (items, on, act) => `<div class="picks">${items.map(([k, t]) => `<button type="button" data-care="${act}" data-id="${k}" aria-pressed="${on(k)}">${t}</button>`).join('')}</div>`;
const outLink = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
const VET_NOTE = '<p class="note">A guide only, not a prescription. A vet must examine a sick animal, choose the medicine and the dose.</p>';
// estimated prices are what this farm typed in; the app never invents one
const medPrice = (id) => state.saved.medPrices?.[id] || '';

const medLine = (x) => `<button type="button" class="card list-button" data-do="open" data-sheet="medicine" data-id="${x.id}">
  <span class="row"><b>${esc(x.name)}</b>${x.rx ? '<span class="chip warn">Vet only</span>' : ''}</span><small>${esc(x.cat)} · ${esc(x.use)}</small></button>`;

function medicineList() {
  const words = care.find.toLowerCase().split(/\s+/).filter(Boolean);
  const list = MEDICINES.filter((x) => (!care.cat || x.cat === care.cat) && x.species.includes(care.species)
    && words.every((w) => (x.name + ' ' + x.use + ' ' + x.cat).toLowerCase().includes(w)));
  return list.map(medLine).join('') || '<div class="card">Nothing matches. Clear the search or pick another group.</div>';
}

function signResults() {
  if (!care.signs.length) return '<div class="card">Tap the signs you can see.</div>';
  const found = matchSigns(care.signs, care.species);
  return (needsVetNow(care.signs) ? '<p class="note bad-note"><b>Call a vet now.</b> One of these signs can mean an emergency.</p>' : '') +
    (ageCautions(care.age) ? `<p class="note">${ageCautions(care.age)}</p>` : '') +
    (found.length ? found.map((x) => `<div class="card"><div class="row"><b>${esc(x.title)}</b><span class="chip ${x.urgent === 2 ? 'bad' : 'warn'}">${x.urgent === 2 ? 'Urgent' : 'Soon'}</span></div>
      <small>Matches: ${x.hits.map((s) => SIGNS[s].toLowerCase()).join(', ')}</small><p>${esc(x.steps)}</p>
      <details><summary>What a vet may consider</summary>${x.meds.map((id) => medLine(MEDICINES.find((y) => y.id === id))).join('')}</details></div>`).join('')
      : '<div class="card">No condition in this guide fits these signs. Ask a vet.</div>') +
    '<small>Several illnesses look alike. This list does not say which one your animal has.</small>';
}

VIEWS.medicines = () => {
  const species = Object.entries(MED_SPECIES);
  return `<h2>Medicine guide</h2>${VET_NOTE}
    ${segment([['signs', 'By signs'], ['list', 'All medicines']], care.tab, 'tab')}
    <label for="medSpecies">Animal</label><select id="medSpecies" data-care-set="species">${species.map(([k, t]) => `<option value="${k}" ${k === care.species ? 'selected' : ''}>${t}</option>`).join('')}</select>` +
    (care.tab === 'signs'
      ? `<label for="medAge">Age or condition</label><select id="medAge" data-care-set="age">${MED_AGES.map(([k, t]) => `<option value="${k}" ${k === care.age ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <h2>What do you see?</h2>${chips(Object.entries(SIGNS), (k) => care.signs.includes(k), 'sign')}
        ${care.signs.length ? '<div class="actions"><button type="button" data-care="clear">Clear signs</button></div>' : ''}<h2>Possible causes</h2>${signResults()}`
      : `<label for="medCat">Group</label><select id="medCat" data-care-set="cat">${['', ...MED_CATS].map((k) => `<option value="${k}" ${k === care.cat ? 'selected' : ''}>${k || 'All groups'}</option>`).join('')}</select>
        <label for="medFind">Search</label><input id="medFind" type="search" value="${esc(care.find)}" placeholder="e.g. worms, cough, bloat"><div id="medList">${medicineList()}</div>`);
};

SHEETS.medicine = {
  title: (id) => MEDICINES.find((x) => x.id === id)?.name || 'Medicine', saveLabel: 'Save price',
  canSave: () => can('finance.edit'),
  body(id) {
    const x = MEDICINES.find((y) => y.id === id);
    if (!x) return '';
    const line = (label, text) => `<p><b>${label}</b><br>${esc(text)}</p>`;
    return line('Group', x.cat) + line('Used for', x.use) + line('Animals', x.species.map((s) => MED_SPECIES[s]).join(', ') + ' (young animals only on a vet’s word)') +
      line('Dose reference', x.dose || NO_DOSE) + line('How it is given', x.route) + line('Precautions', x.care) +
      line('Withdrawal before meat or milk', x.cat === 'Vaccines' ? 'Read the vaccine label.' : x.wd || NO_WITHDRAWAL) +
      (can('finance.view') ? field('medprice', 'Estimated price in rupees (your local shop)', 'text', medPrice(id), `inputmode="numeric" ${can('finance.edit') ? '' : 'readonly'}`) : '') +
      (x.src ? `<p><small>Source: ${x.src.split(' ').map((k) => outLink(MED_SOURCES[k][1], MED_SOURCES[k][0])).join(' · ')}</small></p>`
        : '<p><small>General veterinary practice. Confirm with your vet.</small></p>') + VET_NOTE;
  },
  async save(id) {
    if (val('medprice') && !(num('medprice') > 0)) throw new Error('Write the price in whole rupees, or leave it empty.');
    await saveSettings({ medPrices: { ...state.saved.medPrices, [id]: val('medprice') ? num('medprice') : 0 } });
    render();
  },
};

/* ---------- feeding ---------- */
const feedStart = () => ({ animal: '', species: 'sheep', months: 6, kg: 25, state: 'grow', health: 'ok', milk: '', target: '', rich: '', green: '', intake: '' });
const monthsOld = (born) => (born ? Math.max(0, Math.floor(daysBetween(born, today()) / 30.44)) : '');
const lastWeight = (a) => [...(a?.weights || [])].sort((x, y) => x.date.localeCompare(y.date)).pop();
// the price per kg from the latest purchase of a matching feed in stock, so it need not be typed twice
function boughtPrices() {
  const words = { green: ['green', 'berseem', 'lucerne', 'alfalfa'], dry: ['straw', 'hay', 'bhoosa', 'dry'], bran: ['bran', 'chokar'], maize: ['maize', 'corn', 'makai'], barley: ['barley', 'jau'],
    cake: ['cake', 'khal'], commercial: ['wanda', 'commercial', 'pellet'], mineral: ['mineral', 'salt'] };
  const kilos = { kg: 1, maund: 40, mann: 40, ton: 1000, tonne: 1000 };
  const out = {};
  const bought = activeMoves(moves(), ledger()).filter((m) => m.kind === 'bought');
  for (const [key, list] of Object.entries(words)) {
    for (const m of bought) {
      const f = state.feeds[m.feedId];
      const per = kilos[String(f?.unit).toLowerCase()];
      const paid = ledger().find((e) => e.id === m.entryId)?.amount;
      if (per && paid && m.qty > 0 && list.some((w) => f.name.toLowerCase().includes(w))) out[key] = Math.round((paid / (m.qty * per)) * 100) / 100;
    }
  }
  return out;
}
const feedPriceOf = () => ({ ...(can('finance.view') ? boughtPrices() : {}), ...Object.fromEntries(Object.entries(state.saved.feedPrices || {}).filter(([, v]) => v > 0)) });
const kgAndG = (kg) => { const g = Math.round(kg * 1000); return kg >= 1 ? `${kg.toFixed(2)} kg <small>(${g} g)</small>` : `${g} g <small>(${(g / 1000).toFixed(3)} kg)</small>`; };

function rationResult() {
  const f = care.feed, x = { ...f, months: Number(f.months), kg: Number(f.kg), milk: Number(f.milk), intake: Number(f.intake) };
  const bad = f.months === '' ? ['months'] : checkRation(x);
  if (bad) return `<div class="card">Fill in the age and weight to see the ration.</div>`;
  const r = ration(x);
  const prices = feedPriceOf(), cost = rationCost(r.rows, prices);
  const animal = state.animals[f.animal];
  const gain = gainOf(animal?.weights);
  const eid = f.state === 'eid' && r.group !== 'newborn' && r.group !== 'suckling' ? eidPlan({ species: f.species, kg: x.kg, target: Number(f.target), today: today(), eid: settings().eidDate }) : null;
  return `<div class="card"><b>${esc(RATION_SPECIES[f.species])}, ${esc(AGE_GROUPS[r.group].toLowerCase())}, ${esc(x.kg)} kg</b>
    ${r.rows.length ? `<table class="ration"><tr><th>Feed</th><th>Each day</th><th>30 days</th></tr>${r.rows.map((row) => `<tr><td>${row.name}</td><td>${kgAndG(row.kg)}</td><td>${(row.kg * 30).toFixed(row.kg * 30 < 10 ? 2 : 0)} kg</td></tr>`).join('')}</table>
      <small>Dry matter about ${r.dry.toFixed(2)} kg a day. Weights of fodder are as fed, wet included.</small>
      ${can('finance.view') ? `<p><b>Feed cost: ${cost.day ? money(cost.day) + ' a day, ' + money(cost.month) + ' for 30 days' : 'add prices below'}</b>${cost.missing.length ? `<br><small>No price yet for: ${cost.missing.join(', ')}. The cost shown leaves them out.</small>` : ''}</p>` : ''}` : ''}
    ${r.water ? `<p>${r.water}</p>` : ''}${r.notes.map((n) => `<p class="note">${esc(n)}</p>`).join('')}</div>` +
    (eid ? `<div class="card"><b>Eid plan</b> <small>Eid date ${esc(niceDate(settings().eidDate))}</small>
      ${eid.error ? `<p class="note">${eid.error}</p>` : `<p>${eid.days} days left.${eid.perDay ? ` To reach ${esc(f.target)} kg it must gain <b>${Math.round(eid.perDay * 1000)} g a day</b>.` : ' Write a target weight above the present weight to see the gain needed.'}</p>
      ${eid.warning ? `<p class="note bad-note">${eid.warning}</p>` : ''}
      ${cost.day && can('finance.view') ? `<p>Feed until Eid, at today’s ration: <b>${money(cost.day * eid.days)}</b></p>` : ''}
      <small>Weigh every 2 weeks and calculate again: the ration grows with the animal.</small>`}</div>` : '') +
    (animal ? `<div class="card"><b>Weight record, tag ${esc(animal.tag)}</b><p>${gain ? `${gain.change >= 0 ? 'Gained' : 'Lost'} ${Math.abs(gain.change).toFixed(1)} kg in ${gain.days} days: <b>${Math.round(gain.perDay * 1000)} g a day</b>.` : 'Two weighings on different days are needed to show the gain.'}</p>
      ${(animal.weights || []).slice().sort((a, b) => a.date.localeCompare(b.date)).slice(-6).map((w) => `<div class="row"><small>${esc(niceDate(w.date))}</small><small>${esc(w.kg)} kg</small></div>`).join('')}
      <div class="actions"><button type="button" data-do="open" data-sheet="weight" data-id="${esc(f.animal)}">Add weight</button></div></div>` : '');
}

VIEWS.feeding = () => {
  care.feed ||= feedStart();
  const f = care.feed, mine = can('animals.view') ? onFarm() : [];
  const pick = (id, label, options, value) => `<label for="${id}">${label}</label><select id="${id}" data-feed="${id.slice(2)}">${options.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const box = (id, label, value, extra = '') => `<label for="${id}">${label}</label><input id="${id}" data-feed="${id.slice(2)}" type="text" inputmode="decimal" value="${esc(value)}" ${extra}>`;
  return `<h2>Feeding planner</h2><p class="note">Starting estimates from published guides. Breed, fodder quality and weather change the need: watch the animal and ask a nutritionist for a large flock.</p>
    <div class="card">${mine.length ? pick('r_animal', 'Use one of my animals', [['', 'No, I will type'], ...mine.map((a) => [a.id, kindAndTag(a)])], f.animal) : ''}
    ${pick('r_species', 'Animal', Object.entries(RATION_SPECIES), f.species)}${box('r_months', 'Age in months', f.months)}${box('r_kg', 'Weight now in kg', f.kg)}
    ${pick('r_state', 'Purpose or condition', STATES, f.state)}${pick('r_health', 'Health', HEALTH, f.health)}
    ${f.state === 'milking' ? box('r_milk', 'Milk a day in litres', f.milk) : ''}${f.state === 'eid' ? box('r_target', 'Target weight by Eid in kg', f.target) : ''}
    <details><summary>Change the estimate</summary>${box('r_intake', 'Dry feed as % of body weight', f.intake, `placeholder="${DEFAULTS[f.species][f.state][0]}"`)}${box('r_rich', 'Grain-type part of the dry feed, % (60 at most)', f.rich, `placeholder="${DEFAULTS[f.species][f.state][1]}"`)}
    ${box('r_green', 'Green part of the fodder, %', f.green, `placeholder="${DEFAULT_GREEN}"`)}</details></div>
    <div id="ration" aria-live="polite">${rationResult()}</div>
    ${can('finance.edit') ? '<div class="actions"><button type="button" data-do="open" data-sheet="feedPrices">Feed prices per kg</button></div>' : ''}
    <p><small>Sources: ${RATION_SOURCES.map(([t, u]) => outLink(u, t)).join(' · ')}. The grain mix and shares are adjustable starting points, not a rule.</small></p>`;
};

SHEETS.feedPrices = {
  title: 'Feed prices per kg',
  body() {
    const own = state.saved.feedPrices || {}, auto = boughtPrices();
    return '<p><small>Type the price of 1 kg. Empty uses your latest purchase on the Feed tab, when there is one.</small></p>' +
      FEEDS.map(([k, label]) => field('p_' + k, label, 'text', own[k] || '', `inputmode="decimal" placeholder="${auto[k] ? 'From purchases: ' + auto[k] : 'Rupees per kg'}"`)).join('');
  },
  async save() {
    const feedPrices = {};
    for (const [k, label] of FEEDS) {
      const v = val('p_' + k);
      if (!v) continue;
      if (!(Number(v) > 0 && Number(v) < 100000)) throw new Error(`Check the price of ${label}.`);
      feedPrices[k] = Number(v);
    }
    await saveSettings({ feedPrices });
    render();
  },
};

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-care]');
  if (!b) return;
  const { care: act, id } = b.dataset;
  if (act === 'tab') care.tab = id;
  else if (act === 'clear') care.signs = [];
  else if (act === 'sign') care.signs = care.signs.includes(id) ? care.signs.filter((s) => s !== id) : [...care.signs, id];
  render();
});
document.addEventListener('change', (ev) => {
  const set = ev.target.dataset?.careSet;
  if (set) { care[set] = ev.target.value; return render(); }
  const key = ev.target.dataset?.feed;
  if (!key || ev.target.tagName !== 'SELECT') return;
  care.feed[key] = ev.target.value;
  if (key === 'animal' && ev.target.value) {
    const a = state.animals[ev.target.value], w = lastWeight(a);
    Object.assign(care.feed, { species: speciesOf(a), months: monthsOld(a.born), kg: w ? w.kg : '', health: 'ok' });
  } else if (key !== 'animal' && ['species'].includes(key)) care.feed.animal = '';
  render();
});
// typing recalculates below without redrawing the boxes, so the keyboard stays open
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'medFind') { care.find = ev.target.value; $('medList').innerHTML = medicineList(); return; }
  const key = ev.target.dataset?.feed;
  if (!key || ev.target.tagName !== 'INPUT') return;
  care.feed[key] = ev.target.value.trim();
  $('ration').innerHTML = rationResult();
});
