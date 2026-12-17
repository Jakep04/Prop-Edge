#!/usr/bin/env bash
# Publish one generated commit from an Actions checkout, including shallow clones.
set -euo pipefail
mapfile -d '' -t paths < <(git diff --no-renames --name-only -z HEAD^ HEAD)
(("${#paths[@]}" > 0))
for path in "${paths[@]}"; do
  [[ "$path" == data/* ]] || { echo "Unexpected path outside data/" >&2; exit 1; }
done
for attempt in 1 2 3; do
  if git push origin HEAD:main; then exit 0; fi
  git fetch --no-tags --depth=1 origin main
  if ! git diff --quiet HEAD^ FETCH_HEAD -- "${paths[@]}"; then
    echo "The same data changed upstream. Regenerate from current main." >&2
    exit 1
  fi
  # Replay only the generated commit. Never force push or resolve conflicts.
  git rebase --onto FETCH_HEAD HEAD^
done
git push origin HEAD:main
