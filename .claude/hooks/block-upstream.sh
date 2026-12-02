#!/usr/bin/env bash
# PreToolUse guard for Claude Code: this repo is our own copy of OpenSEO
# (WOLFIEEEE/open-seo). Refuse anything that would push, open a PR/issue, or
# otherwise write to every-app/* or the `upstream` remote. See FORK.md.
input=$(cat)
cmd=$(printf '%s' "$input" | python3 -c 'import sys,json; print(json.load(sys.stdin).get("tool_input",{}).get("command",""))' 2>/dev/null)
[ -z "$cmd" ] && exit 0

block() {
  echo "Blocked by FORK.md: $1. This repo is WOLFIEEEE/open-seo, our own copy; nothing is ever sent to every-app/open-seo. Use --repo WOLFIEEEE/open-seo or the origin remote." >&2
  exit 2
}

# Pushing to the upstream remote or any every-app URL.
if printf '%s' "$cmd" | grep -Eq 'git[[:space:]]+push([[:space:]]+-[^[:space:]]+)*[[:space:]]+upstream([[:space:]]|$)'; then
  block "git push to the upstream remote"
fi
if printf '%s' "$cmd" | grep -Eq 'git[[:space:]]+push.*every-app'; then
  block "git push to every-app"
fi
# Any gh write or API call that names every-app (PRs, issues, releases, forks, api).
if printf '%s' "$cmd" | grep -Eq 'gh[[:space:]]+(pr|issue|release|repo|api|workflow|run|label|secret|variable)\b' \
  && printf '%s' "$cmd" | grep -Eiq 'every-app/|repos/every-app|--repo[= ]+every-app|-R[= ]+every-app'; then
  block "gh command against every-app"
fi
exit 0
