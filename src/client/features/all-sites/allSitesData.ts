import type { UseQueryResult } from "@tanstack/react-query";
import type { ProjectSummary } from "@/client/features/projects/types";
import { formatCount } from "@/client/features/search-performance/SearchPerformanceColumns";
import type { getSearchPerformanceReport } from "@/serverFunctions/searchPerformance";
import type { getGa4DashboardReport } from "@/serverFunctions/ga4";
import type { getDashboardOverview } from "@/serverFunctions/dashboard";
import type { getAiVisibilityTrend } from "@/serverFunctions/ai-visibility";

export type SearchReport = Awaited<
  ReturnType<typeof getSearchPerformanceReport>
>;
export type TrafficReport = Awaited<ReturnType<typeof getGa4DashboardReport>>;
export type ConnectedSearch = Extract<SearchReport, { connected: true }>;
export type ConnectedTraffic = Extract<TrafficReport, { connected: true }>;

/** One site on the All sites page: its project and its two reports. */
export type SiteRow = {
  project: ProjectSummary;
  search: UseQueryResult<SearchReport>;
  traffic: UseQueryResult<TrafficReport>;
  audit: UseQueryResult<Awaited<ReturnType<typeof getDashboardOverview>>>;
  ai: UseQueryResult<Awaited<ReturnType<typeof getAiVisibilityTrend>>>;
};

export function connectedSearch(row: SiteRow) {
  const report = row.search.data;
  return report?.connected ? report : null;
}

export function connectedTraffic(row: SiteRow) {
  const report = row.traffic.data;
  return report?.connected ? report : null;
}

export function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

/** Null when no site reported the metric, so "no data" isn't shown as 0. */
export function sumNullable(values: (number | null)[]) {
  const present = values.filter((value): value is number => value !== null);
  return present.length > 0 ? sum(present) : null;
}

export function weightedPosition(
  totals: { impressions: number; position: number }[],
) {
  const withImpressions = totals.filter((t) => t.impressions > 0);
  const impressions = sum(withImpressions.map((t) => t.impressions));
  if (impressions === 0) return null;
  return (
    sum(withImpressions.map((t) => t.position * t.impressions)) / impressions
  );
}

/** Adds each site's daily series together, day by day. */
export function sumByDate(
  series: ({ date: string } & Record<string, unknown>)[][],
  keys: string[],
) {
  const totals = new Map<string, Record<string, number>>();
  for (const days of series) {
    for (const day of days) {
      const point = totals.get(day.date) ?? {};
      for (const key of keys) {
        const value = day[key];
        point[key] =
          (point[key] ?? 0) + (typeof value === "number" ? value : 0);
      }
      totals.set(day.date, point);
    }
  }
  const days = [...totals].map(([date, values]) => ({ date, ...values }));
  days.sort((a, b) => a.date.localeCompare(b.date));
  return days;
}

export function orDash(value: number | null) {
  return value === null ? "–" : formatCount(value);
}

export function round1(value: number) {
  return Math.round(value * 10) / 10;
}
