#!/usr/bin/env bash
# Pull the latest OpenSEO release into this fork, keeping our changes.
#
#   scripts/custom/update-from-upstream.sh
#
# What it does: fetches every-app/open-seo, merges its main into our main,
# and pushes. The push triggers a new image build, and the server updates
# itself a few minutes later. If our changes clash with theirs, the merge
# stops and tells you which files to fix (or ask Claude to resolve it).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

if [ -n "$(git status --porcelain)" ]; then
  echo "You have uncommitted changes. Commit or stash them first." >&2
  exit 1
fi

git remote get-url upstream >/dev/null 2>&1 \
  || git remote add upstream https://github.com/every-app/open-seo.git

git fetch upstream main --tags
git switch main
git pull --ff-only origin main

behind=$(git rev-list --count main..upstream/main)
if [ "$behind" = "0" ]; then
  echo "Already up to date with OpenSEO ($(git describe --tags --abbrev=0 upstream/main 2>/dev/null || echo main))."
  exit 0
fi

echo "Merging $behind new upstream commit(s)..."
if ! git merge --no-edit upstream/main; then
  echo >&2
  echo "Merge conflict. Fix the files listed above, then run:" >&2
  echo "  git add -A && git commit --no-edit && git push origin main" >&2
  exit 1
fi

git push origin main
echo "Pushed. GitHub is building the new image; the server will update within ~5-10 minutes."
echo "Build progress: https://github.com/WOLFIEEEE/open-seo/actions"
