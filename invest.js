/* ---------- investors: proposals, agreements, payments, profit and loss ---------- */
// Investor money is kept apart from farm sales, expenses, salaries and software subscriptions.
const DEAL_STATUS = { proposed: 'Proposed', awaiting_acceptance: 'Waiting for investor to accept', awaiting_payment: 'Waiting for payment',
  awaiting_verification: 'Payment to verify', verified: 'Verified, active', rejected: 'Rejected', declined: 'Declined by investor', refunded: 'Refunded',
  completed: 'Completed', cancelled: 'Cancelled', submitted: 'Waiting for check' };
const SHARE_TYPES = [['fixed_pct', 'Agreed % of the project’s net profit'], ['capital_pct', 'By capital: their part of the money, then this %'],
  ['custom_pct', 'Custom % of net profit'], ['fixed_return', 'Fixed amount (ask a lawyer and scholar first)'], ['custom_terms', 'Written terms, amount entered at the end']];
const LOSS_RULES = [['capital', 'Loss shared by the money each side put in'], ['same_pct', 'Loss shared by the same % as profit'], ['none', 'Investor bears no loss'], ['custom', 'Written terms, amount entered at the end']];
const PURPOSES = [['sheep', 'Sheep farming'], ['goat', 'Goat farming'], ['cattle', 'Cattle farming'], ['batch', 'One livestock batch'], ['other', 'Other']];
const EXIT_TEXT = 'Money is settled after the results of the project are confirmed. Leaving earlier needs a written agreement of both sides.';
const DISPUTE_TEXT = 'Both sides first try to agree in front of two trusted persons. If they cannot, the matter goes to the courts of Pakistan.';
const dealChip = (s) => `<span class="chip ${['verified', 'completed'].includes(s) ? 'good' : ['rejected', 'declined', 'refunded', 'cancelled'].includes(s) ? 'bad' : 'warn'}">${DEAL_STATUS[s] || esc(s)}</span>`;
const label = (list, id) => list.find(([k]) => k === id)?.[1] || id;
const inr = (n) => money(Number(n || 0));
const lines = (rows) => rows.map(([k, v]) => `<div class="row"><span class="muted">${k}</span><span style="text-align:right;overflow-wrap:anywhere">${v}</span></div>`).join('');
const invButton = (action, text, id = '', cls = '', more = '') => `<button type="button" class="${cls}" data-inv="${action}" data-id="${esc(id)}" ${more}>${text}</button>`;
const openButton = (sheet, text, id = '', cls = '') => invButton('open', text, id, cls, `data-sheet="${sheet}"`);

const dealShare = (d) => (d.share_type === 'fixed_return' ? `a fixed return of ${inr(d.share_value)}`
  : d.share_type === 'capital_pct' ? `the investor’s part of all money in the project, then ${d.share_value}% of the net profit on that part`
  : d.share_type === 'custom_terms' ? 'the written terms below' : `${d.share_value}% of the project’s realised net profit`);
const lossText = (d) => ({ capital: 'A loss is shared in proportion to the money each side put into the project, never more than the money put in.',
  same_pct: `The investor bears ${d.share_value}% of a loss, never more than the money put in.`, none: 'The investor does not bear a loss.',
  custom: 'A loss is shared as written in the other terms.' })[d.loss_rule];

function agreementBlocks(d, investor, project, business, adminName, exit, dispute) {
  const b = [], add = (t, text) => b.push({ t, text });
  add('title', 'Investment agreement');
  add('note', 'Have a Pakistani lawyer and a Shariah scholar check this before signing. Profit is not guaranteed and money can be lost.');
  add('h', '1. Farm business');
  add('p', `${business.name}. ${[business.address, business.city].filter(Boolean).join(', ')}. Represented by ${adminName}.`);
  add('h', '2. Investor');
  add('p', `${investor.name}. Phone: ${investor.phone || '__________'}. Email: ${investor.email || '__________'}.`);
  add('h', '3. Investment');
  for (const x of [`Amount: ${inr(d.amount)}`, `Project: ${project.name} (${label(PURPOSES, project.purpose)})`, `Start date: ${niceDate(d.start_date)}`,
    `End date: ${d.end_date ? niceDate(d.end_date) : 'not fixed'}`, `Expected settlement: ${d.settle_date ? niceDate(d.settle_date) : 'after results are confirmed'}`,
    `Payment schedule: ${d.schedule || 'not written'}`]) add('li', x);
  add('h', '4. Profit');
  add('p', `The investor receives ${dealShare(d)}. Profit is counted only from actual recorded sales and expenses after the project results are confirmed. Expected figures are not a promise.`);
  add('h', '5. Loss');
  add('p', lossText(d));
  add('h', '6. Responsibilities and limits');
  add('li', 'The farm business runs the farm, keeps the records and shares reports about this project.');
  add('li', 'The investor pays as written above. The investment gives no ownership of the business and no control of daily work.');
  if (d.terms) { add('h', '7. Other terms'); add('p', d.terms); }
  add('h', `${d.terms ? 8 : 7}. Exit and settlement`);
  add('p', exit);
  add('h', `${d.terms ? 9 : 8}. Disputes`);
  add('p', dispute);
  add('gap', '');
  add('sign', `Farm Admin: ${adminName}`);
  add('sign', `Investor: ${investor.name}`);
  add('sign', 'Witness 1:');
  add('sign', 'Witness 2:');
  return b;
}
function agreementPdf(a) {
  const extra = [{ t: 'note', text: `Signed in the app by ${a.admin_name} (Farm Admin) on ${when(a.admin_signed_at)}.` },
    { t: 'note', text: a.investor_signed_at ? (a.investor_name === 'Signed on paper' ? 'A signed paper copy is kept.' : `Accepted and signed in the app by ${a.investor_name} on ${when(a.investor_signed_at)}.`) : 'Not yet accepted by the investor.' }];
  return pdfBlob([...a.blocks, ...extra], `Investment agreement, version ${a.version}`);
}
const paperText = (blocks) => `<div class="paper">${blocks.map((b) => (b.t === 'title' ? `<h3>${esc(b.text)}</h3>` : b.t === 'h' ? `<h3>${esc(b.text)}</h3>` : b.t === 'li' ? `<p class="li">${esc(b.text)}</p>` : b.t === 'sign' || b.t === 'gap' ? '' : `<p>${esc(b.text)}</p>`)).join('')}</div>`;

/* ---------- Farm Admin: all investors ---------- */
const all = () => remote.investing_data?.data;
const dealById = (id) => all()?.investments.find((x) => x.id === id);
const investorById = (id) => all()?.investors.find((x) => x.id === id);
const projectById = (id) => all()?.projects.find((x) => x.id === id);
const dealsDone = async () => { await reload('investing_data'); };

VIEWS.investors = () => {
  const r = pull('investing_data'), t = pull('team_data');
  if (!r.data) return waiting(r);
  const { investors, projects, investments } = r.data;
  const links = Object.fromEntries((t.data?.invites || []).filter((i) => i.role === 'INVESTOR').map((i) => [i.name, i]));
  return `<h2>Investors</h2><p><small>Investors need no subscription. Each one sees only their own money.</small></p>
    <div class="actions">${openButton('investorInvite', 'Invite investor', '', 'primary')}${openButton('investorAdd', 'Add without login')}</div>
    ${investors.map((i) => {
      const own = investments.filter((x) => x.investor_id === i.id);
      return `<button type="button" class="card list-button" data-inv="open" data-sheet="investor" data-id="${i.id}"><span class="row"><b>${esc(i.name)}</b><span class="chip ${i.user_id ? 'good' : 'warn'}">${i.user_id ? 'Has login' : links[i.name] ? 'Invited' : 'No login'}</span></span>
        <small>${esc(i.phone)} · verified ${inr(own.reduce((s, x) => s + Number(x.position.capital), 0))}</small></button>`;
    }).join('') || none('No investors yet.')}
    <h2>Projects</h2><div class="actions">${openButton('project', 'New project')}</div>
    ${projects.map((p) => `<button type="button" class="card list-button" data-inv="open" data-sheet="projectView" data-id="${p.id}"><span class="row"><b>${esc(p.name)}</b><span class="chip ${p.status === 'open' ? 'warn' : 'good'}">${p.status === 'open' ? 'Running' : 'Results confirmed'}</span></span>
      <small>${esc(label(PURPOSES, p.purpose))} · investors ${inr(p.invested)} · own money ${inr(p.own_capital)}</small></button>`).join('') || none('Make a project first, then a proposal.')}
    <h2>Proposals and investments</h2><div class="actions">${investors.length && projects.some((p) => p.status === 'open') ? openButton('deal', 'New proposal', '', 'primary') : ''}</div>
    ${investments.map((x) => `<button type="button" class="card list-button" data-inv="open" data-sheet="dealView" data-id="${x.id}"><span class="row"><b>${esc(investorById(x.investor_id)?.name)}</b><span class="num">${inr(x.amount)}</span></span>
      <span class="row"><small>${esc(projectById(x.project_id)?.name)}</small>${dealChip(x.status)}</span></button>`).join('') || none('No proposals yet.')}`;
};

const contributionLine = (c, admin) => `<div class="card"><div class="row"><b>${inr(c.amount)}</b>${dealChip(c.status)}</div>
  <small>${esc(niceDate(c.paid_on))} · ${esc(c.method)}${c.trx_ref ? ' · ID ' + esc(c.trx_ref) : ''}${c.note ? ' · ' + esc(c.note) : ''}</small>
  <div class="actions">${c.has_receipt ? openButton('receipt', 'Receipt picture', c.id) : ''}${admin && c.status === 'submitted' ? invButton('verify', 'Money received: verify', c.id, 'primary') + invButton('refuse', 'Refuse', c.id, 'danger') : ''}</div></div>`;
const distributionLines = (list, admin) => {
  const gone = new Set(list.filter((d) => d.reverses).map((d) => d.reverses));
  const names = { profit: 'Profit share', loss: 'Loss share', payout: 'Profit paid', capital_return: 'Capital returned', reversal: 'Correction' };
  return list.map((d) => `<div class="card ${gone.has(d.id) ? 'struck' : ''}"><div class="row"><b>${names[d.kind]}</b><span class="num">${Number(d.amount) ? inr(d.amount) : ''}</span></div>
    <small>${esc(niceDate(d.paid_on))}${d.note ? ' · ' + esc(d.note) : ''}</small>
    ${admin && d.kind !== 'reversal' && !gone.has(d.id) ? `<div class="actions">${invButton('reverse', 'Reverse (write reason above)', d.id)}</div>` : ''}</div>`).join('');
};
const positionRows = (x) => {
  const p = x.position, verified = Number(p.capital);
  return [['Committed', inr(x.amount)], ['Verified payments', inr(verified)], ['Still to pay', inr(Math.max(0, x.amount - verified))], ['Profit share (realised)', inr(p.profit)],
    ['Loss share', inr(p.loss)], ['Profit paid', inr(p.paid)], ['Profit waiting', inr(p.profit - p.paid)], ['Capital returned', inr(p.returned)], ['Capital still held', inr(verified - p.loss - p.returned)]];
};

const dealFields = (x = {}) => select('who', 'Investor', all().investors.map((i) => [i.id, i.name]), x.investor_id || all().investors[0]?.id) +
  select('proj', 'Project', all().projects.filter((p) => p.status === 'open').map((p) => [p.id, p.name]), x.project_id || '') +
  field('sum', 'Investment amount (rupees)', 'text', x.amount || '', 'inputmode="numeric"') +
  select('stype', 'How profit is shared', [['', 'Choose…'], ...SHARE_TYPES], x.share_type || '') +
  field('sval', 'Percentage, or fixed amount', 'text', x.share_value || '', 'inputmode="decimal"') +
  select('loss', 'How a loss is shared', [['', 'Choose…'], ...LOSS_RULES], x.loss_rule || '') +
  field('start', 'Start date', 'date', x.start_date || today()) + field('end', 'End date (optional)', 'date', x.end_date || '') +
  field('settle', 'Expected settlement date (optional)', 'date', x.settle_date || '') +
  field('plan', 'Payment schedule (optional)', 'text', x.schedule || '', 'maxlength="500"') +
  `<label for="terms">Other agreed terms (optional)</label><textarea id="terms" rows="3" maxlength="4000">${esc(x.terms || '')}</textarea>`;

Object.assign(SHEETS, {
  investorInvite: { title: () => 'Invite investor', saveLabel: 'Make invitation', quiet: true,
    body: (id) => { const i = id ? investorById(id) : {}; return field('pname', 'Full name', 'text', i.name || '') + field('mail', 'Email (optional: then only this email can use it)', 'email', i.email || '') +
      field('mobile', 'Mobile number', 'tel', i.phone || '') + field('days', 'Link works for how many days?', 'number', '7', 'min="1" max="30"'); },
    async save(id) {
      const code = await rpc('make_invite', { p_name: val('pname'), p_email: val('mail'), p_phone: val('mobile'), p_role: 'INVESTOR', p_days: Number(val('days')) || 7, p_investor: id || null });
      await reload('team_data', 'investing_data');
      return ['invited', code];
    } },
  investorAdd: { title: () => 'Add investor without login',
    body: () => field('pname', 'Full name') + field('mail', 'Email (optional)', 'email') + field('mobile', 'Mobile number', 'tel') + '<small>For an investor who signs on paper. You can invite them later.</small>',
    async save() { await rpc('save_investor', { p_id: null, p_name: val('pname'), p_phone: val('mobile'), p_email: val('mail') }); await dealsDone(); } },
  investor: { title: (id) => investorById(id)?.name || 'Investor', saveLabel: 'Save details',
    body(id) {
      const i = investorById(id);
      return field('pname', 'Full name', 'text', i.name) + field('mail', 'Email', 'email', i.email) + field('mobile', 'Mobile number', 'tel', i.phone) +
        (i.user_id ? '' : `<div class="actions">${openButton('investorInvite', 'Invite to see own dashboard', id)}</div>`) +
        '<h3>Investments</h3>' + (all().investments.filter((x) => x.investor_id === id).map((x) => `<div class="row card"><span>${esc(projectById(x.project_id)?.name)}<br><small>${inr(x.amount)}</small></span>${openButton('dealView', 'Open', x.id)}</div>`).join('') || none('None yet.'));
    },
    async save(id) { await rpc('save_investor', { p_id: id, p_name: val('pname'), p_phone: val('mobile'), p_email: val('mail') }); await dealsDone(); } },
  project: { title: (id) => (id ? 'Edit project' : 'New project'),
    body(id) {
      const p = (id && projectById(id)) || {};
      return field('jname', 'Project name', 'text', p.name || '') + select('purpose', 'Purpose', PURPOSES, p.purpose || 'sheep') +
        field('own', 'Farm’s own money in this project (rupees)', 'text', p.own_capital ?? '0', 'inputmode="numeric"');
    },
    async save(id) {
      if (!(num('own') >= 0)) throw new Error('Write your own money in whole rupees, 0 if none.');
      await rpc('save_project', { p_id: id || null, p_name: val('jname'), p_purpose: val('purpose'), p_own: num('own') });
      await dealsDone();
    } },
  projectView: { title: (id) => projectById(id)?.name || 'Project',
    body(id) {
      const p = projectById(id), deals = all().investments.filter((x) => x.project_id === id);
      return `<div class="card">${lines([['Purpose', esc(label(PURPOSES, p.purpose))], ['Investors’ verified money', inr(p.invested)], ['Farm’s own money', inr(p.own_capital)],
        ...(p.status === 'closed' ? [['Sales', inr(p.sales)], ['Expenses and costs', inr(p.expenses)], [p.sales >= p.expenses ? 'Realised net profit' : 'Realised net loss', inr(Math.abs(p.sales - p.expenses))]] : [])])}</div>
        <div class="actions">${p.status === 'open' ? openButton('results', 'Record final results', id, 'primary') + openButton('project', 'Edit project', id) : ''}${openButton('progress', 'Post progress report', id)}</div>
        <h3>Investments</h3>${deals.map((x) => `<div class="row card"><span>${esc(investorById(x.investor_id)?.name)}<br><small>${inr(x.amount)} · profit ${inr(x.position.profit)} · paid ${inr(x.position.paid)}</small></span>${openButton('dealView', 'Open', x.id)}</div>`).join('') || none('None.')}
        <h3>Progress reports</h3>${all().progress.filter((r) => r.project_id === id).map((r) => `<div class="card"><small>${esc(when(r.created_at))}</small><br>${esc(r.body)}</div>`).join('') || none('None.')}`;
    } },
  progress: { title: () => 'Progress report', saveLabel: 'Post',
    body: () => '<p><small>Seen by investors of this project whose reports are switched on.</small></p><label for="rbody">Report</label><textarea id="rbody" rows="4" maxlength="2000"></textarea>',
    async save(id) { await rpc('post_progress', { p_project: id, p_body: val('rbody') }); await dealsDone(); } },
  results: { title: () => 'Final results', saveLabel: 'Confirm these results', quiet: true,
    body: () => '<p class="note">Write what really happened. Expected or estimated figures must not be used.</p>' +
      field('sales', 'Total sales of this project (rupees)', 'text', '', 'inputmode="numeric"') + field('costs', 'Total buying and expenses of this project (rupees)', 'text', '', 'inputmode="numeric"') +
      '<div class="actions"><button type="button" data-inv="preview">Calculate shares</button></div><div id="act"></div>',
    async save(id) {
      if ($('act').dataset.for !== `${val('sales')}|${val('costs')}|${JSON.stringify(customAmounts())}`) throw new Error('Press “Calculate shares” first and check the figures.');
      await rpc('confirm_project', { p_project: id, p_sales: num('sales'), p_expenses: num('costs'), p_custom: customAmounts() });
      await dealsDone();
      toast('Results confirmed');
    } },

  deal: { title: (id) => (id ? 'Edit proposal' : 'New proposal'), saveLabel: 'Save proposal', body: (id) => dealFields(id ? dealById(id) : {}),
    async save(id) {
      if (!val('stype') || !val('loss')) throw new Error('Choose how profit and loss are shared, as you agreed with the investor.');
      if (!(num('sum') > 0)) throw new Error('Write the amount in whole rupees.');
      const share = val('stype') === 'custom_terms' ? 0 : Number(val('sval'));
      if (val('stype') !== 'custom_terms' && !(share > 0)) throw new Error('Write the percentage or the fixed amount.');
      if ((val('stype') === 'custom_terms' || val('loss') === 'custom') && val('terms').length < 10) throw new Error('Write the terms in “Other agreed terms”.');
      await rpc('save_investment', { p_id: id || null, p_investor: val('who'), p_project: val('proj'), p_amount: num('sum'), p_share_type: val('stype'), p_share: share, p_loss: val('loss'),
        p_terms: val('terms'), p_start: val('start'), p_end: val('end') || null, p_settle: val('settle') || null, p_schedule: val('plan') });
      await dealsDone();
    } },
  dealView: { title: (id) => investorById(dealById(id)?.investor_id)?.name || 'Investment',
    body(id) {
      const x = dealById(id), a = x.agreement, early = ['proposed', 'awaiting_acceptance', 'declined'].includes(x.status);
      const paying = ['awaiting_payment', 'awaiting_verification'].includes(x.status), held = Number(x.position.capital) - Number(x.position.returned) - Number(x.position.loss);
      return `<p>${dealChip(x.status)}</p><div class="card">${lines([['Project', esc(projectById(x.project_id)?.name)], ['Profit', esc(dealShare(x))], ['Loss', esc(label(LOSS_RULES, x.loss_rule))], ...positionRows(x)])}</div>
        <div class="actions">${early ? openButton('deal', 'Edit terms', id) : ''}${early && x.status !== 'declined' ? openButton('sendDeal', a ? 'Send again' : 'Make and send agreement', id, 'primary') : ''}
          ${a ? invButton('pdf', 'Agreement (PDF)', id) : ''}${a?.scanned ? openButton('scan', 'Signed paper', a.id) : ''}
          ${paying ? openButton('addPayment', 'Record a payment', id) : ''}
          ${x.position.profit - x.position.paid > 0 || held > 0 ? openButton('payOut', 'Pay profit or return capital', id, 'primary') : ''}</div>
        <label class="inline"><input type="checkbox" data-inv="access" data-id="${id}" ${x.show_reports ? 'checked' : ''}> Investor may see project results and progress reports</label>
        <h3>Payments</h3>${x.contributions.map((c) => contributionLine(c, true)).join('') || none('No payments yet.')}
        ${field('why', 'Reason (needed to refuse or reverse)')}
        <h3>Profit, loss and money paid back</h3>${distributionLines(x.distributions, true) || none('Nothing yet.')}
        ${!x.contributions.some((c) => ['submitted', 'verified'].includes(c.status)) && !['cancelled', 'completed', 'refunded'].includes(x.status) ? `<div class="actions">${invButton('cancel', 'Cancel this proposal', id, 'danger', 'data-two="1"')}</div>` : ''}`;
    } },
  sendDeal: { title: () => 'Agreement', saveLabel: 'Sign and send', quiet: true,
    body(id) {
      const x = dealById(id), i = investorById(x.investor_id);
      return `<label for="exit">Exit and settlement</label><textarea id="exit" rows="3">${esc(EXIT_TEXT)}</textarea><label for="dispute">If there is a dispute</label><textarea id="dispute" rows="3">${esc(DISPUTE_TEXT)}</textarea>
        <p><small>Change these two if you agreed something else. Check the whole agreement:</small></p><div class="actions"><button type="button" data-inv="read" data-id="${id}">Read the agreement</button></div><div id="act"></div>
        ${field('signer', 'Type your full name to sign', 'text', cloud.name)}
        <label for="shot">Photo of a signed paper copy${i.user_id ? ' (only if they already signed on paper)' : ' (needed: this investor has no login)'}</label><input id="shot" type="file" accept="image/*">`;
    },
    async save(id) {
      const x = dealById(id), file = $('shot').files[0];
      if (val('exit').length < 10 || val('dispute').length < 10) throw new Error('Write the exit and dispute terms.');
      await rpc('send_agreement', { p_investment: id, p_blocks: blocksFor(x), p_admin_name: val('signer'), p_scan: file ? await shrink(file) : '' });
      await dealsDone();
      toast(file ? 'Saved' : 'Sent to the investor');
      return ['dealView', id];
    } },
  addPayment: { title: () => 'Record an investor payment', saveLabel: 'Save payment', quiet: true,
    body: (id) => { const x = dealById(id); return amountField('Amount received (rupees)', x.amount - Number(x.position.capital)) + dateField('Paid on') + method() + field('trx', 'Transaction ID (optional)') +
      '<label for="shot">Receipt picture (optional)</label><input id="shot" type="file" accept="image/*"><small>It counts after you verify it.</small>'; },
    async save(id) {
      const file = $('shot').files[0];
      await rpc('submit_contribution', { p_investment: id, p_amount: num('amount'), p_paid_on: val('date'), p_method: METHODS[val('method')], p_ref: val('trx'), p_receipt: file ? await shrink(file) : '' });
      await dealsDone();
      return ['dealView', id];
    } },
  payOut: { title: () => 'Money to investor', saveLabel: 'Record', quiet: true,
    body: (id) => { const x = dealById(id), due = x.position.profit - x.position.paid; return `<p><small>Profit waiting ${inr(due)}. Capital still held ${inr(x.position.capital - x.position.returned - x.position.loss)}.</small></p>` +
      select('pkind', 'What you paid', [['payout', 'Profit'], ['capital_return', 'Capital returned']], due > 0 ? 'payout' : 'capital_return') + amountField('Amount in rupees') + dateField() + field('note', 'How you paid'); },
    async save(id) {
      await rpc('pay_investor', { p_investment: id, p_kind: val('pkind'), p_amount: num('amount'), p_date: val('date'), p_note: val('note') });
      await dealsDone();
      return ['dealView', id];
    } },
  receipt: { title: () => 'Receipt', body: () => '<div id="pic"><small>Loading…</small></div>', after: (id) => showPicture('contribution_receipt', id) },
  scan: { title: () => 'Signed paper', body: () => '<div id="pic"><small>Loading…</small></div>', after: (id) => showPicture('agreement_scan', id) },
});

const blocksFor = (x) => agreementBlocks(x, investorById(x.investor_id), projectById(x.project_id), access().business, val('signer') || cloud.name, val('exit'), val('dispute'));
const customAmounts = () => Object.fromEntries([...document.querySelectorAll('#act input.custom')].map((i) => [i.dataset.id, Number(i.value.replace(/[,\s]/g, '') || 0)]));
async function preview() {
  const id = state.sheet.arg, box = $('act');
  if (!(num('sales') >= 0) || !(num('costs') >= 0)) return toast('Write sales and expenses in whole rupees.');
  const custom = customAmounts();
  const r = await rpc('preview_project', { p_project: id, p_sales: num('sales'), p_expenses: num('costs'), p_custom: custom });
  box.innerHTML = `<div class="card">${lines([[r.net >= 0 ? 'Net profit' : 'Net loss', inr(Math.abs(r.net))], ['Money in project', inr(r.capital)], ['of which farm’s own', inr(r.own)]])}</div>
    ${r.rows.map((x) => `<div class="card">${lines([[esc(x.name), inr(x.put) + ' put in'], [x.kind === 'profit' ? 'Profit share' : 'Loss share', inr(x.amount)]])}
      ${x.custom ? `<label>Amount by your written terms</label><input class="custom" data-id="${x.investment}" inputmode="numeric" value="${x.amount}">` : ''}</div>`).join('') || '<p class="note">No verified investor in this project.</p>'}
    <div class="card">${lines([[r.farmShare >= 0 ? 'Farm business keeps' : 'Farm business bears', inr(Math.abs(r.farmShare))]])}</div>`;
  // a later change to any figure asks for a new calculation before confirming
  box.dataset.for = `${val('sales')}|${val('costs')}|${JSON.stringify(customAmounts())}`;
}

/* ---------- investor: own money only ---------- */
let mine = null;
const myDeal = (id) => (mine || remote.my_investments?.data || []).find((x) => x.id === id);
function investorHtml(list) {
  const active = list.filter((x) => !['declined', 'rejected'].includes(x.status));
  const sum = (f) => active.reduce((s, x) => s + Number(f(x)), 0);
  return `${figures([['Total committed', inr(sum((x) => x.amount))], ['Verified payments', inr(sum((x) => x.position.capital))], ['Still to pay', inr(sum((x) => Math.max(0, x.amount - x.position.capital)))],
      ['Profit share (realised)', inr(sum((x) => x.position.profit))], ['Paid back to you', inr(sum((x) => Number(x.position.paid) + Number(x.position.returned)))], ['Profit waiting', inr(sum((x) => x.position.profit - x.position.paid))]])}
    ${list.map((x) => `<div class="card"><div class="row"><b>${esc(x.project.name)}</b>${dealChip(x.status)}</div><small>${esc(x.business)} · ${inr(x.amount)} · ${esc(dealShare(x))}</small>
      ${x.status === 'awaiting_acceptance' ? '<p class="note">Please read the agreement and accept or decline.</p>' : ''}
      <div class="actions">${openButton('myAgreement', x.status === 'awaiting_acceptance' ? 'Review agreement' : 'Agreement', x.id, x.status === 'awaiting_acceptance' ? 'primary' : '')}
      ${['awaiting_payment', 'awaiting_verification'].includes(x.status) ? openButton('myPay', 'Send payment proof', x.id, 'primary') : ''}${openButton('myDealView', 'Details', x.id)}</div></div>`).join('') || '<p>No proposal yet. The farm owner will send one.</p>'}`;
}
VIEWS.myinvest = () => { const r = pull('my_investments'); return r.data ? '<h2>My investments</h2>' + investorHtml(r.data) : waiting(r); };
async function investorScreen() {
  mine = await rpc('my_investments');
  const news = await rest('notifications?select=body,created_at,read_at&order=created_at.desc&limit=8').catch(() => []);
  screen(`<h2>Your investments</h2><p><small>${esc(acc.me.name)}. Profit is not guaranteed.</small></p>${investorHtml(mine)}
    ${news.length ? '<h2>Messages</h2>' + news.map((n) => `<div class="card"><small>${esc(when(n.created_at))}</small><br>${esc(n.body)}</div>`).join('') : ''}
    <div class="actions">${invButton('refresh', 'Refresh')}<button type="button" data-acc="profile">Edit my details</button><button type="button" data-acc="password">Change password</button>${openButton('join', 'Enter an invitation code')}</div>${ending()}`);
}
async function investorChanged() {
  if (state.gate) await investorScreen(); else await reload('my_investments');
}

Object.assign(SHEETS, {
  myAgreement: { title: () => 'Agreement',
    body(id) {
      const x = myDeal(id), a = x.agreement;
      if (!a) return '<p>No agreement yet.</p>';
      return `${paperText(a.blocks)}<p><small>Signed by ${esc(a.admin_name)} on ${esc(when(a.admin_signed_at))}.${a.investor_signed_at ? ' Your acceptance: ' + esc(a.investor_name) + ', ' + esc(when(a.investor_signed_at)) + '.' : ''}</small></p>
        <div class="actions">${invButton('pdf', 'Save PDF', id)}${a.scanned ? openButton('scan', 'Signed paper', a.id) : ''}</div>
        ${x.status === 'awaiting_acceptance' ? field('signer', 'Type your full name to accept and sign') + `<label class="inline"><input type="checkbox" id="agree"> I have read and understand this agreement</label>
          <div class="actions">${invButton('accept', 'Accept and sign', id, 'primary')}${invButton('decline', 'Decline', id, 'danger', 'data-two="1"')}</div>` : ''}`;
    } },
  myDealView: { title: (id) => myDeal(id)?.project.name || 'Investment',
    body(id) {
      const x = myDeal(id), p = x.project;
      return `<p>${dealChip(x.status)}</p><div class="card">${lines([['Farm business', esc(x.business)], ['Purpose', esc(label(PURPOSES, p.purpose))], ['Profit', esc(dealShare(x))], ['Loss', esc(label(LOSS_RULES, x.loss_rule))], ...positionRows(x)])}</div>
        ${p.net !== undefined && p.net !== null ? `<h3>Project results</h3><div class="card">${lines([['Total investment', inr(Number(p.invested))], ['Sales', inr(p.sales)], ['Expenses and costs', inr(p.expenses)], [p.net >= 0 ? 'Realised net profit' : 'Realised net loss', inr(Math.abs(p.net))]])}</div>` : '<p><small>Results are not confirmed or not shared yet. Nothing here is projected.</small></p>'}
        ${x.progress.length ? '<h3>Progress reports</h3>' + x.progress.map((r) => `<div class="card"><small>${esc(when(r.at))}</small><br>${esc(r.body)}</div>`).join('') : ''}
        <h3>Your payments</h3>${x.contributions.map((c) => contributionLine(c, false)).join('') || none('None yet.')}
        <h3>Profit, loss and money paid to you</h3>${distributionLines(x.distributions, false) || none('Nothing yet.')}`;
    } },
  myPay: { title: () => 'Payment proof', saveLabel: 'Send proof', quiet: true,
    body(id) {
      const x = myDeal(id), sent = x.contributions.filter((c) => c.status === 'submitted').reduce((s, c) => s + Number(c.amount), 0), left = x.amount - Number(x.position.capital) - sent;
      return `<div class="card"><small>Send the money to ${esc(x.business)}:</small><br><span style="white-space:pre-wrap">${esc(x.pay_details || 'Ask the farm owner for the account details.')}</span></div>
        <p class="note">Nobody will ask for your PIN or OTP code.</p>` + amountField('Amount you sent (rupees)', Math.max(0, left)) + dateField('Paid on') + method() + field('trx', 'Transaction ID (on the receipt)') +
        '<label for="shot">Receipt picture</label><input id="shot" type="file" accept="image/*">';
    },
    async save(id) {
      const file = $('shot').files[0];
      if (!file || val('trx').length < 3) throw new Error('Add the transaction ID and the receipt picture.');
      await rpc('submit_contribution', { p_investment: id, p_amount: num('amount'), p_paid_on: val('date'), p_method: METHODS[val('method')], p_ref: val('trx'), p_receipt: await shrink(file) });
      await investorChanged();
      toast('Sent. The farm owner will verify it.');
    } },
});

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-inv]');
  if (!b || b.disabled || (b.dataset.two && !sure(b))) return;
  const { inv: action, id } = b.dataset;
  if (action === 'open') return openSheet(b.dataset.sheet, id);
  b.disabled = true;
  try {
    if (action === 'preview') await preview();
    else if (action === 'read') $('act').innerHTML = paperText(blocksFor(dealById(id)));
    else if (action === 'refresh') await investorScreen();
    else if (action === 'pdf') {
      const x = (all() && dealById(id)) || myDeal(id);
      await browserDownloads.save({ filename: `investment-agreement-v${x.agreement.version}.pdf`, data: agreementPdf(x.agreement) });
    } else if (action === 'access') {
      await rpc('set_report_access', { p_investment: id, p_show: b.checked });
      await dealsDone();
      toast('Saved');
    } else if (action === 'accept' || action === 'decline') {
      if (action === 'accept' && !$('agree').checked) throw new Error('Tick the box first.');
      await rpc('answer_agreement', { p_investment: id, p_accept: action === 'accept', p_name: val('signer') });
      closeSheet(); await investorChanged();
      toast(action === 'accept' ? 'Accepted. Now send your payment.' : 'Declined');
    } else {
      const deal = state.sheet.arg;
      if (action === 'verify' || action === 'refuse') await rpc('decide_contribution', { p_id: id, p_verify: action === 'verify', p_note: val('why') });
      else if (action === 'reverse') await rpc('reverse_distribution', { p_id: id, p_note: val('why') });
      else if (action === 'cancel') await rpc('cancel_investment', { p_investment: id });
      await dealsDone();
      openSheet('dealView', deal);
      toast('Done');
    }
    b.disabled = false;
  } catch (err) { b.disabled = false; toast(err.message); }
});
