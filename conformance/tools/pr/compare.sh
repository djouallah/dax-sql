#!/usr/bin/env bash
# pr.yml's comparison of main and the pull request, a part a job so that they run side by side, on the
# merge commit checked out with fetch-depth 2. Each part leaves its files in <dir>/data; `facts` finds
# them in <dir>/parts/<part>, and makes them one (facts.mjs). It takes of each part what is that part's:
# the pull request's tests, which can do anything in their job, speak for themselves alone.
#   compare.sh <dir> <part> [seed]
#     suite     the suite on its code, for what of the code it runs (the suite's own jobs hold its answers)
#     random    random and new queries on both (compare.mjs)
#     own       its tests on its code
#     theirs    main's tests, of those it changed, on its code: what main promised
#     crossed   its tests, of those it changed, on main's code: what it changes
#     facts     the API of both, and all of the above
set -euo pipefail
here="$PWD"; out="${1:?}"; part="${2:?}"; seed="${3:-1}"; data="$out/data"
mkdir -p "$data"
bash conformance/tools/pr/tree.sh all
# A tree beside this one: main, the pull request, or the pull request's tests on main's code.
beside() { git worktree add -q --detach "$out/$1" "$2"; if [ -d node_modules ]; then ln -s "$here/node_modules" "$out/$1/node_modules"; fi; }
# The tests it changed, by git's filter (a: main has them; d: it has them). (A helper or a fixture
# changed: every test may be another.)
tests_of() {
  local changed; changed=$(git diff --name-only --diff-filter="$1" --no-renames HEAD^1 HEAD -- test formats/test)
  if echo "$changed" | grep -v '^$' | grep -qvE '\.test\.js$'; then echo "test/*.test.js formats/test/*.test.js"; else echo "$changed"; fi
}
names="--test --test-reporter=$here/conformance/tools/pr/names.mjs"
# This tree: its code among main's files.
bash conformance/tools/pr/tree.sh pr
if [ "$part" != facts ]; then npm ci --no-audit --no-fund; fi

case "$part" in
  suite)
    suite() { NODE_V8_COVERAGE="$data/queries-suite" node conformance/runner/run.mjs --adapter "node conformance/engines/dax-sql/adapter.mjs ." "$@" > /dev/null || true; }
    suite & DAXSQL_PLAN=1 suite & suite --import & wait ;;
  random)
    beside main HEAD^1
    git diff --name-only --diff-filter=A --no-renames HEAD^1 HEAD -- conformance/queries | grep -E '\.(dax|sql)$' > "$out/added.txt" || true
    if [ -s "$out/added.txt" ]; then xargs -a "$out/added.txt" git restore --source=HEAD --worktree --; fi
    NODE_V8_COVERAGE="$data/queries-random" node --max-old-space-size=8192 conformance/tools/pr/compare.mjs "$out/main" . --added "$out/added.txt" --seed "$seed" --out "$data/compare.json" ;;
  own)
    beside pr HEAD
    (cd "$out/pr" && NODE_V8_COVERAGE="$data/units" node $names test/*.test.js formats/test/*.test.js > "$data/own-tests.jsonl") || true
    test -s "$data/own-tests.jsonl" ;;
  theirs)
    files=$(tests_of a)
    if [ -n "$files" ]; then node $names $files > "$data/main-tests.jsonl" || true; test -s "$data/main-tests.jsonl"; fi ;;
  crossed)
    beside crossed HEAD
    git -C "$out/crossed" restore --source=HEAD^1 --staged --worktree -- src ':(glob)formats/*.js'
    files=$(tests_of d)
    if [ -n "$files" ]; then (cd "$out/crossed" && node $names $files > "$data/own-tests-on-main.jsonl") || true; test -s "$data/own-tests-on-main.jsonl"; fi ;;
  facts)
    take() { local p="$1"; shift; test -f "$out/parts/$p/$p.done" || { echo "compare.sh: no $p"; exit 1; }
      for f in "$@"; do if [ -e "$out/parts/$p/$f" ]; then mv "$out/parts/$p/$f" "$data/"; fi; done; }
    take suite queries-suite; take random queries-random compare.json; take own own-tests.jsonl units
    take theirs main-tests.jsonl; take crossed own-tests-on-main.jsonl
    beside main HEAD^1; beside pr HEAD
    node conformance/tools/contract.mjs "$out/main" > "$data/contract-main.json"
    node conformance/tools/contract.mjs . > "$data/contract-pr.json"
    node conformance/tools/pr/facts.mjs "$data" "$out/pr" "$out/facts.json" ;;
  *) echo "compare.sh: $part?"; exit 2 ;;
esac
touch "$data/$part.done"
