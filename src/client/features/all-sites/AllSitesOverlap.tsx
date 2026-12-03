import { useQuery } from "@tanstack/react-query";
import { DataGrid, type GridColumn } from "@/client/components/optic";
import {
  formatCount,
  formatPosition,
} from "@/client/features/search-performance/SearchPerformanceColumns";
import { DashPanel, PanelError } from "@/client/features/dashboard/parts";
import { getAllSitesQueryOverlap } from "@/serverFunctions/allSites";

type Overlap = Awaited<ReturnType<typeof getAllSitesQueryOverlap>>[number];

/**
 * Searches where two or more of our sites show up in Google (last 28 days).
 * They split the clicks, so decide which page should own each search and
 * point the others at it. Free: Search Console only.
 */
export function AllSitesOverlap() {
  const query = useQuery({
    queryKey: ["allSitesQueryOverlap"],
    queryFn: () => getAllSitesQueryOverlap(),
    staleTime: 30 * 60_000,
  });
  const overlaps = query.data ?? [];

  return (
    <DashPanel
      id="all-sites-overlap"
      title="Sites competing with each other"
      meta={
        query.data ? `${overlaps.length} searches · last 28 days` : undefined
      }
      wide
    >
      {query.isError ? (
        <PanelError
          title="Couldn't compare the sites"
          error={query.error}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : !query.data ? (
        <div className="o-dash-chart-empty">
          Comparing searches across sites…
        </div>
      ) : overlaps.length === 0 ? (
        <div className="o-dash-chart-empty">
          None of your sites rank for the same searches.
        </div>
      ) : (
        <DataGrid
          label="Searches where two or more of your sites rank"
          columns={COLUMNS}
          rows={overlaps}
          getRowId={(overlap) => overlap.query}
        />
      )}
    </DashPanel>
  );
}

const COLUMNS: GridColumn<Overlap>[] = [
  {
    id: "query",
    header: "Search",
    width: "minmax(110px, 1fr)",
    cell: (overlap) => <span className="truncate">{overlap.query}</span>,
  },
  {
    id: "sites",
    header: "Sites (best position first)",
    width: "minmax(180px, 2fr)",
    cell: (overlap) => (
      <span className="truncate">
        {overlap.sites
          .map(
            (site) =>
              `${site.name} #${formatPosition(site.position)} · ${formatCount(site.clicks)} clicks`,
          )
          .join("  vs  ")}
      </span>
    ),
  },
  {
    id: "impressions",
    header: "Impressions",
    help: "Combined across the competing sites.",
    width: "110px",
    align: "end",
    hideBelow: 520,
    cell: (overlap) => formatCount(overlap.impressions),
  },
];
