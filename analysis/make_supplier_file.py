"""Create sources/supplier_owners_SYNTHETIC.xlsx: an invented, hand-maintained style file.

The supplier IDs and names come from the BPI log. Everything else (owners, dates,
errors) is invented so the pipeline has a manual source to clean.

Usage: python analysis/make_supplier_file.py data/BPI_Challenge_2019.csv
"""
import csv
import random
import sys
from pathlib import Path

from openpyxl import Workbook

OWNERS = ["Marta Lopes", "Jonas Weber", "Ines Duarte", "Pavel Novak", "Clara Ruiz", "Tom Baker"]
OUT = Path(__file__).resolve().parents[1] / "sources" / "supplier_owners_SYNTHETIC.xlsx"


def main(log):
    rnd = random.Random(2019)
    with open(log, encoding="cp1252", newline="") as f:
        rows = sorted({(r["case Vendor"], r["case Name"]) for r in csv.DictReader(f)})
    # one owner per supplier name, so IDs under one name share an owner
    owner = {n: rnd.choice(OWNERS) for n in sorted({r[1] for r in rows})}
    out = [[i, n, owner[n], f"2018-{rnd.randint(1, 12):02d}-{rnd.randint(1, 28):02d}"] for i, n in rows]
    idx = list(range(len(out)))
    rnd.shuffle(idx)
    pick = lambda k: [idx.pop() for _ in range(k)]
    planted = {}
    ids = pick(60); planted["Supplier ID typed with different case or spaces"] = len(ids)
    for i in ids:
        out[i][0] = rnd.choice([out[i][0].upper(), out[i][0] + " ", out[i][0].replace("_", " ")])
    own = pick(80); planted["Owner name typed with different case or spaces"] = len(own)
    for i in own:
        out[i][2] = rnd.choice([out[i][2].lower(), out[i][2] + "  ", out[i][2].upper()])
    blank = pick(25); planted["Owner left blank"] = len(blank)
    for i in blank:
        out[i][2] = None
    dup = pick(30); planted["Supplier listed twice, older row with a different owner"] = len(dup)
    extra = [[out[i][0], out[i][1], rnd.choice([o for o in OWNERS if o != out[i][2]]), "2017-06-30"] for i in dup]
    gone = set(pick(15)); planted["Supplier missing from the file"] = len(gone)
    out = [r for i, r in enumerate(out) if i not in gone] + extra
    rnd.shuffle(out)
    wb = Workbook()
    ws = wb.active
    ws.title = "Owners"
    ws.append(["Supplier ID", "Supplier name", "Owner", "Last updated"])
    for r in out:
        ws.append(r)
    for c, w in zip("ABCD", (20, 18, 20, 14)):
        ws.column_dimensions[c].width = w
    note = wb.create_sheet("READ ME")
    note.append(["SYNTHETIC FILE. The owners, dates and errors below are invented for this case study."])
    note.append(["Supplier IDs and names are the anonymised ones in the BPI Challenge 2019 log."])
    note.append([])
    note.append(["Error planted on purpose", "Rows"])
    for k, v in planted.items():
        note.append([k, v])
    note.column_dimensions["A"].width = 60
    wb.save(OUT)
    print(OUT.name, len(out), "rows", planted)


if __name__ == "__main__":
    main(sys.argv[1])
