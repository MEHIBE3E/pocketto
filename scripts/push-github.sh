#!/usr/bin/env bash
# One-shot push of the current branch tip of main to the private GitHub repo.
# Origin does not expose a live outbound mirror API for this project, so sync
# stays manual: run this after publishing to Origin (or wire it into CI with secrets).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
REMOTE_URL="${GITHUB_REMOTE:-https://github.com/MEHIBE3E/pocketto.git}"
BRANCH="${1:-main}"
if ! git remote get-url github >/dev/null 2>&1; then
  git remote add github "$REMOTE_URL"
else
  git remote set-url github "$REMOTE_URL"
fi
git push github "$BRANCH:main"
echo "Pushed $BRANCH to $REMOTE_URL (one-time / manual sync, not a live mirror)."
