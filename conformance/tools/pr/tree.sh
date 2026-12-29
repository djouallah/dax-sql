#!/usr/bin/env bash
# On a pull request's merge commit (pr.yml, checked out with fetch-depth 2; HEAD^1 is main): whose
# files a job judges it with.
#   tree.sh pr     main's suite, tools, tests and dependencies; the pull request's src/ and formats/
#   tree.sh main   main, all of it (does the same check fail without the pull request?)
# So a pull request is never held to its own copy of the rules.
set -euo pipefail
case "${1:?pr or main}" in
  pr) git restore --source=HEAD^1 --staged --worktree -- . ':(exclude)src' ':(exclude,glob)formats/*.js' ;;
  main) git restore --source=HEAD^1 --staged --worktree -- . ;;
  *) echo "tree.sh: $1?"; exit 2 ;;
esac
echo "The code is ${1}'s; everything else is main's, $(git rev-parse --short HEAD^1)"
