"""Puts this run's answers on the goldens main has now, query by query.

    python oracle/merge_goldens.py <base commit>

Run in the checkout the Oracle wrote its goldens in, when they no longer rebase onto main (another
commit changed the same files meanwhile). Each golden this run changed from <base commit> (the
commit it checked out) is kept; the working tree is then reset to origin/main and those entries
written over main's, each file as oracle.py writes it (indent 1). The caller commits.
"""

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip())
GOLDENS = ("conformance/golden", "conformance/golden-import")


def at(commit, path):
    try:
        return json.loads(subprocess.check_output(["git", "show", f"{commit}:{path}"], cwd=ROOT))
    except subprocess.CalledProcessError:
        return {}


def main():
    base = sys.argv[1]
    changed = {}
    for f in sorted(p for g in GOLDENS for p in (ROOT / g).glob("*/*.json")):
        rel = f.relative_to(ROOT).as_posix()
        ours, was = json.loads(f.read_text(encoding="utf-8")), at(base, rel)
        diff = {k: v for k, v in ours.items() if was.get(k) != v}
        if diff:
            changed[rel] = diff
    subprocess.check_call(["git", "fetch", "-q", "origin", "main"], cwd=ROOT)
    subprocess.check_call(["git", "reset", "-q", "--hard", "origin/main"], cwd=ROOT)
    n = 0
    for rel, diff in changed.items():
        path = ROOT / rel
        kept = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        kept.update(diff)
        n += len(diff)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(kept, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{n} answers of {len(changed)} files put on origin/main")
    return 0


if __name__ == "__main__":
    sys.exit(main())
