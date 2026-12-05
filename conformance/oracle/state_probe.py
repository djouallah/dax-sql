"""Whether Power BI's answer to a query depends on what was asked before it: the deployed model
(as the Oracle last published it, not published again) asked the target queries
  1. cold: the model's cache cleared (XMLA ClearCache), then each target three times in a row;
  2. after each other query: the cache cleared, that query asked, then each target;
  3. in the Oracle's order: the cache cleared, the other queries and the targets in suite order;
  4. with REFRAMES=n: the model refreshed (framed again over the same Delta tables) n times, the
     targets asked cold after each;
  5. with REPUBLISHES=n: the model published again (the export dir's definition, as the Oracle
     publishes it) and framed, n times, the targets asked after each.
Each target's distinct answers are printed with the states that gave them. The goldens are not
changed (oracle-state.yml).

  python oracle/state_probe.py <export dir> <model> <target id regex> <before id regex>
"""
import json
import re
import sys

from oracle import ask, call, connect, publish, refresh
import os


def main():
    out, model, target, before = sys.argv[1:5]
    spec = json.loads(open(f"{out}/queries.json", encoding="utf-8").read())
    name = spec["models"][model]
    qs = [q for q in spec["queries"] if q["model"] == model and not q["roles"]]
    targets = [q for q in qs if re.search(target, q["id"])]
    others = [q for q in qs if re.search(before, q["id"]) and q not in targets]
    print(f"{len(targets)} targets, {len(others)} queries before them", flush=True)

    ws = os.environ["WS_ID"]
    status, body = call("GET", f"/groups?$filter=id eq '{ws}'".replace(" ", "%20").replace("'", "%27"))
    workspace = body["value"][0]["name"]
    status, body = call("GET", f"/groups/{ws}/datasets")
    dataset = next(d for d in body["value"] if d["name"] == name)
    conn = connect(workspace, name)

    from Microsoft.AnalysisServices.AdomdClient import AdomdCommand

    def clear():
        xmla = ('<ClearCache xmlns="http://schemas.microsoft.com/analysisservices/2003/engine">'
                f'<Object><DatabaseID>{dataset["id"]}</DatabaseID></Object></ClearCache>')
        try:
            AdomdCommand(xmla, conn).ExecuteNonQuery()
            return True
        except Exception as e:  # noqa: BLE001
            print(f"ClearCache failed: {str(e).splitlines()[0][:300]}", flush=True)
            return False

    def answer(q):
        try:
            return json.dumps(ask(conn, q["dax"]), ensure_ascii=False)
        except Exception as e:  # noqa: BLE001
            return json.dumps({"error": str(e).splitlines()[0][:300]})

    seen = {t["id"]: {} for t in targets}

    def note(t, state):
        a = answer(t)
        seen[t["id"]].setdefault(a, []).append(state)

    cleared = clear()
    print(f"ClearCache: {'works' if cleared else 'refused (states 1 and 2 are then warm)'}", flush=True)
    for i in range(3):
        for t in targets:
            note(t, f"cold #{i + 1}" if i == 0 else f"again #{i + 1}")
    for b in others:
        clear()
        answer(b)
        for t in targets:
            note(t, f"after {b['id']}")
    clear()
    for q in qs:
        if q in targets:
            note(q, "suite order")
        elif q in others:
            answer(q)

    for i in range(int(os.environ.get("REFRAMES", "0"))):
        refresh(f"/groups/{ws}/datasets/{dataset['id']}")
        conn.Close()
        conn = connect(workspace, name)
        clear()
        for t in targets:
            note(t, f"reframe #{i + 1}")

    for i in range(int(os.environ.get("REPUBLISHES", "0"))):
        conn.Close()
        publish(out)
        refresh(f"/groups/{ws}/datasets/{dataset['id']}")
        conn = connect(workspace, name)
        for t in targets:
            note(t, f"republish #{i + 1}")

    lines = []
    for t in targets:
        answers = seen[t["id"]]
        lines.append(f"### {t['id']}: {len(answers)} distinct answer(s)")
        for a, states in answers.items():
            lines.append(f"- {a[:600]}")
            lines.append(f"  - {len(states)} state(s): {', '.join(states[:60])}")
        lines.append("")
    text = "\n".join(lines)
    print(text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(text + "\n")


if __name__ == "__main__":
    main()
