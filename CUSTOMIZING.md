# Customizing our OpenSEO

This is our fork of [every-app/open-seo](https://github.com/every-app/open-seo)
(MIT licensed). It runs at **https://seo.accessibility.build** on our Coolify
server. Keep the `LICENSE` file; everything else is ours to change.

We never send anything back to OpenSEO: no pull requests, issues or pushes to
`every-app/open-seo`. See [FORK.md](FORK.md) for the rules and the guard that
enforces them.

## How a change goes live

```
edit code  ->  commit  ->  push to main  ->  GitHub builds the image  ->  server updates itself
                                         (~5-8 min)                   (checks every 5 min)
```

1. Make your change (or ask Claude to make it).
2. Commit and push to `main`:
   ```bash
   git add -A && git commit -m "Change sidebar name" && git push origin main
   ```
3. Watch the build: https://github.com/WOLFIEEEE/open-seo/actions
4. Within ~5 minutes of the build finishing, the server pulls
   `ghcr.io/wolfieeee/open-seo-standalone:latest` and restarts OpenSEO.
   Your projects, data and Google connections are kept.

Want to try something without touching the live site? Push to any other
branch. It builds `:<branch-name>` and is never deployed.

## Where things live

| What you want to change                  | File                                                                                     |
| ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| Name in the sidebar                      | `src/client/components/Sidebar.tsx` (the `OpenSEO` link text, ~line 158)                 |
| Name in the top bar                      | `src/client/layout/AppShell.tsx` (~line 151)                                             |
| Browser tab title                        | `src/routes/__root.tsx` (`title: "OpenSEO"`, ~line 45)                                   |
| Logo on the sign-in page                 | `src/public/transparent-logo.png` (replace the file, same name)                          |
| Favicons / app icons                     | `src/public/favicon*.png`, `favicon.ico`, `apple-touch-icon.png`, `android-chrome-*.png` |
| Installed-app name and colour            | `src/public/site.webmanifest`                                                            |
| Main accent (buttons, links)             | `src/client/styles/optic.css` (`--o-accent`, ~line 125; light and dark values)           |
| Base colours (background, text, sidebar) | `src/client/styles/app.css` (`--background`, `--primary`, `--sidebar*`, from ~line 81)   |
| Sidebar menu items                       | `src/client/components/Sidebar.tsx`                                                      |
| Pages                                    | `src/routes/` (one file per page)                                                        |

## Keeping up with OpenSEO updates

OpenSEO releases often. To pull their latest version into ours:

```bash
scripts/custom/update-from-upstream.sh
```

It merges their `main` into ours and pushes, which deploys it. Small changes
(text, colours, logo) almost never clash. If they do, the script stops and
lists the files; fix them or ask Claude to resolve the merge.

**Avoid changing the database** (`src/db/`, `drizzle/` migrations). Their
updates migrate the database on every start, and our own schema changes could
clash with theirs.

## Rolling back

Every build is also tagged `:sha-<first 7 chars of the commit>`. To go back:
revert the commit and push (`git revert <commit> && git push origin main`),
and the server redeploys the previous code. Database migrations from newer
OpenSEO versions are not undone by a rollback.

## Settings in Coolify (OpenSEO → Environment Variables)

| Variable                     | What it does                                                                               |
| ---------------------------- | ------------------------------------------------------------------------------------------ |
| `DATAFORSEO_MONTHLY_CAP_USD` | Pauses paid DataForSEO calls once this month's spend reaches it (set to `20`).             |
| `RESEND_API_KEY`             | Resend key for the alert and digest emails.                                                |
| `ALERT_EMAIL_TO`             | Who gets the emails (comma-separate several).                                              |
| `ALERT_EMAIL_FROM`           | Sender; must be on a domain verified in Resend (set to `Rankora <alerts@a11yhelper.com>`). |

After changing one, click **Restart** in Coolify. Emails run daily at 08:00 UTC (traffic-drop
alerts) and Mondays (weekly digest); **Email digest** on the All sites page sends one now.

## On the server (for reference)

- Coolify service: project **OpenSEO**, image set by the `OPENSEO_IMAGE`
  environment variable.
- Auto-update: `openseo-image-watch.timer` (systemd) runs
  `/usr/local/bin/openseo-image-watch.sh` every 5 minutes; logs with
  `journalctl -t openseo-image-watch`.
- Switch back to the official image: delete `OPENSEO_IMAGE` in Coolify and
  restart (the compose file defaults to `ghcr.io/every-app/open-seo-standalone:latest`).
