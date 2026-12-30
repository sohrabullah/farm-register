/* ---------- admin panel: approve sign-ups, check payments, investor records, prices ---------- */
const eq = (v) => 'eq.' + encodeURIComponent(v);
const row = (label, v) => `<div class="row"><span class="muted">${label}</span><span style="text-align:right;overflow-wrap:anywhere">${esc(v)}</span></div>`;
// fills an admin sheet after it opens; the draw function gets the box only if it is still on screen
async function fill(draw) {
  const box = $('adm');
  try { const html = await draw(); if (box.isConnected) box.innerHTML = html; } catch (err) { if (box.isConnected) box.textContent = err.message; }
}
const loading = '<div id="adm"><small>Loading…</small></div>';

Object.assign(SHEETS, {
  admin: { title: () => 'Admin panel', body: () => loading,
    after: () => fill(async () => {
      // everything waiting is loaded first, oldest first, so many new sign-ups cannot push a real one out of sight
      const forgot = await rest('reset_requests?select=user_id,asked_at&order=asked_at&limit=200');
      const asking = forgot.length ? await rest(`accounts?select=*&user_id=in.(${forgot.map((r) => r.user_id).join(',')})`) : [];
      const [waiting, toCheck, others, decided] = await Promise.all([rest('accounts?select=*&status=eq.pending&order=created_at&limit=200'),
        rest('payments?select=*&status=eq.submitted&order=created_at&limit=200'),
        rest('accounts?select=*&status=in.(approved,rejected,blocked)&order=created_at.desc&limit=500'),
        rest('payments?select=*&status=in.(confirmed,rejected,reversed)&order=created_at.desc&limit=200')]);
      const owners = [...new Set([...toCheck, ...decided].map((p) => p.user_id))];
      const known = owners.length ? await rest(`accounts?select=user_id,name&user_id=in.(${owners.join(',')})`) : [];
      const names = Object.fromEntries([...known, ...waiting, ...others].map((a) => [a.user_id, a.name]));
      acc.pending = waiting.length + toCheck.length + forgot.length;
      const open = (sheetName, id, title, sub, status) => `<button type="button" class="card list-button" data-do="open" data-sheet="${sheetName}" data-id="${esc(id)}">
        <span class="row"><b>${esc(title)}</b>${chipFor(status)}</span><small>${esc(sub)}</small></button>`;
      const [money_in, records] = await Promise.all([rest('payments?select=purpose,amount,status&status=eq.confirmed&limit=1000'), rest('investor_entries?select=*&limit=1000')]);
      const totals = investorTotals(money_in, records), approved = (type) => others.filter((a) => a.type === type && a.status === 'approved').length;
      const overview = figures([['Farm app users', approved('app')], ['Investors', approved('investor')], ['App fees confirmed', money(money_in.filter((p) => p.purpose === 'app_fee').reduce((t, p) => t + Number(p.amount), 0))],
        ['Investor capital held', money(totals.capital)], ['Investor profit still to pay', money(totals.due)]]);
      return `${overview}<div class="actions"><button type="button" data-do="open" data-sheet="notice">News to customers</button><button type="button" data-adm="csv">Payments list (CSV)</button></div>
        <h2>New sign-ups (${waiting.length})</h2>${waiting.map((a) => open('person', a.user_id, a.name, ACCOUNT_TYPES[a.type] + ' · ' + a.phone, a.status)).join('') || '<small>None.</small>'}
        ${asking.length ? `<h2>Forgot password (${asking.length})</h2>${asking.map((a) => open('person', a.user_id, a.name, ACCOUNT_TYPES[a.type] + ' · ' + a.phone, a.status)).join('')}` : ''}
        <h2>Payments to check (${toCheck.length})</h2>${toCheck.map((p) => open('check', p.id, `${names[p.user_id] || '?'}: ${money(Number(p.amount))}`, `${p.purpose === 'app_fee' ? 'App fee' : 'Investment'} · ${p.method} · ID ${p.trx_ref}`, p.status)).join('') || '<small>None.</small>'}
        <div class="actions"><button type="button" data-do="open" data-sheet="prices">Fees and rules</button><button type="button" data-do="open" data-sheet="paylist">Payment accounts</button></div>
        <h2>All customers</h2><input id="find" type="search" aria-label="Search customers" placeholder="Search by name or mobile">
        <div id="customers">${others.filter((a) => a.type !== 'admin').map((a) => open('person', a.user_id, a.name, ACCOUNT_TYPES[a.type] + ' · ' + a.phone, a.status)).join('') || '<small>None yet.</small>'}</div>
        <h2>Decided payments</h2>${decided.map((p) => open('check', p.id, `${names[p.user_id] || '?'}: ${money(Number(p.amount))}`, `${when(p.created_at)} · ID ${p.trx_ref}`, p.status)).join('') || '<small>None yet.</small>'}`;
    }) },

  person: { title: () => 'Customer', body: () => loading,
    after: (id) => fill(async () => {
      const a = (await rest('accounts?select=*&user_id=' + eq(id)))[0];
      const asked = (await rest('reset_requests?select=asked_at&user_id=' + eq(id)))[0];
      const answer = (status, label, cls = '') => `<button type="button" class="${cls}" data-adm="account" data-id="${esc(id)}" data-n="${status}">${label}</button>`;
      let html = `<div class="card">${row('Name', a.name)}${row('Mobile', a.phone)}${row('Email', a.email)}${row('Type', ACCOUNT_TYPES[a.type])}${row('Signed up', when(a.created_at))}
        ${row('Accepted rules', 'version ' + a.terms_version)}${a.type === 'investor' ? row('Agreed share', a.agreed_pct + '%') + row('Send money to', a.payout_to || 'not given') : ''}${a.admin_note ? row('Note', a.admin_note) : ''}</div>
        <p>${chipFor(a.status)}</p><div class="actions">${waLink(a.phone, 'WhatsApp this customer')}</div>${field('why', 'Reason (needed to refuse or block)')}
        <div class="actions">${a.status !== 'approved' ? answer('approved', 'Approve', 'primary') : answer('blocked', 'Block', 'danger')}${a.status === 'pending' ? answer('rejected', 'Refuse', 'danger') : ''}</div>`;
      html += `${asked ? `<p class="note">This customer asked for a new password on ${esc(when(asked.asked_at))}.</p>` : ''}
        <div class="actions"><button type="button" data-do="open" data-sheet="reset" data-id="${esc(id)}">Reset password</button>${asked ? `<button type="button" data-adm="noreset" data-id="${esc(id)}">Ignore request</button>` : ''}</div>`;
      if (a.status !== 'approved' && a.type !== 'admin') {
        html += `<div class="actions"><button type="button" class="danger" data-adm="delaccount" data-two="1" data-id="${esc(id)}">Delete this account</button></div>
          <small>Only for accounts with no money and no farm records. The person could sign up again with the same email.</small>`;
      }
      if (a.type === 'investor') {
        const [pays, entries] = await Promise.all([rest('payments?select=*&user_id=' + eq(id)), rest('investor_entries?select=*&order=created_at.desc&user_id=' + eq(id))]);
        const t = investorTotals(pays, entries);
        html += `<h2>Investment</h2>${figures([['Capital', money(t.capital)], ['Profit share earned', money(t.profit)], ['Profit waiting', money(t.due)]])}
          ${select('ikind', 'Record', [['profit', `Realised net profit (investor gets ${a.agreed_pct}%)`], ['payout', 'Profit I paid to the investor'], ['capital_return', 'Capital I returned']], 'profit')}
          ${field('ivalue', 'Amount in rupees', 'text', '', 'inputmode="numeric"')}${field('inote', 'Note (which sale, or how you paid)')}
          <div class="actions"><button type="button" class="primary" data-adm="entry" data-id="${esc(id)}" data-n="${uid()}">Add record</button></div>
          ${entries.map((e) => entryLine(e, t.gone) + (e.kind !== 'reversal' && !t.gone.has(e.id) ? `<div class="actions"><button type="button" data-adm="undo" data-id="${esc(e.id)}" data-n="${esc(id)}">Reverse this (write reason above)</button></div>` : '')).join('')}`;
      }
      return html;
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
      const [who, proof] = await Promise.all([rest('accounts?select=name,phone&user_id=' + eq(p.user_id)), rest('proofs?select=image&payment_id=' + eq(id))]);
      const answer = (status, label, cls) => `<button type="button" class="${cls}" data-adm="payment" data-id="${esc(id)}" data-n="${status}">${label}</button>`;
      return `<div class="card">${row('From', `${who[0]?.name} (${who[0]?.phone})`)}${row('For', p.purpose === 'app_fee' ? 'App fee' : 'Investment')}${row('Amount', money(Number(p.amount)))}
        ${row('Method', acc.methods.find((m) => m.id === p.method)?.label || p.method)}${row('Transaction ID', p.trx_ref)}${row('Sent', when(p.created_at))}${p.admin_note ? row('Note', p.admin_note) : ''}</div>
        <p>${chipFor(p.status)}</p>
        <p class="note">A screenshot can be faked. Confirm only after you see this money in your own account.</p>
        ${/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(proof[0]?.image || '') ? `<img class="proof" alt="Payment screenshot" src="${proof[0].image}">` : '<small>No screenshot.</small>'}
        ${['submitted', 'confirmed'].includes(p.status) ? field('why', 'Reason (needed to refuse or cancel)') : ''}
        <div class="actions">${p.status === 'submitted' ? answer('confirmed', 'Money received: confirm', 'primary') + answer('rejected', 'Refuse', 'danger') : p.status === 'confirmed' ? answer('reversed', 'Cancel this confirmation', 'danger') : p.status === 'rejected' ? `<button type="button" class="danger" data-adm="delpayment" data-two="1" data-id="${esc(id)}">Delete this refused payment</button>` : ''}</div>`;
    }) },

  prices: { title: () => 'Fees and rules', saveLabel: 'Save', quiet: true,
    body: () => field('fee', 'App fee (rupees)', 'text', acc.info.app_fee, 'inputmode="numeric"') + field('least', 'Smallest investment (rupees)', 'text', acc.info.min_invest, 'inputmode="numeric"') +
      field('help', 'Your WhatsApp number for help (anyone can see it; leave empty to hide)', 'tel', acc.info.help_phone || '') +
      field('pct', 'Investor share of realised profit (%)', 'text', acc.info.investor_pct, 'inputmode="decimal"') + '<small>A new percentage applies only to people who sign up after the change.</small>' +
      `<label class="inline"><input type="checkbox" id="open" ${acc.info.investor_open ? 'checked' : ''}> Accept investor sign-ups and money</label>
      <p class="note">Before you turn investing on: asking the public for money in return for profit is regulated in Pakistan. Ask a lawyer or SECP whether your plan is allowed.</p>
      <label for="rules">Rules and regulations</label><textarea id="rules" rows="14">${esc(acc.info.terms)}</textarea><small>If you change the text, everyone must accept it again.</small>`,
    async save() {
      const fee = num('fee'), least = num('least'), pct = Number(val('pct'));
      if (!(fee > 0) || !(least > 0)) throw new Error('Write the amounts in whole rupees.');
      if (!(pct > 0 && pct <= 100)) throw new Error('The percentage must be between 1 and 100.');
      if (val('rules').length < 50) throw new Error('The rules are too short.');
      const phone = val('help').replace(/[\s()-]/g, '');
      if (phone && !/^\+?\d{10,15}$/.test(phone)) throw new Error('Write a correct WhatsApp number, or leave it empty.');
      await rpc('set_help', { phone });
      await rpc('set_info', { fee, smallest: least, pct, accepting: $('open').checked, rules: val('rules') });
      await loadAccount(); toast('Saved');
      return ['admin'];
    } },
  notice: { title: () => 'News to customers', saveLabel: 'Send', quiet: true,
    body: () => select('audience', 'Who sees it', [['all', 'All customers'], ['investor', 'Investors only'], ['app', 'Farm app users only']], 'all') +
      '<label for="body">Message (for example: 10 lambs bought today)</label><textarea id="body" rows="4" maxlength="2000"></textarea><h2>Sent</h2>' +
      (acc.news.map((n) => newsCard(n) + `<div class="actions">${n.hidden ? '' : `<button type="button" data-adm="hide" data-id="${esc(n.id)}">Hide this</button>`}<button type="button" class="danger" data-adm="delnotice" data-two="1" data-id="${esc(n.id)}">Delete</button></div>`).join('') || '<small>Nothing yet.</small>'),
    async save() {
      if (val('body').length < 3) throw new Error('Write the message.');
      await rpc('post_notice', { audience: val('audience'), body: val('body') });
      await loadAccount(); toast('Sent');
      return ['notice'];
    } },
  paylist: { title: () => 'Payment accounts',
    body: () => acc.methods.map((m) => `<button type="button" class="card list-button" data-do="open" data-sheet="paymethod" data-id="${esc(m.id)}"><b>${esc(m.label)}</b>${m.active ? '' : ' (hidden)'}<br><small>${esc(m.title)} · ${esc(m.number)}${m.iban ? ' · ' + esc(m.iban) : ''}</small></button>`).join('') +
      '<div class="actions"><button type="button" class="primary" data-do="open" data-sheet="paymethod">Add account</button></div>' },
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
  b.disabled = true;
  try {
    if (action === 'account') {
      if (n !== 'approved' && !val('why')) throw new Error('Write the reason first.');
      await rpc('decide_account', { who: id, new_status: n, note: val('why') });
      toast(n === 'approved' ? 'Approved' : 'Done');
      openSheet('admin');
    } else if (action === 'payment') {
      await rpc('decide_payment', { payment: id, new_status: n, note: val('why') });
      toast(n === 'confirmed' ? 'Confirmed' : 'Done');
      openSheet('admin');
    } else if (action === 'entry') {
      const value = num('ivalue');
      if (!(value > 0)) throw new Error('Write the amount in whole rupees.');
      await rpc('add_investor_entry', { entry: n, who: id, kind: val('ikind'), value, note: val('inote') });
      toast('Added');
      openSheet('person', id);
    } else if (action === 'delaccount') {
      await rpc('delete_account', { who: id });
      toast('Account deleted');
      openSheet('admin');
    } else if (action === 'delpayment') {
      await rpc('withdraw_payment', { payment: id });
      toast('Deleted');
      openSheet('admin');
    } else if (action === 'delnotice') {
      await rpc('delete_notice', { notice: id });
      await loadAccount(); openSheet('notice');
    } else if (action === 'delmethod') {
      await rpc('delete_pay_method', { method_id: id });
      await loadAccount(); toast('Deleted');
      openSheet('paylist');
    } else if (action === 'noreset') {
      await rpc('dismiss_reset', { who: id });
      openSheet('admin');
    } else if (action === 'hide') {
      await rpc('hide_notice', { notice: id });
      await loadAccount(); openSheet('notice');
    } else if (action === 'csv') {
      const [pays, people] = await Promise.all([rest('payments?select=*&order=created_at.desc&limit=1000'), rest('accounts?select=user_id,name,phone&limit=1000')]);
      const who = Object.fromEntries(people.map((a) => [a.user_id, a]));
      const cell = (v) => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
      const rows = [['date', 'name', 'mobile', 'for', 'amount', 'method', 'transaction id', 'status', 'note']]
        .concat(pays.map((p) => [String(p.created_at).slice(0, 10), who[p.user_id]?.name, who[p.user_id]?.phone, p.purpose, p.amount, p.method, p.trx_ref, p.status, p.admin_note]));
      await browserDownloads.save({ filename: `payments-${today()}.csv`, data: rows.map((r) => r.map(cell).join(',')).join('\n') });
      b.disabled = false;
    } else if (action === 'undo') {
      if (!val('why')) throw new Error('Write the reason in the Reason box first.');
      await rpc('reverse_investor_entry', { entry: id, note: val('why') });
      toast('Reversed');
      openSheet('person', n);
    }
  } catch (err) { b.disabled = false; toast(err.message); }
});
