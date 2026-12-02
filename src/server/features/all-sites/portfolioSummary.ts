import { env } from "cloudflare:workers";
import { generateText } from "ai";
import { Ga4OrganicOverviewService } from "@/server/features/ga4/services/Ga4OrganicOverviewService";
import { Ga4ReportError } from "@/server/lib/ga4Errors";
import {
  buildChatAgentModel,
  requireOpenRouterAccess,
} from "@/server/lib/openrouter";
import { getOptionalEnvValue } from "@/server/lib/runtime-env";
import { getSiteWeek, listSiteProjects, type SiteWeek } from "./siteSearch";
import { getMonthlyCapUsd, getMonthlyDataforseoSpend } from "./dataforseoSpend";

// Our fork: one snapshot of every site (Search Console week over week,
// Analytics 28 days, DataForSEO spend) shared by the AI summary and the
// digest email.

export type SiteTraffic = {
  sessions: number | null;
  prevSessions: number | null;
};

export type Portfolio = {
  weeks: SiteWeek[];
  traffic: Record<string, SiteTraffic | null>;
  spend: { spentUsd: number; capUsd: number | null };
};

function sessionsOf(row: Record<string, string | number | null> | null) {
  return typeof row?.sessions === "number" ? row.sessions : null;
}

async function getSiteTraffic(projectId: string): Promise<SiteTraffic | null> {
  try {
    const overview = await Ga4OrganicOverviewService.getOrganicOverview({
      projectId,
    });
    return {
      sessions: sessionsOf(overview.current),
      prevSessions: sessionsOf(overview.previous),
    };
  } catch (error) {
    if (error instanceof Ga4ReportError) return null;
    throw error;
  }
}

export async function buildPortfolio(
  organizationId?: string,
): Promise<Portfolio> {
  const sites = await listSiteProjects(organizationId);
  const [weeks, traffic, spentUsd, capUsd] = await Promise.all([
    Promise.all(sites.map((site) => getSiteWeek(site))),
    Promise.all(
      sites.map(
        async (site) => [site.id, await getSiteTraffic(site.id)] as const,
      ),
    ),
    getMonthlyDataforseoSpend(),
    getMonthlyCapUsd(),
  ]);
  return {
    weeks,
    traffic: Object.fromEntries(traffic),
    spend: { spentUsd, capUsd },
  };
}

function factsFor(portfolio: Portfolio) {
  return portfolio.weeks.map((week) => ({
    site: week.project.domain,
    searchLast7Days: week.connected
      ? {
          clicks: week.totals.clicks,
          clicksPrevious7Days: week.prevTotals.clicks,
          impressions: week.totals.impressions,
          impressionsPrevious7Days: week.prevTotals.impressions,
          averagePosition: Number(week.totals.position.toFixed(1)),
          quickWins: week.quickWins.map((win) => ({
            query: win.query,
            page: win.page,
            position: Number(win.position.toFixed(1)),
            impressions: win.impressions,
          })),
        }
      : "Search Console not connected",
    organicSessionsLast28Days:
      portfolio.traffic[week.project.id] ?? "Analytics not connected",
  }));
}

/** A short plain-English read of the week, written by the configured model. */
export async function writePortfolioSummary(
  portfolio: Portfolio,
): Promise<string> {
  const model = buildChatAgentModel(
    await requireOpenRouterAccess(),
    await getOptionalEnvValue("OPENROUTER_MODEL"),
    "low",
  );
  const result = await generateText({
    model,
    maxOutputTokens: 1500,
    abortSignal: AbortSignal.timeout(90_000),
    system:
      "You are an SEO analyst writing a weekly note for the owner of several websites. " +
      "Use only the numbers given. Write 4-6 short bullet points in plain English: the overall " +
      "picture, the biggest gains and drops (with numbers), and 2-3 concrete next steps that name " +
      "a site, search and page from the quick wins. No headings, no preamble, no markdown tables.",
    prompt: JSON.stringify({ sites: factsFor(portfolio) }),
  });
  return result.text.trim();
}

type CachedSummary = { text: string; generatedAt: string };

/**
 * Today's summary for one organization, cached in KV so opening the page
 * doesn't call the model each time; `refresh` writes a new one.
 */
export async function getPortfolioSummary(
  organizationId: string,
  refresh: boolean,
): Promise<CachedSummary> {
  const key = `all-sites:summary:${organizationId}:${new Date().toISOString().slice(0, 10)}`;
  if (!refresh) {
    const cached = await env.KV.get<CachedSummary>(key, "json");
    if (cached) return cached;
  }
  const text = await writePortfolioSummary(
    await buildPortfolio(organizationId),
  );
  const summary = { text, generatedAt: new Date().toISOString() };
  await env.KV.put(key, JSON.stringify(summary), {
    expirationTtl: 60 * 60 * 36,
  });
  return summary;
}
