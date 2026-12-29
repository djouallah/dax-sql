#!/usr/bin/env bash
# On a pull request's merge commit (pr.yml, checked out with fetch-depth 2; HEAD^1 is main): whose
# files a job judges it with.
#   tree.sh all    the pull request's own, all of it (its unit tests, its package)
#   tree.sh pr     main's suite, tools, tests and dependencies; the pull request's src/ and formats/
#   tree.sh main   main, all of it (does the same check fail without the pull request?)
# So a pull request is never held to its own copy of the rules.
#
# PR_REPLAY (pr-selftest.yml): no pull request, but one made here, on main, as two commits: one merged
# before (its merge commit's sha), on main as it was then, or a change of selftest.mjs by name.
set -euo pipefail
mode="${1:?all, pr or main}"
code=(src ':(glob)formats/*.js')
if [ -n "${PR_REPLAY:-}" ] && [ ! -f "$(git rev-parse --git-dir)/replayed" ]; then
  git config user.name replay; git config user.email replay@invalid
  merged="$PR_REPLAY"
  [[ "$PR_REPLAY" =~ ^[0-9a-f]{40}$ ]] || merged=$(node conformance/tools/pr/selftest.mjs "$PR_REPLAY" --merged)
  if [ -n "$merged" ]; then
    git fetch -q --depth=2 origin "$merged"
    git restore --source="$merged^1" --staged --worktree -- src formats test
    git commit -q --allow-empty -m "main before $merged"
    git restore --source="$merged" --staged --worktree -- src formats test
  fi
  if [ "$merged" != "$PR_REPLAY" ]; then node conformance/tools/pr/selftest.mjs "$PR_REPLAY"; git add -A; fi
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
