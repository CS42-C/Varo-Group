"""Measure the purchase-to-pay figures used by the Varo Group case study.

Input: the BPI Challenge 2019 event log as CSV (BPI_Challenge_2019.csv), from
van Dongen, B.F. (2019), 4TU.ResearchData,
doi 10.4121/uuid:d06aff4b-79f0-45e6-8ec8-e19730c248f1

Usage:
    python analysis/measure_bpic2019.py data/BPI_Challenge_2019.csv

Writes analysis/measured.json and prints a summary. Every "measured" figure in
model.js and on the page comes from this script.
"""
import json
import sys
from pathlib import Path

import pandas as pd

COLS = {
    "case concept:name": "case",
    "case Item Category": "cat",
    "case Vendor": "vendor",
    "event concept:name": "act",
    "event time:timestamp": "ts",
}
NO_GR_CHECK = "3-way match, invoice before GR"   # GR-based invoice verification off
GR_CHECK = "3-way match, invoice after GR"       # GR-based invoice verification on


def load(path):
    df = pd.read_csv(path, usecols=list(COLS), encoding="latin-1").rename(columns=COLS)
    df["ts"] = pd.to_datetime(df["ts"], format="%d-%m-%Y %H:%M:%S.%f", errors="coerce")
    return df


def main(path):
    df = load(path)
    cases = df.groupby("case").agg(cat=("cat", "first"), vendor=("vendor", "first"))
    first = df.pivot_table(index="case", columns="act", values="ts", aggfunc="min")
    items_with = lambda act: set(df.loc[df.act == act, "case"])

    invoiced = first.index[first["Record Invoice Receipt"].notna()]
    blocked = items_with("Remove Payment Block")
    exceptions = blocked | items_with("Change Price") | items_with("Cancel Invoice Receipt")

    t = cases.loc[invoiced].copy()
    t["blocked"] = t.index.isin(list(blocked))
    t["exception"] = t.index.isin(list(exceptions))
    t["early"] = first.loc[invoiced, "Record Invoice Receipt"] < first.loc[invoiced, "Record Goods Receipt"]
    clear_days = (first["Clear Invoice"] - first["Record Invoice Receipt"]).dt.days.reindex(invoiced)

    no_check = t[t.cat == NO_GR_CHECK]
    with_check = t[t.cat == GR_CHECK]

    month = first.loc[invoiced, "Record Invoice Receipt"].dt.to_period("M")
    per_month = month[(month >= "2018-01") & (month <= "2018-12")].value_counts()

    exc_by_vendor = t[t.exception].vendor.value_counts()

    m = {
        "purchase_documents": int(df["case"].str.split("_").str[0].nunique()),
        "items": int(len(cases)),
        "events": int(len(df)),
        "items_by_category": {k: int(v) for k, v in cases.cat.value_counts().items()},
        "invoiced_items": int(len(invoiced)),
        "invoiced_items_per_month_2018": int(round(per_month.mean())),
        "share_blocked_all_invoiced": round(t.blocked.mean(), 4),
        "share_exception_all_invoiced": round(t.exception.mean(), 4),
        "early_invoice_share_without_gr_check": round(no_check.early.mean(), 4),
        "early_invoices_with_gr_check": int(with_check.early.sum()),
        "block_rate_invoice_before_gr": round(no_check[no_check.early].blocked.mean(), 4),
        "block_rate_invoice_after_gr": round(no_check[~no_check.early].blocked.mean(), 4),
        "median_days_invoice_to_clear_blocked": float(clear_days[t.blocked].median()),
        "median_days_invoice_to_clear_not_blocked": float(clear_days[~t.blocked].median()),
        "top10_vendor_share_of_exception_items": round(exc_by_vendor.head(10).sum() / exc_by_vendor.sum(), 4),
    }
    out = Path(__file__).with_name("measured.json")
    out.write_text(json.dumps(m, indent=2))
    for k, v in m.items():
        print(f"{k}: {v}")


if __name__ == "__main__":
    main(sys.argv[1])
