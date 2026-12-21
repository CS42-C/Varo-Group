# Varo Group: one purchase-to-pay change, ten departments, 24 months

> **Try the live version:** [https://cs42-c.github.io/Varo-Group/](https://cs42-c.github.io/Varo-Group/)  
> Play the 24 months, open any department and switch the eight decisions to see the cost move. Runs in any browser.


An end-to-end process improvement case study set in a fictional global business services (GBS) centre. A routine vendor master update moves about 60 suppliers to invoicing on dispatch, so invoices start arriving before the goods. The problem starts in procure-to-pay and spreads into order-to-cash and record-to-report. The case follows it through detection, containment, root cause, improvement and control, using the DMAIC structure from Lean Six Sigma.

The GBS is drawn as a three-floor building with ten department rooms that light up by status. A timeline plays the 24 months, pausing at eight decision points. Every decision can be switched to an alternative, and a simulation recalculates every room, KPI and cost.

## What the real data shows

The purchase-to-pay layer is grounded in the [BPI Challenge 2019](https://doi.org/10.4121/uuid:d06aff4b-79f0-45e6-8ec8-e19730c248f1) event log: real purchase order data from a large multinational in coatings and paints (76,349 purchase documents, 251,734 items, 1,595,923 events). Measured with `analysis/measure_bpic2019.py` on 211,379 invoiced items:

| Finding | Value |
|---|---|
| Items running without GR-based invoice verification | 221,010 (88%) |
| Invoices posted before goods receipt where that check is on | 0 |
| Invoices arriving before goods receipt where it is off | 8.2% |
| Payment block rate, invoice before goods receipt | 97.0% |
| Payment block rate, invoice after goods receipt | 20.6% |
| Invoiced items that needed a payment block released by hand | 26.4% |
| Median days from invoice to payment, blocked vs not blocked | 51 vs 37 |
| Share of exception items from the ten largest suppliers | 37% |
| Invoiced items per month, 2018 average | 16,820 |

Exceptions here mean a released payment block, a price change or a cancelled invoice.

## The scenario on the path taken

| Outcome | Value |
|---|---|
| Cost of poor quality above the normal level, 24 months | about €1.16M |
| Spent on containment and fixes | about €745k |
| Peak blocked invoice lines | 4,629 |
| Months until every department is back to normal | 13 |

The eight decisions cover containment (backlog, critical suppliers, customer disputes), the root cause fix, goods receipt discipline, automation, unwinding the temporary measures and the control plan. One of them backfires on purpose: removing every temporary measure at once in month 10 causes a two-month relapse, which the control plan in month 12 closes.

## What is measured and what is assumed

| Measured from the log | Assumed in the model |
|---|---|
| Monthly invoice volume | The vendor change raises early invoices from 8.2% to 25% |
| Block rates before and after goods receipt | AP can release about 4,900 blocks a month |
| Normal block rate of 26.9% derived from the two | Everything downstream of purchase-to-pay: supplier holds, delivery performance, disputes, DSO, close days, cash forecasting |
| | Costs of each option and of poor quality |

Varo Group is fictional. All assumptions are listed in `model.js`.

## Repository

```
index.html                      the interactive building, timeline and decisions
model.js                        24-month simulation: rooms, KPIs, decisions, events
analysis/measure_bpic2019.py    measures every "measured" figure from the log
analysis/measured.json          output of that script
```

## Run it

Open `index.html` in a browser. It needs no build step; `model.js` sits next to it.

To reproduce the measured figures, download the BPI Challenge 2019 CSV from 4TU.ResearchData into `data/` (it is about 530 MB and is not stored in this repository), then:

```
pip install pandas
python analysis/measure_bpic2019.py data/BPI_Challenge_2019.csv
```

## Source

van Dongen, B.F. (2019). BPI Challenge 2019. 4TU.ResearchData. https://doi.org/10.4121/uuid:d06aff4b-79f0-45e6-8ec8-e19730c248f1

Scenario, simulation, analysis and visual by Francisco Costa.
