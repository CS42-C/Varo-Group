# Varo: decision log

Source: BPI_Challenge_2019.csv, 527,457,189 bytes, 1,595,923 rows,
SHA-256 7d592fb425690d13011d1b874fe2af63f61a66acfc368ecf87b4ed266e6cdb00

"No-check items" are items in "3-way match, invoice before GR". 199,564 of them have an invoice.

## Scope decisions (Francisco, 29 Dec 2026)

| Decision | Rejected option |
|---|---|
| Build the ERP to report journey inside Varo | A separate project now. It comes later, with several sources |
| Publish the page first, correct the README, add a note to the building | Rebuild the scenario and its costs this week |

## Decision 1: invoiced item with no goods receipt

- **First choice (Francisco):** early, because a receipt must still be added before the item is complete
- **Challenge:** 144 of the 322 had every invoice cancelled, so no receipt is pending
- **Final choice (Francisco):** the 144 become a separate class, "cancelled". The 178 with a live invoice are early
- **Reason:** if the invoice is cancelled, no receipt is expected
- **Rejected:** "after" (published script), early for all 322, third group for all 322
- **Also excluded:** 687 2-way match items, which have no goods receipt step

| Figure | Published | 144 cancelled items out | All 1,169 fully cancelled items out (open) |
|---|---|---|---|
| Early share | 8.2% | 8.3% | 8.2% |
| Block rate, early | 97.0% | 96.4% | 96.4% |
| Block rate, after | 20.6% | 20.5% | 20.3% |
| Cost of poor quality | EUR 1.15M | EUR 1,146k | EUR 1,064k |

Open: 1,025 more items had every invoice cancelled but do have a receipt.
948 have a receipt that still stands, 59 had every receipt cancelled, 18 had some cancelled.
Supplier debit memos: 450 of the 948, 49 of the 59. None was posted again after the last cancellation. The log gives no reason.
**Settled (Francisco):** timing (early, after, no receipt) and status (live, cancelled) are two separate fields. All 1,214 fully cancelled items leave the block figures.

## Decision 2: does posting before receipt matter? (finding changed)

- **Francisco's question:** the goods were ordered and delivered, so why does the posting date matter?
- **Test:** no-check items, the 144 cancelled ones excluded

| Blocked items | Items | Median wait from the later of posting and receipt to block removal |
|---|---|---|
| Posted before receipt | 15,935 | 0.4 days |
| Posted after receipt | 37,529 | 10.2 days |

- 12,913 of the 15,871 early blocked items with a receipt (81%) were released within a day after the receipt
- 8,754 of the 15,935 early blocked items were released only by batch accounts
- Same supplier, early vs not early: supplier document date to clearing is not longer for early items (108 suppliers with 20 or more items in each group)
- **Result:** the 97% block rate is real, but it does not show a delay. 70% of blocks are on invoices posted after the goods arrived
- **Limit:** the log does not record why those were blocked
- **Story chosen (Francisco):** the page tells how the 97% stopped being the problem
- **Consequence:** the Varo model charges handling time and backlog for early blocks. The log does not support that

## Decision 3: "released by hand"

- **Choice (Francisco):** point out the bulk releases
- **Rejected:** "released by hand"
- **Facts for the page:** 55,800 invoiced items released; 15,224 by batch accounts only; 87% of named-user releases were in groups of 20 or more in the same minute

## Decision 4: normal month (open)

| Basis | Invoiced items | Cost with capacity at 4,900 | Cost with capacity scaled |
|---|---|---|---|
| 12-month average (published) | 16,820 | EUR 1.15M | EUR 1.15M |
| Median month | 17,446 | EUR 1.73M | EUR 1.32M |
| March to December average | 18,210 | EUR 2.59M | EUR 1.41M |
| Average of top 5 months | 19,827 | EUR 7.51M | EUR 1.59M |

Francisco proposed an average, or the average of the top 5 months, then asked for help.
Recommended by Claude, not yet accepted: March to December for both volume (18,210) and releases (4,904).
Items released per month: 4,415 over 12 months, 4,904 for March to December. The model assumes 4,900.
On hold: the cost figure depends on Decision 2.

## Decision 5: top ten suppliers

- **Choice (Francisco):** replace the 37% with the two suppliers at about 50%
- **Rejected:** "ten suppliers account for 37% of exceptions"; the same ten have 30% of invoiced items
- **Facts for the page:** vendorID_0136 and vendorID_0104 have exceptions on 50% and 51% of invoiced items, against 30% overall. They are 11% of items and 18% of exceptions

## Decision 6: uncleared invoices

- **Choice (Francisco):** time KPIs use cleared invoices only; open invoices are tracked separately so the team can act on them
- **Rejected:** counting open invoices inside the median (58 vs 45 days)
- **Result:** 51 vs 37 days stays, labelled "cleared invoices only"
- **Open list at 17 Jan 2019:** 28,031 items with a live invoice (55 more are fully cancelled): 13,747 up to 30 days old, 7,547 at 31 to 60, 6,737 over 60 (calendar days)

## Decision 7: impossible supplier document dates

- **Choice (Francisco):** correct the year from the posting date, as an exception only; dates that cross the new year are genuine; ask the supplier when it repeats
- **Rule as tested:** applies when the document is dated more than 365 days before posting; a corrected date must land 0 to 60 days before posting; the original is kept beside it
- **Result:** 121 events qualify, 103 are corrected, 18 cannot be and would be left blank (proposed). 190 of the 216 events dated 2017 are kept as genuine
- **Not covered:** 852 documents dated after the last posting. A year change fixes 4. They may be later invoices not posted yet
- **Effect:** the 61.5% does not move

## Decision 8: identical rows

- **Choice (Francisco):** keep, treated as real events
- **Reason given:** the number is too big to be an error. Challenged: size is not evidence
- **Evidence for keeping:** 120,846 of 132,748 are service entries, and no item has every row repeated, which a reload would cause. Not proof
- **Effect:** none on published rates, which use first dates

## Decision 9: supplier names with several IDs

- **Choice (Francisco):** keep every original ID and add one internal group ID above them
- **Rejected:** merging IDs; the log cannot show whose error it is, or whether it is one
- **Scope:** 50 names, 126 IDs, 22,002 items


## Published figures

| Figure | Result |
|---|---|
| 76,349 documents, 251,734 items, 1,595,923 events | Holds |
| 42 activities, 627 users | Holds; 20 of the 627 are batch accounts. Not computed by the script |
| 221,010 items (88%) without the check | Number holds; the stated base (211,379 invoiced items) is wrong, it is all 251,734 items |
| 0 invoices posted before receipt with the check on | Holds, as a system rule. Smallest gap is 2 minutes |
| 8.2% of invoices "arrive" before goods | Holds for posting only. By supplier document date it is 61.5% (121,973 of 198,214) |
| 97.0% and 20.6% block rates | Hold under the published rule; see Decision 1 |
| 26.4% "released by hand" | 26.4% holds. "By hand" fails: 15,224 of 55,800 items were released only by batch accounts |
| 51 vs 37 days | Holds for cleared invoices only; 28,086 invoiced items never clear in the log |
| Ten suppliers, 37% of exceptions | Holds; the same ten have 30% of invoiced items |
| 16,820 invoiced items a month | Holds as an average; January is 6,218, March to December average 18,210 |
| Normal level 26.9% | Fails. 26.4% for all invoiced items, 26.8% for no-check items |
| EUR 1.16M | Rounded wrongly in the README. The model gives EUR 1,154.7k, so EUR 1.15M, as the building shows |
| EUR 745k, peak 4,629, 13 months | Reproduce from model.js with the published inputs |

## Decision 10: file encoding (found while building)

242 rows contain a Windows dash (byte 0x96) that the original script read as an invisible control character.
The build reads the file as Windows-1252. No figure changes.

## Changed numbers

| Figure | Before | Now | Why |
|---|---|---|---|
| Block rate, posted before receipt | 97.0% | 96.3% | Decision 1 |
| Block rate, posted after receipt | 20.6% | 20.3% | Decision 1 |
| Items behind the block figures | 199,564 | 198,395 | 1,169 cancelled items out |
| Median wait, posted before receipt | not measured | 0.4 days | Decision 2 |
| Median wait, posted after receipt | not measured | 10.1 days | Decision 2 |
| "Released by hand" | 26.4% | wording removed | Decision 3 |
| Supplier concentration | ten suppliers, 37% | two suppliers, 51% against 30% | Decision 5 |
| 88% without the check | of 211,379 items | of 251,734 items | Wrong base |
| Scenario cost | EUR 1.16M | EUR 1.15M, marked as unsupported | Rounding fixed; rebuild postponed |
| Building's built-in headline | EUR 2.4M | EUR 1.15M | Matched to the model |

Decision 4 (normal month) stays open. It only affects the scenario cost.
