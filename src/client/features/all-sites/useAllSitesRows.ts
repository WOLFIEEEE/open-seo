import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { projectsQueryOptions } from "@/client/features/projects/projectQueries";
import { aiTrendQueryOptions } from "@/client/features/ai-visibility/shared";
import { getSearchPerformanceReport } from "@/serverFunctions/searchPerformance";
import { getGa4DashboardReport } from "@/serverFunctions/ga4";
import { getDashboardOverview } from "@/serverFunctions/dashboard";
import type { SearchPerformanceDateRange } from "@/types/schemas/search-performance";
import { connectedSearch, type SiteRow } from "./allSitesData";

const STALE = 10 * 60_000;

/**
 * Every site's reports for the All sites page: Search Console for the chosen
 * range, Analytics, the latest audit and AI mentions. Query keys match each
 * project's own dashboard where they can, so the two share a cache.
 */
export function useAllSitesRows(dateRange: SearchPerformanceDateRange) {
  const projectsQuery = useQuery(projectsQueryOptions());
  // Projects without a website (like an empty "Default") aren't sites.
  const projects = (projectsQuery.data ?? []).filter(
    (project) => project.domain,
  );

  const search = useQueries({
    queries: projects.map((project) => ({
      queryKey: ["allSitesGscReport", project.id, dateRange],
      queryFn: () =>
        getSearchPerformanceReport({
          data: { projectId: project.id, dateRange },
        }),
      staleTime: STALE,
      placeholderData: keepPreviousData,
    })),
  });
  const traffic = useQueries({
    queries: projects.map((project) => ({
      queryKey: ["dashboardGa4Report", project.id],
      queryFn: () => getGa4DashboardReport({ data: { projectId: project.id } }),
      staleTime: STALE,
    })),
  });
  const audit = useQueries({
    queries: projects.map((project) => ({
      queryKey: ["dashboardOverview", project.id],
      queryFn: () => getDashboardOverview({ data: { projectId: project.id } }),
      staleTime: STALE,
    })),
  });
  const ai = useQueries({
    queries: projects.map((project) => ({
      ...aiTrendQueryOptions(project.id, 28),
      staleTime: STALE,
    })),
  });

  const rows: SiteRow[] = projects.map((project, index) => ({
    project,
    search: search[index],
    traffic: traffic[index],
    audit: audit[index],
    ai: ai[index],
  }));
  rows.sort(
    (a, b) =>
      (connectedSearch(b)?.totals.clicks ?? -1) -
      (connectedSearch(a)?.totals.clicks ?? -1),
  );

  return {
    projectsQuery,
    projects,
    rows,
    searchLoading: search.some((query) => query.isPending),
    trafficLoading: traffic.some((query) => query.isPending),
  };
}
