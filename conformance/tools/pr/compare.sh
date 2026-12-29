#!/usr/bin/env bash
# pr.yml's compare job: main and the pull request side by side, what facts.mjs reads. On the merge
# commit, checked out with fetch-depth 2.
#   compare.sh <dir to write in> <seed>
set -euo pipefail
here="$PWD"; out="${1:?}"; seed="${2:?}"
mkdir -p "$out"
bash conformance/tools/pr/tree.sh all
# Three trees beside this one: the pull request, main, and the pull request's tests on main's code.
for t in pr main crossed; do git worktree add -q --detach "$out/$t" "$([ "$t" = main ] && echo HEAD^1 || echo HEAD)"; done
git -C "$out/crossed" restore --source=HEAD^1 --staged --worktree -- src ':(glob)formats/*.js'
# This one: the pull request's code among main's files. Its new queries come back after the suite ran.
bash conformance/tools/pr/tree.sh pr
npm ci --no-audit --no-fund
for t in pr main crossed; do ln -s "$here/node_modules" "$out/$t/node_modules"; done

node conformance/tools/contract.mjs "$out/main" > "$out/contract-main.json"
node conformance/tools/contract.mjs . > "$out/contract-pr.json"

# The suite, for what of the code it runs (the suite's own jobs hold its answers).
suite() { NODE_V8_COVERAGE="$out/queries" node conformance/runner/run.mjs --adapter "node conformance/engines/dax-sql/adapter.mjs ." "$@" > /dev/null || true; }
suite & DAXSQL_PLAN=1 suite & wait
suite --import &
git diff --name-only --diff-filter=A --no-renames HEAD^1 HEAD -- conformance/queries | grep -E '\.(dax|sql)$' > "$out/added.txt" || true
wait
if [ -s "$out/added.txt" ]; then xargs -a "$out/added.txt" git restore --source=HEAD --worktree --; fi
NODE_V8_COVERAGE="$out/queries" node --max-old-space-size=8192 conformance/tools/pr/compare.mjs "$out/main" . --added "$out/added.txt" --seed "$seed" --out "$out/compare.json"

# The tests, by name: main's on its code, its own, and its own on main's code (those it changed).
names="--test --test-reporter=$here/conformance/tools/pr/names.mjs"
if [ -s "$out/added.txt" ]; then xargs -a "$out/added.txt" rm -f --; fi
node $names test/*.test.js formats/test/*.test.js > "$out/main-tests.jsonl" || true
(cd "$out/pr" && NODE_V8_COVERAGE="$out/units" node $names test/*.test.js formats/test/*.test.js > "$out/own-tests.jsonl") || true
changed=$(git diff --name-only --diff-filter=d --no-renames HEAD^1 HEAD -- test formats/test)
if [ -n "$changed" ]; then
  # (A helper or a fixture changed: every test may be another.)
  files=$(echo "$changed" | grep -E '\.test\.js$' || true)
  if echo "$changed" | grep -qvE '\.test\.js$'; then files="test/*.test.js formats/test/*.test.js"; fi
  (cd "$out/crossed" && node $names $files > "$out/own-tests-on-main.jsonl") || true
fi
node conformance/tools/pr/facts.mjs "$out" "$out/facts.json"
