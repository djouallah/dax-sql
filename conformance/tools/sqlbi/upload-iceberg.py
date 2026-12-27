"""Writes SQLBI Contoso V2's Parquet tables into the Fabric lakehouse TSQL_DB as native Iceberg
tables, daxconf.sqlbi_<size>_iceberg_<table>, through OneLake's Iceberg REST catalog. A table that
has its rows already is left as it is. pyiceberg writes them, so no engine measured lays out the data.

    ONELAKE_WAREHOUSE=<workspace id>/<lakehouse id> ONELAKE_TOKEN=... \\
      python conformance/tools/sqlbi/upload-iceberg.py <size> <parquet-dir>
"""
import json
import os
import sys
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from onelake import SCHEMA, catalog  # noqa: E402

DUCK = {"int64": "BIGINT", "double": "DOUBLE", "string": "VARCHAR", "dateTime": "DATE"}


def find_table(root, name):
    for p in root.rglob("*"):
        if p.name.lower() == f"{name}.parquet":
            return p
        if p.is_dir() and p.name.lower() == name and any(p.glob("*.parquet")):
            return p
    raise SystemExit(f"Could not find parquet for table {name} under {root}")


def rows_in(table):
    snap = table.current_snapshot()
    return int(snap.summary["total-records"]) if snap else 0


def main():
    size, root = sys.argv[1], Path(sys.argv[2])
    cat, con = catalog(), duckdb.connect()
    con.execute("SET TimeZone = 'UTC'")
    bim = json.loads((HERE / "model.bim").read_text(encoding="utf-8"))
    columns = {}
    for t in bim["model"]["tables"]:
        cols = columns.setdefault(t["partitions"][0]["source"]["entityName"].lower(), {})
        cols.update({c.get("sourceColumn", c["name"]): c["dataType"] for c in t["columns"]})
    for name, cols in columns.items():
        p = find_table(root, name)
        src = f"read_parquet('{p.as_posix()}{'/*.parquet' if p.is_dir() else ''}')"
        want = con.execute(f"SELECT COUNT(*) FROM {src}").fetchone()[0]
        ident = (SCHEMA, f"sqlbi_{size}_iceberg_{name}")
        if cat.table_exists(ident):
            if rows_in(cat.load_table(ident)) == want:
                print(f"{'.'.join(ident)}: up to date, {want:,} rows")
                continue
            cat.drop_table(ident)
        # A date is stored as DATE: no time of day may be lost.
        for c in (c for c, t in cols.items() if t == "dateTime"):
            if con.execute(f'SELECT COUNT(*) FROM {src} WHERE "{c}"::TIMESTAMP <> "{c}"::DATE').fetchone()[0]:
                raise SystemExit(f"{name}.{c} holds a time of day")
        data = con.execute(f"""SELECT {", ".join(f'"{c}"::{DUCK[t]} AS "{c}"' for c, t in cols.items())} FROM {src}""").to_arrow_table()
        cat.create_table(ident, schema=data.schema).append(data)
        got = rows_in(cat.load_table(ident))
        if got != want:
            raise SystemExit(f"{'.'.join(ident)}: {got} rows written, {want} expected")
        print(f"{'.'.join(ident)}: {got:,} rows written")


if __name__ == "__main__":
    main()
