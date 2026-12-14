# Runs Spark SQL queries on LakeSail Sail (pysail + pyspark Spark Connect), one query per stdin
# JSON line, for adapter.mjs.
#   python worker.py <models.json>
# Registers each model's Parquet files as temp views `<model>__<table>`, prints {"ready": true},
# then reads {"sql": "..."} per line and writes {"rows": [...], "ms": N} or {"error": "..."}.
import datetime
import decimal
import json
import math
import os
import sys
import time

from pysail.spark import SparkConnectServer
from pyspark.sql import SparkSession


def value(v):
    if v is None:
        return None
    if isinstance(v, bool):
        return v
    if isinstance(v, datetime.datetime):
        return v.date().isoformat() if v.time() == datetime.time() else v.replace(microsecond=0).isoformat(sep=" ")
    if isinstance(v, datetime.date):
        return v.isoformat()
    if isinstance(v, decimal.Decimal):
        return float(v)
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
        return "NaN" if math.isnan(v) else "Infinity" if v > 0 else "-Infinity"
    return v


def run_query(spark, sql):
    df = spark.sql(sql)
    if hasattr(df, "toArrow"):
        tbl = df.toArrow()
        cols = [tbl.column(i).to_pylist() for i in range(tbl.num_columns)]
        n = tbl.num_rows
        return [[value(cols[c][r]) for c in range(len(cols))] for r in range(n)]
    return [[value(v) for v in row] for row in df.collect()]


def main():
    models = json.load(open(sys.argv[1], encoding="utf-8"))
    try:
        server = SparkConnectServer(ip="127.0.0.1", port=0)
    except TypeError:
        server = SparkConnectServer(port=0)
    server.start()
    _, port = server.listening_address
    spark = SparkSession.builder.remote(f"sc://127.0.0.1:{port}").getOrCreate()
    try:
        spark.conf.set("spark.sql.session.timeZone", "UTC")
    except Exception:
        pass
    parts = os.environ.get("SPARKSQL_PARTITIONS")
    if parts:
        try:
            spark.conf.set("spark.sql.shuffle.partitions", str(parts))
        except Exception:
            pass
    for model_name, tables in models.items():
        for tbl_name, path in tables.items():
            view_name = f"{model_name}__{tbl_name}" if model_name else tbl_name
            spark.read.parquet(path).createOrReplaceTempView(view_name)

    print(json.dumps({"ready": True}), flush=True)
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        q = json.loads(line)
        t0 = time.perf_counter()
        try:
            rows = run_query(spark, q["sql"])
            ms = round((time.perf_counter() - t0) * 1000)
            out = {"rows": rows, "ms": ms}
        except BaseException as e:  # noqa: BLE001
            msg = str(e).strip()
            first = msg.splitlines()[0] if msg else ""
            out = {"error": f"{type(e).__name__}: {first[:300]}"}
        print(json.dumps(out, default=str), flush=True)

    try:
        spark.stop()
    except Exception:
        pass
    try:
        server.stop()
    except Exception:
        pass


if __name__ == "__main__":
    main()
