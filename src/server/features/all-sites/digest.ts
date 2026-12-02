import { env } from "cloudflare:workers";
import { sendEmail, type EmailResult } from "@/server/email/resend";
import { APP_NAME } from "@/shared/brand";
import {
  buildPortfolio,
  writePortfolioSummary,
  type Portfolio,
} from "./portfolioSummary";
import { getSiteWeek, listSiteProjects, type SiteWeek } from "./siteSearch";

// Our fork: the daily traffic-drop alert and the Monday digest, both sent to
// ALERT_EMAIL_TO through Resend. Run from the daily cron in server.ts; the
// digest can also be sent on demand from the All sites page.

/** A site alerts when its weekly clicks fall this much... */
const DROP_RATIO = 0.3;
/** ...from at least this many, so tiny sites don't alert on noise. */
const MIN_PREVIOUS_CLICKS = 20;
/** One alert per site per week, however long the drop lasts. */
const ALERT_COOLDOWN_SECONDS = 60 * 60 * 24 * 6;

const APP_URL = "https://seo.accessibility.build";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function change(current: number, previous: number) {
  if (previous <= 0) return "new";
  const percent = Math.round(((current - previous) / previous) * 100);
  return `${percent >= 0 ? "+" : ""}${percent}%`;
}

function connectedWeeks(weeks: SiteWeek[]) {
  return weeks.flatMap((week) => (week.connected ? [week] : []));
}

/** Emails a list of sites whose weekly clicks dropped sharply. */
export async function runTrafficDropAlerts(): Promise<{ alerted: string[] }> {
  const sites = await listSiteProjects();
  const weeks = connectedWeeks(
    await Promise.all(sites.map((site) => getSiteWeek(site))),
  );
  const drops = [];
  for (const week of weeks) {
    const { clicks } = week.totals;
    const previous = week.prevTotals.clicks;
    if (previous < MIN_PREVIOUS_CLICKS || clicks > previous * (1 - DROP_RATIO))
      continue;
    const key = `all-sites:alert:clicks:${week.project.id}`;
    if (await env.KV.get(key)) continue;
    await env.KV.put(key, new Date().toISOString(), {
      expirationTtl: ALERT_COOLDOWN_SECONDS,
    });
    drops.push(week);
  }
  if (drops.length === 0) return { alerted: [] };

  const names = drops.map((week) => week.project.name);
  const lines = drops.map(
    (week) =>
      `${week.project.domain}: ${week.totals.clicks} clicks in the last 7 days, ` +
      `down from ${week.prevTotals.clicks} (${change(week.totals.clicks, week.prevTotals.clicks)})`,
  );
  await sendEmail({
    subject: `${APP_NAME}: traffic drop on ${names.join(", ")}`,
    text: `Google Search clicks fell sharply:\n\n${lines.join("\n")}\n\nOpen ${APP_URL}/sites`,
    html:
      `<p>Google Search clicks fell sharply:</p><ul>${lines
        .map((line) => `<li>${escapeHtml(line)}</li>`)
        .join("")}</ul>` +
      `<p><a href="${APP_URL}/sites">Open All sites</a></p>`,
  });
  return { alerted: names };
}

function digestBody(portfolio: Portfolio, summary: string | null) {
  const weeks = portfolio.weeks;
  const rows = weeks.map((week) => {
    const traffic = portfolio.traffic[week.project.id];
    const search = week.connected
      ? `${week.totals.clicks} clicks (${change(week.totals.clicks, week.prevTotals.clicks)}), ` +
        `${week.totals.impressions} impressions, position ${week.totals.position.toFixed(1)}`
      : "Search Console not connected";
    const sessions =
      traffic?.sessions != null
        ? `${traffic.sessions} organic sessions (28 days)`
        : null;
    return { name: week.project.name, search, sessions };
  });
  const allWins = connectedWeeks(weeks).flatMap((week) =>
    week.quickWins.map((win) => ({ site: week.project.name, ...win })),
  );
  allWins.sort((a, b) => b.impressions - a.impressions);
  const wins = allWins.slice(0, 8);
  const { spentUsd, capUsd } = portfolio.spend;
  const spend = `DataForSEO this month: $${spentUsd.toFixed(2)}${capUsd ? ` of $${capUsd}` : ""}`;

  const text = [
    summary ? `${summary}\n` : "",
    "Last 7 days, by site:",
    ...rows.map(
      (row) =>
        `- ${row.name}: ${row.search}${row.sessions ? `; ${row.sessions}` : ""}`,
    ),
    "",
    "Quick wins (ranking 5-20):",
    ...wins.map(
      (win) =>
        `- ${win.site}: "${win.query}" at ${win.position.toFixed(1)}, ${win.impressions} impressions (${win.page})`,
    ),
    "",
    spend,
    `${APP_URL}/sites`,
  ].join("\n");

  const html =
    (summary
      ? `<div style="white-space:pre-wrap;margin-bottom:16px">${escapeHtml(summary)}</div>`
      : "") +
    `<h3>Last 7 days, by site</h3><ul>${rows
      .map(
        (row) =>
          `<li><b>${escapeHtml(row.name)}</b>: ${escapeHtml(row.search)}${
            row.sessions ? `; ${escapeHtml(row.sessions)}` : ""
          }</li>`,
      )
      .join("")}</ul>` +
    `<h3>Quick wins (ranking 5–20)</h3><ul>${wins
      .map(
        (win) =>
          `<li><b>${escapeHtml(win.site)}</b>: “${escapeHtml(win.query)}” at ${win.position.toFixed(
            1,
          )}, ${win.impressions} impressions — <a href="${escapeHtml(win.page)}">${escapeHtml(
            win.page,
          )}</a></li>`,
      )
      .join("")}</ul>` +
    `<p>${escapeHtml(spend)}</p><p><a href="${APP_URL}/sites">Open All sites</a></p>`;
  return { text, html };
}

/** The weekly digest for one organization, or every site if none is given. */
export async function sendWeeklyDigest(
  organizationId?: string,
): Promise<EmailResult> {
  const portfolio = await buildPortfolio(organizationId);
  let summary: string | null = null;
  try {
    summary = await writePortfolioSummary(portfolio);
  } catch (error) {
    // No model key, or the model failed: the numbers still go out.
    console.warn("all-sites.digest-summary-failed", String(error));
  }
  const { text, html } = digestBody(portfolio, summary);
  const date = new Date().toISOString().slice(0, 10);
  return sendEmail({
    subject: `${APP_NAME} weekly digest · ${date}`,
    text,
    html,
  });
}
