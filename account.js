/* ---------- customer accounts: welcome, sign-up, approval, payments, admin (website only) ---------- */
// The database (db/accounts.sql) enforces every rule. These screens only show what it allows.
const acc = { me: null, info: null, methods: [], payments: [], news: [], plans: [], pending: 0, asked: false, plan: '' };
let temporary = null; // shown to the admin once, never saved
const ACCOUNT_TYPES = { app: 'Farm Admin', investor: 'Investor', partner: 'Invited member', admin: 'Super Admin' };
const STATUS = { pending: 'Waiting', approved: 'Approved', rejected: 'Refused', blocked: 'Blocked', submitted: 'Waiting for check', confirmed: 'Confirmed', reversed: 'Cancelled', withdrawn: 'Taken back' };
const chipFor = (s) => `<span class="chip ${['approved', 'confirmed'].includes(s) ? 'good' : ['pending', 'submitted'].includes(s) ? 'warn' : 'bad'}">${STATUS[s] || esc(s)}</span>`;
const when = (stamp) => (stamp ? niceDate(String(stamp).slice(0, 10)) : '');
const needsAccounts = () => HOSTED && Boolean(PROJECT);
const isAdmin = () => acc.me?.type === 'admin';
const rpc = (name, body = {}) => rest('rpc/' + name, { body });

const loadInfo = async () => {
  if (!cloud) cloud = { ...PROJECT };
  [acc.info, acc.plans] = await Promise.all([call('/rest/v1/public_info?select=*&id=eq.1').then((r) => r[0]), call('/rest/v1/plans?select=*&order=sort')]);
  return acc.info;
};
const offered = () => acc.plans.filter((p) => p.active);
const planLine = (p) => `${p.name}: ${money(Number(p.price))}${p.days ? ' for ' + p.days + ' days' : ''}, ${p.member_limit} members, ${p.farm_limit} farms`;
const chosenPlan = () => offered().find((p) => p.id === (acc.plan || cloud?.info2?.ownPlan?.id)) || offered()[0];

async function loadAccount() {
  const mine = 'user_id=eq.' + cloud.userId;
  // asked together, so a slow mobile network is waited for only once
  const [people, shared, plans] = await Promise.all([rest('accounts?select=*&' + mine), rest('public_info?select=*&id=eq.1'), rest('plans?select=*&order=sort')]);
  acc.me = people[0] || null;
  acc.info = shared[0];
  acc.plans = plans;
  if (!acc.me || ['rejected', 'blocked'].includes(acc.me.status)) return;
  const owner = ['app', 'admin'].includes(acc.me.type);
  [acc.methods, acc.news, acc.payments] = await Promise.all([owner ? rest('pay_methods?select=*&order=sort') : [],
    acc.me.status === 'approved' ? rest('notices?select=*&order=created_at.desc&limit=30') : [], isAdmin() ? acc.payments : owner ? rest('payments?select=*&order=created_at.desc&' + mine) : []]);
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
  for (const [k, v] of [['Received from', acc.me.name], ['For', 'Farm app subscription'], ['Amount', money(Number(p.amount))],
    ['Paid by', acc.methods.find((m) => m.id === p.method)?.label || p.method], ['Transaction ID', p.trx_ref], ['Sent on', when(p.created_at)], ['Confirmed on', when(p.decided_at)]]) add('li', `${k}: ${v}`);
  add('note', 'This shows that the platform admin confirmed this software subscription payment.');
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
  screen(`<h2>Welcome</h2><p>Run your livestock or dairy business, or join a farm that invited you.</p>
    <div class="actions"><button type="button" class="primary" data-acc="signup">Sign up</button><button type="button" data-acc="login">Log in</button></div>
    <div class="actions"><button type="button" data-acc="tour">See how it works (tour)</button></div>
    ${invited ? '<p class="note">You have an invitation. Sign up, or log in if you already have an account.</p>' : ''}
    ${help()}${trust}${old ? '<p class="note">This phone has records saved by the earlier version. <button type="button" data-acc="oldsave">Save them as a backup file</button></p>' : ''}`);
}

// the screens for people who cannot open a farm yet; false means the farm may be shown
function gateScreen(access) {
  const me = acc.me;
  if (!me) return screen(`<h2>Finish your sign-up</h2><p>Your login exists, but the sign-up form was not completed.</p>
    <div class="actions"><button type="button" class="primary" data-acc="finish">Complete sign-up</button></div>${ending()}`);
  if (me.status === 'blocked' || me.status === 'rejected') return screen(`<h2>${me.status === 'blocked' ? 'Account blocked' : 'Sign-up not approved'}</h2>
    <p>${esc(me.admin_note || 'Please contact the admin.')}</p>${ending()}`);
  if (me.terms_version < acc.info.terms_version) return screen(`<h2>The rules have changed</h2><div class="card terms">${esc(acc.info.terms)}</div>
    <label class="inline"><input type="checkbox" id="agree2"> I have read and understand the new rules</label>
    <div class="actions"><button type="button" class="primary" data-acc="accept">Accept</button></div>${signOutButton}`);
  if (access.superAdmin && sessionStorage.getItem('farmview') !== 'farm') return adminScreen();
  if (access.farm) return false;
  if (access.investor) return investorScreen().catch((err) => screen(`<p class="note">${esc(err.message)}</p>${ending()}`));
  const join = '<button type="button" data-acc="join">Enter an invitation code</button>';
  if (me.type === 'app' && access.ownState === 'pending') return pendingScreen(join);
  if (access.ownState === 'suspended') return screen(`<h2>Account suspended</h2><p>Your records are kept and nothing is deleted. Contact the platform admin.</p>
    <div class="actions"><button type="button" data-acc="support">Ask support</button><button type="button" data-acc="refresh">Check again</button></div>${ending()}`);
  return screen(`<h2>No farm access</h2><p>You are not an active member of a farm now. Ask the farm owner for a new invitation.</p>
    <div class="actions">${join}<button type="button" data-acc="refresh">Check again</button></div>${ending()}`);
}

// a new Farm Admin: registered, but not activated until the payment is verified
function pendingScreen(join) {
  const last = acc.payments[0], sent = acc.payments.some((p) => p.status === 'submitted');
  screen(`<h2>${sent ? 'Pending verification' : last?.status === 'rejected' ? 'Payment not accepted' : 'Activate your account'}</h2>
    <p>${sent ? 'Your payment proof was sent. The platform admin will check it, then your farm opens.' : last?.status === 'rejected' ? esc(last.admin_note) + ' You can send a new proof.' : 'Your account is registered. Choose a plan and pay to activate it.'}</p>
    <p class="note">Your details and any farm records are kept safe. Nothing is deleted.</p>
    ${sent ? '' : '<div class="actions"><button type="button" class="primary" data-acc="pay">Choose plan and pay</button></div>'}
    <div class="actions"><button type="button" data-acc="refresh">Check again</button><button type="button" data-acc="profile">Edit my details</button><button type="button" data-acc="support">Ask support</button>${join}</div>
    ${acc.payments.length ? '<h2>Your payments</h2>' + acc.payments.map(payLine).join('') : ''}${ending()}`);
}

const figures = (rows) => `<div class="card">${rows.map(([k, v]) => `<div class="row"><span class="muted">${k}</span><b class="num">${v}</b></div>`).join('')}</div>`;
const payLine = (p) => `<div class="card"><div class="row"><b>Subscription ${money(Number(p.amount))}</b>${chipFor(p.status)}</div>
  <small>${esc(when(p.created_at))} · ${esc(acc.methods.find((m) => m.id === p.method)?.label || p.method)} · ID ${esc(p.trx_ref)}${p.admin_note ? '<br>' + esc(p.admin_note) : ''}</small>
  ${p.status === 'confirmed' ? `<div class="actions"><button type="button" data-acc="receipt" data-id="${esc(p.id)}">Receipt (PDF)</button></div>` : ''}
  ${p.status === 'submitted' ? `<div class="actions"><button type="button" class="danger" data-acc="withdraw" data-two="1" data-id="${esc(p.id)}">Cancel this payment</button></div>` : ''}
  ${p.status === 'rejected' ? '<div class="actions"><button type="button" data-acc="pay">Send again</button></div>' : ''}</div>`;

const latestNews = () => (acc.news.length ? `<h2>News</h2>${newsCard(acc.news[0])}${acc.news.length > 1 ? '<div class="actions"><button data-do="open" data-sheet="news">All news</button></div>' : ''}` : '');
function banner() {
  if (state.tab !== 'home') return '';
  const waiting = acc.payments.some((p) => p.status === 'submitted') && !isAdmin() ? '<p class="note">Your payment is waiting for the admin to check it.</p>' : '';
  return (isAdmin() ? '<div class="actions"><button type="button" class="primary" data-adm="platform">Super Admin dashboard</button></div>' : latestNews()) + waiting;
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
    const [, mustChange, access] = await Promise.all([loadAccount(), rpc('must_change_password'), rpc('my_access')]);
    if (mustChange) { localStorage.removeItem(CACHE); newPasswordScreen(); return false; }
    const me = acc.me;
    Object.assign(cloud, { role: access.farm ? access.role : '', name: me?.name || '', account: me, info: acc.info, info2: access }); keep();
    if (gateScreen(access) !== false) {
      localStorage.removeItem(CACHE);
      if (invited && me) openSheet('join');
      return false;
    }
    if (can('business.manage') && can('finance.edit') && !(await rest('records?select=path&path=eq.settings/main')).length) {
      await rest('records?on_conflict=farm,path', { body: { path: 'settings/main', data: DEFAULT_SETTINGS }, prefer: 'resolution=ignore-duplicates,return=minimal' });
    }
    if (invited) setTimeout(() => openSheet('join'), 500);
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
  const types = invited ? [['partner', 'Join a farm that invited me']] : [['app', 'Start my farm business (Farm Admin)']];
  return select('kind', 'I want to', types, types[0][0]) + (invited ? '' : '<small>Joining someone’s farm? Open the invitation link they sent you.</small>') +
    field('myname', 'Full name', 'text', '', 'autocomplete="name"') + field('phone', 'Mobile number', 'tel', '', 'placeholder="03XXXXXXXXX" autocomplete="tel"') +
    (finishing ? '' : field('email', 'Email', 'email', '', 'autocomplete="username"') + password('password', 'New password for this app (8 or more)', 'new-password') +
      password('again', 'Write the password again', 'new-password') + '<small>Do not use your Google or bank password.</small>') +
    (invited ? '' : field('bname', 'Business name') + field('city', 'City') + field('address', 'Address (optional)') +
      select('plan', 'Subscription plan', offered().map((p) => [p.id, planLine(p)]), offered()[0]?.id) + '<small>You pay after signing up. The farm opens when the payment is verified.</small>') + rulesBox();
}
async function saveSignup(finishing) {
  const name = val('myname'), phone = val('phone').replace(/[\s()-]/g, '');
  if (name.length < 2) throw new Error('Write your full name.');
  if (!invited && val('bname').length < 2) throw new Error('Write your business name.');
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
  await rpc('register', { kind: val('kind'), full_name: name, phone_number: phone, accepted_version: acc.info.terms_version, invite: invited?.c || '',
    ...(invited ? {} : { business_name: val('bname'), business_city: val('city'), business_address: val('address'), plan: val('plan') }) });
  invited = null;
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
      if (invited) sessionStorage.setItem('invite', JSON.stringify(invited));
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
  profile: { title: () => 'My details', quiet: true,
    body: () => field('myname', 'Full name', 'text', acc.me.name, 'autocomplete="name"') + field('phone', 'Mobile number', 'tel', acc.me.phone, 'autocomplete="tel"') +
      `<p><small>Email: ${esc(cloud.email)}. The admin uses your mobile number if you forget your password.</small></p>`,
    async save() {
      await rpc('set_profile', { full_name: val('myname'), phone_number: val('phone').replace(/[\s()-]/g, '') });
      location.reload();
    } },

  pay: { title: () => 'Subscription',
    body: () => (offered().length ? select('plan', 'Plan', offered().map((p) => [p.id, planLine(p)]), chosenPlan()?.id) + '<div class="actions"><button type="button" class="primary" data-acc="choose">Click to pay</button><button type="button" data-do="close">Close</button></div>' : '<p class="note">No plan is offered at the moment. Contact the admin.</p>') },
  choose: { title: () => 'Select payment method',
    body: () => `<p>${esc(planLine(chosenPlan()))}</p>` + (acc.methods.filter((m) => m.active).map((m) => `<button type="button" class="card list-button" data-acc="method" data-id="${esc(m.id)}"><b>${esc(m.label)}</b></button>`).join('')
      || '<p class="note">No payment account is set up yet. Contact the admin.</p>') },
  send: { title: (id) => 'Pay by ' + (acc.methods.find((m) => m.id === id)?.label || ''), saveLabel: 'Send proof', quiet: true,
    body(id) {
      const m = acc.methods.find((x) => x.id === id);
      const line = (label, v) => `<div class="row"><span class="muted">${label}</span><span><b>${esc(v)}</b> <button type="button" data-acc="copy" data-id="${esc(v)}">Copy</button></span></div>`;
      return `<div class="card">${line('Account name', m.title)}${line('Number', m.number)}${m.iban ? line('IBAN', m.iban) : ''}</div>
        <p><small>1. Send the money from your own app or bank. 2. Take a screenshot. 3. Fill this form.</small></p>` +
        amountField('Amount you sent (rupees)', chosenPlan().price) + field('trx', 'Transaction ID (on the receipt)', 'text', '', 'autocomplete="off"') +
        '<p class="note">Nobody from us will ask for your PIN or OTP code. Never share them.</p>' +
        '<label for="shot">Screenshot of the payment</label><input id="shot" type="file" accept="image/*"><small>Cover any balance you do not want to show.</small>';
    },
    async save(id) {
      const plan = chosenPlan(), amount = num('amount'), file = $('shot').files[0];
      if (amount !== Number(plan.price)) throw new Error('The price is ' + money(Number(plan.price)) + '.');
      if (val('trx').replace(/[^a-z0-9]/gi, '').length < 4) throw new Error('Write the transaction ID from your receipt.');
      if (!file) throw new Error('Add the screenshot.');
      await rpc('submit_payment', { purpose: 'app_fee', method: id, amount, trx_ref: val('trx'), image: await shrink(file), plan: plan.id });
      await loadAccount();
      if (state.gate) pendingScreen('<button type="button" data-acc="join">Enter an invitation code</button>'); else render();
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
  const price = money(Number(offered()[0]?.price ?? acc.info?.app_fee ?? 1000));
  const eg = '<p class="note">Example only. The names and numbers are made up to show the steps.</p>';
  return [
    ['1. Who are you?', `<p><b>Farm Admin:</b> you own the business and start your own farm (from ${price}).</p><p><b>Invited:</b> investor, manager, worker or vet. The Farm Admin sends you a link. Joining is free.</p>`],
    ['2. Sign up', `${eg}<p>Ali taps <b>Sign up</b>, writes his details and business name, picks a plan, reads the rules and taps <b>Submit</b>.</p>`],
    ['3. Pay', '<p>Ali taps <b>Choose plan and pay</b>, chooses JazzCash, Easypaisa or a bank, sends the money, then enters the transaction ID and uploads the screenshot.</p>'],
    ['4. Activation', '<p>The status is <b>Pending verification</b>. The platform admin checks the money, then Ali’s farm opens. If refused, the reason is shown and he can send again.</p>'],
    ['5. Your farm', `${eg}<p>Ali records Rs 30,000 as money received. He buys a lamb for Rs 22,000 and feed for Rs 3,000. Later he sells the lamb for Rs 32,000.</p><p>Profit: 32,000 − 22,000 − 3,000 = <b>Rs 7,000</b>.</p>`],
    ['6. Your team', `${eg}<p>Ali opens <b>Team</b>, invites Wali as a worker and gives him daily tasks. Wali sees only his tasks, attendance and reports.</p>`],
    ['7. Investors', `${eg}<p>Ali invites Bilal, writes the agreed terms and sends an agreement. Bilal reads it, accepts, pays and sends the receipt. Ali verifies it.</p>`],
    ['8. Profit or loss', '<p>After real sales and costs are recorded, Ali confirms the results. Each investor sees only their own share. Profit is not guaranteed and money can be lost.</p>'],
  ];
};

// the same eight steps in Urdu
const TOUR_UR = () => {
  const n = (t) => `<bdi>${t}</bdi>`;
  const price = n(money(Number(offered()[0]?.price ?? acc.info?.app_fee ?? 1000)));
  const eg = '<p class="note">صرف مثال ہے۔ نام اور رقم سمجھانے کے لیے ہیں۔</p>';
  return [
    ['۱۔ آپ کون ہیں؟', `<p><b>فارم ایڈمن:</b> اپنا کاروبار اور فارم شروع کریں (${price} سے)۔</p><p><b>دعوت یافتہ:</b> سرمایہ کار، مینیجر، مزدور یا ڈاکٹر۔ فارم ایڈمن لنک بھیجتا ہے۔ شامل ہونا مفت ہے۔</p>`],
    ['۲۔ سائن اپ', `${eg}<p>علی ${n('Sign up')} دباتا ہے، اپنی تفصیل اور کاروبار کا نام لکھتا ہے، پلان چنتا ہے، قواعد پڑھ کر ${n('Submit')} دباتا ہے۔</p>`],
    ['۳۔ ادائیگی', '<p>علی جاز کیش، ایزی پیسہ یا بینک چنتا ہے، رقم بھیجتا ہے، پھر ٹرانزیکشن آئی ڈی لکھ کر اسکرین شاٹ اپلوڈ کرتا ہے۔</p>'],
    ['۴۔ منظوری', '<p>ایڈمن رقم دیکھ کر تصدیق کرتا ہے، پھر فارم کھلتا ہے۔ انکار ہو تو وجہ دکھائی جاتی ہے اور دوبارہ بھیج سکتے ہیں۔</p>'],
    ['۵۔ آپ کا فارم', `${eg}<p>علی ${n('Rs 30,000')} وصول شدہ رقم لکھتا ہے۔ ${n('Rs 22,000')} کا دنبہ اور ${n('Rs 3,000')} کا چارہ خریدتا ہے۔ دنبہ ${n('Rs 32,000')} میں بیچتا ہے۔</p><p>منافع: <b>${n('32,000 − 22,000 − 3,000 = Rs 7,000')}</b></p>`],
    ['۶۔ آپ کی ٹیم', `${eg}<p>علی مزدور کو دعوت دیتا ہے اور روزانہ کے کام دیتا ہے۔ مزدور صرف اپنے کام، حاضری اور رپورٹ دیکھتا ہے۔</p>`],
    ['۷۔ سرمایہ کار', `${eg}<p>علی بلال کو دعوت دیتا ہے اور طے شدہ شرائط کا معاہدہ بھیجتا ہے۔ بلال پڑھ کر قبول کرتا ہے، رقم دیتا ہے اور رسید بھیجتا ہے۔</p>`],
    ['۸۔ نفع یا نقصان', '<p>اصل فروخت اور خرچ کے بعد نتیجہ تصدیق ہوتا ہے۔ ہر سرمایہ کار صرف اپنا حصہ دیکھتا ہے۔ منافع کی ضمانت نہیں، نقصان بھی ہو سکتا ہے۔</p>'],
  ];
};

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button[data-acc]');
  if (!b || (b.dataset.two && !sure(b))) return;
  const { acc: action, id } = b.dataset;
  try {
    if (['signup', 'login', 'finish', 'tour'].includes(action)) {
      if (!acc.info || !acc.plans.length) await loadInfo();
      openSheet(action);
    } else if (action === 'step') openSheet('tour', id);
    else if (['password', 'forgot', 'profile', 'support', 'join'].includes(action)) openSheet(action);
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
      if (state.gate) location.reload(); else render();
      toast('Payment cancelled. If you already sent the money, send the proof again.');
    }
    else if (action === 'choose') { acc.plan = val('plan') || acc.plan; openSheet('choose'); }
    else if (action === 'method') openSheet('send', id);
    else if (action === 'copy') {
      try { await navigator.clipboard.writeText(id); toast('Copied'); } catch { toast('Copy it by hand: ' + id); }
    } else if (action === 'receipt') {
      const p = acc.payments.find((x) => x.id === id);
      if (p) await browserDownloads.save({ filename: `receipt-${p.id.slice(0, 8)}.pdf`, data: receipt(p) });
    } else if (action === 'refresh') location.reload();
    else if (action === 'signout') { forget(); sessionStorage.clear(); location.reload(); }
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
  const a = access() || {}, others = (a.businesses || []).filter((b) => b.role !== 'INVESTOR' && b.status === 'active');
  return `<div class="card"><h3>My account</h3><small>${esc(acc.me.name)} (${esc(cloud.email)})<br>${esc(ROLE_NAMES[state.role] || '')}${a.business ? ' · ' + esc(a.business.name) : ''}</small>
    ${others.length > 1 ? select('switch', 'Open business', others.map((b) => [b.farm, `${b.name} (${ROLE_NAMES[b.role]})`]), a.farm) : ''}
    <div class="actions">${isAdmin() ? '<button type="button" class="primary" data-adm="platform">Super Admin dashboard</button>' : ''}
    ${acc.me.type === 'app' ? '<button data-do="open" data-sheet="mypayments">My subscription payments</button><button type="button" data-acc="pay">Change or renew plan</button>' : ''}
    <button type="button" data-acc="join">Enter an invitation code</button><button type="button" data-acc="support">Help and support</button>
    <button type="button" data-acc="profile">Edit my details</button><button type="button" data-acc="password">Change password</button><button type="button" data-acc="tour">Tour</button><button data-do="signout">Sign out</button>
    <button data-do="open" data-sheet="news">News</button>${isAdmin() ? '' : waLink(acc.info?.help_phone, 'Help on WhatsApp')}</div></div>`;
}
document.addEventListener('change', async (ev) => {
  if (ev.target.id !== 'switch') return;
  try { await rpc('switch_business', { p_farm: ev.target.value }); localStorage.removeItem(CACHE); location.reload(); } catch (err) { toast(err.message); }
});
