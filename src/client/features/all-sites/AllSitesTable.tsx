import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { GridColumn } from "@/client/components/optic";
import { percentChange } from "@/client/components/MetricsTable";
import {
  formatCount,
  formatCtr,
  formatPosition,
} from "@/client/features/search-performance/SearchPerformanceColumns";
import { DomainIcon } from "@/client/features/projects/optic/DomainIcon";
import { Delta } from "@/client/features/dashboard/parts";
import {
  type ConnectedSearch,
  type ConnectedTraffic,
  connectedSearch,
  connectedTraffic,
  orDash,
  type SiteRow,
} from "./allSitesData";

/** The By site table: one row per project, Search Console then Analytics. */
export const SITE_COLUMNS: GridColumn<SiteRow>[] = [
  {
    id: "site",
    header: "Site",
    width: "minmax(180px, 1.4fr)",
    cell: ({ project }) => (
      <span className="flex min-w-0 items-center gap-2">
        <DomainIcon domain={project.domain} name={project.name} />
        <Link
          to="/p/$projectId"
          params={{ projectId: project.id }}
          className="truncate"
          onClick={(event) => event.stopPropagation()}
        >
          {project.name}
        </Link>
      </span>
    ),
  },
  {
    id: "clicks",
    header: "Clicks",
    width: "minmax(110px, 1fr)",
    align: "end",
    cell: (row) =>
      searchCell(row, (report) => (
        <>
          {formatCount(report.totals.clicks)}{" "}
          <Delta
            change={percentChange(
              report.totals.clicks,
              report.prevTotals.clicks,
            )}
          />
        </>
      )),
  },
  {
    id: "impressions",
    header: "Impressions",
    width: "minmax(110px, 1fr)",
    align: "end",
    hideBelow: 640,
    cell: (row) =>
      searchCell(row, (report) => formatCount(report.totals.impressions)),
  },
  {
    id: "ctr",
    header: "CTR",
    width: "80px",
    align: "end",
    hideBelow: 760,
    cell: (row) => searchCell(row, (report) => formatCtr(report.totals.ctr)),
  },
  {
    id: "position",
    header: "Position",
    help: "Average position in Google Search, weighted by impressions.",
    width: "90px",
    align: "end",
    cell: (row) =>
      searchCell(row, (report) =>
        report.totals.impressions > 0
          ? formatPosition(report.totals.position)
          : "–",
      ),
  },
  {
    id: "sessions",
    header: "Sessions",
    help: "Organic sessions from Google Analytics, last 28 days.",
    width: "minmax(110px, 1fr)",
    align: "end",
    cell: (row) =>
      trafficCell(row, (report) => (
        <>
          {orDash(report.totals.sessions)}{" "}
          <Delta
            change={percentChange(
              report.totals.sessions,
              report.prevTotals.sessions,
            )}
          />
        </>
      )),
  },
  {
    id: "users",
    header: "Users",
    width: "90px",
    align: "end",
    hideBelow: 760,
    cell: (row) =>
      trafficCell(
        row,
        (report) => orDash(report.totals.activeUsers),
        <span className="o-nil">–</span>,
      ),
  },
  {
    id: "audit",
    header: "Audit issues",
    help: "Critical and warning issues in the latest site audit.",
    width: "110px",
    align: "end",
    hideBelow: 900,
    cell: (row) => {
      if (!row.audit.data) return <span className="o-nil">…</span>;
      const audit = row.audit.data.audit;
      if (!audit) return <span className="o-nil">No audit</span>;
      const serious = audit.topIssues.filter(
        (issue) => issue.severity !== "info",
      );
      const critical = serious
        .filter((issue) => issue.severity === "critical")
        .reduce((total, issue) => total + issue.count, 0);
      const total = serious.reduce((sum, issue) => sum + issue.count, 0);
      return (
        <Link
          to="/p/$projectId/audit"
          params={{ projectId: row.project.id }}
          search={{}}
          onClick={(event) => event.stopPropagation()}
        >
          {critical > 0 ? `${total} · ${critical} critical` : total}
        </Link>
      );
    },
  },
  {
    id: "ai",
    header: "AI mentions",
    help: "Share of tracked AI answers that mention the site, last 28 days.",
    width: "100px",
    align: "end",
    hideBelow: 1000,
    cell: (row) => {
      if (row.ai.isError) return <span className="o-nil">–</span>;
      if (!row.ai.data) return <span className="o-nil">…</span>;
      const rate = row.ai.data.mentions.current;
      return rate === null ? (
        <span className="o-nil">Not tracked</span>
      ) : (
        `${rate}%`
      );
    },
  },
];

function searchCell(
  row: SiteRow,
  render: (report: ConnectedSearch) => ReactNode,
) {
  if (row.search.isError) return <span className="o-nil">Error</span>;
  if (!row.search.data) return <span className="o-nil">…</span>;
  const report = connectedSearch(row);
  return report ? render(report) : <ConnectLink projectId={row.project.id} />;
}

function trafficCell(
  row: SiteRow,
  render: (report: ConnectedTraffic) => ReactNode,
  notConnected: ReactNode = <ConnectLink projectId={row.project.id} />,
) {
  if (row.traffic.isError) return <span className="o-nil">Error</span>;
  if (!row.traffic.data) return <span className="o-nil">…</span>;
  const report = connectedTraffic(row);
  return report ? render(report) : notConnected;
}

function ConnectLink({ projectId }: { projectId: string }) {
  return (
    <Link
      to="/p/$projectId/settings/integrations"
      params={{ projectId }}
      className="o-nil"
      onClick={(event) => event.stopPropagation()}
    >
      Not connected
    </Link>
  );
}
