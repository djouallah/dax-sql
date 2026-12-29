#!/usr/bin/env bash
# A workflow's commit, HEAD, onto main. Main takes a commit only with the `PR verdict` status, which a
# pull request earns; a workflow of main that commits data gives it to its own commit, here, and only to
# data: Power BI's answers, a blind round, the bug reports, a dependency. (The commit is on GitHub under
# a ref that is no branch for the moment that takes.)
# The job needs contents: write and statuses: write, and GH_TOKEN.
set -euo pipefail
git fetch -q origin main
if git diff --name-only origin/main...HEAD | grep -vE '^(conformance/(golden|golden-import|golden-scale|blind|queries)/|docs/data/|package(-lock)?\.json$)'; then
  echo "push-main.sh: not data: that goes through a pull request"; exit 1
fi
sha=$(git rev-parse HEAD); ref="refs/bot/$GITHUB_RUN_ID"
git push -q origin "$sha:$ref"
trap 'git push -q origin ":$ref" || true' EXIT
gh api "repos/$GITHUB_REPOSITORY/statuses/$sha" -f state=success -f context="PR verdict" -f description="Data, by a workflow of main" > /dev/null
git push -q origin "$sha:refs/heads/main"
