import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import {
  DataGrid,
  PageFrame,
  PageHead,
  Seg,
  SectionMessage,
} from "@/client/components/optic";
import { percentChange } from "@/client/components/MetricsTable";
import {
  formatCount,
  formatCtr,
  formatPosition,
} from "@/client/features/search-performance/SearchPerformanceColumns";
import {
  GoogleAnalyticsLogo,
  GoogleSearchConsoleLogo,
} from "@/client/features/integrations/GoogleProductLogos";
import { projectsQueryOptions } from "@/client/features/projects/projectQueries";
import { DashPanel, Delta, Stat } from "@/client/features/dashboard/parts";
import { Legend, TrendLines } from "@/client/features/dashboard/TrendLines";
import { getSearchPerformanceReport } from "@/serverFunctions/searchPerformance";
import { getGa4DashboardReport } from "@/serverFunctions/ga4";
import type { SearchPerformanceDateRange } from "@/types/schemas/search-performance";
import {
  type ConnectedSearch,
  type ConnectedTraffic,
  connectedSearch,
  connectedTraffic,
  orDash,
  round1,
  type SiteRow,
  sum,
  sumByDate,
  sumNullable,
  weightedPosition,
} from "./allSitesData";
import { SITE_COLUMNS } from "./AllSitesTable";

const RANGES: { value: SearchPerformanceDateRange; label: string }[] = [
  { value: "last_7_days", label: "7 days" },
  { value: "last_28_days", label: "28 days" },
  { value: "last_3_months", label: "3 months" },
];

const SEARCH_SERIES = [
  {
    key: "clicks",
    label: "Clicks",
    color: "var(--o-dash-c1)",
    format: formatCount,
  },
  {
    key: "impressions",
    label: "Impressions",
    color: "var(--o-dash-c2)",
    format: formatCount,
  },
];

const TRAFFIC_SERIES = [
  {
    key: "sessions",
    label: "Organic sessions",
    color: "var(--o-dash-c1)",
    format: formatCount,
  },
];

/**
 * Every project in one view: Google Search and organic traffic added up across
 * all sites, plus one row per site to compare them. Reuses the same reports as
 * each project's dashboard, so the numbers match it exactly.
 */
export function AllSitesPage() {
  const navigate = useNavigate();
  const [dateRange, setDateRange] =
    useState<SearchPerformanceDateRange>("last_28_days");
  const projectsQuery = useQuery(projectsQueryOptions());
  // Projects without a website (like an empty "Default") aren't sites.
  const projects = (projectsQuery.data ?? []).filter(
    (project) => project.domain,
  );

  const searchQueries = useQueries({
    queries: projects.map((project) => ({
      queryKey: ["allSitesGscReport", project.id, dateRange],
      queryFn: () =>
        getSearchPerformanceReport({
          data: { projectId: project.id, dateRange },
        }),
      staleTime: 10 * 60_000,
      placeholderData: keepPreviousData,
    })),
  });
  const trafficQueries = useQueries({
    queries: projects.map((project) => ({
      // Same key as the project dashboard's card, so they share the cache.
      queryKey: ["dashboardGa4Report", project.id],
      queryFn: () => getGa4DashboardReport({ data: { projectId: project.id } }),
      staleTime: 10 * 60_000,
    })),
  });

  const rows: SiteRow[] = projects.map((project, index) => ({
    project,
    search: searchQueries[index],
    traffic: trafficQueries[index],
  }));
  rows.sort(
    (a, b) =>
      (connectedSearch(b)?.totals.clicks ?? -1) -
      (connectedSearch(a)?.totals.clicks ?? -1),
  );

  const searchReports = rows.flatMap((row) => connectedSearch(row) ?? []);
  const trafficReports = rows.flatMap((row) => connectedTraffic(row) ?? []);
  const searchLoading = searchQueries.some((query) => query.isPending);
  const trafficLoading = trafficQueries.some((query) => query.isPending);
  const rangeLabel = RANGES.find((range) => range.value === dateRange)?.label;

  return (
    <div className="o-area-dashboard">
      <PageFrame
        head={
          <PageHead
            title="All sites"
            description={`${projects.length} sites combined. Google Search: last ${rangeLabel}. Organic traffic: last 28 days.`}
            actions={
              <Seg
                label="Date range"
                size="sm"
                options={RANGES}
                value={dateRange}
                onChange={setDateRange}
              />
            }
          />
        }
      >
        {projectsQuery.isError ? (
          <SectionMessage tone="bad" title="Couldn't load your projects." />
        ) : (
          <div className="o-dash-grid">
            <CombinedSearch
              reports={searchReports}
              loading={projectsQuery.isPending || searchLoading}
              connectedCount={searchReports.length}
              totalCount={projects.length}
              vs={`vs the previous ${rangeLabel}`}
            />
            <CombinedTraffic
              reports={trafficReports}
              loading={projectsQuery.isPending || trafficLoading}
              connectedCount={trafficReports.length}
              totalCount={projects.length}
            />
            <DashPanel id="all-sites-table" title="By site" wide>
              <DataGrid
                label="Search and traffic by site"
                columns={SITE_COLUMNS}
                rows={rows}
                getRowId={(row) => row.project.id}
                onRowOpen={(row) =>
                  void navigate({
                    to: "/p/$projectId",
                    params: { projectId: row.project.id },
                  })
                }
              />
            </DashPanel>
          </div>
        )}
      </PageFrame>
    </div>
  );
}

function CombinedSearch({
  reports,
  loading,
  connectedCount,
  totalCount,
  vs,
}: {
  reports: ConnectedSearch[];
  loading: boolean;
  connectedCount: number;
  totalCount: number;
  vs: string;
}) {
  const clicks = sum(reports.map((r) => r.totals.clicks));
  const prevClicks = sum(reports.map((r) => r.prevTotals.clicks));
  const impressions = sum(reports.map((r) => r.totals.impressions));
  const prevImpressions = sum(reports.map((r) => r.prevTotals.impressions));
  const ctr = impressions > 0 ? clicks / impressions : 0;
  const prevCtr = prevImpressions > 0 ? prevClicks / prevImpressions : 0;
  // Each site's average position weighted by its impressions, the same way
  // Search Console averages across queries.
  const position = weightedPosition(reports.map((r) => r.totals));
  const prevPosition = weightedPosition(reports.map((r) => r.prevTotals));
  const trend = sumByDate(
    reports.map((r) => r.trend),
    ["clicks", "impressions"],
  );

  return (
    <DashPanel
      id="all-sites-search"
      title="Google Search"
      icon={<GoogleSearchConsoleLogo />}
      meta={`${connectedCount} of ${totalCount} sites connected`}
    >
      {loading && reports.length === 0 ? (
        <div className="o-dash-chart-empty">Loading…</div>
      ) : reports.length === 0 ? (
        <div className="o-dash-chart-empty">
          No site has Search Console connected yet.
        </div>
      ) : (
        <div className="o-dash-body">
          <dl className="o-dash-stats">
            <Stat label="Clicks" value={formatCount(clicks)}>
              <Delta change={percentChange(clicks, prevClicks)} label={vs} />
            </Stat>
            <Stat label="Impressions" value={formatCount(impressions)}>
              <Delta
                change={percentChange(impressions, prevImpressions)}
                label={vs}
              />
            </Stat>
            <Stat label="Click-through rate" value={formatCtr(ctr)}>
              <Delta
                change={
                  prevImpressions > 0 ? round1((ctr - prevCtr) * 100) : null
                }
                unit=" pts"
                label={vs}
              />
            </Stat>
            <Stat
              label="Average position"
              value={position === null ? "–" : formatPosition(position)}
              nil={position === null}
            >
              <Delta
                change={
                  position !== null && prevPosition !== null
                    ? round1(position - prevPosition)
                    : null
                }
                unit=""
                lowerIsBetter
                label={vs}
              />
            </Stat>
          </dl>
          <div className="o-dash-chart-head">
            <h3 className="o-sub-title">Daily, all sites</h3>
            <Legend series={SEARCH_SERIES} />
          </div>
          <TrendLines
            series={SEARCH_SERIES}
            data={trend}
            label="Daily clicks and impressions from Google Search, all sites combined"
          />
        </div>
      )}
    </DashPanel>
  );
}

function CombinedTraffic({
  reports,
  loading,
  connectedCount,
  totalCount,
}: {
  reports: ConnectedTraffic[];
  loading: boolean;
  connectedCount: number;
  totalCount: number;
}) {
  const vs = "vs the previous 28 days";
  const sessions = sumNullable(reports.map((r) => r.totals.sessions));
  const prevSessions = sumNullable(reports.map((r) => r.prevTotals.sessions));
  const users = sumNullable(reports.map((r) => r.totals.activeUsers));
  const prevUsers = sumNullable(reports.map((r) => r.prevTotals.activeUsers));
  const keyEvents = sumNullable(reports.map((r) => r.totals.keyEvents));
  const prevKeyEvents = sumNullable(reports.map((r) => r.prevTotals.keyEvents));
  const trend = sumByDate(
    reports.map((r) => r.trend),
    ["sessions"],
  );

  return (
    <DashPanel
      id="all-sites-traffic"
      title="Organic traffic"
      icon={<GoogleAnalyticsLogo />}
      meta={`${connectedCount} of ${totalCount} sites connected`}
    >
      {loading && reports.length === 0 ? (
        <div className="o-dash-chart-empty">Loading…</div>
      ) : reports.length === 0 ? (
        <div className="o-dash-chart-empty">
          No site has Google Analytics connected yet.
        </div>
      ) : (
        <div className="o-dash-body">
          <dl className="o-dash-stats">
            <Stat label="Sessions" value={orDash(sessions)}>
              <Delta
                change={percentChange(sessions, prevSessions)}
                label={vs}
              />
            </Stat>
            <Stat label="Active users" value={orDash(users)}>
              <Delta change={percentChange(users, prevUsers)} label={vs} />
            </Stat>
            <Stat label="Key events" value={orDash(keyEvents)}>
              <Delta
                change={percentChange(keyEvents, prevKeyEvents)}
                label={vs}
              />
            </Stat>
          </dl>
          <div className="o-dash-chart-head">
            <h3 className="o-sub-title">Daily, connected sites</h3>
            <Legend series={TRAFFIC_SERIES} />
          </div>
          <TrendLines
            series={TRAFFIC_SERIES}
            data={trend}
            label="Daily organic sessions, connected sites combined"
          />
        </div>
      )}
    </DashPanel>
  );
}
