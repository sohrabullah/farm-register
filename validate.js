/* ---------- field errors: a red border and a plain message under each box that needs fixing ---------- */
// A rule gets the typed value and the box, and answers '' when it is fine. These mirror the checks
// each form already makes on saving; they never ask for something the form itself treats as optional.
const plain = (v) => v.replace(/[,\s]/g, '');
const need = (message) => (v) => (v ? '' : message);
const atLeast = (n, message) => (v) => (v.length >= n ? '' : message);
const ifFilled = (rule) => (v, el) => (v ? rule(v, el) : '');
const rupees = (v) => (/^\d+$/.test(plain(v)) && Number(plain(v)) > 0 ? '' : 'Write the amount in whole rupees, more than 0. Example: 25000.');
const rupeesOrZero = (v) => (/^\d+$/.test(plain(v)) ? '' : 'Write whole rupees, 0 if none.');
const above0 = (what) => (v) => (Number(plain(v)) > 0 ? '' : `Write ${what} as a number above 0.`);
const number = (v) => (Number.isFinite(Number(plain(v))) && Number(plain(v)) >= 0 ? '' : 'Write a number, for example 40.');
const quantity = (v) => (/^\d+(\.\d{1,2})?$/.test(v.replace(/,/g, '')) && Number(v.replace(/,/g, '')) > 0 ? '' : 'Write a quantity above 0, with at most 2 decimals. Example: 12.5.');
const email = (v) => (/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(v) ? '' : 'Write a correct email address, like name@example.com.');
const mobile = (v) => (/^\+?\d{10,15}$/.test(v.replace(/[\s()-]/g, '')) ? '' : 'Write a correct mobile number, like 03001234567.');
const aDate = need('Choose the date.');
const ticked = (message) => (_, el) => (el.checked ? '' : message);
const picture = (message) => (_, el) => (el.files?.length ? '' : message);
const newPass = (v, el) => (el.value.length >= 8 ? '' : 'The password needs 8 or more characters.');
const samePass = (_, el) => (el.value && el.value === $('password')?.value ? '' : 'Type the same password again.');
const notBefore = (other, message) => (v) => (v && val(other) && v < val(other) ? message : '');

const paid = { amount: rupees, date: aDate };
const person = { pname: atLeast(2, 'Write the full name.') };
const FIELD_RULES = {
  capital: paid, expense: paid, sale: paid, distribution: paid, reinvest: paid, capital_return: paid,
  death: { date: aDate },
  buy: { tag: need('Write the ear tag number.'), born: (v) => (!v ? 'Enter the birth date, or your best guess.' : v > val('date') && val('date') ? 'The birth date is after the buying date.' : ''),
    amount: rupees, date: aDate, kg: ifFilled(above0('the weight in kg')) },
  editAnimal: { tag: need('Write the ear tag number.'), born: need('Enter the birth date, or your best guess.') },
  weight: { kg: above0('the weight in kg'), date: aDate },
  health: { text: need('Write what the vet said or what you saw.'), date: aDate, follow: notBefore('date', 'The follow-up date is before the note date.') },
  scholar: { who: (v) => (val('ok') && !v ? 'Write the scholar’s name.' : ''), date: (v) => (val('ok') && !v ? 'Choose the date of the check.' : '') },
  entry: { why: need('Write why this entry is wrong.') }, move: { why: need('Write why this record is wrong.') },
  tasks: { title: need('Write the job.'), first: (v) => (val('every') !== 'day' && !(v >= today()) ? 'Choose a first date from today onward.' : '') },
  eid: { eidDay: aDate },
  signPaper: { date: aDate },
  newPaper: { price: ifFilled(rupees) },
  plan: { start: aDate, custom: (v) => (val('length') === '' && !v ? 'Write the number of days.' : '') },
  month: { month: need('Choose a month.') },
  email: { to: email },
  addPartner: { ...person, pemail: ifFilled(email) }, partner: { ...person, pemail: ifFilled(email) },
  newFeed: { fname: need('Write the feed name.'), flow: ifFilled(number) }, feedEdit: { fname: need('Write the feed name.'), flow: ifFilled(number) },
  feedBuy: { qty: quantity, ...paid }, feedGrow: { qty: quantity, date: aDate }, feedUse: { qty: quantity, date: aDate }, feedFix: { qty: quantity, date: aDate, note: need('Write the reason.') },
  feedPrices: Object.fromEntries(['green', 'dry', 'bran', 'maize', 'barley', 'cake', 'commercial', 'mineral'].map((k) => ['p_' + k, ifFilled(above0('the price'))])),
  medicine: { medprice: ifFilled(rupees) },
  signup: { myname: atLeast(2, 'Write your full name.'), phone: mobile, email, password: newPass, again: samePass, bname: atLeast(2, 'Write your business name.'), agree: ticked('Read the rules and tick the box.') },
  finish: { myname: atLeast(2, 'Write your full name.'), phone: mobile, bname: atLeast(2, 'Write your business name.'), agree: ticked('Read the rules and tick the box.') },
  login: { email: need('Enter your email.'), password: need('Enter your password.') },
  forgot: { email, phone: mobile },
  password: { old: need('Enter your current password.'), password: newPass, again: samePass },
  profile: { myname: atLeast(2, 'Write your full name.'), phone: mobile },
  send: { amount: rupees, trx: (v) => (v.replace(/[^a-z0-9]/gi, '').length >= 4 ? '' : 'Write the transaction ID from your receipt.'), shot: picture('Add the screenshot of your payment.') },
  join: { code: need('Enter the invitation code.') },
  memberInvite: { ...person, mail: ifFilled(email), mobile: ifFilled(mobile), days: (v) => (v && !(v >= 1 && v <= 30) ? 'Choose 1 to 30 days.' : '') },
  investorInvite: { ...person, mail: ifFilled(email), mobile: ifFilled(mobile) }, investorAdd: { ...person, mail: ifFilled(email), mobile: ifFilled(mobile) },
  investor: { ...person, mail: ifFilled(email), mobile: ifFilled(mobile) },
  location: { lname: need('Write the farm name or place.') },
  business: { bname: atLeast(2, 'Write the business name.') },
  assign: { title: need('Write the task.'), first: aDate },
  report: { rbody: need('Write what you saw or did.') },
  expenseAsk: paid,
  expenseDecide: { reason: (v) => (val('decision') === 'no' && !v ? 'Write why it is refused.' : '') },
  employee: { ...person, mobile: ifFilled(mobile), salary: rupeesOrZero },
  salary: { month: need('Choose the month.'), ...paid },
  support: { ask: need('Write your question.') },
  project: { jname: need('Write the project name.'), own: rupeesOrZero },
  progress: { rbody: need('Write the report.') },
  results: { sales: rupeesOrZero, costs: rupeesOrZero },
  deal: { sum: rupees, stype: need('Choose how profit is shared.'), loss: need('Choose how a loss is shared.'), sval: (v) => (val('stype') !== 'custom_terms' && !(Number(v) > 0) ? 'Write the percentage or the fixed amount.' : ''),
    terms: (v) => ((val('stype') === 'custom_terms' || val('loss') === 'custom') && v.length < 10 ? 'Write the agreed terms here.' : ''), end: notBefore('start', 'The end date is before the start date.') },
  sendDeal: { exit: atLeast(10, 'Write the exit terms.'), dispute: atLeast(10, 'Write the dispute terms.'), signer: need('Type your full name to sign.') },
  addPayment: paid, payOut: paid,
  myPay: { ...paid, trx: atLeast(3, 'Write the transaction ID from your receipt.'), shot: picture('Add the receipt picture.') },
  planEdit: { label: need('Write the plan name.'), price: rupeesOrZero, pmembers: rupeesOrZero, pfarms: above0('the number of farm locations') },
  prices: { help: ifFilled(mobile), rules: atLeast(50, 'The rules are too short.') },
  notice: { body: atLeast(3, 'Write the message.') },
  answer: { reply: atLeast(2, 'Write the answer.') },
  paymethod: { label: atLeast(2, 'Write the method name.'), atitle: atLeast(2, 'Write the account holder name.'), number: atLeast(5, 'Write the account or mobile number.') },
  marketEdit: { mname: atLeast(3, 'Write the market name.'), mplace: atLeast(2, 'Write the place.'), mpoint: ifFilled((v) => (readPoint(v) ? '' : 'Write two numbers, like 32.98, 70.60.')) },
  eventEdit: { etitle: atLeast(3, 'Write the event name.'), estarts: aDate, eends: notBefore('estarts', 'The end date is before the start date.') },
  priceAdd: { qmarket: need('Choose the market.'), qbuy: (v) => (!v && !val('qsell') ? 'Write the buying or the selling price.' : v ? rupees(v) : ''), qsell: ifFilled(rupees), qdate: aDate,
    qage: ifFilled(number), qweight: ifFilled(above0('the weight in kg')) },
  farmPlace: { fpoint: (v) => (readPoint(v) ? '' : 'Write two numbers, like 32.98, 70.60.') },
};

// messages that only the saving step or the server can find, matched to the box they are about
const SAID = [[/ear tag|this tag/i, ['tag']], [/birth date/i, ['born']], [/follow-up date/i, ['follow']], [/already has a login|correct email|email/i, ['email', 'mail', 'pemail', 'to']],
  [/current password/i, ['old']], [/password/i, ['password']], [/mobile|whatsapp/i, ['phone', 'mobile', 'help']], [/full name|your name|person’s name|person's name/i, ['myname', 'pname']],
  [/business name/i, ['bname']], [/transaction id/i, ['trx']], [/screenshot|receipt picture|picture is/i, ['shot']], [/iban/i, ['iban']], [/invitation/i, ['code']],
  [/weight/i, ['kg', 'qweight']], [/quantity|in stock/i, ['qty']], [/price is|amount|rupees|money recorded|in hand|salary/i, ['amount', 'sum', 'salary', 'price', 'qsell', 'qbuy']],
  [/date|day you saw/i, ['date', 'qdate', 'estarts', 'first', 'eidDay', 'signed']], [/share/i, ['share_new']], [/reason|why/i, ['why', 'reason']], [/market/i, ['qmarket', 'mname']]];

const fieldBox = (el) => (el.type === 'checkbox' ? el.closest('label') || el : el);
function clearField(el) {
  el.classList.remove('invalid');
  el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby');
  $('err-' + el.id)?.remove();
}
function markField(el, message) {
  clearField(el);
  el.classList.add('invalid');
  el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'err-' + el.id);
  const note = document.createElement('small');
  note.className = 'field-error'; note.id = 'err-' + el.id; note.textContent = message;
  fieldBox(el).insertAdjacentElement('afterend', note);
}
const showing = (el) => !el.disabled && !el.closest('[hidden]');

function problemWith(el, rules) {
  if (el.validity?.badInput) return el.type === 'date' || el.type === 'month' ? 'Finish the date: day, month and year.' : 'Write a number.';
  const rule = rules?.[el.id] || (el.hasAttribute('data-share') ? number : null);
  const value = el.value.trim();
  if (rule) { const said = rule(value, el); if (said) return said; }
  if (!value) return '';
  if (el.type === 'email') return email(value);
  if ((el.type === 'date' || el.type === 'month') && el.max && value > el.max) return `Choose ${el.type === 'date' ? niceDate(el.max) : el.max} or earlier.`;
  if ((el.type === 'date' || el.type === 'month') && el.min && value < el.min) return `Choose ${el.type === 'date' ? niceDate(el.min) : el.min} or later.`;
  if (el.type === 'number' && ((el.min !== '' && Number(value) < Number(el.min)) || (el.max !== '' && Number(value) > Number(el.max)))) {
    return el.max === '' ? `Write ${el.min} or more.` : `Write a number from ${el.min} to ${el.max}.`;
  }
  return '';
}

function showFirst(el) {
  el.scrollIntoView({ block: 'center' });
  el.focus({ preventScroll: true });
}
function sayCount(count) {
  $('error').textContent = count ? `Please correct ${count === 1 ? 'the field marked in red' : `the ${count} fields marked in red`}.` : '';
  $('error').dataset.fields = count ? '1' : '';
}
// true when every box is fine; otherwise marks them all, says how many, and goes to the first
function checkForm(name) {
  const boxes = [...document.querySelectorAll('#form input, #form select, #form textarea')].filter(showing);
  const wrong = [];
  for (const el of boxes) {
    const said = problemWith(el, FIELD_RULES[name]);
    if (said) { markField(el, said); wrong.push(el); } else clearField(el);
  }
  sayCount(wrong.length);
  if (!wrong.length) return true;
  $('error').insertAdjacentHTML('beforeend', `<ul>${wrong.map((el) => `<li>${esc($('err-' + el.id).textContent)}</li>`).join('')}</ul>`);
  showFirst(wrong[0]);
  return false;
}
// an error from saving: mark the box it is about, when there is one; the message stays by the button
function pointAt(message, root = '#form') {
  for (const [pattern, ids] of SAID) {
    if (!pattern.test(message)) continue;
    const el = ids.map((id) => document.querySelector(`${root} #${id}`)).find((x) => x && showing(x));
    if (el) { markField(el, message); showFirst(el); return true; }
  }
  return false;
}
// once a marked box is put right, its red mark goes away
function recheck(ev) {
  const el = ev.target;
  if (!el.id) return;
  const marked = [...document.querySelectorAll('.invalid')];
  if (!marked.length) return;
  for (const box of marked) {
    if (box !== el && ev.type !== 'change') continue; // another box may depend on this one
    const name = state.sheet?.name;
    if (!problemWith(box, FIELD_RULES[name])) clearField(box);
  }
  const left = document.querySelectorAll('#form .invalid').length;
  if ($('error')?.dataset.fields === '1') sayCount(left);
}
document.addEventListener('input', recheck);
document.addEventListener('change', recheck);

// the screen shown after a temporary password has its own button, so its two boxes are marked here
document.addEventListener('click', (ev) => {
  if (!ev.target.closest('button[data-acc="setnew"]')) return;
  const next = $('password'), again = $('again');
  clearField(next); clearField(again);
  if (next.value.length < 8) markField(next, 'The new password needs 8 or more characters.');
  else if (next.value !== again.value) markField(again, 'The two new passwords are not the same.');
});
