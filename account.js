/* ---------- customer accounts: welcome, sign-up, approval, payments, admin (website only) ---------- */
// The database (db/accounts.sql) enforces every rule. These screens only show what it allows.
const acc = { me: null, info: null, methods: [], payments: [], entries: [], news: [], pending: 0, asked: false };
let temporary = null; // shown to the admin once, never saved
const ACCOUNT_TYPES = { app: 'Farm app user', investor: 'Investor', partner: 'Farm partner login', admin: 'Admin' };
const STATUS = { pending: 'Waiting', approved: 'Approved', rejected: 'Refused', blocked: 'Blocked', submitted: 'Waiting for check', confirmed: 'Confirmed', reversed: 'Cancelled' };
const chipFor = (s) => `<span class="chip ${['approved', 'confirmed'].includes(s) ? 'good' : ['pending', 'submitted'].includes(s) ? 'warn' : 'bad'}">${STATUS[s] || esc(s)}</span>`;
const when = (stamp) => (stamp ? niceDate(String(stamp).slice(0, 10)) : '');
const needsAccounts = () => HOSTED && Boolean(PROJECT);
const isAdmin = () => acc.me?.type === 'admin';
const rpc = (name, body = {}) => rest('rpc/' + name, { body });

const loadInfo = async () => {
  if (!cloud) cloud = { ...PROJECT };
  acc.info = (await call('/rest/v1/public_info?select=*&id=eq.1'))[0];
  return acc.info;
};

async function loadAccount() {
  const mine = 'user_id=eq.' + cloud.userId;
  // asked together, so a slow mobile network is waited for only once
  const [people, shared] = await Promise.all([rest('accounts?select=*&' + mine), rest('public_info?select=*&id=eq.1')]);
  acc.me = people[0] || null;
  acc.info = shared[0];
  if (acc.me?.status !== 'approved') return;
  const list = (table) => rest(table + '?select=*&order=created_at.desc&' + mine);
  [acc.methods, acc.news, acc.payments, acc.entries] = await Promise.all([rest('pay_methods?select=*&order=sort'),
    rest('notices?select=*&order=created_at.desc&limit=30'), isAdmin() ? acc.payments : list('payments'),
    acc.me.type === 'investor' ? list('investor_entries') : acc.entries]);
  if (isAdmin()) {
    const [people, pays, forgot] = await Promise.all([rest('accounts?select=user_id&status=eq.pending'), rest('payments?select=id&status=eq.submitted'), rest('reset_requests?select=user_id')]);
    acc.pending = people.length + pays.length + forgot.length;
  }
}

/* ---------- help on WhatsApp and news from the admin ---------- */
const waLink = (phone, label) => (phone ? `<a class="button" href="https://wa.me/${esc(phone.replace(/^\+/, '').replace(/^0(?=3)/, '92'))}" target="_blank" rel="noopener noreferrer">${label}</a>` : '');
const help = () => (acc.info?.help_phone ? `<div class="actions">${waLink(acc.info.help_phone, 'Help on WhatsApp')}</div>` : '');
const newsCard = (n) => `<div class="card"><small>${esc(when(n.created_at))}${n.hidden ? ' · hidden' : ''}</small><br><span style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(n.body)}</span></div>`;

// a receipt for a confirmed payment, as a PDF
function receipt(p) {
  const b = [], add = (t, text) => b.push({ t, text });
  add('title', 'Payment receipt');
  add('p', 'Receipt number ' + p.id.slice(0, 8).toUpperCase());
  for (const [k, v] of [['Received from', acc.me.name], ['For', p.purpose === 'app_fee' ? 'Farm app fee' : 'Investment'], ['Amount', money(Number(p.amount))],
    ['Paid by', acc.methods.find((m) => m.id === p.method)?.label || p.method], ['Transaction ID', p.trx_ref], ['Sent on', when(p.created_at)], ['Confirmed on', when(p.decided_at)]]) add('li', `${k}: ${v}`);
  add('note', p.purpose === 'investment' ? 'This shows that the admin confirmed this money. It is not a promise of profit. The terms are in your signed agreement.' : 'This shows that the admin confirmed this payment.');
  return pdfBlob(b, 'Farm register receipt');
}

/* ---------- what each person sees first ---------- */
function screen(html) {
  state.ready = false;
  state.gate = true;
  document.body.classList.add('gate');
  $('view').innerHTML = html;
  window.scrollTo(0, 0);
}
const signOutButton = '<div class="actions"><button type="button" data-acc="signout">Sign out</button></div>';
const ending = () => help() + signOutButton;
const trust = '<div class="card"><b>Your safety</b><br><small>Every account is checked by the admin. Payment accounts are shown only after you log in. Money records cannot be deleted. We never ask for your PIN, OTP or bank password.</small></div>';

function welcome() {
  const old = Object.keys(localStorage).some((k) => k.startsWith('lambfarm:'));
  screen(`<h2>Welcome</h2><p>Keep your farm records, or apply to invest in our livestock business.</p>
    <div class="actions"><button type="button" class="primary" data-acc="signup">Sign up</button><button type="button" data-acc="login">Log in</button></div>
    <div class="actions"><button type="button" data-acc="tour">See how it works (tour)</button></div>
    ${help()}${trust}${old ? '<p class="note">This phone has records saved by the earlier version. <button type="button" data-acc="oldsave">Save them as a backup file</button></p>' : ''}`);
}

function gateScreen() {
  const me = acc.me;
  if (!me) return screen(`<h2>Finish your sign-up</h2><p>Your login exists, but the sign-up form was not completed.</p>
    <div class="actions"><button type="button" class="primary" data-acc="finish">Complete sign-up</button></div>${ending()}`);
  if (me.status === 'pending') return screen(`<h2>Waiting for approval</h2><p>Thank you, ${esc(me.name)}. The admin will check your sign-up. You can use the app after approval.</p>
    <p><small>Account: ${esc(ACCOUNT_TYPES[me.type])}<br>Sent: ${esc(when(me.created_at))}</small></p>
    <div class="actions"><button type="button" class="primary" data-acc="refresh">Check again</button><button type="button" data-acc="profile">Edit my details</button></div>${ending()}`);
  if (me.status !== 'approved') return screen(`<h2>${me.status === 'blocked' ? 'Account blocked' : 'Sign-up not approved'}</h2>
    <p>${esc(me.admin_note || 'Please contact the admin.')}</p>${ending()}`);
  if (me.terms_version < acc.info.terms_version) return screen(`<h2>The rules have changed</h2><div class="card terms">${esc(acc.info.terms)}</div>
    <label class="inline"><input type="checkbox" id="agree2"> I have read and understand the new rules</label>
    <div class="actions"><button type="button" class="primary" data-acc="accept">Accept</button></div>${signOutButton}`);
  if (me.type === 'investor') return investorScreen();
  if (!cloud.role) return screen(`<h2>No farm register</h2><p>Your partner access was removed. Contact the farm owner.</p>${ending()}`);
  return false;
}

function investorTotals(payments, entries) {
  const gone = new Set(entries.filter((e) => e.reverses).map((e) => e.reverses));
  const sum = (kind) => entries.filter((e) => e.kind === kind && !gone.has(e.id)).reduce((t, e) => t + Number(e.amount), 0);
  const put = payments.filter((p) => p.purpose === 'investment' && p.status === 'confirmed').reduce((t, p) => t + Number(p.amount), 0);
  return { put, capital: put - sum('capital_return'), profit: sum('profit'), paid: sum('payout'), due: sum('profit') - sum('payout'), gone };
}
const figures = (rows) => `<div class="card">${rows.map(([k, v]) => `<div class="row"><span class="muted">${k}</span><b class="num">${v}</b></div>`).join('')}</div>`;
const entryLine = (e, gone) => {
  const names = { profit: 'Your profit share', payout: 'Profit paid to you', capital_return: 'Capital returned to you', reversal: 'Correction' };
  return `<div class="card ${gone.has(e.id) ? 'struck' : ''}"><div class="row"><b>${names[e.kind]}</b><span class="num">${Number(e.amount) ? money(Number(e.amount)) : ''}</span></div>
    <small>${esc(when(e.created_at))}${e.net_profit ? ` · ${esc(e.pct)}% of realised profit ${money(Number(e.net_profit))}` : ''}${e.note ? ' · ' + esc(e.note) : ''}</small></div>`;
};
const payLine = (p) => `<div class="card"><div class="row"><b>${p.purpose === 'app_fee' ? 'App fee' : 'Investment'} ${money(Number(p.amount))}</b>${chipFor(p.status)}</div>
  <small>${esc(when(p.created_at))} · ${esc(acc.methods.find((m) => m.id === p.method)?.label || p.method)} · ID ${esc(p.trx_ref)}${p.admin_note ? '<br>' + esc(p.admin_note) : ''}</small>
  ${p.status === 'confirmed' ? `<div class="actions"><button type="button" data-acc="receipt" data-id="${esc(p.id)}">Receipt (PDF)</button></div>` : ''}
  ${p.status === 'submitted' ? `<div class="actions"><button type="button" class="danger" data-acc="withdraw" data-two="1" data-id="${esc(p.id)}">Cancel this payment</button></div>` : ''}
  ${p.status === 'rejected' ? '<div class="actions"><button type="button" data-acc="pay">Send again</button></div>' : ''}</div>`;

function investorScreen() {
  const t = investorTotals(acc.payments, acc.entries);
  screen(`<h2>Your investment</h2><p><small>${esc(acc.me.name)} · your share: ${esc(acc.me.agreed_pct)}% of realised net profit. Profit is not guaranteed.</small></p>
    ${figures([['Confirmed money in', money(t.put)], ['Capital still invested', money(t.capital)], ['Profit share earned', money(t.profit)], ['Profit paid to you', money(t.paid)], ['Profit waiting', money(t.due)]])}
    <div class="actions"><button type="button" class="primary" data-acc="pay">Pay / add money</button><button type="button" data-acc="payout">Where to send my money</button><button type="button" data-acc="profile">Edit my details</button></div>
    ${acc.news.length ? '<h2>News</h2>' + acc.news.slice(0, 5).map(newsCard).join('') : ''}
    <h2>Your payments</h2>${acc.payments.map(payLine).join('') || '<small>No payments yet.</small>'}
    <h2>Profit and money returned</h2>${acc.entries.map((e) => entryLine(e, t.gone)).join('') || '<small>Nothing yet. Profit appears after animals are sold.</small>'}
    <div class="actions"><button type="button" data-acc="password">Change password</button><button type="button" data-acc="tour">Tour</button><button type="button" data-acc="refresh">Refresh</button></div>${ending()}`);
}

const feePaid = () => acc.payments.some((p) => p.purpose === 'app_fee' && ['submitted', 'confirmed'].includes(p.status));
const owes = () => !isAdmin() && (acc.me?.type === 'app' ? !feePaid()
  : acc.me?.type === 'investor' && !acc.payments.some((p) => p.purpose === 'investment' && ['submitted', 'confirmed'].includes(p.status)) && acc.info.investor_open);
const latestNews = () => (acc.news.length ? `<h2>News</h2>${newsCard(acc.news[0])}${acc.news.length > 1 ? '<div class="actions"><button data-do="open" data-sheet="news">All news</button></div>' : ''}` : '');
function banner() {
  if (!isAdmin() && state.tab === 'today') return latestNews() + payBanner();
  return payBanner();
}
function payBanner() {
  if (isAdmin()) return acc.pending ? `<div class="actions"><button class="primary" data-do="open" data-sheet="admin">Admin: ${acc.pending} waiting</button></div>` : '';
  if (acc.me?.type !== 'app') return '';
  if (owes()) return `<div class="actions"><button class="primary" data-do="open" data-sheet="pay">Pay app fee ${money(Number(acc.info.app_fee))}</button></div>`;
  return acc.payments.some((p) => p.status === 'submitted') ? '<p class="note">Your payment is waiting for the admin to check it.</p>' : '';
}
// the pop-up asks once each time the app is opened; it has a Close button
function askToPay() {
  if (!acc.asked && owes() && !state.sheet) { acc.asked = true; openSheet('pay'); }
}

// called by start() before the farm screens; false means an account screen is showing instead
async function gate() {
  if (!needsAccounts()) return true;
  if (!cloud?.refresh) {
    welcome();
    if (invited) loadInfo().then(() => openSheet('signup')).catch((err) => toast(err.message));
    return false;
  }
  try {
    const [, mustChange] = await Promise.all([loadAccount(), rpc('must_change_password')]);
    if (mustChange) { localStorage.removeItem(CACHE); newPasswordScreen(); return false; }
    const me = acc.me;
    // my_role() is empty when this person or the farm's owner is not approved
    const role = me?.status === 'approved' && me.type !== 'investor' ? await rpc('my_role') : null;
    Object.assign(cloud, { role: role || '', name: me?.name || '', account: me, info: acc.info }); keep();
    if (gateScreen() !== false) { localStorage.removeItem(CACHE); if (owes() && me.status === 'approved' && !acc.asked) { acc.asked = true; openSheet('pay'); } return false; }
    if (role === 'owner' && !(await rest('records?select=path&path=eq.settings/main')).length) {
      await rest('records?on_conflict=farm,path', { body: { path: 'settings/main', data: DEFAULT_SETTINGS }, prefer: 'resolution=ignore-duplicates,return=minimal' });
    }
  } catch (err) {
    if (err.status === 400 || err.status === 401) { forget(); cloud = null; welcome(); toast('Please log in again.'); return false; }
    // without internet an approved person still sees the last copy saved on this phone
    if (err.offline && cloud.account?.status === 'approved' && cloud.role) { Object.assign(acc, { me: cloud.account, info: cloud.info }); return true; }
    screen(`<p class="note">${esc(err.message)}</p><div class="actions"><button type="button" class="primary" data-acc="refresh">Try again</button></div>${signOutButton}`);
    return false;
  }
  return true;
}

// after the admin gives a temporary password, nothing else opens until it is replaced
function newPasswordScreen() {
  screen(`<h2>Choose a new password</h2><p>You signed in with a temporary password. Make your own password now.</p>
    ${password('password', 'New password (8 or more)', 'new-password')}${password('again', 'New password again', 'new-password')}
    <div class="actions"><button type="button" class="primary" data-acc="setnew">Save new password</button></div>${ending()}`);
}

/* ---------- forms ---------- */
const password = (id, label, auto) => field(id, label, 'password', '', `autocomplete="${auto}"`);
const rulesBox = () => `<label>Rules and regulations (read all)</label><div class="card terms" tabindex="0">${esc(acc.info?.terms || 'Loading… close and open again.')}</div>
  <label class="inline"><input type="checkbox" id="agree"> I have read and understand the rules</label>`;

async function signIn(kind, email, pass) {
  cloud = { ...PROJECT };
  const reply = await call(kind === 'new' ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password', { body: { email, password: pass } });
  if (!reply.access_token) throw new Error('This email needs confirming first. Contact the admin.');
  session(reply); keep(); localStorage.removeItem(CACHE);
}

function signupBody(finishing) {
  const open = acc.info?.investor_open;
  const types = invited ? [['partner', 'Partner of a farm (invited)']]
    : [['app', `Use the app for my own farm (fee ${money(Number(acc.info?.app_fee || 0))})`], ...(open ? [['investor', `Invest with us (from ${money(Number(acc.info.min_invest))})`]] : [])];
  return select('kind', 'I want to', types, types[0][0]) +
    (invited || open ? '' : '<small>Investor applications are not open at the moment.</small>') +
    field('myname', 'Full name', 'text', '', 'autocomplete="name"') + field('phone', 'Mobile number', 'tel', '', 'placeholder="03XXXXXXXXX" autocomplete="tel"') +
    (finishing ? '' : field('email', 'Email', 'email', '', 'autocomplete="username"') + password('password', 'New password for this app (8 or more)', 'new-password') +
      password('again', 'Write the password again', 'new-password') + '<small>Do not use your Google or bank password.</small>') + rulesBox();
}
async function saveSignup(finishing) {
  const name = val('myname'), phone = val('phone').replace(/[\s()-]/g, '');
  if (name.length < 2) throw new Error('Write your full name.');
  if (!/^\+?\d{10,15}$/.test(phone)) throw new Error('Write a correct mobile number.');
  if (!finishing) {
    if (!/^\S+@\S+\.\S+$/.test(val('email'))) throw new Error('Write a correct email.');
    if ($('password').value.length < 8) throw new Error('The password needs 8 or more characters.');
    if ($('password').value !== $('again').value) throw new Error('The two passwords are not the same.');
  }
  if (!$('agree').checked) throw new Error('Read the rules and tick the box first.');
  if (!finishing) {
    try { await signIn('new', val('email'), $('password').value); } catch (err) {
      if (/already/i.test(err.message)) throw new Error('This email already has a login. Use Log in.');
      throw err;
    }
  }
  await rpc('register', { kind: val('kind'), full_name: name, phone_number: phone, accepted_version: acc.info.terms_version, invite: invited?.c || '' });
  location.reload();
}

Object.assign(SHEETS, {
  signup: { title: () => 'Sign up', saveLabel: 'Submit', quiet: true, body: () => signupBody(false), save: () => saveSignup(false) },
  finish: { title: () => 'Complete sign-up', saveLabel: 'Submit', quiet: true, body: () => signupBody(true), save: () => saveSignup(true) },
  login: { title: () => 'Log in', saveLabel: 'Log in', quiet: true,
    body: () => field('email', 'Email', 'email', '', 'autocomplete="username"') + password('password', 'Password', 'current-password') + '<div class="actions"><button type="button" data-acc="forgot">Forgot password?</button></div>',
    async save() {
      if (!val('email') || !$('password').value) throw new Error('Enter your email and password.');
      try { await signIn('old', val('email'), $('password').value); } catch (err) {
        throw new Error(err.status === 400 ? 'Wrong email or password.' : err.message);
      }
      location.reload();
    } },
  forgot: { title: () => 'Forgot password', saveLabel: 'Ask for a new password', quiet: true,
    body: () => '<p>Write the email and mobile number you signed up with.</p>' + field('email', 'Email', 'email', '', 'autocomplete="username"') + field('phone', 'Mobile number', 'tel', '', 'placeholder="03XXXXXXXXX" autocomplete="tel"'),
    async save() {
      const phone = val('phone').replace(/[\s()-]/g, '');
      if (!/^\S+@\S+\.\S+$/.test(val('email'))) throw new Error('Write a correct email.');
      if (!/^\+?\d{10,15}$/.test(phone)) throw new Error('Write a correct mobile number.');
      if (!cloud) cloud = { ...PROJECT };
      await call('/rest/v1/rpc/request_reset', { body: { email_address: val('email'), phone_number: phone } });
      return ['forgotsent'];
    } },
  forgotsent: { title: () => 'Request sent', body: () => '<p>If the email and mobile number match an account, the admin now has your request. The admin will contact you on that number with a temporary password.</p>' + help() },
  password: { title: () => 'Change password', saveLabel: 'Change', quiet: true,
    body: () => password('old', 'Current password', 'current-password') + password('password', 'New password (8 or more)', 'new-password') + password('again', 'New password again', 'new-password'),
    async save() {
      const next = $('password').value;
      if (next.length < 8) throw new Error('The new password needs 8 or more characters.');
      if (next !== $('again').value) throw new Error('The two new passwords are not the same.');
      let reply;
      try { reply = await call('/auth/v1/token?grant_type=password', { body: { email: cloud.email, password: $('old').value } }); } catch (err) {
        throw new Error(err.status === 400 ? 'The current password is wrong.' : err.message);
      }
      session(reply); keep();
      await call('/auth/v1/user', { method: 'PUT', body: { password: next }, token: await token() });
      toast('Password changed');
    } },
  payout: { title: () => 'Where to send my money', quiet: true,
    body: () => field('to', 'Method, account name and number', 'text', acc.me.payout_to, 'maxlength="200" placeholder="Easypaisa, my name, 03XXXXXXXXX"'),
    async save() { await rpc('set_payout', { details: val('to') }); acc.me.payout_to = val('to'); toast('Saved'); } },

  profile: { title: () => 'My details', quiet: true,
    body: () => field('myname', 'Full name', 'text', acc.me.name, 'autocomplete="name"') + field('phone', 'Mobile number', 'tel', acc.me.phone, 'autocomplete="tel"') +
      `<p><small>Email: ${esc(cloud.email)}. The admin uses your mobile number if you forget your password.</small></p>`,
    async save() {
      await rpc('set_profile', { full_name: val('myname'), phone_number: val('phone').replace(/[\s()-]/g, '') });
      location.reload();
    } },

  pay: { title: () => 'Payment',
    body: () => (acc.me.type === 'app'
      ? `<p>To use the app for your farm, please pay <b>${money(Number(acc.info.app_fee))}</b>.</p>`
      : `<p>To start investing, pay <b>${money(Number(acc.info.min_invest))}</b> or more. Your share is ${esc(acc.me.agreed_pct)}% of realised net profit. Profit is not guaranteed and money can be lost.</p>`) +
      `<div class="actions"><button type="button" class="primary" data-acc="choose">Click to pay</button><button type="button" data-do="close">Close</button></div>` },
  choose: { title: () => 'Select payment method',
    body: () => acc.methods.filter((m) => m.active).map((m) => `<button type="button" class="card list-button" data-acc="method" data-id="${esc(m.id)}"><b>${esc(m.label)}</b></button>`).join('')
      || '<p class="note">No payment account is set up yet. Contact the admin.</p>' },
  send: { title: (id) => 'Pay by ' + (acc.methods.find((m) => m.id === id)?.label || ''), saveLabel: 'Send proof', quiet: true,
    body(id) {
      const m = acc.methods.find((x) => x.id === id), fee = acc.me.type === 'app';
      const line = (label, v) => `<div class="row"><span class="muted">${label}</span><span><b>${esc(v)}</b> <button type="button" data-acc="copy" data-id="${esc(v)}">Copy</button></span></div>`;
      return `<div class="card">${line('Account name', m.title)}${line('Number', m.number)}${m.iban ? line('IBAN', m.iban) : ''}</div>
        <p><small>1. Send the money from your own app or bank. 2. Take a screenshot. 3. Fill this form.</small></p>` +
        amountField('Amount you sent (rupees)', fee ? acc.info.app_fee : acc.info.min_invest) + field('trx', 'Transaction ID (on the receipt)', 'text', '', 'autocomplete="off"') +
        '<p class="note">Nobody from us will ask for your PIN or OTP code. Never share them.</p>' +
        '<label for="shot">Screenshot of the payment</label><input id="shot" type="file" accept="image/*"><small>Cover any balance you do not want to show.</small>';
    },
    async save(id) {
      const fee = acc.me.type === 'app', amount = num('amount'), file = $('shot').files[0];
      if (!(amount > 0)) throw new Error('Write the amount in whole rupees.');
      if (fee && amount !== Number(acc.info.app_fee)) throw new Error('The app fee is ' + money(Number(acc.info.app_fee)) + '.');
      if (!fee && amount < Number(acc.info.min_invest)) throw new Error('The smallest investment is ' + money(Number(acc.info.min_invest)) + '.');
      if (val('trx').length < 4) throw new Error('Write the transaction ID from your receipt.');
      if (!file) throw new Error('Add the screenshot.');
      await rpc('submit_payment', { purpose: fee ? 'app_fee' : 'investment', method: id, amount, trx_ref: val('trx'), image: await shrink(file) });
      await loadAccount();
      if (state.gate) investorScreen();
      toast('Sent. The admin will check it.');
    } },
  news: { title: () => 'News', body: () => acc.news.map(newsCard).join('') || '<p>No news yet.</p>' },
  mypayments: { title: () => 'My payments', body: () => acc.payments.map(payLine).join('') || '<p>No payments yet.</p>' },

  // the argument is the slide number, with "ur:" in front for Urdu
  tour: { title: (arg) => `How it works ${tourAt(arg).i + 1} of 8`,
    body(arg) {
      const { urdu, i } = tourAt(arg), slides = urdu ? TOUR_UR() : TOUR(), [head, text] = slides[i];
      const go = (n) => (urdu ? 'ur:' : '') + n;
      return `<div class="actions"><button type="button" data-acc="step" data-id="${urdu ? i : 'ur:' + i}">${urdu ? 'English' : 'اردو میں دیکھیں'}</button></div>
        <div ${urdu ? 'dir="rtl" lang="ur" class="urdu"' : ''}><h3>${head}</h3>${text}</div>
        <div class="actions">${i ? `<button type="button" data-acc="step" data-id="${go(i - 1)}">${urdu ? 'پیچھے' : 'Back'}</button>` : ''}
        ${i < slides.length - 1 ? `<button type="button" class="primary" data-acc="step" data-id="${go(i + 1)}">${urdu ? 'آگے' : 'Next'}</button>` : `<button type="button" class="primary" data-do="close">${urdu ? 'ختم' : 'Finish'}</button>`}</div>`;
    } },
});

const tourAt = (arg) => ({ urdu: String(arg || '').startsWith('ur:'), i: Number(String(arg || '0').replace('ur:', '')) || 0 });

// a photo of any size becomes a small JPEG; drawing it again also removes hidden photo details
async function shrink(file) {
  if (!file.type.startsWith('image/') || file.size > 15e6) throw new Error('Choose a screenshot picture under 15 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('This picture cannot be read. Take a new screenshot.')); img.src = url; });
    for (const [side, quality] of [[1400, 0.8], [1100, 0.7], [900, 0.6], [700, 0.5]]) {
      const scale = Math.min(1, side / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale)); canvas.height = Math.max(1, Math.round(img.height * scale));
      const g = canvas.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length < 850000) return data;
    }
    throw new Error('This picture is too big. Crop it and try again.');
  } finally { URL.revokeObjectURL(url); }
}

const TOUR = () => {
  const i = acc.info || {}, fee = money(Number(i.app_fee || 1000)), least = Number(i.min_invest || 50000), pct = Number(i.investor_pct || 50);
  const made = 20000, share = Math.floor(made * pct / 100);
  const eg = '<p class="note">Example only. The names and numbers are made up to show the steps.</p>';
  return [
    ['1. Choose what you want', `<p><b>Farm app:</b> keep your own farm records. Fee ${fee}.</p><p><b>Invest:</b> give ${money(least)} or more to our livestock business and get ${pct}% of the realised profit on it. Profit is not guaranteed.</p>`],
    ['2. Sign up', `${eg}<p>Ali taps <b>Sign up</b>, chooses “Use the app”, and writes his name, mobile number, email and a new password.</p>`],
    ['3. Read the rules', '<p>The rules open inside the form. Ali reads them, ticks <b>I have read and understand</b>, and taps <b>Submit</b>.</p>'],
    ['4. Wait for approval', '<p>The admin checks the sign-up. When it is approved, Ali taps <b>Log in</b>.</p>'],
    ['5. Pay', `<p>A payment box opens. Ali can <b>Close</b> it, or tap <b>Click to pay</b> and choose JazzCash, Easypaisa or a bank. The account details appear.</p><p>He sends ${fee}, then enters the transaction ID and uploads the screenshot.</p>`],
    ['6. Payment check', '<p>The status is <b>Waiting for check</b>. The admin compares the screenshot with the money received, then marks it <b>Confirmed</b> or gives a reason.</p>'],
    ['7. Farm example', `${eg}<p>Ali records Rs 30,000 as money received. He buys a lamb for Rs 22,000 and feed for Rs 3,000. Later he sells the lamb for Rs 32,000.</p><p>The app shows profit: 32,000 − 22,000 − 3,000 = <b>Rs 7,000</b>.</p>`],
    ['8. Investor example', `${eg}<p>Bilal pays ${money(least)}. After the animals are sold and costs paid, the realised net profit on his money is ${money(made)}. His ${pct}% share is <b>${money(share)}</b>.</p><p>If animals die or sell for less, there may be no profit and money can be lost.</p>`],
  ];
};

// the same eight steps in Urdu
const TOUR_UR = () => {
  const i = acc.info || {}, pct = Number(i.investor_pct || 50), made = 20000;
  const n = (t) => `<bdi>${t}</bdi>`;
  const fee = n(money(Number(i.app_fee || 1000))), least = n(money(Number(i.min_invest || 50000)));
  const eg = '<p class="note">صرف مثال ہے۔ نام اور رقم سمجھانے کے لیے ہیں۔</p>';
  return [
    ['۱۔ اپنا انتخاب کریں', `<p><b>فارم ایپ:</b> اپنے فارم کا حساب رکھیں۔ فیس ${fee}۔</p><p><b>سرمایہ کاری:</b> ہمارے مویشی کاروبار میں ${least} یا اس سے زیادہ لگائیں اور اس رقم پر ہونے والے اصل منافع کا ${n(pct + '%')} حاصل کریں۔ منافع کی کوئی ضمانت نہیں۔</p>`],
    ['۲۔ سائن اپ کریں', `${eg}<p>علی ${n('Sign up')} دباتا ہے، ${n('Use the app')} چنتا ہے، اور اپنا نام، موبائل نمبر، ای میل اور نیا پاس ورڈ لکھتا ہے۔</p>`],
    ['۳۔ قواعد پڑھیں', `<p>فارم کے اندر قواعد کھلتے ہیں۔ علی انہیں پڑھتا ہے، ${n('I have read and understand')} پر ٹک لگاتا ہے اور ${n('Submit')} دباتا ہے۔</p>`],
    ['۴۔ منظوری کا انتظار', `<p>ایڈمن آپ کی درخواست دیکھتا ہے۔ منظوری کے بعد علی ${n('Log in')} کرتا ہے۔</p>`],
    ['۵۔ ادائیگی', `<p>ادائیگی کا خانہ کھلتا ہے۔ علی اسے ${n('Close')} کر سکتا ہے، یا ${n('Click to pay')} دبا کر جاز کیش، ایزی پیسہ یا بینک چن سکتا ہے۔ اکاؤنٹ کی تفصیل سامنے آ جاتی ہے۔</p><p>وہ ${fee} بھیجتا ہے، پھر ٹرانزیکشن آئی ڈی لکھتا ہے اور اسکرین شاٹ اپلوڈ کرتا ہے۔</p>`],
    ['۶۔ ادائیگی کی جانچ', '<p>پہلے ادائیگی انتظار میں ہوتی ہے۔ ایڈمن اپنے اکاؤنٹ میں رقم دیکھ کر اس کی تصدیق کرتا ہے، یا وجہ بتاتا ہے۔</p>'],
    ['۷۔ فارم کی مثال', `${eg}<p>علی ${n('Rs 30,000')} وصول شدہ رقم لکھتا ہے۔ وہ ${n('Rs 22,000')} کا دنبہ اور ${n('Rs 3,000')} کا چارہ خریدتا ہے۔ بعد میں دنبہ ${n('Rs 32,000')} میں بیچتا ہے۔</p><p>منافع: <b>${n('32,000 − 22,000 − 3,000 = Rs 7,000')}</b></p>`],
    ['۸۔ سرمایہ کار کی مثال', `${eg}<p>بلال ${least} دیتا ہے۔ جانور بکنے اور خرچ نکالنے کے بعد اس کی رقم پر اصل منافع ${n(money(made))} ہوا۔ اس کا ${n(pct + '%')} حصہ <b>${n(money(Math.floor(made * pct / 100)))}</b> ہے۔</p><p>اگر جانور مر جائیں یا کم قیمت پر بکیں تو منافع نہیں ہو گا اور رقم کا نقصان بھی ہو سکتا ہے۔</p>`],
  ];
};

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button[data-acc]');
  if (!b || (b.dataset.two && !sure(b))) return;
  const { acc: action, id } = b.dataset;
  try {
    if (['signup', 'login', 'finish', 'tour'].includes(action)) {
      if (!acc.info) await loadInfo();
      openSheet(action);
    } else if (action === 'step') openSheet('tour', id);
    else if (['password', 'payout', 'forgot', 'profile'].includes(action)) openSheet(action);
    else if (action === 'setnew') {
      const next = $('password').value;
      if (next.length < 8) return toast('The new password needs 8 or more characters.');
      if (next !== $('again').value) return toast('The two new passwords are not the same.');
      try { await call('/auth/v1/user', { method: 'PUT', body: { password: next }, token: await token() }); } catch (err) {
        // already saved on an earlier try: the database check below decides
        if (!/different from the old/i.test(err.message)) throw err;
      }
      await rpc('password_changed');
      location.reload();
    }
    else if (action === 'pay') openSheet('pay');
    else if (action === 'withdraw') {
      b.disabled = true;
      await rpc('withdraw_payment', { payment: id });
      await loadAccount();
      if (state.sheet) closeSheet();
      if (state.gate) investorScreen(); else render();
      toast('Payment cancelled. If you already sent the money, send the proof again.');
    }
    else if (action === 'choose') openSheet('choose');
    else if (action === 'method') openSheet('send', id);
    else if (action === 'copy') {
      try { await navigator.clipboard.writeText(id); toast('Copied'); } catch { toast('Copy it by hand: ' + id); }
    } else if (action === 'receipt') {
      const p = acc.payments.find((x) => x.id === id);
      if (p) await browserDownloads.save({ filename: `receipt-${p.id.slice(0, 8)}.pdf`, data: receipt(p) });
    } else if (action === 'refresh') location.reload();
    else if (action === 'signout') { forget(); location.reload(); }
    else if (action === 'accept') {
      if (!$('agree2').checked) return toast('Tick the box first.');
      await rpc('accept_terms', { accepted_version: acc.info.terms_version });
      location.reload();
    } else if (action === 'oldsave') {
      const all = Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('lambfarm:')).map((k) => [k.slice(9), JSON.parse(localStorage.getItem(k))]));
      const list = (start) => Object.keys(all).filter((k) => k.startsWith(start)).map((k) => all[k]);
      const byId = (start) => Object.fromEntries(list(start).map((x) => [x.id, x]));
      await browserDownloads.save({ filename: `farm-backup-${today()}.json`, data: JSON.stringify({ made: new Date().toISOString(), settings: all['settings/main'] || {},
        ledger: list('books/'), animals: byId('animals/'), days: Object.fromEntries(list('days/').map((d) => [d.date, d])), papers: byId('papers/'), feeds: byId('feeds/'), moves: list('stock/') }) });
    }
  } catch (err) { b.disabled = false; toast(err.message); }
});

function accountCard() {
  return `<div class="card"><h3>My account</h3><small>${esc(acc.me.name)} (${esc(cloud.email)})<br>${esc(ACCOUNT_TYPES[acc.me.type])}${state.role && !isAdmin() ? ' · ' + esc(ROLES[state.role]) : ''}</small>
    <div class="actions">${isAdmin() ? '<button class="primary" data-do="open" data-sheet="admin">Admin panel</button>' : ''}
    ${acc.me.type === 'app' ? '<button data-do="open" data-sheet="mypayments">My payments</button>' : ''}
    ${state.role === 'owner' ? '<button data-do="open" data-sheet="invite">Add partner login</button><button data-do="open" data-sheet="logins">Who can sign in</button>' : ''}
    <button type="button" data-acc="profile">Edit my details</button><button type="button" data-acc="password">Change password</button><button type="button" data-acc="tour">Tour</button><button data-do="signout">Sign out</button>
    ${isAdmin() ? '' : '<button data-do="open" data-sheet="news">News</button>' + waLink(acc.info?.help_phone, 'Help on WhatsApp')}</div></div>`;
}
