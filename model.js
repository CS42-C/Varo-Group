/* GBS issue cascade: 24-month monthly model.
   Every decision option is a set of parameters; the KPIs for all rooms are
   computed from them, so any combination of choices gives consistent numbers.
   All figures are model assumptions for a fictional GBS (see ASSUMPTIONS). */
(function (root) {
  const MONTHS = 24;

  // Measured from the BPI Challenge 2019 log (2018 invoice receipts):
  //   16,820 invoiced items a month on average; payment blocks on 20.6% of items
  //   invoiced after goods receipt and on 97.0% of items invoiced before it;
  //   8.2% of invoices arrive before goods receipt where GR-based checks are off.
  const MEASURED = { invoiceLines: 16820, blockAfterGR: 0.206, blockBeforeGR: 0.970, earlyShare: 0.082 };
  const ASSUMPTIONS = {
    invoiceLines: MEASURED.invoiceLines,
    baseException: MEASURED.blockAfterGR + MEASURED.earlyShare * (MEASURED.blockBeforeGR - MEASURED.blockAfterGR),
    earlyShareProblem: 0.25,  // assumption: early invoices after the vendor change
    baseCapacity: 4900,       // assumption: blocks AP can release per month
    startBacklog: 900,        // assumption: blocked items at month 0
    reworkCost: 9,            // €per exception handled
    disputeCost: 15,          // €per customer dispute handled
    dsoBase: 52,              // normal DSO in days
    dsoDayCost: 41,           // €k per month carrying cost per extra DSO day
    avgBlockedValue: 1.2      // €k average value of a blocked invoice line
  };

  // Decisions: month, room, question, options. `chosen` is the path taken.
  const DECISIONS = [
    { id: 'd1', m: 2, room: 'AP', title: 'Clear the blocked invoice backlog',
      context: 'Blocked invoices are piling up faster than AP can resolve them, and suppliers are starting to chase payments.',
      chosen: 'b', options: [
        { k: 'a', label: 'Borrow 4 people from Billing', note: 'Fast and free, but Billing runs short-handed while they are away.' },
        { k: 'b', label: 'Overtime, prioritised by supplier criticality', note: 'Moderate gain for about €45k a month; no other team is weakened.' },
        { k: 'c', label: 'Send the backlog to an outsourcing partner', note: 'Biggest capacity, but a month to onboard and about €110k a month.' } ] },
    { id: 'd2', m: 2, room: 'TRE', title: 'Protect supply from critical vendors',
      context: 'Late payments put critical raw-material suppliers at risk of holding deliveries, which would reach customers within weeks.',
      chosen: 'a', options: [
        { k: 'a', label: 'Manual payment runs for critical suppliers', note: 'Treasury pays the top vendors outside the normal run while the backlog lasts.' },
        { k: 'b', label: 'Rely on the backlog clearing in time', note: 'No extra cost, but holds hit production if clearing is slow.' },
        { k: 'c', label: 'Procurement negotiates hold waivers', note: 'One-off effort; it works for some suppliers, not all.' } ] },
    { id: 'd3', m: 3, room: 'CS', title: 'Contain the customer impact',
      context: 'Late and partial deliveries are turning into billing disputes and a jump in service tickets.',
      chosen: 'a', options: [
        { k: 'a', label: 'Dispute fast-track desk and proactive updates', note: 'Cuts disputes by about a third for €25k a month until month 9.' },
        { k: 'b', label: 'Pause dunning for affected customers', note: 'Fewer complaints, but cash comes in later and DSO rises.' },
        { k: 'c', label: 'Business as usual', note: 'No cost now; disputes follow delivery performance in full.' } ] },
    { id: 'd4', m: 5, room: 'PEX', title: 'Fix the root cause',
      context: 'The investigation traced the blocks to about 60 suppliers whose vendor master terms were changed to invoice on dispatch, so invoices now arrive before the goods.',
      chosen: 'b', options: [
        { k: 'a', label: 'Correct invoicing terms across the vendor master', note: 'Thorough: takes 3 months and about €180k.' },
        { k: 'b', label: 'Switch on GR-based invoice verification for these suppliers', note: 'One month and about €60k. In the log, no invoice was posted before its goods receipt where this check was on, but it depends on sites posting receipts on time.' },
        { k: 'c', label: 'Retrain buyers on PO creation', note: 'Cheap but slow; about half of the effect after six months.' } ] },
    { id: 'd5', m: 6, room: 'PRO', title: 'Keep goods receipts on time',
      context: 'Restored checks only work if receiving posts goods receipts promptly; otherwise correct invoices get blocked too.',
      chosen: 'a', options: [
        { k: 'a', label: 'Daily goods-receipt compliance report per site', note: 'About €20k; site leads own a visible KPI.' },
        { k: 'b', label: 'Automatic goods receipt for low-value items', note: 'About €50k; slightly weaker control on small orders.' },
        { k: 'c', label: 'No change', note: 'Late receipts keep blocking valid invoices.' } ] },
    { id: 'd6', m: 8, room: 'AP', title: 'Automate exception handling',
      context: 'With the cause fixed, the question is how to make exception handling cheaper and faster for good.',
      chosen: 'a', options: [
        { k: 'a', label: 'RPA bot to triage and route exceptions', note: 'Live in a month, about €90k; AP resolves 35% more per person.' },
        { k: 'b', label: 'ML-based matching add-on in the ERP', note: 'Live in month 11, about €250k; also prevents a share of exceptions.' },
        { k: 'c', label: 'Stay manual', note: 'No investment; capacity stays where it is.' } ] },
    { id: 'd7', m: 10, room: 'AP', title: 'Unwind the temporary measures',
      context: 'Overtime, manual checks and the fast-track desk were never meant to be permanent.',
      chosen: 'b', backfire: true, options: [
        { k: 'a', label: 'Phase them out over three months', note: 'Slower savings, but nothing is dropped before the new controls are proven.' },
        { k: 'b', label: 'Remove everything at once', note: 'Saves money immediately. On the path taken it backfired: the overtime team had been running undocumented manual pre-checks, and went on leave as soon as overtime ended.' } ] },
    { id: 'd8', m: 12, room: 'PEX', title: 'Put a control plan in place',
      context: 'A relapse showed the process needs a permanent owner and an early warning, not just a fix.',
      chosen: 'a', options: [
        { k: 'a', label: 'Monthly control chart with an owner and reaction plan', note: 'Deviations are caught in weeks, not quarters.' },
        { k: 'b', label: 'Quarterly audit only', note: 'Cheaper to run, but drift is found late.' } ] }
  ];

  const PHASES = [
    { k: 'detect', label: 'Detect', from: 0, to: 2 },
    { k: 'contain', label: 'Contain', from: 2, to: 3 },
    { k: 'diagnose', label: 'Diagnose', from: 3, to: 5 },
    { k: 'improve', label: 'Improve', from: 5, to: 10 },
    { k: 'control', label: 'Control', from: 10, to: 24 }
  ];

  const ROOMS = [
    { id: 'PRO', name: 'Procurement', floor: 0 },
    { id: 'AP', name: 'Accounts payable', floor: 0 },
    { id: 'VMD', name: 'Vendor master data', floor: 0 },
    { id: 'CRD', name: 'Credit management', floor: 1 },
    { id: 'BIL', name: 'Billing', floor: 1 },
    { id: 'COL', name: 'Collections', floor: 1 },
    { id: 'CS', name: 'Customer service', floor: 1 },
    { id: 'GL', name: 'General ledger and close', floor: 2 },
    { id: 'TRE', name: 'Treasury', floor: 2 },
    { id: 'PEX', name: 'Process excellence', floor: 2 }
  ];

  // Headline KPI per room: key, label, unit, normal value, amber and red thresholds, direction
  const KPI = {
    PRO: { k: 'holds', label: 'Suppliers holding deliveries', unit: '', fmt: 0, warn: 1, bad: 4, up: true },
    AP: { k: 'backlog', label: 'Blocked invoice lines', unit: '', fmt: 0, warn: 2500, bad: 4500, up: true },
    VMD: { k: 'vmdErr', label: 'Vendor records with errors', unit: '%', fmt: 1, warn: 3, bad: 6, up: true },
    CRD: { k: 'creditHolds', label: 'Orders on credit hold', unit: '', fmt: 0, warn: 70, bad: 110, up: true },
    BIL: { k: 'billFtr', label: 'Billing first time right', unit: '%', fmt: 1, warn: 95, bad: 92, up: false },
    COL: { k: 'dso', label: 'Days sales outstanding', unit: ' days', fmt: 1, warn: 54, bad: 57, up: true },
    CS: { k: 'tickets', label: 'Service tickets per week', unit: '', fmt: 0, warn: 1050, bad: 1300, up: true },
    GL: { k: 'closeDays', label: 'Month-end close', unit: ' days', fmt: 1, warn: 7, bad: 8.5, up: true },
    TRE: { k: 'fcAcc', label: 'Cash forecast accuracy', unit: '%', fmt: 1, warn: 92, bad: 88, up: false },
    PEX: { k: 'excRate', label: 'Invoices hitting a payment block', unit: '%', fmt: 1, warn: 29, bad: 33, up: true }
  };

  const ramp = (t, start, len) => t < start ? 0 : Math.min(1, (t - start + 1) / len);

  function simulate(choice) {
    const c = Object.assign({}, ...DECISIONS.map(d => ({ [d.id]: d.chosen })), choice || {});
    const A = ASSUMPTIONS;
    const out = [];
    let backlog = A.startBacklog;
    let prevOtif = 96;
    let cumCopq = 0, cumSpend = 0;

    for (let t = 0; t <= MONTHS; t++) {
      // Trigger: vendor master update in month 0, full effect by month 2
      const problem = (A.earlyShareProblem - MEASURED.earlyShare) * (MEASURED.blockBeforeGR - MEASURED.blockAfterGR) * ramp(t, 0, 3);

      // Root-cause fix (d4) and its dependency on goods-receipt discipline (d5)
      let fix = 0, fixCost = 0;
      if (c.d4 === 'a') { fix = 0.8 * ramp(t, 5, 3); fixCost = t >= 5 && t < 8 ? 60 : 0; }
      if (c.d4 === 'b') {
        const eff = c.d5 === 'c' ? 0.55 : c.d5 === 'b' ? 0.9 : 0.85;
        fix = eff * ramp(t, 5, 1); fixCost = t === 5 ? 60 : 0;
      }
      if (c.d4 === 'c') { fix = 0.5 * ramp(t, 5, 6); fixCost = t >= 5 && t < 7 ? 20 : 0; }
      let receiptCost = 0;
      if (t === 6 && c.d5 === 'a') receiptCost = 20;
      if (t === 6 && c.d5 === 'b') receiptCost = 50;

      // Automation (d6)
      let autoPrevent = 0, autoCap = 1, autoCost = 0;
      if (c.d6 === 'a') { autoCap = 1 + 0.35 * ramp(t, 9, 1); autoCost = t === 8 ? 90 : 0; }
      if (c.d6 === 'b') { autoCap = 1 + 0.2 * ramp(t, 11, 1); autoPrevent = 0.4 * ramp(t, 11, 2); autoCost = t === 8 ? 125 : t === 10 ? 125 : 0; }

      // Unwinding (d7): the all-at-once path removes undocumented manual pre-checks
      let relapse = 0;
      if (c.d7 === 'b' && t >= 11) {
        const lastMonth = c.d8 === 'a' ? 12 : 15;
        if (t <= lastMonth) relapse = 0.05;
      }
      // Control plan (d8): quarterly audit lets slow drift creep back in
      const drift = c.d8 === 'b' && t >= 15 ? 0.006 * (t - 14) / 3 : 0;

      const exc = A.baseException + problem * (1 - fix) * (1 - autoPrevent) + relapse + Math.min(drift, 0.02);
      const arriving = A.invoiceLines * exc;

      // Containment capacity (d1), tapered or cut by d7
      const unwind = c.d7 === 'a' ? Math.max(0, 1 - (t - 9) / 3) : 0;
      const active = t < 10 ? 1 : unwind;
      let extra = 0, contCost = 0, taskForce = 0;
      if (c.d1 === 'a' && t >= 2) { extra = 1800 * active; taskForce = active; }
      if (c.d1 === 'b' && t >= 2) { extra = 1000 * active; contCost = 45 * active; }
      if (c.d1 === 'c' && t >= 3) { extra = 2500 * active; contCost = (t >= 3 ? 110 : 0) * active; }
      if (c.d1 === 'c' && t === 2) contCost = 30;
      // removing everything at once also sends the tired overtime team on leave
      const fatigue = c.d7 === 'b' && t >= 11 && t <= (c.d8 === 'a' ? 12 : 15) ? 0.8 : 1;
      const capacity = A.baseCapacity * autoCap * fatigue + extra;

      backlog = Math.max(0, backlog + arriving - capacity);
      const latePay = Math.min(60, 3 + backlog / 180);

      // Supply holds (d2)
      let holdFactor = 1, supplyCost = 0;
      if (c.d2 === 'a') { holdFactor = 0.35; supplyCost = t >= 2 && backlog > 2500 ? 8 : 0; }
      if (c.d2 === 'c') { holdFactor = 0.6; supplyCost = t === 2 ? 15 : 0; }
      const holds = Math.max(0, Math.round(((latePay - 8) / 3) * (t >= 2 ? holdFactor : 1)));

      // Order-to-cash ripple, one month lag from supply to customers
      const otif = Math.max(70, 96 - 1.6 * holds);
      const gap = 96 - prevOtif;
      prevOtif = otif;
      let disputes = 600 + 120 * gap;
      let custCost = 0, dsoExtra = 0;
      if (c.d3 === 'a' && t >= 3 && t <= 9) { disputes *= 0.65; custCost = 25; }
      if (c.d3 === 'b' && t >= 3 && t <= 8) { disputes *= 0.8; dsoExtra = 4; }
      const billFtr = 97 - 0.6 * gap - (taskForce ? 6 * taskForce : 0);
      const dso = A.dsoBase + 0.45 * gap + (100 - billFtr - 3) * 0.6 + dsoExtra;
      const tickets = 900 + 25 * gap + disputes / 4.3 - 140;
      const creditHolds = Math.max(30, 40 + 12 * (dso - A.dsoBase));

      // Vendor master data quality
      let vmdErr = 1.5 + 7.5 * ramp(t, 0, 1);
      if (c.d4 === 'a') vmdErr -= 7.7 * ramp(t, 5, 3);
      if (c.d4 === 'c') vmdErr -= 3 * ramp(t, 5, 6);
      if (c.d4 === 'b') vmdErr -= 7.5 * ramp(t, 7, 8);

      // Record-to-report
      const grir = 2 + backlog * A.avgBlockedValue / 1000;
      const closeDays = 6 + backlog / 3000;
      const fcAcc = Math.max(70, 95 - backlog / 600);
      const lostDisc = 12 + backlog * 0.006;

      // Cost of poor quality per month, €k
      const copq = (arriving - A.invoiceLines * A.baseException) * A.reworkCost / 1000 + (lostDisc - 12) + disputes * A.disputeCost / 1000 - 9
        + Math.max(0, dso - A.dsoBase) * A.dsoDayCost + holds * 18;
      const spend = fixCost + receiptCost + autoCost + contCost + supplyCost + custCost;
      cumCopq += Math.max(0, copq);
      cumSpend += spend;

      out.push({
        t, excRate: exc * 100, arriving, capacity, backlog, latePay, holds, otif,
        disputes, billFtr, dso, tickets, creditHolds, vmdErr, grir, closeDays, fcAcc,
        lostDisc, copq: Math.max(0, copq), spend, cumCopq, cumSpend
      });
    }
    return out;
  }

  function status(room, row) {
    const s = KPI[room];
    const v = row[s.k];
    if (s.up) return v >= s.bad ? 'bad' : v >= s.warn ? 'warn' : 'ok';
    return v <= s.bad ? 'bad' : v <= s.warn ? 'warn' : 'ok';
  }

  // Events narrated on the chosen path; month -> text
  const EVENTS = [
    [0, 'A vendor master update moves about 60 suppliers to invoicing on dispatch. Invoices start arriving before the goods, and nobody notices.'],
    [1, 'More invoices land on payment block. With a quarter of invoices blocked even in a normal month, it looks like noise.'],
    [2, 'Customer service tickets climb as suppliers chase payments and two critical vendors slow deliveries. Process excellence opens an investigation.'],
    [3, 'Containment is running on three floors: overtime in AP, manual payment runs in treasury and a dispute desk in customer service.'],
    [4, 'Process mining on the purchase-to-pay log shows invoices before goods receipt are blocked 97% of the time, against 21% otherwise, and traces them to the changed suppliers.'],
    [5, 'Root cause fix deployed: GR-based invoice verification switched on for the affected suppliers.'],
    [6, 'Sites start posting goods receipts against a daily compliance report.'],
    [8, 'An RPA bot is approved to triage and route the remaining exceptions.'],
    [10, 'All temporary measures are removed in one go.'],
    [11, 'Blocks spike again: the overtime team had been running undocumented manual pre-checks, and half of them are now on leave.'],
    [12, 'A control chart with an owner and a reaction plan goes live. The relapse is closed within weeks.'],
    [13, 'A background cleanse of the vendor master, started after the fix, brings data errors back to normal.'],
    [18, 'The backlog is gone and every room is back to normal. The structural 27% block rate remains the next improvement project.'],
    [24, 'Two years on, the control plan is still catching drift early.']
  ];

  root.GBS = { MEASURED, MONTHS, ASSUMPTIONS, DECISIONS, PHASES, ROOMS, KPI, EVENTS, simulate, status };
  if (typeof module !== 'undefined') module.exports = root.GBS;
})(typeof window !== 'undefined' ? window : globalThis);
