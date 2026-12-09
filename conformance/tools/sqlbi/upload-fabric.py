"""Uploads SQLBI Contoso V2 Parquet tables into the Fabric lakehouse TSQL_DB as Delta tables
daxconf.sqlbi_<size>_<table> (skipping if already written for the same size) and refreshes
the SQL analytics endpoint metadata.

    WS_ID=... TSQL_DB=... python conformance/tools/sqlbi/upload-fabric.py <size> <parquet-dir>
"""
import json
import os
import sys
import time
from pathlib import Path

import duckdb
import pyarrow as pa
from deltalake import write_deltalake

HERE = Path(__file__).resolve().parent
SUITE = HERE.parent.parent
sys.path.insert(0, str(SUITE / "oracle"))
from directlake_probe import lakehouse  # noqa: E402

TABLES = ["sales", "product", "customer", "store", "date", "currencyexchange"]


def find_table(root: Path, name: str) -> Path:
    for p in root.rglob("*"):
        if p.name.lower() == f"{name}.parquet":
            return p
        if p.is_dir() and p.name.lower() == name and any(p.glob("*.parquet")):
            return p
    raise SystemExit(f"Could not find parquet for table {name} under {root}")


def main():
    size, parquet_dir = sys.argv[1], Path(sys.argv[2])
    model = f"sqlbi_{size}"
    lh, endpoint, _host = lakehouse()
    os.environ["LAKEHOUSE_WS"] = os.environ["WS_ID"]
    os.environ["LAKEHOUSE_ID"] = lh
    os.environ["LAKEHOUSE_SQL_ENDPOINT"] = endpoint

    sys.path.insert(0, str(SUITE / "engines" / "dax-sql-tsql"))
    import lakehouse as lh_mod  # noqa: E402

    opts = {"bearer_token": lh_mod.token("https://storage.azure.com"), "use_fabric_endpoint": "true"}
    version = f"sqlbi-contoso-v2-{size}-v3"
    if lh_mod.stored_hash(opts, model) == version:
        print(f"{model}: up to date")
        return 0

    bim = json.loads((HERE / "model.bim").read_text(encoding="utf-8"))
    DUCK = {"int64": "BIGINT", "double": "DOUBLE", "string": "VARCHAR", "dateTime": "TIMESTAMPTZ"}
    cols_by_entity = {}
    for tbl in bim["model"]["tables"]:
        ent = tbl["partitions"][0]["source"]["entityName"].lower()
        cols_by_entity[ent] = [(c.get("sourceColumn", c["name"]), DUCK[c["dataType"]]) for c in tbl["columns"]]

    con = duckdb.connect()
    con.sql("INSTALL delta; LOAD delta; INSTALL azure; LOAD azure; SET TimeZone = 'UTC'")
    con.sql("CREATE SECRET onelake (TYPE azure, PROVIDER credential_chain, CHAIN 'cli', ACCOUNT_NAME 'onelake')")
    since = time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime())
    written = []
    for t in TABLES:
        p = find_table(parquet_dir, t)
        spec = f"{p.as_posix()}/*.parquet" if p.is_dir() else p.as_posix()
        name = f"{model}_{t}"
        select_list = ", ".join(f'CAST("{c}" AS {ty}) AS "{c}"' for c, ty in cols_by_entity[t])
        lh_mod.call_dfs("DELETE", lh_mod.dfs(name, "?recursive=true"))
        con.sql(f"""COPY (SELECT {select_list} FROM read_parquet('{spec}')) TO '{lh_mod.tables_url(name)}' (FORMAT delta, "delta.columnMapping.mode" 'name')""")
        written.append(f"{lh_mod.SCHEMA}.{name}")
        print(f"uploaded {lh_mod.SCHEMA}.{name}")
    write_deltalake(lh_mod.tables_url(f"{model}__data"), pa.table({"hash": [version]}), mode="overwrite", schema_mode="overwrite", storage_options=opts)
    written.append(f"{lh_mod.SCHEMA}.{model}__data")
    lh_mod.refresh_endpoint(written, since)
    print(f"{model}: synced {len(written)} tables")
    return 0


if __name__ == "__main__":
    os._exit(main())
