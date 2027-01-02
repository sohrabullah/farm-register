/* ---------- bazar calendar, market map and weekly prices ---------- */
const bz = { tab: 'calendar', month: '', day: '', animal: '', kind: '', category: 'goat', market: '', side: 'sell', all: false,
  start: null, picking: false, view: null, target: '', routes: [], chosen: 0, note: '', busy: false, road: {} };
const online = () => Boolean(HOSTED && cloud?.refresh);
const bazarRemote = () => (online() ? pull('market_data') : {});
const bazar = () => remote.market_data?.data || { admin: false, markets: [], events: [], prices: [] };
const marketById = (id) => bazar().markets.find((m) => m.id === id);
const hasPoint = (m) => m && m.lat !== null && m.lat !== undefined;
const point = (m) => ({ lat: Number(m.lat), lng: Number(m.lng) });
const startPoint = () => bz.start || state.saved.farmAt || null;
const dayList = (m) => (m.days?.length ? m.days.map((d) => WEEKDAYS[d]).join(', ') : 'Day not confirmed');
const bzButton = (act, label, id = '', cls = '', extra = '') => `<button type="button" class="${cls}" data-bz="${act}" data-id="${esc(id)}" ${extra}>${label}</button>`;
const openSheetButton = (sheet, label, id = '', cls = '') => `<button type="button" class="${cls}" data-do="open" data-sheet="${sheet}" data-id="${esc(id)}">${label}</button>`;
const googleLink = (m) => {
  const a = startPoint();
  const to = hasPoint(m) ? `${m.lat},${m.lng}` : encodeURIComponent(`${m.name}, ${m.place}`);
  const url = hasPoint(m) || a ? `https://www.google.com/maps/dir/?api=1${a ? `&origin=${a.lat},${a.lng}` : ''}&destination=${to}&travelmode=driving`
    : `https://www.google.com/maps/search/?api=1&query=${to}`;
  return `<a class="button" href="${url}" target="_blank" rel="noopener noreferrer">${hasPoint(m) ? 'Navigate in Google Maps' : 'Search in Google Maps'}</a>`;
};
const marketChips = (m) => (!m.active ? '<span class="chip bad">Hidden</span>' : m.verified ? '<span class="chip good">Checked</span>' : '<span class="chip warn">Not checked yet</span>');

function statusLine() {
  if (!online()) return '<p class="note">The shared market list and prices need the online version with a login. The calendar dates below still work.</p>';
  const r = bazarRemote();
  if (r.error) return `<p class="note">${/could not find|does not exist/i.test(r.error) ? 'Markets and prices are not switched on in the online database yet.' : esc(r.error)}</p>`;
  return r.data ? '' : '<div class="card"><small>Loading…</small></div>';
}

/* ----- calendar ----- */
const shiftMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
function calendarTab() {
  bz.month ||= today().slice(0, 7);
  bz.day = bz.day.startsWith(bz.month) ? bz.day : today().startsWith(bz.month) ? today() : bz.month + '-01';
  const data = bazar(), events = eventList(data.events, settings().eidDate), markets = data.markets.filter((m) => m.active);
  const [y, m] = bz.month.split('-').map(Number), length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (weekdayOf(bz.month + '-01') + 6) % 7;
  let cells = '<span></span>'.repeat(lead);
  for (let d = 1; d <= length; d++) {
    const date = `${bz.month}-${String(d).padStart(2, '0')}`;
    const ev = eventsOn(events, date).length, open = markets.filter((x) => opensOn(x, date)).length;
    cells += `<button type="button" data-bz="day" data-id="${date}" aria-pressed="${date === bz.day}" class="${ev ? 'has-event' : ''}${date === today() ? ' is-today' : ''}"
      aria-label="${d}${open ? ', ' + open + ' markets' : ''}${ev ? ', event' : ''}">${d}${open ? `<i>${open}</i>` : ''}</button>`;
  }
  const open = markets.filter((x) => opensOn(x, bz.day)), that = eventsOn(events, bz.day);
  const upcoming = events.filter((e) => (e.ends || e.starts) >= today() && e.starts <= addDays(today(), 365));
  return `<div class="row">${bzButton('month', '‹', '-1', '', 'aria-label="Previous month"')}<b>${new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b>${bzButton('month', '›', '1', '', 'aria-label="Next month"')}</div>
    <div class="cal">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => `<b>${d}</b>`).join('')}${cells}</div>
    <small>A number shows how many markets open that day. An orange day has an event.</small>
    <h2>${esc(niceDate(bz.day))}, ${WEEKDAYS[weekdayOf(bz.day)]}</h2>
    ${that.map((e) => `<p class="note">${esc(e.title)}${e.expected ? ' (expected date)' : ''}</p>`).join('')}
    ${open.map((x) => `<div class="card"><div class="row"><b>${esc(x.name)}</b>${marketChips(x)}</div><small>${esc(x.place)} · ${esc(x.hours || 'Hours not confirmed')}</small></div>`).join('') || '<div class="card"><small>No market with a confirmed day on this weekday.</small></div>'}
    <h2>Market days each week</h2><div class="card">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<div class="row"><b>${WEEKDAYS[d]}</b><small style="text-align:right">${markets.filter((x) => x.days.includes(d)).map((x) => esc(x.name)).join(', ') || '—'}</small></div>`).join('')}</div>
    <small>Only days the administrator has entered are shown. ${markets.filter((x) => !x.days.length).length} market(s) have no confirmed day.</small>
    <h2>Coming events</h2>${upcoming.map((e) => `<div class="card"><div class="row"><b>${esc(e.title)}</b><span class="chip ${e.expected ? 'warn' : ''}">${e.expected ? 'Expected' : esc(EVENT_KINDS[e.kind] || '')}</span></div>
      <small>${esc(niceDate(e.starts))}${e.ends && e.ends !== e.starts ? ' to ' + esc(niceDate(e.ends)) : ''}${e.place ? ' · ' + esc(e.place) : ''}${e.source ? ' · ' + esc(e.source) : ''}</small>
      ${data.admin && e.id ? `<div class="actions">${openSheetButton('eventEdit', 'Edit', e.id)}</div>` : ''}</div>`).join('') || '<div class="card"><small>No events listed.</small></div>'}
    <small>Ramadan and Eid follow the moon sighting, so expected dates can move by a day. Livestock exhibitions appear once their dates are confirmed and added.</small>
    ${data.admin ? `<div class="actions">${openSheetButton('eventEdit', 'Add event', '', 'primary')}</div>` : ''}`;
}

/* ----- market list ----- */
function filtered() {
  const a = startPoint();
  const far = (m) => (a && hasPoint(m) ? km(a, point(m)) : Infinity);
  return bazar().markets.filter((m) => (!bz.animal || m.animals.includes(bz.animal)) && (!bz.kind || m.kinds.includes(bz.kind)))
    .sort((x, y) => far(x) - far(y) || x.name.localeCompare(y.name));
}
function distanceLine(m) {
  const a = startPoint();
  if (!hasPoint(m)) return 'Map point not set';
  if (!a) return 'Set your farm on the Map to see the distance';
  const road = bz.road[`${a.lat},${a.lng};${m.id}`];
  return road ? `By road ${(road.distance / 1000).toFixed(0)} km, about ${duration(road.duration)}` : `${km(a, point(m)).toFixed(0)} km in a straight line`;
}
function marketsTab() {
  const list = filtered(), data = bazar();
  const pick = (id, label, options, value) => `<label for="${id}">${label}</label><select id="${id}" data-bz-set="${id.slice(3)}">${[['', 'All'], ...options].map(([v, t]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  return pick('bz_animal', 'Animals', Object.entries(MARKET_ANIMALS), bz.animal) + pick('bz_kind', 'Type', Object.entries(MARKET_KINDS), bz.kind) +
    (startPoint() && list.some(hasPoint) ? `<div class="actions">${bzButton('roadAll', 'Show road distances')}</div>` : '') +
    (list.map((m) => `<div class="card"><div class="row"><b>${esc(m.name)}</b>${marketChips(m)}</div>
      <small>${esc(m.place)}</small><br><small><b>${esc(dayList(m))}</b> · ${esc(m.hours || 'Hours not confirmed')}</small>
      <br><small>${m.animals.map((k) => MARKET_ANIMALS[k]).join(', ') || 'Animal types not confirmed'}${m.kinds.length ? ' · ' + m.kinds.map((k) => MARKET_KINDS[k]).join(', ') : ''}</small>
      <br><small>${esc(distanceLine(m))}</small>${m.source ? `<br><small>Source: ${esc(m.source)}</small>` : ''}
      <div class="actions">${hasPoint(m) ? bzButton('route', 'Route', m.id, 'primary') : ''}${googleLink(m)}${data.admin ? openSheetButton('marketEdit', 'Edit', m.id) : ''}</div></div>`).join('')
      || '<div class="card">No market listed yet.</div>') +
    (online() && data !== undefined ? `<div class="actions">${openSheetButton('marketEdit', data.admin ? 'Add a market' : 'Suggest a market', '', 'primary')}</div>` : '');
}

/* ----- map ----- */
let lastAsk = 0;
async function askRoads(url) {
  const wait = lastAsk + 1100 - Date.now(); // the free service allows one request a second
  lastAsk = Math.max(Date.now(), lastAsk + 1100);
  if (wait > 0) await new Promise((done) => setTimeout(done, wait));
  let res, data = null;
  try { res = await fetch(url, { referrerPolicy: 'strict-origin-when-cross-origin', signal: AbortSignal.timeout(20000) }); data = await res.json(); } catch { /* handled below */ }
  if (!res?.ok || data?.code !== 'Ok') throw new Error(data?.code === 'NoRoute' ? 'No road route was found.' : 'The road service did not answer. Use “Navigate in Google Maps” instead.');
  return data;
}
const lngLat = (p) => `${p.lng},${p.lat}`;
async function showRoute(id) {
  const a = startPoint(), m = marketById(id);
  Object.assign(bz, { tab: 'map', target: id, routes: [], chosen: 0, note: '', view: null });
  if (!a) { bz.note = 'First set where you start from: use your location, or tap your farm on the map.'; return render(); }
  bz.busy = true; render();
  try {
    const data = await askRoads(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${lngLat(a)};${lngLat(point(m))}?alternatives=true&steps=true&overview=full&geometries=geojson`);
    if (bz.target !== id) return;
    bz.routes = pickRoutes(data.routes); bz.view = null;
    bz.road[`${a.lat},${a.lng};${id}`] = data.routes[0];
  } catch (err) { bz.note = err.message; }
  bz.busy = false; render();
}
async function roadDistances() {
  const a = startPoint(), list = filtered().filter(hasPoint).slice(0, 40);
  const data = await askRoads(`https://routing.openstreetmap.de/routed-car/table/v1/driving/${[a, ...list.map(point)].map(lngLat).join(';')}?sources=0&annotations=distance,duration`);
  list.forEach((m, i) => { const d = data.distances[0][i + 1]; if (d !== null) bz.road[`${a.lat},${a.lng};${m.id}`] = { distance: d, duration: data.durations[0][i + 1] }; });
}
function routePanel() {
  const m = marketById(bz.target);
  if (!m) return bz.note ? `<p class="note">${esc(bz.note)}</p>` : '';
  const chosen = bz.routes[bz.chosen];
  return `<h2>To ${esc(m.name)}</h2>${bz.note ? `<p class="note">${esc(bz.note)}</p>` : ''}${bz.busy ? '<div class="card"><small>Asking for the road route…</small></div>' : ''}
    ${bz.routes.map((r, i) => `<button type="button" class="card list-button" data-bz="choose" data-id="${i}" aria-pressed="${i === bz.chosen}">
      <span class="row"><b>${r.name}: ${(r.route.distance / 1000).toFixed(1)} km</b><span class="num">${duration(r.route.duration)}</span></span>
      <small>${r.labels.join(' · ') || 'Alternative'}${numberedShare(r.route) ? ` · ${Math.round(numberedShare(r.route) * 100)}% on numbered roads` : ''}</small></button>`).join('')}
    ${bz.routes.length === 1 ? '<small>The road service offered only one route for this trip.</small>' : ''}
    ${chosen ? `<details class="card"><summary>Road names and directions</summary><ol class="steps">${chosen.route.legs.flatMap((l) => l.steps).map((s) => `<li>${esc(stepText(s))}${s.distance > 0 ? ` <small>(${s.distance < 1000 ? Math.round(s.distance) + ' m' : (s.distance / 1000).toFixed(1) + ' km'})</small>` : ''}</li>`).join('')}</ol></details>` : ''}
    <div class="actions">${googleLink(m)}</div><small>Times are for normal driving without live traffic. Check the road before taking animals, especially after rain.</small>`;
}
function mapTab() {
  const a = startPoint();
  const tools = `<div class="actions">${bzButton('here', 'Use my location', '', a ? '' : 'primary')}${bzButton('pick', bz.picking ? 'Now tap your farm on the map' : 'Tap farm on map', '', bz.picking ? 'primary' : '')}${openSheetButton('farmPlace', 'Type the point')}</div>
    <small>${a ? `Start: ${a.lat}, ${a.lng}${state.saved.farmAt && !bz.start ? ' (saved farm)' : ''}` : 'No starting point yet.'}</small>`;
  if (!HOSTED) return tools + '<p class="note">The map picture needs the website version. The Google Maps buttons work here.</p>' + filtered().map((m) => `<div class="card"><b>${esc(m.name)}</b><div class="actions">${googleLink(m)}</div></div>`).join('');
  queueMicrotask(drawMap);
  return tools + `<div id="map" role="img" aria-label="Map of livestock markets"></div>
    <small class="credit">Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Report a map error</a> · Routes by FOSSGIS OSRM</small>
    ${routePanel()}
    <h2>Markets</h2>${filtered().map((m) => `<div class="card"><div class="row"><span><b>${esc(m.name)}</b><br><small>${esc(distanceLine(m))}</small></span>${hasPoint(m) ? bzButton('route', 'Route', m.id) : ''}</div></div>`).join('') || '<div class="card"><small>No market listed yet.</small></div>'}`;
}
function mapPoints() {
  const route = bz.routes[bz.chosen]?.route.geometry.coordinates;
  if (route) return route.map(([lng, lat]) => ({ lat, lng }));
  return [...bazar().markets.filter(hasPoint).map(point), ...(startPoint() ? [startPoint()] : [])];
}
function drawMap() {
  const box = $('map');
  if (!box) return;
  const w = box.clientWidth, h = box.clientHeight;
  if (!bz.view) {
    const points = mapPoints();
    bz.view = points.length ? fitView(points, w, h) : { centre: { lat: 30.5, lng: 70.5 }, z: 5 };
  }
  const { centre, z } = bz.view, c = toPixel(centre, z), left = c.x - w / 2, top = c.y - h / 2, n = 2 ** z;
  let tiles = '';
  for (let x = Math.floor(left / 256); x * 256 < left + w; x++) {
    for (let y = Math.floor(top / 256); y * 256 < top + h; y++) {
      if (y < 0 || y >= n) continue;
      tiles += `<img alt="" draggable="false" referrerpolicy="strict-origin-when-cross-origin" src="https://tile.openstreetmap.org/${z}/${((x % n) + n) % n}/${y}.png" style="left:${x * 256 - left}px;top:${y * 256 - top}px">`;
    }
  }
  const at = (p) => { const q = toPixel(p, z); return [Math.round(q.x - left), Math.round(q.y - top)]; };
  const lines = bz.routes.map((r, i) => [r, i]).sort((a, b) => (a[1] === bz.chosen) - (b[1] === bz.chosen))
    .map(([r, i]) => `<polyline points="${r.route.geometry.coordinates.map(([lng, lat]) => at({ lat, lng }).join(',')).join(' ')}" class="${i === bz.chosen ? 'road' : 'road other'}"/>`).join('');
  const pins = bazar().markets.filter((m) => m.active && hasPoint(m)).map((m) => { const [x, y] = at(point(m));
    return `<g data-pin="${m.id}"><circle cx="${x}" cy="${y}" r="16" class="touch"/><circle cx="${x}" cy="${y}" r="8" class="pin${m.id === bz.target ? ' chosen' : ''}"/><text x="${x + 11}" y="${y + 4}">${esc(m.name.slice(0, 22))}</text></g>`; }).join('');
  const a = startPoint(), home = a ? (([x, y]) => `<rect x="${x - 8}" y="${y - 8}" width="16" height="16" rx="3" class="home"/><text x="${x + 11}" y="${y + 4}">Farm</text>`)(at(a)) : '';
  box.innerHTML = `<div class="layer">${tiles}<svg width="${w}" height="${h}">${lines}${pins}${home}</svg></div>
    <div class="zoom">${bzButton('zoom', '+', '1', '', 'aria-label="Zoom in"')}${bzButton('zoom', '−', '-1', '', 'aria-label="Zoom out"')}</div>`;
}
async function setStart(p) {
  const here = { lat: Math.round(p.lat * 1e5) / 1e5, lng: Math.round(p.lng * 1e5) / 1e5 };
  Object.assign(bz, { start: here, picking: false, routes: [], note: '', view: null });
  render();
  if (!can('finance.edit')) return;
  try { await saveSettings({ farmAt: here }); bz.start = null; toast('Saved as your farm’s starting point'); render(); }
  catch { toast('Used for now, but not saved. Check your internet.'); }
}

let drag = null;
document.addEventListener('pointerdown', (ev) => {
  const box = ev.target.closest('#map');
  if (!box || ev.target.closest('button') || !bz.view) return;
  drag = { box, x: ev.clientX, y: ev.clientY, dx: 0, dy: 0, pin: ev.target.closest('[data-pin]')?.dataset.pin };
  box.setPointerCapture?.(ev.pointerId);
});
document.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  drag.dx = ev.clientX - drag.x; drag.dy = ev.clientY - drag.y;
  const layer = drag.box.querySelector('.layer');
  if (layer) layer.style.transform = `translate(${drag.dx}px,${drag.dy}px)`;
});
document.addEventListener('pointercancel', () => { drag = null; drawMap(); });
document.addEventListener('pointerup', (ev) => {
  if (!drag) return;
  const { box, dx, dy, pin } = drag;
  drag = null;
  const { centre, z } = bz.view, c = toPixel(centre, z);
  if (Math.hypot(dx, dy) > 8) { bz.view = { centre: toPoint({ x: c.x - dx, y: c.y - dy }, z), z }; return drawMap(); }
  if (bz.picking) {
    const r = box.getBoundingClientRect();
    return setStart(toPoint({ x: c.x - r.width / 2 + ev.clientX - r.left, y: c.y - r.height / 2 + ev.clientY - r.top }, z));
  }
  if (pin) showRoute(pin);
});

/* ----- prices ----- */
const priceChip = (s) => ({ verified: '<span class="chip good">Checked</span>', estimate: '<span class="chip warn">Estimate</span>', reported: '<span class="chip warn">User report, not checked</span>', rejected: '<span class="chip bad">Refused</span>' }[s]);
const counted = () => (bz.all ? ['verified', 'estimate', 'reported'] : ['verified']);
function priceChart(weeks) {
  if (weeks.length < 2) return '<div class="card"><small>The chart appears after prices from two different weeks.</small></div>';
  const list = weeks.slice(-12), W = 320, H = 150, first = Date.parse(list[0].key), span = Date.parse(list.at(-1).key) - first || 1;
  const max = Math.max(...list.map((w) => w.avg)), min = Math.min(...list.map((w) => w.avg)), range = max - min || 1;
  const xy = list.map((w) => [12 + ((Date.parse(w.key) - first) / span) * (W - 24), 22 + (1 - (w.avg - min) / range) * (H - 50)]);
  return `<div class="card"><svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Weekly average price, from ${money(list[0].avg)} to ${money(list.at(-1).avg)}">
    <polyline points="${xy.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}"/>${xy.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5"><title>${esc(niceDate(list[i].key))}: ${money(list[i].avg)}</title></circle>`).join('')}
    <text x="4" y="12">${money(max)}</text><text x="4" y="${H - 16}">${money(min)}</text><text x="4" y="${H - 3}">${esc(niceDate(list[0].key))}</text><text x="${W - 4}" y="${H - 3}" text-anchor="end">${esc(niceDate(list.at(-1).key))}</text></svg></div>`;
}
function pricesTab() {
  const data = bazar(), s = priceSummary(data.prices, { category: bz.category, market: bz.market, side: bz.side, statuses: counted() });
  const pick = (id, label, options, value) => `<label for="${id}">${label}</label><select id="${id}" data-bz-set="${id.slice(3)}">${options.map(([v, t]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const week = (w) => (w ? `<b>${money(w.avg)}</b><br><small>${w.count > 1 ? `${w.count} prices, ${money(w.min)} to ${money(w.max)}` : '1 price'}</small>` : '<small>No price</small>');
  const entries = data.prices.filter((p) => p.category === bz.category && (!bz.market || p.market_id === bz.market)).slice(0, 25);
  return pick('bz_category', 'Animal', Object.entries(PRICE_KINDS), bz.category) + pick('bz_market', 'Market', [['', 'All markets'], ...data.markets.map((m) => [m.id, m.name])], bz.market) +
    `<div class="seg">${[['sell', 'Selling price'], ['buy', 'Buying price']].map(([k, t]) => `<button type="button" data-bz="side" data-id="${k}" aria-pressed="${bz.side === k}">${t}</button>`).join('')}</div>
    <label class="inline"><input type="checkbox" id="bz_all" ${bz.all ? 'checked' : ''}> Also count estimates and user reports that are not checked</label>
    <div class="card"><div class="row"><span>${s.current ? 'Week of ' + esc(niceDate(s.current.key)) : 'Latest week'}</span><span style="text-align:right">${week(s.current)}</span></div>
      <div class="row"><span>Week before</span><span style="text-align:right">${week(s.previous)}</span></div>
      <div class="row"><span>Change</span><b class="${s.diff > 0 ? 'up' : s.diff < 0 ? 'down' : ''}">${s.diff === null ? '—' : `${s.diff > 0 ? '+' : s.diff < 0 ? '−' : ''}${money(Math.abs(s.diff))} (${s.pct > 0 ? '+' : ''}${s.pct}%)`}</b></div></div>
    <small>Price for one animal. ${bz.all ? 'Includes unchecked figures.' : 'Checked prices only.'} Animals differ in age and weight, so compare with the entries below.</small>
    <h2>Weekly chart</h2>${priceChart(s.weeks)}
    <h2>Monthly trend</h2><div class="card">${s.months.slice(-6).map((m) => `<div class="row"><span>${esc(m.key)}</span><span class="num">${money(m.avg)} <small>(${m.count})</small></span></div>`).join('') || '<small>No prices yet.</small>'}</div>
    <h2>Entries</h2>${entries.map((p) => `<div class="card"><div class="row"><b>${esc(marketById(p.market_id)?.name || 'Market')}</b>${priceChip(p.status)}</div>
      <small>${esc(niceDate(p.seen_on))} · ${esc(marketById(p.market_id)?.place || '')}</small><br>
      <small>${[p.breed, p.gender, p.age_months === null ? '' : p.age_months + ' months', p.weight_kg === null ? '' : p.weight_kg + ' kg'].filter(Boolean).map(esc).join(' · ') || 'Details not given'}</small>
      <div>${p.buy === null ? '' : `Buying ${money(Number(p.buy))}`}${p.buy !== null && p.sell !== null ? ' · ' : ''}${p.sell === null ? '' : `Selling ${money(Number(p.sell))}`}${p.weight_kg && p.sell ? ` <small>(${money(Math.round(p.sell / p.weight_kg))} per kg live)</small>` : ''}</div>
      ${p.source ? `<small>Source: ${esc(p.source)}</small>` : ''}
      <div class="actions">${data.admin && p.status !== 'verified' ? bzButton('price', 'Mark checked', p.id, '', 'data-n="verified"') : ''}${data.admin && p.status !== 'rejected' ? bzButton('price', 'Refuse', p.id, 'danger', 'data-n="rejected"') : ''}
      ${data.admin || (p.mine && ['reported', 'rejected'].includes(p.status)) ? bzButton('price', 'Delete', p.id, 'danger', 'data-n="delete"') : ''}</div></div>`).join('') || '<div class="card"><small>No prices entered for this yet.</small></div>'}
    ${online() && data.markets.length ? `<div class="actions">${openSheetButton('priceAdd', 'Add a price', '', 'primary')}</div>` : online() ? '<p class="note">A market must be listed before a price can be added.</p>' : ''}
    <small>No trusted automatic price feed for these markets was found. Prices are entered by the administrator and users; the weekly figures are worked out from them.</small>`;
}

VIEWS.bazar = () => {
  const tabs = { calendar: 'Calendar', markets: 'Markets', map: 'Map', prices: 'Prices' };
  return `<h2>Bazar and prices</h2><div class="seg">${Object.entries(tabs).map(([k, t]) => `<button type="button" data-bz="tab" data-id="${k}" aria-pressed="${bz.tab === k}">${t}</button>`).join('')}</div>` +
    statusLine() + { calendar: calendarTab, markets: marketsTab, map: mapTab, prices: pricesTab }[bz.tab]();
};

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button[data-bz]');
  if (!b || b.disabled) return;
  const { bz: act, id, n } = b.dataset;
  if (act === 'lead') return fillMarket(LEADS[Number(id)]);
  if (act === 'tab') { bz.tab = id; bz.picking = false; }
  else if (act === 'month') bz.month = shiftMonth(bz.month, Number(id));
  else if (act === 'day') bz.day = id;
  else if (act === 'side') bz.side = id;
  else if (act === 'pick') { bz.picking = !bz.picking; bz.view ||= null; }
  else if (act === 'zoom') { bz.view = { ...bz.view, z: Math.max(4, Math.min(18, bz.view.z + Number(id))) }; return drawMap(); }
  else if (act === 'choose') bz.chosen = Number(id);
  else if (act === 'route') return showRoute(id);
  else if (act === 'here') {
    if (!navigator.geolocation) return toast('This phone browser cannot give your location. Tap your farm on the map.');
    b.disabled = true;
    return navigator.geolocation.getCurrentPosition((p) => setStart({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => { b.disabled = false; toast('Location was not allowed or not found. Tap your farm on the map instead.'); }, { enableHighAccuracy: true, timeout: 15000 });
  } else if (act === 'roadAll') {
    b.disabled = true;
    try { await roadDistances(); } catch (err) { toast(err.message); }
  } else if (act === 'price') {
    if (n === 'delete' && !sure(b)) return;
    b.disabled = true;
    try { await rpc(n === 'delete' ? 'remove_price' : 'decide_price', n === 'delete' ? { p_id: id } : { p_id: id, p_status: n }); await reload('market_data'); }
    catch (err) { b.disabled = false; toast(err.message); }
    return;
  } else return;
  render();
});
document.addEventListener('change', (ev) => {
  const key = ev.target.dataset?.bzSet;
  if (key) { bz[key] = ev.target.value; return render(); }
  if (ev.target.id === 'bz_all') { bz.all = ev.target.checked; render(); }
});

/* ----- forms ----- */
const ticks = (cls, options, on) => `<div class="ticks">${options.map(([v, t]) => `<label class="inline"><input type="checkbox" class="${cls}" value="${v}" ${on.map(String).includes(String(v)) ? 'checked' : ''}> ${t}</label>`).join('')}</div>`;
const chosenTicks = (cls) => [...document.querySelectorAll(`#form input.${cls}:checked`)].map((x) => x.value);
function fillMarket(lead) {
  $('mname').value = lead.name; $('mplace').value = lead.place; $('mdistrict').value = lead.district; $('msource').value = lead.source;
  for (const box of document.querySelectorAll('#form input.manimal')) box.checked = lead.animals.includes(box.value);
}

Object.assign(SHEETS, {
  marketEdit: { title: (id) => (id ? 'Edit market' : bazar().admin ? 'Add a market' : 'Suggest a market'), quiet: true,
    body(id) {
      const m = marketById(id) || { days: [], animals: [], kinds: [], active: true, verified: false }, boss = bazar().admin;
      return (!id && boss ? `<p><small>Names found in public sources, to check before use:</small></p><div class="actions">${LEADS.map((l, i) => bzButton('lead', esc(l.name), i)).join('')}</div>` : '') +
        field('mname', 'Market name', 'text', m.name || '') + field('mplace', 'Place or address', 'text', m.place || '') + field('mdistrict', 'District', 'text', m.district || '') +
        '<label>Market days (tick only days you have confirmed)</label>' + ticks('mday', [1, 2, 3, 4, 5, 6, 0].map((d) => [d, WEEKDAYS[d]]), m.days) +
        field('mhours', 'Opening hours (optional)', 'text', m.hours || '', 'placeholder="e.g. 6 am to 2 pm"') +
        '<label>Animals</label>' + ticks('manimal', Object.entries(MARKET_ANIMALS), m.animals) + '<label>Type of market</label>' + ticks('mkind', Object.entries(MARKET_KINDS), m.kinds) +
        field('mpoint', 'Map point (latitude, longitude)', 'text', hasPoint(m) ? `${m.lat}, ${m.lng}` : '', 'placeholder="Copy from Google Maps"') +
        '<small>In Google Maps, press and hold on the market, then copy the two numbers.</small>' + field('msource', 'How do you know this?', 'text', m.source || '', 'maxlength="300"') +
        (boss ? `<label class="inline"><input type="checkbox" id="mverified" ${m.verified ? 'checked' : ''}> I have checked these details</label><label class="inline"><input type="checkbox" id="mactive" ${m.active ? 'checked' : ''}> Show in the app</label>` : '<p class="note">The administrator checks it before others see it.</p>') +
        (id && boss ? `<div class="actions"><button type="button" class="danger" data-market="remove" data-two="1" data-id="${esc(id)}">Delete market</button></div><small>A market with price history is hidden instead, so the history stays.</small>` : '');
    },
    async save(id) {
      const p = readPoint(val('mpoint'));
      if (val('mname').length < 3) throw new Error('Write the market name.');
      if (val('mplace').length < 2) throw new Error('Write the place.');
      if (val('mpoint') && !p) throw new Error('Write the map point as two numbers, like 32.98, 70.60.');
      await rpc('save_market', { p: { id: id || '', name: val('mname'), place: val('mplace'), district: val('mdistrict'), days: chosenTicks('mday').map(Number), hours: val('mhours'),
        animals: chosenTicks('manimal'), kinds: chosenTicks('mkind'), lat: p?.lat ?? null, lng: p?.lng ?? null, source: val('msource'), verified: Boolean($('mverified')?.checked), active: $('mactive') ? $('mactive').checked : true } });
      bz.view = null;
      await reload('market_data');
      toast(bazar().admin ? 'Saved' : 'Sent to the administrator to check');
    } },
  eventEdit: { title: (id) => (id ? 'Edit event' : 'Add event'),
    body(id) {
      const e = bazar().events.find((x) => x.id === id) || {};
      return field('etitle', 'Event name', 'text', e.title || '') + select('ekind', 'Kind', Object.entries(EVENT_KINDS), e.kind || 'exhibition') +
        field('estarts', 'Starts', 'date', e.starts || '') + field('eends', 'Ends (optional)', 'date', e.ends || '') + field('eplace', 'Place (optional)', 'text', e.place || '') +
        field('esource', 'Source', 'text', e.source || '', 'maxlength="300"') + `<label class="inline"><input type="checkbox" id="eexpected" ${e.expected ? 'checked' : ''}> The date can still change</label>` +
        (id ? `<div class="actions"><button type="button" class="danger" data-market="unevent" data-two="1" data-id="${esc(id)}">Delete event</button></div>` : '');
    },
    async save(id) {
      if (val('etitle').length < 3) throw new Error('Write the event name.');
      if (!val('estarts')) throw new Error('Choose the starting date.');
      if (val('eends') && val('eends') < val('estarts')) throw new Error('The end date is before the start date.');
      await rpc('save_event', { p: { id: id || '', title: val('etitle'), kind: val('ekind'), starts: val('estarts'), ends: val('eends'), place: val('eplace'), source: val('esource'), expected: $('eexpected').checked } });
      await reload('market_data');
    } },
  priceAdd: { title: () => 'Add a price', saveLabel: 'Save price', quiet: true,
    body() {
      const data = bazar();
      return select('qmarket', 'Market', [['', 'Choose…'], ...data.markets.filter((m) => m.active).map((m) => [m.id, m.name])], bz.market) + select('qcat', 'Animal', Object.entries(PRICE_KINDS), bz.category) +
        field('qbreed', 'Breed (optional)') + select('qgender', 'Male or female', [['', 'Not given'], ['male', 'Male'], ['female', 'Female']], '') +
        field('qage', 'Age in months (optional)', 'text', '', 'inputmode="numeric"') + field('qweight', 'Weight in kg (optional)', 'text', '', 'inputmode="decimal"') +
        field('qbuy', 'Buying price for one animal (rupees)', 'text', '', 'inputmode="numeric"') + field('qsell', 'Selling price for one animal (rupees)', 'text', '', 'inputmode="numeric"') +
        '<small>Fill one of the two prices, or both.</small>' + field('qdate', 'Day you saw this price', 'date', today(), `max="${today()}"`) + field('qsource', 'Where is it from? (optional)', 'text', '', 'maxlength="300"') +
        (data.admin ? select('qstatus', 'Kind of figure', [['verified', 'Checked price'], ['estimate', 'Estimate'], ['reported', 'Heard, not checked']], 'verified') : '<p class="note">It shows as a user report until the administrator checks it.</p>');
    },
    async save() {
      if (!val('qmarket')) throw new Error('Choose the market.');
      const whole = (id) => (val(id) ? num(id) : null);
      const buy = whole('qbuy'), sell = whole('qsell');
      if (buy === null && sell === null) throw new Error('Write the buying price or the selling price.');
      for (const [v, what] of [[buy, 'buying'], [sell, 'selling']]) if (v !== null && !(v >= 500 && v <= 20000000)) throw new Error(`Check the ${what} price: whole rupees, 500 or more.`);
      const age = whole('qage'), weight = val('qweight') ? Number(val('qweight')) : null;
      if (age !== null && !(age >= 0 && age <= 300)) throw new Error('Check the age in months.');
      if (weight !== null && !(weight >= 1 && weight <= 1500)) throw new Error('Check the weight.');
      if (!val('qdate') || val('qdate') > today()) throw new Error('Enter the day you saw the price.');
      await rpc('report_price', { p: { market_id: val('qmarket'), category: val('qcat'), breed: val('qbreed'), gender: val('qgender'), age_months: age, weight_kg: weight, buy, sell, seen_on: val('qdate'), source: val('qsource'), status: val('qstatus') } });
      bz.category = val('qcat');
      await reload('market_data');
      toast('Price saved');
    } },
  farmPlace: { title: () => 'Farm starting point', saveLabel: 'Use this point', quiet: true,
    body: () => { const a = startPoint(); return field('fpoint', 'Latitude, longitude (or a Google Maps link)', 'text', a ? `${a.lat}, ${a.lng}` : '') + '<small>In Google Maps, press and hold on your farm, then copy the two numbers.</small>'; },
    async save() {
      const p = readPoint(val('fpoint'));
      if (!p) throw new Error('Write two numbers, like 32.98, 70.60.');
      setStart(p);
    } },
});

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button[data-market]');
  if (!b || b.disabled || !sure(b)) return;
  b.disabled = true;
  try {
    const said = await rpc(b.dataset.market === 'remove' ? 'remove_market' : 'remove_event', { p_id: b.dataset.id });
    closeSheet(); await reload('market_data'); toast(said === 'hidden' ? 'Hidden. Its price history is kept.' : 'Deleted');
  } catch (err) { b.disabled = false; toast(err.message); }
});
