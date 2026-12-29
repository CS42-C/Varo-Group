"""Build every number on the page and in the two reports.

    python analysis/build.py data/BPI_Challenge_2019.csv

raw -> clean -> report tables in DuckDB, then the checks, then the pages.
If a check fails, nothing is written.
"""
import json
import re
import shutil
import sys
import tempfile
from pathlib import Path

import duckdb
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]
SQL = ROOT / "analysis" / "sql"
PAGES = ["work-in-between.html", "reports/management.html", "reports/operational.html"]


def as_utf8(log, folder):
    """The log is Windows-1252 (242 rows hold its long dash, byte 0x96). DuckDB reads UTF-8."""
    out = Path(folder) / "log_utf8.csv"
    with open(log, encoding="cp1252", newline="") as src, open(out, "w", encoding="utf-8", newline="") as dst:
        shutil.copyfileobj(src, dst, 1 << 20)
    return out


def load(log):
    con = duckdb.connect()
    with tempfile.TemporaryDirectory() as tmp:
        con.execute("set variable log_path = ?", [str(as_utf8(log, tmp))])
        con.execute((SQL / "01_raw.sql").read_text())
    rows = load_workbook(ROOT / "sources" / "supplier_owners_SYNTHETIC.xlsx", read_only=True)["Owners"].values
    head = next(rows)
    con.execute("create table raw.supplier_owners (" + ", ".join(f'"{h}" varchar' for h in head) + ")")
    con.executemany("insert into raw.supplier_owners values (?, ?, ?, ?)", [list(r) for r in rows])
    for f in ("02_clean.sql", "03_report.sql"):
        con.execute((SQL / f).read_text())
    return con


def run_checks(con):
    checks = con.execute((SQL / "04_checks.sql").read_text()).fetchall()
    bad = [c for c in checks if c[1] != c[2]]
    for name, want, got in checks:
        print("ok  " if want == got else "FAIL", name, want, got)
    if bad:
        sys.exit("Checks failed. Nothing was written.")
    return [{"check": n, "expected": int(w), "actual": int(g)} for n, w, g in checks]


def measure(con):
    one = lambda q: con.execute(q).fetchone()
    val = lambda q: one(q)[0]
    m = {}
    for row in con.execute("select * from report.block_wait").fetchall():
        p = "early" if row[0] else "after"
        for k, v in zip(("items", "blocked", "rate", "blocked_with_receipt", "wait", "from_posting", "within_day", "automatic"), row[1:]):
            m[f"{p}_{k}"] = v
    m["early_share"] = m["early_items"] / (m["early_items"] + m["after_items"])
    m["after_share_of_blocks"] = m["after_blocked"] / (m["early_blocked"] + m["after_blocked"])
    m["events"] = val("select count(*) from raw.events")
    m["encoding_rows"] = val("""select count(*) from raw.events where "case Sub spend area text" like '%\u2013%'""")
    m["cancelled_no_receipt"] = val("""select count(*) from clean.items where status = 'cancelled' and timing = 'no receipt'
        and match_type = '3-way match, invoice before GR'""")
    m["items"] = val("select count(*) from clean.items")
    m["invoiced"] = val("select count(*) from clean.items where posted_at is not null")
    m["cancelled"] = val("select count(*) from clean.items where status = 'cancelled'")
    m["live"] = m["invoiced"] - m["cancelled"]
    m["scope"] = val("select count(*) from report.scope")
    m["other_match"] = m["live"] - m["scope"]
    m["scope_no_receipt"] = val("select count(*) from report.scope where timing = 'no receipt'")
    m["released"] = val("select count(*) from clean.items where posted_at is not null and released_at is not null")
    m["released_auto"] = val("select count(*) from clean.items where posted_at is not null and released_automatically")
    m["bulk_share"] = val("""with r as (select user_id, event_at from clean.events join clean.items using (item_id)
        where activity = 'Remove Payment Block' and user_type = 'named' and posted_at is not null),
        g as (select count(*) n from r group by user_id, event_at) select sum(n) filter (n >= 20) / sum(n) from g""")
    m["bulk_max"] = val("""select max(n) from (select count(*) n from clean.events join clean.items using (item_id)
        where activity = 'Remove Payment Block' and user_type = 'named' and posted_at is not null group by user_id, event_at)""")
    m["dates_impossible"], m["dates_fixed"] = one("select count(*), count(document_date) from clean.document_dates where impossible")
    m["dates_blank"] = m["dates_impossible"] - m["dates_fixed"]
    m["issued_first_share"] = val("""with d as (select item_id, min(document_date) dd from clean.document_dates group by 1)
        select avg((dd < received_at::date)::int) from report.scope join d using (item_id) where dd is not null and received_at is not null""")
    m["check_on_rate"] = val("""select avg((released_at is not null)::int) from clean.items
        where match_type = '3-way match, invoice after GR' and status = 'live'""")
    m["names_multi"], m["ids_multi"] = one("""select count(*), sum(n) from
        (select count(*) n from clean.suppliers group by group_id having count(*) > 1)""")
    m["supplier_ids"] = val("select count(*) from clean.suppliers")
    m["owner_rows"] = val("select count(*) from raw.supplier_owners")
    m["no_owner"] = val("select count(*) from clean.suppliers where owner = 'No owner'")
    m["two_suppliers_rate"] = val("""select avg((exceptions > 0)::int) from clean.items
        where posted_at is not null and supplier_id in ('vendorID_0136', 'vendorID_0104')""")
    m["all_suppliers_rate"] = val("select avg((exceptions > 0)::int) from clean.items where posted_at is not null")
    m["ten_exception_share"], m["ten_item_share"] = one("""with v as (select supplier_id, count(*) n, count(*) filter (exceptions > 0) e
        from clean.items where posted_at is not null group by 1), t as (select * from v order by e desc limit 10)
        select (select sum(e) from t) / (select sum(e) from v), (select sum(n) from t) / (select sum(n) from v)""")
    m["clear_blocked"], m["clear_free"] = one("""select median(d) filter (b), median(d) filter (not b) from
        (select floor(date_diff('second', posted_at, cleared_at) / 86400.0) d, released_at is not null b
         from clean.items where status = 'live' and cleared_at is not null)""")
    m["open"], m["open_30"], m["open_60"], m["open_old"] = one("""select count(*), count(*) filter (age_days <= 30),
        count(*) filter (age_days between 31 and 60), count(*) filter (age_days > 60) from report.open_invoices""")
    m["open_cancelled"] = val("select count(*) from clean.items where status = 'cancelled' and cleared_at is null")
    return {k: (float(v) if not isinstance(v, int) else v) for k, v in m.items()}


def show(key, v):
    if key.endswith(("_rate", "_share", "within_day", "automatic", "share_of_blocks")):
        return f"{v * 100:.0f}%" if key != "early_share" else f"{v * 100:.1f}%"
    if key.endswith(("wait", "from_posting")):
        return f"{v:.1f}"
    return f"{v:,.0f}"


def fill(html, m, svg):
    """Write each SQL number into its <... data-k="name"> element."""
    def number(match):
        if match[2] not in m:
            sys.exit(f"No SQL figure called {match[2]}")
        return match[1] + show(match[2], m[match[2]]) + match[4]
    html = re.sub(r'(<\w+[^>]*\bdata-k="(\w+)"[^>]*>)([^<]*)(</)', number, html)
    return re.sub(r"(<!--curve-->).*?(<!--/curve-->)", lambda x: x[1] + svg + x[2], html, flags=re.S)


def curve(con):
    """Share of blocks released by day, drawn as inline SVG."""
    data = {e: [r[0] for r in con.execute("select released from report.release_curve where is_early = ? order by day", [e]).fetchall()]
            for e in (True, False)}
    X = lambda d: 66 + d * (674 / 60)
    Y = lambda p: 300 - p * 270
    s = ['<svg id="curve" viewBox="0 0 760 340" role="img" aria-labelledby="ct"><title id="ct">Share of blocks released by day, '
         'for invoices posted before and after the goods arrived</title>']
    for p in (0, .25, .5, .75, 1):
        s.append(f'<line x1="66" x2="740" y1="{Y(p):.1f}" y2="{Y(p):.1f}" class="grid"/><text x="58" y="{Y(p) + 4:.1f}" text-anchor="end">{p * 100:.0f}%</text>')
    for d in range(0, 61, 10):
        s.append(f'<text x="{X(d):.1f}" y="322" text-anchor="middle">{d}</text>')
    for e, cls in ((True, "early"), (False, "after")):
        s.append(f'<polyline class="{cls}" points="' + " ".join(f"{X(d):.1f},{Y(p):.1f}" for d, p in enumerate(data[e])) + '"/>')
    s.append('<line id="cross" y1="30" y2="300" x1="0" x2="0" hidden/></svg>')
    s.append('<script id="curvedata" type="application/json">' + json.dumps({"early": [round(p, 4) for p in data[True]], "after": [round(p, 4) for p in data[False]]}) + "</script>")
    days = (0, 1, 3, 7, 14, 30, 60)
    s.append('<details><summary>Show as a table</summary><table><tr><th>Released within</th>' + "".join(f"<th>{d} d</th>" for d in days) + "</tr>")
    for e, name in ((True, "Posted before the goods"), (False, "Posted after the goods")):
        s.append(f"<tr><td>{name}</td>" + "".join(f"<td>{data[e][d] * 100:.0f}%</td>" for d in days) + "</tr>")
    s.append("</table></details>")
    return "".join(s)


def main(log):
    con = load(log)
    checks = run_checks(con)
    m = measure(con)
    # The headlines say these in words, so the build stops if the data stops supporting them.
    assert m["early_wait"] < 1 and 9.5 <= m["after_wait"] < 10.5 and m["after_share_of_blocks"] > 0.5
    svg = curve(con)
    old = con.execute("""select item_id, group_id, owner, posted::varchar, age_days, situation from report.open_invoices
                         where age_days > 60 order by age_days desc, item_id""").fetchall()
    owners = con.execute("""select owner, count(*), count(*) filter (age_days between 31 and 60), count(*) filter (age_days > 60)
                            from report.open_invoices group by 1 order by 4 desc""").fetchall()
    groups = con.execute("""select group_id, owner, count(*) filter (age_days > 60) n, count(*) from report.open_invoices
                            group by 1, 2 order by n desc, 1 limit 10""").fetchall()
    (ROOT / "analysis" / "results.json").write_text(json.dumps({"figures": m, "checks": checks}, indent=2) + "\n")
    (ROOT / "reports" / "open_invoices.js").write_text(
        "window.OPEN=" + json.dumps({"items": old, "owners": owners, "groups": groups}, separators=(",", ":")) + ";\n")
    for p in PAGES:
        f = ROOT / p
        if f.exists():
            f.write_text(fill(f.read_text(), m, svg))
    print(json.dumps(m, indent=1))


if __name__ == "__main__":
    main(sys.argv[1])
