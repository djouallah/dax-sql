"""Puts the suite's data where the Oracle's Direct Lake models read it, and says where that is.

    WS_ID=... TSQL_DB=... python oracle/lakehouse_env.py [model | name=dir ...]

1. Finds the lakehouse TSQL_DB of workspace WS_ID (Fabric's REST API).
2. Writes every model's tables there as Delta tables (engines/dax-sql-tsql/lakehouse.py: schema
   `daxconf`, `<model>_<table>`, columns under safe names; a model already written from the same
   model.bim and data is skipped).
3. Writes DIRECTLAKE_HOST and DIRECTLAKE_ENDPOINT (the SQL endpoint's host and id) to
   $GITHUB_ENV, or prints them: oracle/export.mjs makes each table a Direct Lake partition over
   them.
"""

import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SUITE = HERE.parent
sys.path.insert(0, str(HERE))
from directlake_probe import lakehouse  # noqa: E402


def main():
    lh, endpoint, host = lakehouse()
    env = dict(os.environ, LAKEHOUSE_WS=os.environ["WS_ID"], LAKEHOUSE_ID=lh, LAKEHOUSE_SQL_ENDPOINT=endpoint)
    # The models named (a name=dir too: lakehouse.py), or every model of the suite.
    models = sys.argv[1:] or sorted(p.parent.name for p in (SUITE / "models").glob("*/model.bim"))
    subprocess.check_call([sys.executable, str(SUITE / "engines" / "dax-sql-tsql" / "lakehouse.py"), *models], env=env)
    lines = [f"DIRECTLAKE_HOST={host}", f"DIRECTLAKE_ENDPOINT={endpoint}"]
    out = os.environ.get("GITHUB_ENV")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write("\n".join(lines) + "\n")
    print("\n".join(lines))
    return 0


if __name__ == "__main__":
    sys.exit(main())
