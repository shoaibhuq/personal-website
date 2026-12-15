#!/usr/bin/env bash
set -euo pipefail

if [[ ! ${WEEK:-} =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]; then
  echo "::error::Missing or invalid snapshot week."
  exit 1
fi

snapshot="public/world/$WEEK.json"
index="public/world/index.json"
branch="world-snapshot/$WEEK"
test -s "$snapshot" && test -s "$index" || exit 1

# A rerun must not replace an already published week's data.
if git cat-file -e "HEAD:$snapshot" 2>/dev/null; then
  echo "Snapshot for $WEEK is already published."
  exit 0
fi

# A rerun can retry PR creation, but leaves its existing review branch intact.
remote_ref=$(git ls-remote --heads origin "refs/heads/$branch")
if [[ -z "$remote_ref" ]]; then
  git config user.name "github-actions[bot]"
  git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
  git add -- "$snapshot" "$index"
  git commit -m "World snapshot for week of $WEEK"
  git push origin "HEAD:refs/heads/$branch"
fi

compare="${GITHUB_SERVER_URL:?}/${GITHUB_REPOSITORY:?}/compare/main...${branch}?expand=1"
if existing=$(gh pr list --repo "$GITHUB_REPOSITORY" --base main --head "$branch" \
  --state open --json url --jq '.[0].url // empty') && [[ -n "$existing" ]]; then
  echo "Snapshot PR already open: $existing"
  exit 0
fi

if url=$(gh pr create --repo "$GITHUB_REPOSITORY" --base main --head "$branch" \
  --title "World snapshot for week of $WEEK" \
  --body "Publishes the weekly aggregate news scores for the portfolio artwork. Review and run required checks before merging."); then
  printf 'Snapshot PR: %s\n' "$url"
else
  echo "::warning::GitHub did not allow automated PR creation. The snapshot branch is available for a manual PR."
  printf 'Open a manual PR: %s\n' "$compare"
  if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then
    printf 'The snapshot branch is ready. [Open a manual PR](%s).\n' "$compare" >> "$GITHUB_STEP_SUMMARY"
  fi
fi
