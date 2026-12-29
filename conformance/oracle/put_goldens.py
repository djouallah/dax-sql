"""Puts Power BI's answers to an open pull request's new queries among the goldens, before it is merged
(pr-verdict.yml), each marked with its number: oracle.py keeps them while it is open.

    python oracle/put_goldens.py <file: [{ dir, model, family, id, golden }]>
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main():
    for g in json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")):
        path = ROOT / g["dir"] / g["model"] / f"{g['family']}.json"
        kept = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        kept[g["id"]] = g["golden"]
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({i: kept[i] for i in sorted(kept)}, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
