// Small "?" help and example placeholders on every screen, for customers and the admin.
// It watches the page and adds them after each screen is drawn, so the screens themselves stay unchanged.
(() => {
  // boxes to fill in: [placeholder, what it is for, example]. "sheet.id" wins over "id".
  const FIELDS = {
    // sign-up and login
    'signup.kind': ['', 'Choose why you are joining.', '“Use the app” to record your own farm, or “Invest with us” to put money in our livestock business.'],
    'finish.kind': ['', 'Choose why you are joining.', '“Use the app” to record your own farm, or “Invest with us” to put money in our livestock business.'],
    myname: ['e.g. Ali Ahmad Khan', 'Your own full name, so the admin knows who is joining.', 'Ali Ahmad Khan, the same name as on your payment account.'],
    phone: ['e.g. 03001234567', 'Your mobile number. The admin uses it to reach you.', '03001234567 (your own WhatsApp number is best).'],
    email: ['e.g. ali.khan@gmail.com', 'Your email. It is your login name.', 'ali.khan@gmail.com'],
    password: ['At least 8 characters', 'The secret word for this app only. Do not use your Gmail or bank password.', 'Three words you can remember and a number. Make your own.'],
    again: ['Type the same password again', 'Checks that you typed the password correctly.', 'Exactly the same as the box above.'],
    old: ['Your password now', 'The password you use today, to prove it is you.', 'If you signed in with a temporary password, use the new-password screen instead.'],
    agree: ['', 'Tick to say you read and accept the rules. You cannot join without it.', 'Read the rules above to the end, then tick.'],
    agree2: ['', 'Tick to accept the changed rules.', 'Read the new rules, then tick.'],
    'payout.to': ['e.g. Easypaisa, Ali Khan, 03001234567', 'Where the admin should send your profit or returned money.', '“JazzCash, Ali Khan, 03001234567” or “HBL, Ali Khan, account number …”.'],
    // payments
    'send.amount': ['e.g. 50000', 'The amount you really sent, in whole rupees.', '50000 (no commas or “Rs” needed).'],
    trx: ['e.g. 12345678901', 'The transaction ID printed on your payment receipt. One receipt can be used only once.', 'Easypaisa and JazzCash show it as “TID” or “Trx ID”.'],
    shot: ['', 'A picture of the payment receipt, so the admin can check it.', 'Screenshot of the “Money sent” screen. Hide your balance if you like.'],
    // animals
    species: ['', 'What kind of animal it is.', 'Sheep for a lamb, Goat for a kid, Cattle for a calf or cow.'],
    tag: ['e.g. 101', 'The number on the ear tag. It tells animals apart, so do not repeat it.', '101, 102, or L-07.'],
    born: ['', 'Birth date, used to work out age.', 'If the seller says “about 4 months old”, pick a date 4 months ago and tick the guess box.'],
    guess: ['', 'Tick if the birth date is not certain.', 'Ticked for an animal bought from a market.'],
    gender: ['', 'Male or female.', 'Male for a ram lamb kept for Eid.'],
    breed: ['e.g. local breed name', 'The breed, if you know it.', 'Write what the seller calls it, or “not known”.'],
    'buy.amount': ['e.g. 25000', 'The price you really paid for this animal.', '25000'],
    'buy.date': ['', 'The day you bought it.', 'Today, or the market day.'],
    seller: ['e.g. Gul Khan, Saturday market', 'Who you bought it from, to find them later.', '“Gul Khan, cattle market”.'],
    kg: ['e.g. 32.5', 'Weight in kilograms. Regular weights show how the animal grows.', '32.5'],
    method: ['', 'How the money was paid.', 'Cash, Bank, Easypaisa or JazzCash.'],
    date: ['', 'The day it really happened.', 'Change it if you are recording yesterday’s work.'],
    'sale.amount': ['e.g. 45000', 'The price you really received.', '45000'],
    'sale.note': ['e.g. Imran, from Peshawar', 'Who bought the animal.', '“Imran, 03001234567”.'],
    'death.note': ['e.g. Found sick in the morning', 'What happened, for your records.', '“Sick for two days, vet was called”.'],
    'health.kind': ['', 'What this note is about.', '“Vet visit” after the doctor comes, “Sickness” if you see a problem.'],
    text: ['e.g. Vet checked it, asked us to watch eating for 3 days', 'Write what the vet said or what you saw. The app never decides treatment.', '“Limping on front leg since morning, called the vet”.'],
    follow: ['', 'The next check date the vet gave. It can be left empty.', 'Vet says “show me again in one week”: pick that date.'],
    ok: ['', 'What a religious scholar said about the animal for Qurbani.', 'Leave “Not checked” until you have asked.'],
    who: ['e.g. Maulana Abdullah', 'Name of the scholar who checked.', '“Maulana Abdullah, local mosque”.'],
    // money
    'capital.partner': ['', 'Which partner gave the money.', 'Pick the partner who handed you the cash.'],
    amount: ['e.g. 10000', 'The money amount in whole rupees.', '10000'],
    'capital.amount': ['e.g. 100000', 'Money a partner put into the business. It is capital, not profit.', '100000'],
    'capital.note': ['e.g. First batch money', 'Anything to remember about it.', '“Money for first 8 lambs”.'],
    category: ['', 'The kind of expense.', 'Transport for truck fare, Shed and tools for a water drum.'],
    animal: ['', 'Which animals this cost belongs to, so each animal’s cost is correct.', '“All animals” for shed rent, one tag for its own vet bill.'],
    'expense.amount': ['e.g. 2500', 'What you really spent.', '2500'],
    days: ['e.g. 30', 'How many days this cost covers. It is shared fairly over those days.', '30 for one month of rent or feed.'],
    'expense.note': ['e.g. Truck fare from market', 'What the money was for.', '“Shed roof repair”.'],
    why: ['e.g. Amount typed wrong', 'Say the reason. Old records are never erased, so the reason is kept.', '“Entered twice” or “Screenshot does not match”.'],
    partner: ['', 'Which partner this is for.', 'Pick the name from the list.'],
    note: ['e.g. Short note to remember', 'Anything useful to remember later.', '“Paid in front of both partners”.'],
    // feed
    fname: ['e.g. Wheat straw', 'Name of the feed as you call it.', 'Wheat straw, green lucerne, mixed concentrate.'],
    fcat: ['', 'The group this feed belongs to.', 'Straw is Dry fodder, fresh grass is Green fodder.'],
    flow: ['e.g. 20', 'You get a warning when stock falls to this amount.', '20 means warn me when 20 kg or less is left.'],
    fplace: ['e.g. Store room near shed', 'Where the feed is stored.', '“Back room” or “Roof of the shed”.'],
    funit: ['', 'How you count this feed.', 'kg for grain, bundle for green grass.'],
    feed: ['', 'Which feed this is.', 'Pick the feed from your list.'],
    qty: ['e.g. 50', 'How much, counted in the unit of this feed.', '50 (for 50 kg).'],
    'feedBuy.amount': ['e.g. 4000', 'Total price you paid for this feed.', '4000 for the whole load.'],
    'feedBuy.note': ['e.g. Bashir feed store', 'Which shop or person sold it.', '“Bashir feed store”.'],
    expiry: ['', 'Last date to use it, if the bag shows one.', 'Leave empty for fresh grass.'],
    'feedFix.kind': ['', 'Why the stock changed without feeding.', '“Wasted or spoiled” for wet straw.'],
    'feedFix.note': ['e.g. Rain made it wet', 'The reason for the change.', '“Counted again and found less”.'],
    // jobs, plans, reports
    status: ['', 'What happened with this job today.', '“Needs attention” if the water tank is leaking.'],
    'task.note': ['e.g. Water tank is leaking', 'A short note about this job.', '“Done late, in the evening”.'],
    title: ['e.g. Clean water trough', 'A job you want in the checklist.', '“Check fence”, “Buy salt block”.'],
    every: ['', 'How often the job repeats.', '“Every week” for cleaning the store.'],
    first: ['', 'The first day of this job. It also sets the weekday or day of month.', 'Pick next Friday for a Friday job.'],
    slot: ['', 'The part of the day.', 'Morning for giving water.'],
    eidDay: ['', 'Expected Eid-ul-Adha date. The countdown uses it.', 'Change it after the moon is sighted.'],
    length: ['', 'How long you plan to keep the animal before sale.', '150 days if you sell about five months from now.'],
    custom: ['e.g. 200', 'Your own number of days, from 6 to 730.', '200'],
    'plan.start': ['', 'The day the growth plan begins.', 'The day the animal reached the farm.'],
    target: ['e.g. 45', 'The weight you hope it reaches. It can be left empty.', '45'],
    stage: ['', 'The day this stage starts. The app fills it, and you may change it.', 'Move it later if the animal needs more time.'],
    all: ['', 'Tick to use this same plan for every animal of this kind.', 'Ticked when all lambs came on the same day.'],
    month: ['', 'The month you want a summary of.', 'Pick last month to show your partner.'],
    'email.to': ['e.g. partner@example.com', 'Who the email is for.', 'Your partner’s or buyer’s email address.'],
    subject: ['e.g. Farm statement', 'The heading of the email.', '“Account statement for May”.'],
    message: ['Write your message', 'The words inside the email. You see it before anything is sent.', '“Please check the attached statement.”'],
    restore: ['', 'Bring records back from a backup file. Works only in an empty register.', 'Pick the “backup” file you saved earlier.'],
    role: ['', 'What the invited person may do.', '“View only” for a money partner who only wants to watch.'],
    link: ['', 'The private invite link. Send it only to the person you are inviting.', 'Press Copy link, then paste it in WhatsApp.'],
    // partners
    pname: ['e.g. Ali Khan', 'The partner’s full name.', 'Ali Khan'],
    pfather: ['e.g. Akram Khan', 'Father’s name, used in agreement forms.', 'Akram Khan'],
    paddress: ['e.g. Village name, district', 'Partner’s address, used in forms.', '“Main Bazaar, Bannu”.'],
    pphone: ['e.g. 03001234567', 'Partner’s mobile number.', '03001234567'],
    pemail: ['e.g. partner@example.com', 'Partner’s email, to send statements.', 'ali@example.com'],
    pkind: ['', 'What this partner brings.', '“Gives money”, “Does the work”, or both.'],
    share: ['e.g. 50', 'This partner’s part of the profit in percent. All shares must add up to 100.', '50 and 50 for two equal partners.'],
    loss: ['', 'Who carries a money loss. Agree this before it happens.', '“Partners who gave money carry it”.'],
    reserve: ['e.g. 10', 'A part of profit kept aside for the business, in percent. 0 means none.', '10 keeps Rs 10 of every Rs 100 profit.'],
    from: ['', 'The new terms count only for animals bought from this date.', 'The first day of next month.'],
    // agreement forms
    pick: ['', 'Which record the form is about. The app copies its details.', 'For a sale form, choose the animal that was sold.'],
    'newPaper.price': ['e.g. 45000', 'The agreed sale price in rupees.', '45000'],
    f_place: ['e.g. Bannu', 'The town where the form is signed.', 'Bannu, Peshawar, Kohat.'],
    f_business: ['e.g. Khan Clothing, City Shoes Online', 'The name of the business this agreement is about.', 'A clothes shop “Khan Clothing”, an online shoe shop “City Shoes Online”, a truck business “Khan Goods Transport”, or a farm “Green Field Livestock”.'],
    f_start: ['e.g. 1 March 2027', 'The day the partnership begins.', '1 March 2027'],
    f_until: ['e.g. Until both agree to close', 'How long it runs.', '“Two years” or “Until both agree to close”.'],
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
    f_witness1: ['e.g. Name of first witness', 'A person who watches the signing.', 'A neighbour or relative.'],
    f_witness2: ['e.g. Name of second witness', 'A second person who watches the signing.', 'Someone other than the first witness.'],
    f_ourName: ['e.g. Ali Khan', 'Who signs or receives money for your business.', 'The partner who is present.'],
    f_name: ['e.g. Imran Gul', 'The other person in this deal.', 'The seller or buyer.'],
    f_father: ['e.g. Gul Zaman', 'The other person’s father’s name.', 'As on their ID card.'],
    f_address: ['e.g. Village name, district', 'Where the other person lives.', '“Main Bazaar, Kohat”.'],
    f_phone: ['e.g. 03001234567', 'The other person’s mobile number.', '03001234567'],
    f_advance: ['e.g. Rs 10,000', 'Money paid first, before the full price.', 'Rs 10,000, or “None”.'],
    f_balance: ['e.g. Rs 35,000', 'Money still to be paid.', 'Rs 35,000, or “None”.'],
    f_due: ['e.g. 10 May 2027', 'The last day to pay what is left.', '“On delivery” or a date.'],
    f_delivery: ['e.g. 12 May 2027', 'The day the animal is handed over.', '“Two days before Eid”.'],
    f_deliveryPlace: ['e.g. Our farm gate', 'Where the animal is handed over.', '“Buyer’s house” or “Farm gate”.'],
    f_defects: ['e.g. None known', 'Any sickness or fault told to the other person.', '“Small cut on left ear”.'],
    f_cancel: ['e.g. Returned in full', 'What happens to the advance if the deal is cancelled.', '“Half returned” or “Returned in full”.'],
    f_leaveDate: ['e.g. 30 June 2027', 'The day the partner leaves.', '30 June 2027'],
    f_unsold: ['e.g. Sold first, then shared', 'What happens to animals not yet sold.', '“The other partner buys his part at an agreed price”.'],
    // admin
    ikind: ['', 'What you are recording for this investor.', 'Use “profit” only after real animals are sold and profit is known.'],
    ivalue: ['e.g. 20000', 'The real amount in rupees. For profit, write the whole profit; the app takes the investor’s percent.', '20000'],
    inote: ['e.g. Sold tag 101, sent by Easypaisa', 'Which sale it was, or how you paid.', '“Eid sale, 3 lambs”.'],
    fee: ['e.g. 1000', 'What a farm app user pays to use the app.', '1000'],
    least: ['e.g. 50000', 'The smallest amount an investor may send.', '50000'],
    help: ['e.g. 03001234567', 'Your WhatsApp number shown to people who need help.', 'Leave empty to hide it.'],
    pct: ['e.g. 50', 'The investor’s part of realised profit, for new sign-ups.', '50'],
    open: ['', 'Tick to accept new investors. Untick to stop.', 'Untick when you have enough money for this season.'],
    rules: ['Write your rules here', 'The rules people must read and accept before joining.', 'How profit is shared, when it is paid, and that loss is possible.'],
    audience: ['', 'Who will see this news.', '“Investors only” for a profit update.'],
    body: ['e.g. 10 lambs bought today', 'The news your customers will read.', '“All animals are healthy. Weighing on Friday.”'],
    label: ['e.g. Easypaisa', 'Name of the payment method customers choose.', 'Easypaisa, JazzCash, HBL Bank.'],
    atitle: ['e.g. Ali Khan', 'The name the account is registered in.', 'The name your bank or wallet shows.'],
    number: ['e.g. 03001234567', 'The account or wallet number customers send money to. Check every digit.', 'A mobile number for wallets, an account number for banks.'],
    iban: ['e.g. PK.. bank IBAN', 'The IBAN, for bank accounts only.', '24 characters starting with PK. Leave empty for wallets.'],
    active: ['', 'Tick to show this account to customers.', 'Untick an account you no longer use.'],
  };

  // forms and pop-ups: used on the button that opens one, and on its title
  const SHEETS_HELP = {
    signup: ['Sign up', 'Make your account. The admin must approve it before you can use the app.', 'Fill your name, mobile, email and password, accept the rules, press Submit.'],
    finish: ['Complete sign-up', 'Finish a sign-up that was left half done.', 'Fill your name and mobile, accept the rules.'],
    login: ['Log in', 'Open your account again.', 'Your email and your app password.'],
    forgot: ['Forgot password', 'Ask the admin for a new temporary password.', 'Write the same email and mobile you signed up with.'],
    forgotsent: ['Request sent', 'The admin checks it and sends you a temporary password.', 'Wait for a call or WhatsApp message.'],
    password: ['Change password', 'Set a new password for this app.', 'Do this if someone else saw your password.'],
    payout: ['Where to send my money', 'Tell the admin your account for profit and returns.', 'Easypaisa, your name, your number.'],
    pay: ['Payment', 'Pay the app fee or add investment money.', 'Choose a method, send the money, then upload the screenshot.'],
    choose: ['Payment method', 'Pick how you want to send money.', 'Easypaisa if you have that wallet, or a bank.'],
    send: ['Send payment proof', 'Send the money first, then tell us about it here.', 'Amount, transaction ID and screenshot.'],
    news: ['News', 'Messages from the admin.', '“Lambs weighed today”.'],
    mypayments: ['My payments', 'Payments you sent and whether they were confirmed.', '“Waiting for check” or “Confirmed”.'],
    admin: ['Admin panel', 'Approve people, check payments and change settings. Only the admin sees this.', 'Open it when the button shows “1 waiting”.'],
    person: ['Customer', 'See one customer and approve, refuse or block.', 'Approve after you confirm who they are.'],
    check: ['Check a payment', 'Compare the screenshot with your own bank or wallet, then confirm or refuse.', 'Confirm only when the money is really in your account.'],
    prices: ['Fees and rules', 'Change the app fee, smallest investment, profit percent and rules.', 'Raise the app fee for new payments.'],
    notice: ['News to customers', 'Write a message your customers can read.', '“Eid bookings are open.”'],
    paylist: ['Payment accounts', 'The accounts customers can pay into.', 'Add your Easypaisa or bank account.'],
    paymethod: ['Payment account', 'Add or change one account.', 'Method name, holder name and number.'],
    reset: ['Reset password', 'Make a temporary password for a customer who forgot.', 'First call their number to be sure it is them.'],
    resetdone: ['Temporary password', 'Give this password to that customer only.', 'Read it to them on a phone call.'],
    buy: ['Add a bought animal', 'Record an animal you bought: tag, price and weight.', 'A lamb bought for 25000 with tag 101.'],
    lamb: ['Animal record', 'Everything about one animal: cost, weight, health and plan.', 'Open it to add a new weight.'],
    sale: ['Sell', 'Record the real sale of this animal. Profit or loss is worked out.', 'Sold for 45000 in cash.'],
    death: ['Animal died', 'Record a death. Its cost counts as a loss.', 'Use only when it really happened.'],
    weight: ['Add weight', 'Save today’s weight to follow growth.', '32.5 kg.'],
    health: ['Add health note', 'Keep vet visits and what you saw.', '“Vaccination done by vet”.'],
    scholar: ['Scholar’s check', 'Record if the animal is fit for Qurbani.', 'Check before offering it for Eid.'],
    capital: ['Money received', 'Record money a partner gave to the business.', 'Partner gives 100000 in cash.'],
    expense: ['Add expense', 'Record money spent, such as transport or medicine.', 'Truck fare 2500.'],
    entry: ['Money entry', 'See one record. A wrong one can be reversed, not erased.', 'Reverse an amount typed wrong.'],
    capital_return: ['Return capital', 'Give a partner back some of the money he put in.', 'Return 50000 after sales.'],
    distribution: ['Pay profit', 'Record profit money you gave to a partner.', 'Pay 20000 after animals are sold.'],
    reinvest: ['Keep as capital', 'The partner leaves his profit in the business.', 'Keep 20000 to buy more lambs.'],
    partner: ['Partner details', 'See or change a partner’s details.', 'Update a new phone number.'],
    addPartner: ['Add partner', 'Add a new partner and set everyone’s share.', 'Three partners: 40, 30 and 30.'],
    shares: ['Change shares and rules', 'Change profit percent, loss rule and reserve.', 'Change from 50/50 to 60/40 for new animals.'],
    eid: ['Eid date', 'Set the expected Eid-ul-Adha date for the countdown.', 'Move it by a day after the moon is seen.'],
    tasks: ['Checklist jobs', 'Add or remove jobs in your checklist.', '“Clean water trough”, every day.'],
    task: ['Job', 'Mark a job done or skipped, or note a problem.', '“Needs attention: gate is broken”.'],
    plan: ['Growth plan', 'Set stages and dates from arrival to sale.', 'A 150-day plan before Eid.'],
    month: ['Month summary', 'See one month of money, animals and work.', 'Share it with your partner.'],
    newFeed: ['New feed', 'Add a kind of feed to your stock list.', '“Wheat straw”, counted in kg.'],
    feedBuy: ['Feed bought', 'Add feed you paid for. Money and stock are both recorded.', '50 kg for 4000.'],
    feedUse: ['Feed used', 'Take feed out of stock when you give it to animals.', '5 kg used today.'],
    feedGrow: ['Own fodder added', 'Add fodder from your own land. No money is recorded.', '10 bundles of green grass.'],
    feedFix: ['Waste or count fix', 'Correct stock for waste or a wrong count.', '3 kg got wet.'],
    feedEdit: ['Edit feed', 'Change the name or warning level.', 'Warn me at 20 kg.'],
    move: ['Stock record', 'One change in feed stock. A wrong one can be reversed.', 'Reverse a double entry.'],
    paper: ['Saved form', 'Read, print, send or sign this form.', 'Save PDF, print, sign by hand, then mark as signed.'],
    signPaper: ['Mark as signed', 'Record that the printed form was signed.', 'Do this after both sides and witnesses sign.'],
    email: ['Email', 'Prepare an email draft. Check it before sending.', 'Send the statement to a partner.'],
    invite: ['Add partner login', 'Make a link so a partner can sign in and see your farm.', 'Choose “View only” and send the link.'],
    invited: ['Invite link', 'Send this link only to the person you invited.', 'It works once and for 7 days.'],
    logins: ['Who can sign in', 'People who can open your farm register.', 'Remove a person who should no longer see it.'],
    'newPaper.partnership': ['Partnership agreement', 'A written form of how partners share money, work and profit.', 'Two friends start a business together.'],
    'newPaper.purchase': ['Purchase form', 'A written record that you bought an animal.', 'Buying a lamb with an advance.'],
    'newPaper.sale': ['Sale form', 'A written record that you sold an animal.', 'Customer books an animal for Eid.'],
    'newPaper.receipt': ['Money receipt', 'Proof that money was received.', 'Partner gives 100000.'],
    'newPaper.exit': ['Partner exit form', 'What is agreed when a partner leaves.', 'How and when his money is returned.'],
  };

  // buttons that do something at once
  const ACTIONS = {
    'do:newVersion': ['Make new version', 'Copies this form so you can correct it. The old one stays.', 'Fix a wrong price and save it again.'],
    'do:day': ['Change day', 'Look at the checklist of another day.', 'Press ‹ to see yesterday.'],
    'do:todayView': ['View', 'Switch between today’s list and the coming days.', '“Plan” shows the next 30 days.'],
    'do:kind': ['Filter', 'Show only one kind of animal.', 'Press Goat to see goats only.'],
    'do:reviews': ['Add reviews', 'Adds weekly and monthly check jobs to your list.', 'A weekly stock count.'],
    'do:drop': ['Remove job', 'Stops this job from today. Old marks are kept.', 'Remove a job you no longer do.'],
    'do:statement': ['Account statement (PDF)', 'A printable list of money, partners and entries.', 'Give it to your partner each month.'],
    'do:csv': ['Money list (CSV)', 'All money records as a sheet for Excel.', 'Open it in Excel to add totals.'],
    'do:backup': ['Full backup', 'Saves a copy of all records to a file. Keep it safe.', 'Do it once a week.'],
    'do:drive': ['Save to Google Drive', 'Saves a copy into your Drive.', 'A backup you can reach from another phone.'],
    'do:share': ['Share', 'Send the PDF with your phone’s share menu.', 'WhatsApp, Gmail or Drive.'],
    'do:pdf': ['Save PDF to print', 'Make a PDF of this form.', 'Print it on paper and sign.'],
    'do:monthPdf': ['Save month as PDF', 'Make a PDF of this month.', 'Print it for your records.'],
    'do:cancelPaper': ['Cancel draft', 'Marks an unsigned form as cancelled. It stays in the list.', 'Use when details were wrong.'],
    'do:leave': ['Mark as left', 'Marks a partner as gone, after shares and money are settled.', 'His history is kept.'],
    'do:unlink': ['Remove', 'This person can no longer open your farm.', 'Remove an old helper.'],
    'do:copylink': ['Copy link', 'Copies the invite link.', 'Paste it in WhatsApp.'],
    'do:signout': ['Sign out', 'Close your account on this phone.', 'Do this on a shared phone.'],
    'acc:signup': ['Sign up', 'New here? Make your account.', 'The admin approves it, then you can use the app.'],
    'acc:login': ['Log in', 'Already have an account? Open it.', 'Use your email and app password.'],
    'acc:tour': ['Tour', 'A short guide with examples.', 'See how to sign up and pay.'],
    'acc:oldsave': ['Save old records', 'Downloads records saved on this phone before logins existed.', 'Keep the file, then restore it after login.'],
    'acc:finish': ['Complete sign-up', 'Finish your sign-up form.', 'Name, mobile and rules.'],
    'acc:refresh': ['Refresh', 'Load the newest information.', 'Press after the admin says you are approved.'],
    'acc:accept': ['Accept', 'Accept the changed rules to continue.', 'Tick the box first.'],
    'acc:signout': ['Sign out', 'Close your account on this phone.', 'Do this on a shared phone.'],
    'acc:pay': ['Pay / add money', 'Send the app fee or more investment.', 'Add 50000 more.'],
    'acc:payout': ['Where to send my money', 'Your account for profit and returns.', 'Easypaisa, your name and number.'],
    'acc:password': ['Change password', 'Set a new app password.', 'Use one you do not use elsewhere.'],
    'acc:choose': ['Click to pay', 'Shows the ways you can send money.', 'Easypaisa, JazzCash or bank.'],
    'acc:receipt': ['Receipt (PDF)', 'Proof of a confirmed payment.', 'Save or print it.'],
    'acc:setnew': ['Save new password', 'Replaces the temporary password with your own.', 'Then use it to log in.'],
    'acc:forgot': ['Forgot password?', 'Ask the admin to reset your password.', 'You need your email and mobile number.'],
    'adm:csv': ['Payments list (CSV)', 'All payments as a sheet for Excel.', 'Match it with your bank statement.'],
    'adm:noreset': ['Ignore request', 'Removes a password request without changing anything.', 'Use if the person did not really ask.'],
    'adm:entry': ['Add record', 'Saves profit or money returned for this investor.', 'Check the amount before pressing.'],
    'adm:undo': ['Reverse', 'Cancels a wrong record. Write the reason first.', 'Amount typed wrong.'],
    'adm:hide': ['Hide news', 'Customers stop seeing this message.', 'Hide old news.'],
    'adm:account:approved': ['Approve', 'Let this person use the app.', 'After you confirm the name and number.'],
    'adm:account:rejected': ['Refuse', 'Say no to this sign-up. Write the reason.', '“Wrong phone number”.'],
    'adm:account:blocked': ['Block', 'Stop this person from using the app. Write the reason.', 'For a fake payment proof.'],
    'adm:payment:confirmed': ['Confirm payment', 'The money really arrived in your account.', 'Check your bank or wallet first.'],
    'adm:payment:rejected': ['Refuse payment', 'The money did not arrive or the proof is wrong. Write the reason.', '“No such transaction ID”.'],
    'adm:payment:reversed': ['Cancel payment', 'Cancel a payment confirmed by mistake. Write the reason.', 'Money was sent back.'],
  };

  const HEADINGS = {
    'Today’s farm checklist': ['Jobs for today. Tap a job to tick it done. Press ⋯ to skip it or add a note.', 'Tick “Give fresh water” after you do it.'],
    Morning: ['Jobs for the morning.', 'Give fresh water.'],
    Afternoon: ['Jobs for the middle of the day.', 'Check shade and water.'],
    Evening: ['Jobs for the evening.', 'Count the animals.'],
    'Account blocked': ['The admin stopped this account.', 'Contact the admin to ask why.'],
    'Sign-up not approved': ['The admin did not accept this sign-up.', 'Contact the admin to ask why.'],
    'No farm register': ['Your partner access to a farm was removed.', 'Ask the farm owner for a new invite link.'],
    Checklist: ['Jobs of the day you picked.', 'See what was missed yesterday.'],
    'All entries': ['Every money record, newest first. Tap one to see it.', 'Tap a wrong one to reverse it.'],
    'Save copies': ['Download your records to keep them safe.', 'A weekly backup.'],
    'Send the account statement': ['Send the statement to a partner.', 'By email or share menu.'],
    Weight: ['Past weights of this animal.', '28 kg last month, 32 kg now.'],
    'Health and vet notes': ['Vet visits and things you noticed.', '“Vaccination, 5 May”.'],
    'Growth plan': ['Stages from arrival to sale, with dates.', 'Early growth, then market preparation.'],
    'Current jobs': ['Jobs now in your checklist.', 'Remove the ones you do not do.'],
    'Stock history': ['Every feed change: bought, used or wasted.', 'Tap one to see or reverse it.'],
    Overdue: ['Jobs whose day passed without a mark.', 'Press Mark to close them.'],
    'Next 30 days': ['Jobs and stage dates coming soon.', 'Plan feed buying early.'],
    'Later this year': ['Dates further ahead.', 'Eid and sale stages.'],
    'Stage start dates': ['The day each growth stage begins.', 'Change a date if the vet advises.'],
    'Terms history': ['Old and new profit terms, with their start dates.', 'Animals keep the terms of their purchase date.'],
    'Profit shares': ['Each partner’s percent. The total must be 100.', '50 + 50.'],
    'New form': ['Make an agreement or receipt from your records.', 'A sale form for an Eid booking.'],
    'Saved forms': ['Forms you made before.', 'Open one to print it.'],
    Welcome: ['New people press Sign up. Old users press Log in.', 'Take the tour first if unsure.'],
    'Finish your sign-up': ['Your login exists but the form is not complete.', 'Press Complete sign-up.'],
    'Waiting for approval': ['The admin must approve you first.', 'Press Check again later.'],
    'The rules have changed': ['Read and accept the new rules to continue.', 'Tick the box, then Accept.'],
    'Choose a new password': ['You used a temporary password. Make your own now.', 'Pick one only you know.'],
    'Your investment': ['Your money in the business and your profit so far.', 'Profit appears only after real sales.'],
    News: ['Messages from the admin.', '“Animals weighed today”.'],
    'Your payments': ['Payments you sent and their status.', '“Confirmed” means the admin received it.'],
    'Profit and money returned': ['Profit given to you and capital returned.', 'Each record can be seen here.'],
    'New sign-ups': ['People waiting for your approval.', 'Tap a name to approve or refuse.'],
    'Forgot password': ['Customers asking for a new password.', 'Call them first, then reset.'],
    'Payments to check': ['Payment proofs waiting for you.', 'Tap one and compare with your bank.'],
    'All customers': ['Everyone who signed up.', 'Tap a name to see or block.'],
    'Decided payments': ['Payments you already confirmed or refused.', 'Tap to see the proof again.'],
    Investment: ['This investor’s capital and profit.', 'Add profit after a real sale.'],
    Sent: ['News you already sent.', 'Press Hide this to remove one.'],
    'My account': ['Your login and account buttons.', 'Change password or sign out.'],
    'Separate partner logins': ['Partners can have their own login on the website.', 'A partner who only views.'],
  };

  const TABS = {
    today: ['Today', 'Your daily jobs and plan.', 'Tick morning feeding.'],
    lambs: ['Animals', 'All animals with tag, cost and weight.', 'Add a bought lamb.'],
    money: ['Money', 'Money received and spent.', 'Add an expense.'],
    feed: ['Feed', 'Feed stock: bought, used and left.', 'See how much straw is left.'],
    partners: ['Partners', 'Partners, shares and profit.', 'Pay profit to a partner.'],
    forms: ['Forms', 'Agreements and receipts.', 'Make a sale form.'],
    more: ['More', 'Backup, Eid date, account and settings.', 'Save a full backup.'],
  };

  // small numbers shown in cards
  const WORDS = {
    'Money in hand': ['Money received minus money spent.', 'Capital 100000 minus spending 30000 leaves 70000.'],
    Animals: ['Animals on the farm now.', 'Sold animals are not counted.'],
    'Days to Eid': ['Days left until the Eid date you set.', 'Change the date in More.'],
    'Confirmed money in': ['All your payments the admin confirmed.', '50000 + 20000 = 70000.'],
    'Capital still invested': ['Your money still in the business.', 'Money in minus money returned.'],
    Capital: ['Money still invested.', '50000'],
    'Profit share earned': ['Your part of profit from real sales.', 'It is not guaranteed.'],
    'Profit paid to you': ['Profit already sent to you.', 'Check it against your wallet.'],
    'Profit waiting': ['Profit earned but not yet sent.', 'The admin pays it to your account.'],
    'Farm app users': ['Approved people using the app.', '12'],
    Investors: ['Approved investors.', '3'],
    'App fees confirmed': ['App fee money you confirmed.', '10 users × 1000 = 10000.'],
    'Investor capital held': ['Investors’ money still in the business.', 'Money in minus money returned.'],
    'Investor profit still to pay': ['Profit earned by investors and not yet sent.', 'Pay it, then add the record.'],
    'Profit so far': ['Profit from animals already sold or dead.', 'Animals still on the farm are not counted.'],
    'Loss so far': ['Loss from animals already sold or dead.', 'A dead animal’s cost counts here.'],
    Cash: ['Money held as cash.', 'Notes kept at home or on the farm.'],
    Bank: ['Money in the bank account.', 'A bank transfer goes here.'],
    Easypaisa: ['Money in the Easypaisa wallet.', 'Buyer paid by Easypaisa.'],
    JazzCash: ['Money in the JazzCash wallet.', 'Buyer paid by JazzCash.'],
    'Money put in': ['Capital this partner has given.', '100000 given at the start.'],
    'Profit taken': ['Profit already paid to this partner.', '20000 paid after a sale.'],
    'Profit kept as capital': ['Profit this partner left in the business.', 'Used to buy more lambs.'],
    'Loss carried': ['This partner’s part of losses.', 'Follows the loss rule you chose.'],
    'Capital returned': ['Capital given back to this partner.', '50000 returned.'],
    'Capital now': ['This partner’s money still in the business.', 'Put in, plus kept profit, minus returns and losses.'],
    'Profit due now': ['Profit earned but not yet paid.', 'Press Pay profit after you pay it.'],
    'Taken too much': ['This partner took more than the profit earned.', 'Settle it in the next sale.'],
    'Cost so far': ['Purchase price plus this animal’s share of expenses.', '25000 price and 4000 feed is 29000.'],
    'Own expenses': ['Money spent only on this animal.', 'Its own vet bill.'],
    'Total cost': ['Purchase price plus all expenses.', 'Compare it with the sale price.'],
    'Agreed share': ['The investor’s percent of realised profit.', '50%'],
    'Send money to': ['The investor’s account for profit and returns.', 'Easypaisa, name and number.'],
    'Transaction ID': ['Number from the payment receipt.', 'Match it in your bank or wallet.'],
    Born: ['The animal’s birth date.', 'It may be a guess.'],
    Price: ['What you paid for this animal.', '25000'],
    'Share of shared costs': ['This animal’s part of costs shared by many.', 'Part of the monthly feed.'],
    'Sold for': ['The real sale price.', '45000'],
    Profit: ['Sale price minus total cost.', '45000 minus 32000 is 13000.'],
    Loss: ['Total cost minus sale price.', 'Sold for 30000 after spending 32000.'],
    'Accepted rules': ['The rules version this person accepted.', 'Changes when you edit the rules.'],
    'Account name': ['The name you should see when sending money.', 'If the name is different, stop and ask the admin.'],
    Number: ['Send money to this number.', 'Use Copy to avoid typing mistakes.'],
    IBAN: ['Use for bank transfer.', 'Starts with PK.'],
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

  /* ---------- adding the marks ---------- */
  function mark(host, data, inButton) {
    if (!data || host.dataset.q) return;
    host.dataset.q = '1';
    const q = document.createElement('span'); // the "?" is drawn by the style sheet, so button and label text stay the same
    q.className = inButton ? 'q corner' : 'q';
    q.setAttribute('role', 'button');
    q.setAttribute('aria-label', 'Help: ' + data[0]);
    q.setAttribute('aria-expanded', 'false');
    if (!inButton) q.tabIndex = 0;
    info.set(q, data);
    host.appendChild(q);
  }
  const clean = (el) => el.textContent.replace(/\s*\(\d+\)\s*$/, '').trim();
  const sheetName = () => state.sheet?.name || '';

  function fieldHelp(el) {
    const id = el.id.startsWith('share_') ? 'share' : /^stage\d$/.test(el.id) ? 'stage' : el.id;
    return FIELDS[sheetName() + '.' + id] || FIELDS[id];
  }
  function buttonHelp(b) {
    const d = b.dataset;
    if (d.tab) return TABS[d.tab];
    if (d.do === 'open') {
      if (d.sheet === 'newPaper' && String(d.id).includes('|')) return ACTIONS['do:newVersion'];
      if (b.classList.contains('list-button') || b.classList.contains('more')) return null; // lists are explained by their heading
      return SHEETS_HELP[d.sheet + '.' + d.id] || SHEETS_HELP[d.sheet];
    }
    if (d.adm) return ACTIONS[`adm:${d.adm}:${d.n}`] || ACTIONS['adm:' + d.adm];
    if (d.acc) return ACTIONS['acc:' + d.acc];
    return ACTIONS['do:' + d.do];
  }

  function decorate() {
    for (const el of document.querySelectorAll('#view input, #view select, #view textarea, #sheet input, #sheet select, #sheet textarea')) {
      const data = fieldHelp(el);
      if (!data) continue;
      const [placeholder, purpose, example] = data;
      if (placeholder && !el.placeholder && el.tagName !== 'SELECT' && !el.readOnly) el.placeholder = placeholder;
      const label = el.closest('label') || el.parentElement.querySelector(`label[for="${el.id}"]`);
      if (label) mark(label, [label.textContent.trim(), purpose, example]);
    }
    for (const b of document.querySelectorAll('#view button, #sheet button, #tabs button')) {
      if (b.dataset.q) continue;
      const data = buttonHelp(b);
      if (!data) continue;
      b.classList.add('has-q');
      mark(b, data, true);
    }
    for (const h of document.querySelectorAll('#view h2, #view h3, #sheet h2, #sheet h3')) {
      if (h.dataset.q || h.closest('.paper')) continue;
      if (h.parentElement === $('sheet').firstElementChild) { // the title of a form
        const name = sheetName();
        mark(h, (name === 'newPaper' && SHEETS_HELP['newPaper.' + String(state.sheet.arg).split('|')[0]]) || SHEETS_HELP[name]);
        continue;
      }
      const text = clean(h), data = HEADINGS[text];
      if (data) mark(h, [text, ...data]);
    }
    for (const el of document.querySelectorAll('.figures small, #view .card .row > .muted, #sheet .card .row > .muted, #view dt, #sheet dt, #view .card .row > b:first-child')) {
      const text = el.textContent.trim(), data = !el.dataset.q && WORDS[text];
      if (data) mark(el, [text, ...data]);
    }
    if (anchor && !anchor.isConnected) hide();
  }

  new MutationObserver(decorate).observe(document.body, { childList: true, subtree: true });
  decorate();
})();
