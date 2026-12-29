# Varo Group: one purchase-to-pay change, ten departments, 24 months

> **Try the live version:** [https://cs42-c.github.io/Varo-Group/](https://cs42-c.github.io/Varo-Group/)  
> Play the 24 months, open any department and switch the eight decisions to see the cost move. Runs in any browser.


An end-to-end process improvement case study set in a fictional global business services (GBS) centre. A routine vendor master update moves about 60 suppliers to invoicing on dispatch, so invoices start arriving before the goods. The problem starts in procure-to-pay and spreads into order-to-cash and record-to-report. The case follows it through detection, containment, root cause, improvement and control, using the DMAIC structure from Lean Six Sigma.

The GBS is drawn as a three-floor building with ten department rooms that light up by status. A timeline plays the 24 months, pausing at eight decision points. Every decision can be switched to an alternative, and a simulation recalculates every room, KPI and cost.

## What the real data shows

**Update, December 2026.** The scenario blames invoices posted before the goods arrive. Going back to the raw log, that did not hold up. [The work in between](https://cs42-c.github.io/Varo-Group/work-in-between.html) shows how the finding changed, with a [management report](https://cs42-c.github.io/Varo-Group/reports/management.html) and an [operational report](https://cs42-c.github.io/Varo-Group/reports/operational.html) built from the same tables.

The purchase-to-pay layer uses the [BPI Challenge 2019](https://doi.org/10.4121/uuid:d06aff4b-79f0-45e6-8ec8-e19730c248f1) event log: real purchase order data from a large multinational in coatings and paints (251,734 items, 1,595,923 events).

| Finding | Value |
|---|---|
| Payment block rate, invoice posted before goods receipt | 96% |
| Payment block rate, invoice posted after goods receipt | 20% |
| Median wait for release once the goods are in, invoice posted before | 0.4 days |
| Median wait for release, invoice posted after | 10.1 days |
| Share of blocks on invoices posted after the goods | 70% |
| Two suppliers with the most exceptions: share of their items affected | 51%, against 30% overall |
| Invoiced items not cleared when the log ends | 28,031, of which 6,737 over 60 days |

The block figures cover 198,395 invoiced items where posting before receipt is allowed, without cancelled invoices. An exception is a released payment block, a price change or a cancelled invoice. Every choice behind these numbers is in [analysis/decision_log.md](analysis/decision_log.md).

## The scenario on the path taken

This is the original scenario, kept as published. Its costs rest on early invoices creating work, which the log does not support.

| Outcome | Value |
|---|---|
| Cost of poor quality above the normal level, 24 months | about €1.15M |
| Spent on containment and fixes | about €745k |
| Peak blocked invoice lines | 4,629 |
| Months until every department is back to normal | 13 |

The eight decisions cover containment (backlog, critical suppliers, customer disputes), the root cause fix, goods receipt discipline, automation, unwinding the temporary measures and the control plan. One of them backfires on purpose: removing every temporary measure at once in month 10 causes a two-month relapse, which the control plan in month 12 closes.

## What is measured and what is assumed

| Measured from the log | Assumed in the model |
|---|---|
| Monthly invoice volume | The vendor change raises early invoices from 8.2% to 25% |
| Block rates before and after goods receipt | AP can release about 4,900 blocks a month |
| Normal block rate of 26.9% derived from the two (the log itself gives 26.4%) | Everything downstream of purchase-to-pay: supplier holds, delivery performance, disputes, DSO, close days, cash forecasting |
| | Costs of each option and of poor quality |

Varo Group is fictional. All assumptions are listed in `model.js`.

## Repository

```
index.html                      the interactive building, timeline and decisions
model.js                        24-month simulation: rooms, KPIs, decisions, events
work-in-between.html            from raw log to finding, in one scroll
reports/                        management and operational reports
analysis/sql/                   raw, clean and report tables, and the checks
analysis/build.py               runs the SQL and writes every number into the pages
analysis/results.json           output of build.py
analysis/decision_log.md        every decision, rejected option and changed number
analysis/make_supplier_file.py  creates the synthetic supplier Excel
sources/                        supplier_owners_SYNTHETIC.xlsx: owners and errors are invented
analysis/measure_bpic2019.py    the original measurements, still used by model.js
analysis/measured.json          output of that script
```

## Run it

Open `index.html` or `work-in-between.html` in a browser. No build step is needed.

To reproduce the figures, download the BPI Challenge 2019 CSV from 4TU.ResearchData into `data/` (about 530 MB, not stored here), then:

```
pip install duckdb openpyxl
python analysis/build.py data/BPI_Challenge_2019.csv
```

The build stops without writing anything if a table does not reconcile with the source.

## Source

van Dongen, B.F. (2019). BPI Challenge 2019. 4TU.ResearchData. https://doi.org/10.4121/uuid:d06aff4b-79f0-45e6-8ec8-e19730c248f1

Scenario, simulation, analysis and visual by Francisco Costa.
