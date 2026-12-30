/* ---------- Super Admin: the platform owner's own dashboard, apart from any farm ---------- */
const eq = (v) => 'eq.' + encodeURIComponent(v);
const row = (label, v) => `<div class="row"><span class="muted">${label}</span><span style="text-align:right;overflow-wrap:anywhere">${esc(v)}</span></div>`;
// fills an admin sheet after it opens; the draw function gets the box only if it is still on screen
async function fill(draw) {
  const box = $('adm');
  try { const html = await draw(); if (box.isConnected) box.innerHTML = html; } catch (err) { if (box.isConnected) box.textContent = err.message; }
}
const loading = '<div id="adm"><small>Loading…</small></div>';
const open = (sheet, text, id = '', cls = '') => `<button type="button" class="${cls}" data-adm="open" data-sheet="${sheet}" data-id="${esc(id)}">${text}</button>`;
const listItem = (sheet, id, title, sub, chip) => `<button type="button" class="card list-button" data-adm="open" data-sheet="${sheet}" data-id="${esc(id)}">
  <span class="row"><b>${esc(title)}</b>${chip}</span><small>${esc(sub)}</small></button>`;
let platform = null, plansList = [];
const stateChip = (x) => {
  const state_ = x.account === 'blocked' ? 'blocked' : x.account === 'rejected' ? 'rejected' : x.state;
  const names = { active: 'Active', pending: 'Not activated', expired: 'Ended', suspended: 'Suspended', blocked: 'Blocked', rejected: 'Refused' };
  return `<span class="chip ${state_ === 'active' ? 'good' : state_ === 'pending' ? 'warn' : 'bad'}">${names[state_]}</span>`;
};

async function drawAdmin() {
  // everything waiting is loaded first, so many new sign-ups cannot push a real one out of sight
  const [data, toCheck, forgot, decided, plans] = await Promise.all([rpc('platform_data'), rest('payments?select=*&status=eq.submitted&order=created_at&limit=200'),
    rest('reset_requests?select=user_id,asked_at&order=asked_at&limit=200'), rest('payments?select=*&status=in.(confirmed,rejected,reversed,withdrawn)&order=created_at.desc&limit=100'),
    rest('plans?select=*&order=sort')]);
  platform = data; plansList = plans;
  const accounts = await rest('accounts?select=user_id,name,phone,type,status,created_at&order=created_at.desc&limit=1000');
  const names = Object.fromEntries(accounts.map((a) => [a.user_id, a.name]));
  const customers = data.tenants.filter((t) => !t.mine);
  const soon = (t) => t.state === 'active' && t.expires_at && daysBetween(today(), String(t.expires_at).slice(0, 10)) <= 14;
  const pendingSignups = customers.filter((t) => t.state === 'pending' && !['blocked', 'rejected'].includes(t.account));
  const count = (s) => customers.filter((t) => t.state === s).length;
  acc.pending = pendingSignups.length + toCheck.length + forgot.length;
  const others = accounts.filter((a) => !['app', 'admin'].includes(a.type));
  return `${figures([['Total customers', customers.length], ['Waiting for activation', pendingSignups.length], ['Active Farm Admins', count('active')], ['Suspended', count('suspended')],
      ['Payments to check', data.pending], ['Approved payments', data.approved], ['Subscription revenue', money(Number(data.revenue))], ['Active subscriptions', count('active')],
      ['Ending within 14 days', customers.filter(soon).length], ['Total farms', data.tenants.length], ['Platform users', data.users]])}
    <h2>Payments to check (${toCheck.length})</h2>${toCheck.map((p) => listItem('check', p.id, `${names[p.user_id] || '?'}: ${money(Number(p.amount))}`, `${p.method} · ID ${p.trx_ref}`, chipFor(p.status))).join('') || '<small>None.</small>'}
    ${forgot.length ? `<h2>Forgot password (${forgot.length})</h2>${forgot.map((r) => listItem('person', r.user_id, names[r.user_id] || '?', 'Asked ' + when(r.asked_at), '<span class="chip warn">Asked</span>')).join('')}` : ''}
    <h2>Customers</h2><input id="find" type="search" aria-label="Search customers" placeholder="Search by name, business or mobile">
    <div id="customers">${[...pendingSignups, ...customers.filter((t) => !pendingSignups.includes(t))].map((t) => listItem('tenant', t.id, t.business, `${t.name} · ${t.phone}`, stateChip(t))).join('') || '<small>No customers yet.</small>'}</div>
    <h2>Platform</h2><div class="actions">${open('plans', 'Subscription plans')}${open('paylist', 'Payment accounts')}${open('prices', 'Rules and help number')}${open('notice', 'Announcements')}
      ${open('helpdesk', `Support (${data.support.filter((s) => !s.reply).length})`)}<button type="button" data-adm="log">Activity log</button><button type="button" data-adm="csv">Payments list (CSV)</button></div>
    ${others.length ? `<details class="card"><summary>Invited members (${others.length})</summary>${others.map((a) => listItem('person', a.user_id, a.name, a.phone, chipFor(a.status))).join('')}</details>` : ''}
    <details class="card"><summary>Decided payments</summary>${decided.map((p) => listItem('check', p.id, `${names[p.user_id] || '?'}: ${money(Number(p.amount))}`, `${when(p.created_at)} · ID ${p.trx_ref}`, chipFor(p.status))).join('') || '<small>None yet.</small>'}</details>`;
}

// the dashboard is its own screen; "My farm" leaves it
async function adminScreen() {
  screen('<h2>Super Admin</h2><p><small>Platform management. Business records of customers are not shown here.</small></p><div id="adm-home"><small>Loading…</small></div>' +
    '<div class="actions"><button type="button" class="primary" data-adm="farm">Open my farm</button><button type="button" data-acc="password">Change password</button><button type="button" data-acc="signout">Sign out</button></div>');
  try { const html = await drawAdmin(); if ($('adm-home')) $('adm-home').innerHTML = html; } catch (err) { if ($('adm-home')) $('adm-home').textContent = err.message; }
}
async function backToAdmin() {
  if (state.sheet) closeSheet();
  await adminScreen();
}

Object.assign(SHEETS, {
  person: { title: () => 'Account', body: () => loading,
    after: (id) => fill(async () => {
      const a = (await rest('accounts?select=*&user_id=' + eq(id)))[0];
      const asked = (await rest('reset_requests?select=asked_at&user_id=' + eq(id)))[0];
      const answer = (status, text, cls = '') => `<button type="button" class="${cls}" data-adm="account" data-id="${esc(id)}" data-n="${status}">${text}</button>`;
      return `<div class="card">${row('Name', a.name)}${row('Mobile', a.phone)}${row('Email', a.email)}${row('Type', ACCOUNT_TYPES[a.type])}${row('Signed up', when(a.created_at))}
        ${row('Accepted rules', 'version ' + a.terms_version)}${a.admin_note ? row('Note', a.admin_note) : ''}</div>
        <p>${chipFor(a.status)}</p><div class="actions">${waLink(a.phone, 'WhatsApp this person')}</div>
        ${asked ? `<p class="note">Asked for a new password on ${esc(when(asked.asked_at))}.</p>` : ''}
        <div class="actions">${open('reset', 'Reset password', id)}${asked ? `<button type="button" data-adm="noreset" data-id="${esc(id)}">Ignore request</button>` : ''}</div>
        ${a.type === 'admin' ? '' : field('why', 'Reason (needed to refuse or block)') + `<div class="actions">${a.status === 'blocked' || a.status === 'rejected' ? answer('approved', 'Unblock', 'primary') : answer('blocked', 'Block', 'danger')}${a.status === 'pending' || (a.status === 'approved' && platform?.tenants.find((x) => x.id === id)?.state === 'pending') ? answer('rejected', 'Refuse sign-up', 'danger') : ''}</div>
          ${a.status !== 'approved' ? `<div class="actions"><button type="button" class="danger" data-adm="delaccount" data-two="1" data-id="${esc(id)}">Delete this account</button></div><small>Only for accounts with no money and no farm records.</small>` : ''}`}`;
    }) },
  tenant: { title: () => 'Customer', body: () => loading,
    after: (id) => fill(async () => {
      const t = platform.tenants.find((x) => x.id === id);
      const pays = await rest('payments?select=*&order=created_at.desc&user_id=' + eq(id));
      return `<p>${stateChip(t)}</p><div class="card">${row('Business', t.business)}${row('City', t.city || '-')}${row('Farm Admin', t.name)}${row('Mobile', t.phone)}
          ${row('Members', t.members)}${row('Farm locations', t.locations)}${row('Animals on farm', t.animals)}${row('Ends', t.expires_at ? when(t.expires_at) : 'no end date')}</div>
        <div class="actions">${waLink(t.phone, 'WhatsApp')}${open('person', 'Account: block, password', id)}</div>
        <h3>Subscription</h3>${select('plan', 'Plan', plansList.map((p) => [p.id, p.name]), t.plan)}${select('sstatus', 'Status', [['active', 'Active'], ['suspended', 'Suspended (records are kept)']], t.state === 'suspended' ? 'suspended' : 'active')}
        ${field('until', 'Valid until (empty: no end date)', 'date', t.expires_at ? String(t.expires_at).slice(0, 10) : '')}
        <p class="note">“Activate” here works without a payment. Use it only when you have a reason, for example a free account.</p>
        <div class="actions"><button type="button" class="primary" data-adm="subscription" data-id="${esc(id)}">${t.state === 'pending' ? 'Activate without payment' : 'Save subscription'}</button></div>
        <h3>Payments</h3>${pays.map((p) => listItem('check', p.id, money(Number(p.amount)), `${when(p.created_at)} · ID ${p.trx_ref}`, chipFor(p.status))).join('') || '<small>None.</small>'}`;
    }) },

  reset: { title: () => 'Reset password', saveLabel: 'I checked: make temporary password', quiet: true,
    body: () => loading,
    after: (id) => fill(async () => {
      const a = (await rest('accounts?select=name,phone&user_id=' + eq(id)))[0];
      return `<p>First call or WhatsApp <b>${esc(a.phone)}</b> and make sure it is really <b>${esc(a.name)}</b>.</p>
        <p class="note">Send the password only to this number, never to a different one. Their old password stops working.</p>`;
    }),
    async save(id) {
      const word = await rpc('reset_password', { who: id });
      const a = (await rest('accounts?select=name,phone&user_id=' + eq(id)))[0];
      temporary = { word, ...a };
      return ['resetdone'];
    } },
  resetdone: { title: () => 'Temporary password',
    body: () => (temporary ? `<p>For <b>${esc(temporary.name)}</b>:</p><div class="card"><b style="font-size:22px;letter-spacing:2px" id="temp">${esc(temporary.word)}</b></div>
      <div class="actions"><button type="button" class="primary" data-acc="copy" data-id="${esc(temporary.word)}">Copy</button>${waLink(temporary.phone, 'Open WhatsApp')}</div>
      <p><small>It is shown only now. The customer logs in with it and must choose a new password within 24 hours.</small></p>` : '') },

  check: { title: () => 'Check payment', body: () => loading,
    after: (id) => fill(async () => {
      const p = (await rest('payments?select=*&id=' + eq(id)))[0];
      const [who, proof, plans] = await Promise.all([rest('accounts?select=name,phone&user_id=' + eq(p.user_id)), rest('proofs?select=image&payment_id=' + eq(id)), rest('plans?select=*&order=sort')]);
      const answer = (status, text, cls) => `<button type="button" class="${cls}" data-adm="payment" data-id="${esc(id)}" data-n="${status}">${text}</button>`;
      return `<div class="card">${row('From', `${who[0]?.name} (${who[0]?.phone})`)}${row('Plan', plans.find((x) => x.id === p.plan_id)?.name || '-')}${row('Amount', money(Number(p.amount)))}
        ${row('Method', acc.methods.find((m) => m.id === p.method)?.label || p.method)}${row('Transaction ID', p.trx_ref)}${row('Sent', when(p.created_at))}${p.admin_note ? row('Note', p.admin_note) : ''}</div>
        <p>${chipFor(p.status)}</p>
        <p class="note">A screenshot can be faked. Confirm only after you see this money in your own account.</p>
        ${/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(proof[0]?.image || '') ? `<img class="proof" alt="Payment screenshot" src="${proof[0].image}">` : '<small>No screenshot.</small>'}
        ${['submitted', 'confirmed'].includes(p.status) ? field('why', 'Reason (needed to refuse or cancel)') : ''}
        <div class="actions">${p.status === 'submitted' ? answer('confirmed', 'Money received: confirm and activate', 'primary') + answer('rejected', 'Refuse', 'danger') : p.status === 'confirmed' ? answer('reversed', 'Cancel this confirmation', 'danger') : ''}</div>`;
    }) },

  plans: { title: () => 'Subscription plans',
    body: () => plansList.map((p) => listItem('planEdit', p.id, `${p.name} · ${money(Number(p.price))}`,
      `${p.member_limit} members · ${p.farm_limit} farms · ${p.animal_limit || 'unlimited'} animals · ${p.days ? p.days + ' days' : 'no end date'}`, p.active ? '<span class="chip good">Offered</span>' : '<span class="chip">Hidden</span>')).join('') +
      `<div class="actions">${open('planEdit', 'Add plan', '', 'primary')}</div>` },
  planEdit: { title: (id) => (id ? 'Edit plan' : 'Add plan'), quiet: true,
    body(id) {
      const p = plansList.find((x) => x.id === id) || { active: true, member_limit: 7, farm_limit: 3, seat_roles: ['FARM_MANAGER', 'WORKER', 'VETERINARIAN', 'PARTNER', 'CUSTOM'] };
      return field('label', 'Plan name', 'text', p.name || '') + field('price', 'Price (rupees)', 'text', p.price ?? '', 'inputmode="numeric"') +
        field('pdays', 'Days it lasts (empty: no end date)', 'number', p.days ?? '', 'min="1"') + field('pmembers', 'Members besides the Farm Admin', 'number', p.member_limit, 'min="0"') +
        field('pfarms', 'Farm locations', 'number', p.farm_limit, 'min="1"') + field('panimals', 'Animals on farm (empty: no limit)', 'number', p.animal_limit ?? '', 'min="1"') +
        `<label>Who uses a member place</label>${['FARM_MANAGER', 'WORKER', 'VETERINARIAN', 'PARTNER', 'CUSTOM', 'INVESTOR'].map((r) => `<label class="inline"><input type="checkbox" class="seat" value="${r}" ${p.seat_roles.includes(r) ? 'checked' : ''}> ${ROLE_NAMES[r]}</label>`).join('')}
        <small>Unused invitations count too, until they are cancelled or too old.</small><label class="inline"><input type="checkbox" id="pactive" ${p.active ? 'checked' : ''}> Offer this plan</label>`;
    },
    async save(id, fresh) {
      const whole = (k) => (val(k) === '' ? null : num(k));
      if (!(num('price') >= 0) || !(num('pmembers') >= 0) || !(num('pfarms') >= 1)) throw new Error('Fill the price, members and farm locations with whole numbers.');
      await rpc('save_plan', { p_id: id || 'p' + fresh.replace(/\W/g, '').slice(0, 20).toLowerCase(), p_name: val('label'), p_price: num('price'), p_days: whole('pdays'), p_members: num('pmembers'),
        p_farms: num('pfarms'), p_animals: whole('panimals'), p_seat_roles: [...document.querySelectorAll('#form input.seat:checked')].map((x) => x.value), p_active: $('pactive').checked });
      toast('Saved');
      await adminScreenData();
      return ['plans'];
    } },

  prices: { title: () => 'Rules and help number', saveLabel: 'Save', quiet: true,
    body: () => field('help', 'Your WhatsApp number for help (anyone can see it; leave empty to hide)', 'tel', acc.info.help_phone || '') +
      `<label for="rules">Rules and regulations</label><textarea id="rules" rows="14">${esc(acc.info.terms)}</textarea><small>If you change the text, everyone must accept it again.</small>`,
    async save() {
      if (val('rules').length < 50) throw new Error('The rules are too short.');
      const phone = val('help').replace(/[\s()-]/g, '');
      if (phone && !/^\+?\d{10,15}$/.test(phone)) throw new Error('Write a correct WhatsApp number, or leave it empty.');
      await rpc('set_help', { phone });
      const i = acc.info;
      await rpc('set_info', { fee: Number(i.app_fee), smallest: Number(i.min_invest), pct: Number(i.investor_pct), accepting: false, rules: val('rules') });
      await loadAccount(); toast('Saved');
    } },
  notice: { title: () => 'Announcements', saveLabel: 'Send', quiet: true,
    body: () => select('audience', 'Who sees it', [['all', 'Everyone'], ['app', 'Farm Admins and members']], 'all') +
      '<label for="body">Message</label><textarea id="body" rows="4" maxlength="2000"></textarea><h2>Sent</h2>' +
      (acc.news.map((n) => newsCard(n) + `<div class="actions">${n.hidden ? '' : `<button type="button" data-adm="hide" data-id="${esc(n.id)}">Hide this</button>`}<button type="button" class="danger" data-adm="delnotice" data-two="1" data-id="${esc(n.id)}">Delete</button></div>`).join('') || '<small>Nothing yet.</small>'),
    async save() {
      if (val('body').length < 3) throw new Error('Write the message.');
      await rpc('post_notice', { audience: val('audience'), body: val('body') });
      await loadAccount(); toast('Sent');
      return ['notice'];
    } },
  helpdesk: { title: () => 'Support requests',
    body: () => (platform?.support || []).map((s) => listItem('answer', s.id, s.name, s.body.slice(0, 80), s.reply ? '<span class="chip good">Answered</span>' : '<span class="chip warn">New</span>')).join('') || '<small>No questions.</small>' },
  answer: { title: () => 'Answer', saveLabel: 'Send answer', quiet: true,
    body(id) {
      const s = platform.support.find((x) => x.id === id);
      return `<div class="card"><small>${esc(s.name)} · ${esc(s.phone)} · ${esc(when(s.created_at))}</small><br>${esc(s.body)}</div><label for="reply">Your answer</label><textarea id="reply" rows="4">${esc(s.reply)}</textarea>`;
    },
    async save(id) {
      if (val('reply').length < 2) throw new Error('Write the answer.');
      await rpc('answer_support', { p_id: id, p_reply: val('reply') });
      toast('Answer sent');
      await adminScreenData();
      return ['helpdesk'];
    } },
  paylist: { title: () => 'Payment accounts',
    body: () => acc.methods.map((m) => listItem('paymethod', m.id, m.label + (m.active ? '' : ' (hidden)'), `${m.title} · ${m.number}${m.iban ? ' · ' + m.iban : ''}`, '')).join('') +
      `<div class="actions">${open('paymethod', 'Add account', '', 'primary')}</div>` },
  paymethod: { title: () => 'Payment account', quiet: true,
    body(id) {
      const m = acc.methods.find((x) => x.id === id) || { active: true };
      return field('label', 'Method name (for example Easypaisa)', 'text', m.label || '') + field('atitle', 'Account holder name', 'text', m.title || '') +
        field('number', 'Account or mobile number', 'text', m.number || '') + field('iban', 'IBAN (banks only)', 'text', m.iban || '') +
        `<label class="inline"><input type="checkbox" id="active" ${m.active ? 'checked' : ''}> Show to customers</label><p class="note">Check every digit. Customers send money to what you write here.</p>` +
        (m.id ? `<div class="actions"><button type="button" class="danger" data-adm="delmethod" data-two="1" data-id="${esc(m.id)}">Delete this payment account</button></div>` : '');
    },
    async save(id, fresh) {
      const m = acc.methods.find((x) => x.id === id);
      const iban = val('iban').replace(/\s/g, '').toUpperCase();
      if (iban && !goodIban(iban)) throw new Error('This IBAN is not correct. Check every character.');
      if (val('label').length < 2 || val('atitle').length < 2 || val('number').length < 5) throw new Error('Fill the name, holder and number.');
      await rpc('save_pay_method', { method_id: m?.id || 'm' + fresh.replace(/\W/g, '').slice(0, 20).toLowerCase(), label: val('label'), title: val('atitle'), number: val('number'), iban, active: $('active').checked, sort: m?.sort ?? acc.methods.length + 1 });
      await loadAccount(); toast('Saved');
      return ['paylist'];
    } },
});

// fresh figures behind an open sheet
async function adminScreenData() {
  const html = await drawAdmin();
  if ($('adm-home')) $('adm-home').innerHTML = html;
}

document.addEventListener('input', (ev) => {
  if (ev.target.id !== 'find') return;
  const want = ev.target.value.trim().toLowerCase();
  for (const card of $('customers').querySelectorAll('.card')) card.hidden = !card.textContent.toLowerCase().includes(want);
});

// the standard IBAN check digits test, so a typing mistake is caught
function goodIban(iban) {
  if (!/^PK\d{2}[A-Z]{4}\d{16}$/.test(iban)) return false;
  let rest97 = 0;
  for (const c of iban.slice(4) + iban.slice(0, 4)) for (const d of String(parseInt(c, 36))) rest97 = (rest97 * 10 + Number(d)) % 97;
  return rest97 === 1;
}

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button[data-adm]');
  if (!b || b.disabled || (b.dataset.two && !sure(b))) return;
  const { adm: action, id, n } = b.dataset;
  if (action === 'open') return openSheet(b.dataset.sheet, id);
  if (action === 'farm') { sessionStorage.setItem('farmview', 'farm'); return location.reload(); }
  if (action === 'platform') { sessionStorage.removeItem('farmview'); return location.reload(); }
  if (action === 'log') return openSheet('log', 'platform');
  b.disabled = true;
  try {
    if (action === 'account') {
      if (n !== 'approved' && !val('why')) throw new Error('Write the reason first.');
      await rpc('decide_account', { who: id, new_status: n, note: val('why') });
      toast('Done');
      await backToAdmin();
    } else if (action === 'subscription') {
      await rpc('set_subscription', { p_tenant: id, p_plan: val('plan'), p_status: val('sstatus'), p_expires: val('until') || null });
      toast('Saved');
      await backToAdmin();
    } else if (action === 'payment') {
      await rpc('decide_payment', { payment: id, new_status: n, note: val('why') });
      toast(n === 'confirmed' ? 'Confirmed and activated' : 'Done');
      await backToAdmin();
    } else if (action === 'delaccount') {
      await rpc('delete_account', { who: id });
      toast('Account deleted');
      await backToAdmin();
    } else if (action === 'delnotice') {
      await rpc('delete_notice', { notice: id });
      await loadAccount(); openSheet('notice');
    } else if (action === 'delmethod') {
      await rpc('delete_pay_method', { method_id: id });
      await loadAccount(); toast('Deleted');
      openSheet('paylist');
    } else if (action === 'noreset') {
      await rpc('dismiss_reset', { who: id });
      await backToAdmin();
    } else if (action === 'hide') {
      await rpc('hide_notice', { notice: id });
      await loadAccount(); openSheet('notice');
    } else if (action === 'csv') {
      const [pays, people] = await Promise.all([rest('payments?select=*&order=created_at.desc&limit=1000'), rest('accounts?select=user_id,name,phone&limit=1000')]);
      const who = Object.fromEntries(people.map((a) => [a.user_id, a]));
      const cell = (v) => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
      const rows = [['date', 'name', 'mobile', 'plan', 'amount', 'method', 'transaction id', 'status', 'note']]
        .concat(pays.map((p) => [String(p.created_at).slice(0, 10), who[p.user_id]?.name, who[p.user_id]?.phone, p.plan_id, p.amount, p.method, p.trx_ref, p.status, p.admin_note]));
      await browserDownloads.save({ filename: `payments-${today()}.csv`, data: rows.map((r) => r.map(cell).join(',')).join('\n') });
      b.disabled = false;
    }
  } catch (err) { b.disabled = false; toast(err.message); }
});
