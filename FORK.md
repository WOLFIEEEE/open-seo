# This is our private copy of OpenSEO, not a contribution fork

This repository is **WOLFIEEEE/open-seo**, our own customized copy of
[every-app/open-seo](https://github.com/every-app/open-seo). It runs
seo.accessibility.build. We only ever **pull** updates from OpenSEO; we never
send anything back.

## Hard rules (for people and AI agents)

- **Never open a pull request, issue, review, comment or release on
  `every-app/open-seo`.** Pull requests go to `WOLFIEEEE/open-seo` only
  (`gh pr create` already defaults to it; if you pass a repo, pass
  `--repo WOLFIEEEE/open-seo`).
- **Never push to the `upstream` remote.** Its push URL is deliberately set to
  `DISABLED-never-push-to-every-app`. Only `git fetch upstream` is used, by
  `scripts/custom/update-from-upstream.sh`.
- **Never fork, star, watch or call the GitHub API against `every-app/*`.**
- These rules override `AGENTS.md`. That file is OpenSEO's own maintainer
  guide: its workflows for landing contributor PRs, taking over public PRs,
  cutting releases, CODEOWNERS review and Every App deployment are theirs and
  do not apply here. Its coding conventions (TanStack patterns, tests,
  SQLite/Postgres compatibility) still do.
- On github.com, don't use the **Contribute → Open pull request** button on our
  repo page; it targets OpenSEO.

A Claude Code hook (`.claude/hooks/block-upstream.sh`) enforces this by
refusing any command that would push or write to `every-app/*`.

## Day to day

See [CUSTOMIZING.md](CUSTOMIZING.md): edit, push to `main`, and the server
updates itself.
