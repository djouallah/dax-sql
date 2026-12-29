#!/usr/bin/env bash
# On a pull request's merge commit (pr.yml, checked out with fetch-depth 2; HEAD^1 is main): whose
# files a job judges it with.
#   tree.sh all    the pull request's own, all of it (its unit tests, its package)
#   tree.sh pr     main's suite, tools, tests and dependencies; the pull request's src/ and formats/
#   tree.sh main   main, all of it (does the same check fail without the pull request?)
# So a pull request is never held to its own copy of the rules.
#
# PR_REPLAY (pr-selftest.yml): no pull request, but a change of selftest.mjs, by name, made here on main as
# two commits: main (with a bug put back, for a change that fixes one), and the change.
set -euo pipefail
mode="${1:?all, pr or main}"
if [ -n "${PR_REPLAY:-}" ] && [ ! -f "$(git rev-parse --git-dir)/replayed" ]; then
  git config user.name replay; git config user.email replay@invalid
  now=$(git rev-parse HEAD)
  node conformance/tools/pr/selftest.mjs "$PR_REPLAY" --before
  git add -A; git commit -q --allow-empty -m "main"
  git restore --source="$now" --staged --worktree -- .
  node conformance/tools/pr/selftest.mjs "$PR_REPLAY"
  git add -A
  git commit -q --allow-empty -m "replay $PR_REPLAY"
  touch "$(git rev-parse --git-dir)/replayed"
fi
case "$mode" in
  all) ;;
  pr) git restore --source=HEAD^1 --staged --worktree -- . ':(exclude)src' ':(exclude,glob)formats/*.js' ;;
  main) git restore --source=HEAD^1 --staged --worktree -- . ;;
  *) echo "tree.sh: $mode?"; exit 2 ;;
esac
echo "Tree: $mode, main is $(git rev-parse --short HEAD^1)"
