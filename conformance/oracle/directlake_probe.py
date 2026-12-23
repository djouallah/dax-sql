"""Asks a Direct Lake model what the Oracle's Import model answers, for one model's table: does
Direct Lake keep what the Import load changes (a text past 32,766 characters)?

    WS_ID=... TSQL_DB=... ADOMD_DIR=... POWERBI_TOKEN=... PYTHONNET_RUNTIME=coreclr \
      python oracle/directlake_probe.py <out> <model> <table> <query id regex>

1. Finds the lakehouse TSQL_DB of the workspace (Fabric's REST API) and writes the model's data
   there as Delta tables, as the T-SQL engine reads them (engines/dax-sql-tsql/lakehouse.py).
2. Publishes `dax-conformance-directlake-<model>`: the model's table alone, its partition Direct
   Lake over the lakehouse's table (on its SQL endpoint), and refreshes it (frames it).
3. Asks it the model's queries whose id matches, and writes <out>/directlake.json and the run's
   summary: each query's Direct Lake answer beside the golden (the Import model's). The goldens
   are not changed.
"""

import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
SUITE = HERE.parent
sys.path.insert(0, str(HERE))
import oracle  # noqa: E402  (publish, refresh, connect, ask)


def az_token(resource):
    return subprocess.check_output(["az", "account", "get-access-token", "--resource", resource,
                                    "--query", "accessToken", "-o", "tsv"], text=True).strip()


def lakehouse():
    """(lakehouse id, SQL endpoint id, SQL endpoint host) of lakehouse TSQL_DB."""
    req = urllib.request.Request(f"https://api.fabric.microsoft.com/v1/workspaces/{os.environ['WS_ID']}/lakehouses",
                                 headers={"Authorization": f"Bearer {az_token('https://api.fabric.microsoft.com')}"})
    with urllib.request.urlopen(req, timeout=60) as r:
        items = json.loads(r.read())["value"]
    lh = next(x for x in items if x["displayName"] == os.environ["TSQL_DB"])
    sql = lh["properties"]["sqlEndpointProperties"]
    return lh["id"], sql["id"], sql["connectionString"]


def logical_id(name):
    h = hashlib.sha1(name.encode()).hexdigest()
    return f"{h[:8]}-{h[8:12]}-4{h[13:16]}-8{h[17:20]}-{h[20:32]}"


def model_folder(out, model, table, host, endpoint, safe):
    """The Direct Lake model of the model's table, as fabric-cicd publishes it."""
    bim = json.loads((SUITE / "models" / model / "model.bim").read_text(encoding="utf-8"))
    t = next(x for x in bim["model"]["tables"] if x["name"] == table)
    data = [c for c in t["columns"] if not c.get("type") or c.get("type") == "data"]
    entity = t["partitions"][0]["source"]["entityName"]
    name = f"dax-conformance-directlake-{model}"
    columns = [{"name": c["name"], "dataType": c["dataType"], "sourceColumn": safe(i, c.get("sourceColumn", c["name"])),
                **({"isKey": True} if c.get("isKey") else {})} for i, c in enumerate(data)]
    dl = {
        "name": name,
        "compatibilityLevel": 1604,
        "model": {
            "culture": "en-US",
            "defaultPowerBIDataSourceVersion": "powerBI_V3",
            "expressions": [{"name": "DatabaseQuery", "kind": "m",
                             "expression": ["let", f'    database = Sql.Database("{host}", "{endpoint}")', "in", "    database"]}],
            "tables": [{"name": table, "columns": columns, "partitions": [{
                "name": table, "mode": "directLake",
                "source": {"type": "entity", "entityName": f"{model}_{entity.lower()}", "schemaName": "daxconf",
                           "expressionSource": "DatabaseQuery"}}]}],
        },
    }
    item = Path(out) / f"{name}.SemanticModel"
    item.mkdir(parents=True, exist_ok=True)
    (item / "model.bim").write_text(json.dumps(dl, indent=1), encoding="utf-8")
    (item / "definition.pbism").write_text(json.dumps({"version": "1.0"}), encoding="utf-8")
    (item / ".platform").write_text(json.dumps({
        "$schema": "https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json",
        "metadata": {"type": "SemanticModel", "displayName": name},
        "config": {"version": "2.0", "logicalId": logical_id(name)}}, indent=2), encoding="utf-8")
    return name


def queries(model, pattern):
    rx = re.compile(pattern)
    if model == "features":
        for label, expr in [("raw", "Edge[Long Text]"), ("left-32763", "LEFT(Edge[Long Text], 32763)"),
                            ("left-32764", "LEFT(Edge[Long Text], 32764)"), ("concat", 'Edge[Long Text] & ""')]:
            qid = f"probe-sort-{label}"
            if rx.search(qid):
                yield None, qid, f'EVALUATE SELECTCOLUMNS(Edge, "v", {expr}) ORDER BY [v]'
    for f in sorted((SUITE / "queries" / model).glob("*/*.dax")):
        if rx.search(f.stem):
            yield f.parent.name, f.stem, f.read_text(encoding="utf-8")


def main():
    out, model, table, pattern = sys.argv[1:5]
    lh, endpoint, host = lakehouse()
    os.environ.update(LAKEHOUSE_WS=os.environ["WS_ID"], LAKEHOUSE_ID=lh, LAKEHOUSE_SQL_ENDPOINT=endpoint)
    subprocess.check_call([sys.executable, str(SUITE / "engines" / "dax-sql-tsql" / "lakehouse.py"), model])
    sys.path.insert(0, str(SUITE / "engines" / "dax-sql-tsql"))
    from lakehouse import safe  # the columns' names in the Delta tables

    name = model_folder(out, model, table, host, endpoint, safe)
    oracle.publish(out)
    ws = os.environ["WS_ID"]
    _, body = oracle.call("GET", f"/groups/{ws}/datasets")
    ds = next(d for d in body["value"] if d["name"] == name)
    oracle.refresh(f"/groups/{ws}/datasets/{ds['id']}")
    _, body = oracle.call("GET", f"/groups?$filter=id%20eq%20'{ws}'")
    conn = oracle.connect(body["value"][0]["name"], name)

    report, lines = [], [f"### Direct Lake ({name}) against the goldens (Import)", ""]
    for family, qid, dax in queries(model, pattern):
        try:
            answer = oracle.ask(conn, dax)
        except Exception as e:  # noqa: BLE001
            answer = {"error": str(e).strip().splitlines()[0][:500]}
        if family is None:
            report.append({"id": qid, "directLake": answer})
            result = answer["error"] if "error" in answer else f"{len(answer['rows'])} rows"
            lines.append(f"- `{qid}`: {result}")
            print(lines[-1], flush=True)
            continue
        gold = json.loads((SUITE / "golden" / model / f"{family}.json").read_text(encoding="utf-8")).get(qid, {})
        same = {k: v for k, v in gold.items() if k != "hash"} == answer
        report.append({"id": f"{family}/{qid}", "same": same, "directLake": answer, "import": {k: v for k, v in gold.items() if k != "hash"}})
        lines.append(f"- `{qid}`: {'same as Import' if same else 'DIFFERS'}")
        print(f"{family}/{qid}: {'same' if same else 'DIFFERS'}\n  direct lake: {json.dumps(answer)[:600]}\n  import:      {json.dumps(gold.get('rows', gold.get('error')))[:600]}", flush=True)
    (Path(out) / "directlake.json").write_text(json.dumps(report, indent=1, ensure_ascii=False), encoding="utf-8")
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as f:
            f.write("\n".join(lines) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
