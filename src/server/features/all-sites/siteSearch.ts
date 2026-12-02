import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { projects } from "@/db/schema";
import {
  GscNotConnectedError,
  GscService,
  isExpectedGrantFailure,
} from "@/server/features/gsc/services/GscService";
import { resolveDateRange } from "@/server/features/gsc/searchAnalytics";
import {
  buildStrikingDistanceRows,
  previousPeriod,
  sumSearchTotals,
} from "@/server/features/gsc/searchPerformanceReport";

// Our fork: Search Console reads across every site, for the All sites page,
// the alert and digest emails, and the AI summary. All first-party GSC data,
// free.

export type SiteProject = {
  id: string;
  name: string;
  domain: string;
  organizationId: string;
};

type SearchTotals = ReturnType<typeof sumSearchTotals>;
type QuickWin = ReturnType<typeof buildStrikingDistanceRows>[number];

export type SiteWeek =
  | { project: SiteProject; connected: false }
  | {
      project: SiteProject;
      connected: true;
      totals: SearchTotals;
      prevTotals: SearchTotals;
      quickWins: QuickWin[];
    };

/** Live projects that have a website, in one organization or all of them. */
export async function listSiteProjects(
  organizationId?: string,
): Promise<SiteProject[]> {
  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      domain: projects.domain,
      organizationId: projects.organizationId,
    })
    .from(projects)
    .where(
      and(
        isNull(projects.archivedAt),
        isNotNull(projects.domain),
        organizationId
          ? eq(projects.organizationId, organizationId)
          : undefined,
      ),
    )
    .orderBy(asc(projects.name));
  return rows.flatMap((row) =>
    row.domain ? [{ ...row, domain: row.domain }] : [],
  );
}

function isNotConnected(error: unknown) {
  return error instanceof GscNotConnectedError || isExpectedGrantFailure(error);
}

/** The last 7 days against the 7 before, plus the top quick wins. */
export async function getSiteWeek(project: SiteProject): Promise<SiteWeek> {
  const { startDate, endDate } = resolveDateRange({ dateRange: "last_7_days" });
  const prev = previousPeriod(startDate, endDate);
  const base = { projectId: project.id, type: "web" as const };
  try {
    const [current, previous, queryPages] = await Promise.all([
      GscService.getPerformance({
        ...base,
        startDate,
        endDate,
        dimensions: ["date"],
      }),
      GscService.getPerformance({
        ...base,
        startDate: prev.startDate,
        endDate: prev.endDate,
        dimensions: ["date"],
      }),
      GscService.getPerformance({
        ...base,
        startDate,
        endDate,
        dimensions: ["query", "page"],
        rowLimit: 5000,
      }),
    ]);
    return {
      project,
      connected: true,
      totals: sumSearchTotals(current.rows),
      prevTotals: sumSearchTotals(previous.rows),
      quickWins: buildStrikingDistanceRows(queryPages.rows, 5),
    };
  } catch (error) {
    if (isNotConnected(error)) return { project, connected: false };
    throw error;
  }
}

export type QueryOverlap = {
  query: string;
  impressions: number;
  sites: {
    projectId: string;
    name: string;
    domain: string;
    clicks: number;
    impressions: number;
    position: number;
  }[];
};

const OVERLAP_LIMIT = 50;

/**
 * Searches where two or more of our own sites show up in Google over the last
 * 28 days: they split the clicks, so one page should own each search. Biggest
 * combined audience first.
 */
export async function getQueryOverlap(
  organizationId: string,
): Promise<QueryOverlap[]> {
  const sites = await listSiteProjects(organizationId);
  const { startDate, endDate } = resolveDateRange({
    dateRange: "last_28_days",
  });
  const perSite = await Promise.all(
    sites.map(async (site) => {
      try {
        const result = await GscService.getPerformance({
          projectId: site.id,
          type: "web",
          startDate,
          endDate,
          dimensions: ["query"],
          rowLimit: 2000,
        });
        return { site, rows: result.rows };
      } catch (error) {
        if (isNotConnected(error)) return { site, rows: [] };
        throw error;
      }
    }),
  );

  const byQuery = new Map<string, QueryOverlap["sites"]>();
  for (const { site, rows } of perSite) {
    for (const row of rows) {
      const query = row.keys?.[0];
      if (!query) continue;
      const entries = byQuery.get(query) ?? [];
      entries.push({
        projectId: site.id,
        name: site.name,
        domain: site.domain,
        clicks: row.clicks,
        impressions: row.impressions,
        position: row.position,
      });
      byQuery.set(query, entries);
    }
  }

  const overlaps: QueryOverlap[] = [];
  for (const [query, entries] of byQuery) {
    if (entries.length < 2) continue;
    entries.sort((a, b) => a.position - b.position);
    overlaps.push({
      query,
      impressions: entries.reduce(
        (total, entry) => total + entry.impressions,
        0,
      ),
      sites: entries,
    });
  }
  overlaps.sort((a, b) => b.impressions - a.impressions);
  return overlaps.slice(0, OVERLAP_LIMIT);
}
