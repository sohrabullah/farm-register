// Example placeholders in the boxes, and a small "?" only where people may need help.
// It watches the page and adds them after each screen is drawn, so the screens themselves stay unchanged.
(() => {
  // [placeholder] or, for a box that needs a "?", [placeholder, what it is for, example]. "sheet.id" wins over "id".
  const FIELDS = {
    // sign-up and login
    'signup.kind': ['', 'Choose why you are joining.', 'Start your own farm business, or join a farm that sent you an invitation.'],
    'finish.kind': ['', 'Choose why you are joining.', 'Start your own farm business, or join a farm that sent you an invitation.'],
    myname: ['e.g. Ali Ahmad Khan'],
    phone: ['e.g. 03001234567'],
    email: ['e.g. ali.khan@gmail.com'],
    password: ['At least 8 characters'],
    again: ['Type the same password again'],
    old: ['Your password now'],
    // payments
    'send.amount': ['e.g. 50000'],
    trx: ['e.g. 12345678901', 'The transaction ID printed on your payment receipt. One receipt can be used only once.', 'Easypaisa and JazzCash show it as “TID” or “Trx ID”.'],
    // animals
    tag: ['e.g. 101', 'The number on the ear tag. It tells animals apart, so do not repeat it.', '101, 102, or L-07.'],
    breed: ['e.g. local breed name'],
    'buy.amount': ['e.g. 25000'],
    seller: ['e.g. Gul Khan, Saturday market'],
    kg: ['e.g. 32.5'],
    'sale.amount': ['e.g. 45000'],
    'sale.note': ['e.g. Imran, from Peshawar'],
    'death.note': ['e.g. Found sick in the morning'],
    text: ['e.g. Vet checked it, asked us to watch eating for 3 days'],
    who: ['e.g. Maulana Abdullah'],
    // money
    amount: ['e.g. 10000'],
    'capital.amount': ['e.g. 100000'],
    'capital.note': ['e.g. First batch money'],
    animal: ['', 'Which animals this cost belongs to, so each animal’s cost is correct.', '“All animals” for shed rent, one tag for its own vet bill.'],
    'expense.amount': ['e.g. 2500'],
    days: ['e.g. 30', 'How many days this cost covers. It is shared fairly over those days.', '30 for one month of rent or feed.'],
    'expense.note': ['e.g. Truck fare from market'],
    why: ['e.g. Amount typed wrong'],
    note: ['e.g. Short note to remember'],
    // feed
    fname: ['e.g. Wheat straw'],
    flow: ['e.g. 20'],
    fplace: ['e.g. Store room near shed'],
    qty: ['e.g. 50'],
    'feedBuy.amount': ['e.g. 4000'],
    'feedBuy.note': ['e.g. Bashir feed store'],
    'feedFix.note': ['e.g. Rain made it wet'],
    // jobs, plans, reports
    'task.note': ['e.g. Water tank is leaking'],
    title: ['e.g. Clean water trough'],
    first: ['', 'The first day of this job. It also sets the weekday or day of month.', 'Pick next Friday for a Friday job.'],
    length: ['', 'How long you plan to keep the animal before sale.', '150 days if you sell about five months from now.'],
    custom: ['e.g. 200'],
    target: ['e.g. 45'],
    'email.to': ['e.g. partner@example.com'],
    subject: ['e.g. Farm statement'],
    message: ['Write your message'],
    // partners
    pname: ['e.g. Ali Khan'],
    pfather: ['e.g. Akram Khan'],
    paddress: ['e.g. Village name, district'],
    pphone: ['e.g. 03001234567'],
    pemail: ['e.g. partner@example.com'],
    share: ['e.g. 50', 'This partner’s part of the profit in percent. All shares must add up to 100.', '50 and 50 for two equal partners.'],
    loss: ['', 'Who carries a money loss. Agree this before it happens.', '“Partners who gave money carry it”.'],
    reserve: ['e.g. 10', 'A part of profit kept aside for the business, in percent. 0 means none.', '10 keeps Rs 10 of every Rs 100 profit.'],
    from: ['', 'The new terms count only for animals bought from this date.', 'The first day of next month.'],
    // agreement forms
    'newPaper.price': ['e.g. 45000'],
    f_place: ['e.g. Bannu'],
    f_business: ['e.g. Khan Clothing, City Shoes Online', 'The name of the business this agreement is about.', 'A clothes shop “Khan Clothing”, an online shoe shop “City Shoes Online”, a truck business “Khan Goods Transport”, or a farm “Green Field Livestock”.'],
    f_start: ['e.g. 1 March 2027'],
    f_until: ['e.g. Until both agree to close'],
    f_premises: ['e.g. The working partner', 'Who gives land, water and fodder.', '“Ali provides land and water”.'],
    f_capital: ['e.g. Rs 300,000', 'Money planned for the business. It is a plan, not a receipt.', 'Rs 300,000'],
    f_payWhen: ['e.g. After the animals are sold', 'When partners get their profit.', '“Within 7 days after Eid sales”.'],
    f_salary: ['e.g. No salary', 'Whether the working partner gets a salary.', '“No salary, profit share only”.'],
    f_reimburse: ['e.g. Yes, with receipt', 'Whether a partner gets back his own money spent for the business.', '“Yes, if there is a receipt”.'],
    f_limit: ['e.g. Rs 5,000', 'The biggest amount one partner may spend without asking.', 'Rs 5,000'],
    f_report: ['e.g. 24 hours', 'How fast a death or theft must be told to the partner.', '“Same day” or “24 hours”.'],
    f_notice: ['e.g. 30 days', 'How long before leaving a partner must say so.', '30 days'],
    f_mediator: ['e.g. An elder both trust', 'Who helps if partners disagree.', 'A family elder or a named person.'],
    f_court: ['e.g. Courts of Bannu', 'Which place’s courts decide if it cannot be settled.', 'Courts of Bannu'],
    f_witness1: ['e.g. Name of first witness'],
    f_witness2: ['e.g. Name of second witness'],
    f_ourName: ['e.g. Ali Khan'],
    f_name: ['e.g. Imran Gul'],
    f_father: ['e.g. Gul Zaman'],
    f_address: ['e.g. Village name, district'],
    f_phone: ['e.g. 03001234567'],
    f_advance: ['e.g. Rs 10,000'],
    f_balance: ['e.g. Rs 35,000'],
    f_due: ['e.g. 10 May 2027'],
    f_delivery: ['e.g. 12 May 2027'],
    f_deliveryPlace: ['e.g. Our farm gate'],
    f_defects: ['e.g. None known', 'Any sickness or fault told to the other person.', '“Small cut on left ear”.'],
    f_cancel: ['e.g. Returned in full', 'What happens to the advance if the deal is cancelled.', '“Half returned” or “Returned in full”.'],
    f_leaveDate: ['e.g. 30 June 2027'],
    f_unsold: ['e.g. Sold first, then shared', 'What happens to animals not yet sold.', '“The other partner buys his part at an agreed price”.'],
    // business, team and daily work
    bname: ['e.g. Khan Livestock Farm', 'The name of your business. It is shown to your team and investors and printed on agreements.', '“Khan Livestock Farm” or “Bannu Dairy”.'],
    city: ['e.g. Bannu'],
    address: ['e.g. Village and main road'],
    payto: ['e.g. JazzCash 03001234567, Ali Khan', 'Where investors send their money. Only your business and your investors see it.', 'Bank name, account holder and number.'],
    pname: ['e.g. Gul Zaman'],
    mail: ['e.g. gul@gmail.com'],
    mobile: ['e.g. 03001234567'],
    days: ['e.g. 7'],
    lname: ['e.g. Main shed, Bannu'],
    title: ['e.g. Give clean water'],
    note: ['e.g. Short explanation'],
    rbody: ['e.g. Tag 101 is not eating since morning'],
    reason: ['e.g. Price is too high'],
    job: ['e.g. Shepherd'],
    salary: ['e.g. 25000'],
    ask: ['e.g. How do I add a second farm?'],
    code: ['e.g. 3f9a2c…', 'The code inside the invitation you received.', 'Copy it from the message.'],
    until: [''],
    // investors
    jname: ['e.g. Eid 2027 lambs', 'One batch or activity that investors put money into.', '“Eid 2027 lambs” or “Dairy cows 2027”.'],
    own: ['e.g. 100000', 'Money the farm business itself puts into this project. It decides how profit and loss are split.', '0 if the farm puts in nothing.'],
    sum: ['e.g. 100000'],
    sval: ['e.g. 30', 'The number for the profit method above: a percentage, or a fixed amount in rupees.', '30 means thirty percent.'],
    plan: ['e.g. All at once before 15 January'],
    terms: ['e.g. Money cannot be taken out before Eid'],
    why: ['e.g. Receipt is not clear'],
    signer: ['e.g. Ali Khan'],
    sales: ['e.g. 260000', 'All money actually received from selling this project’s animals or products.', 'Only real sales, never expected ones.'],
    exit: ['e.g. Money is settled after results are confirmed'],
    dispute: ['e.g. Two trusted persons first, then the courts'],
    costs: ['e.g. 200000', 'All money actually spent on this project: buying, feed, medicine, transport and wages.', 'Only real expenses.'],
    'payOut.note': ['e.g. Sent by Easypaisa'],
    'myPay.amount': ['e.g. 100000'],
    'addPayment.amount': ['e.g. 100000'],
    // platform admin
    help: ['e.g. 03001234567'],
    price: ['e.g. 1000'],
    pdays: ['e.g. 30'],
    pmembers: ['e.g. 7'],
    pfarms: ['e.g. 3'],
    panimals: ['e.g. 200'],
    reply: ['e.g. Open Team, then Add farm location'],
    rules: ['Write your rules here'],
    body: ['e.g. 10 lambs bought today'],
    label: ['e.g. Easypaisa'],
    atitle: ['e.g. Ali Khan'],
    number: ['e.g. 03001234567'],
    iban: ['e.g. PK.. bank IBAN', 'The IBAN, for bank accounts only.', '24 characters starting with PK. Leave empty for wallets.'],
  };

  /* ---------- the little pop-up ---------- */
  const info = new WeakMap(); // "?" mark -> [title, purpose, example]
  let tip = null, anchor = null, pinned = false;
  const hide = () => { if (tip) tip.hidden = true; anchor?.setAttribute('aria-expanded', 'false'); anchor = null; pinned = false; };
  function show(mark, pin) {
    const data = info.get(mark);
    if (!data) return;
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'tip'; tip.setAttribute('role', 'tooltip');
      document.body.appendChild(tip);
    }
    const [title, purpose, example] = data;
    tip.textContent = '';
    for (const [tag, text] of [['b', title], ['span', purpose], ['em', 'Example: ' + example]]) {
      const el = document.createElement(tag); el.textContent = text; tip.appendChild(el);
    }
    anchor?.setAttribute('aria-expanded', 'false');
    anchor = mark; pinned = pin; mark.setAttribute('aria-expanded', 'true');
    tip.hidden = false; tip.style.left = '8px'; tip.style.top = '8px';
    const at = mark.getBoundingClientRect(), box = tip.getBoundingClientRect(), width = document.documentElement.clientWidth;
    tip.style.left = Math.max(8, Math.min(at.left + at.width / 2 - box.width / 2, width - box.width - 8)) + 'px';
    const above = at.top - box.height - 8; // on top of the "?", or below it when there is no room
    tip.style.top = Math.max(8, above >= 8 ? above : Math.min(at.bottom + 8, window.innerHeight - box.height - 8)) + 'px';
  }
  const markOf = (node) => (node instanceof Element ? node.closest('.q') : null);
  window.addEventListener('click', (ev) => {
    const mark = markOf(ev.target);
    if (!mark) return tip && !tip.hidden && !ev.target.closest?.('#tip') ? hide() : undefined;
    ev.preventDefault(); ev.stopPropagation(); // the "?" never presses the button or ticks the box under it
    if (anchor === mark && pinned) hide(); else show(mark, true);
  }, true);
  window.addEventListener('pointerover', (ev) => { const mark = markOf(ev.target); if (mark && ev.pointerType === 'mouse' && !pinned) show(mark, false); }, true);
  window.addEventListener('pointerout', (ev) => { if (markOf(ev.target) === anchor && anchor && !pinned && ev.pointerType === 'mouse') hide(); }, true);
  window.addEventListener('focusin', (ev) => { const mark = markOf(ev.target); if (mark && mark.matches(':focus-visible')) show(mark, false); });
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && anchor) return hide();
    const mark = markOf(ev.target);
    if (mark && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); ev.stopPropagation(); show(mark, true); }
  }, true);
  window.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);

  /* ---------- adding the marks and placeholders ---------- */
  function mark(label, data) {
    if (label.dataset.q) return;
    label.dataset.q = '1';
    const q = document.createElement('span'); // the "?" is drawn by the style sheet, so the label text stays the same
    q.className = 'q';
    q.tabIndex = 0;
    q.setAttribute('role', 'button');
    q.setAttribute('aria-label', 'Help: ' + data[0]);
    q.setAttribute('aria-expanded', 'false');
    info.set(q, data);
    label.appendChild(q);
  }
  function fieldHelp(el) {
    const id = el.id.startsWith('share_') ? 'share' : /^stage\d$/.test(el.id) ? 'stage' : el.id;
    return FIELDS[(state.sheet?.name || '') + '.' + id] || FIELDS[id];
  }
  function decorate() {
    for (const el of document.querySelectorAll('#view input, #view select, #view textarea, #sheet input, #sheet select, #sheet textarea')) {
      const data = fieldHelp(el);
      if (!data) continue;
      const [placeholder, purpose, example] = data;
      if (placeholder && !el.placeholder && el.tagName !== 'SELECT' && !el.readOnly) el.placeholder = placeholder;
      const label = purpose && (el.closest('label') || el.parentElement.querySelector(`label[for="${el.id}"]`));
      if (label) mark(label, [label.textContent.trim(), purpose, example]);
    }
    if (anchor && !anchor.isConnected) hide();
  }

  new MutationObserver(decorate).observe(document.body, { childList: true, subtree: true });
  decorate();
})();
