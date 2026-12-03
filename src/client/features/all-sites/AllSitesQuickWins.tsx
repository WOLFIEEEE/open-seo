import { DataGrid, type GridColumn } from "@/client/components/optic";
import {
  formatCount,
  formatPosition,
} from "@/client/features/search-performance/SearchPerformanceColumns";
import { DomainIcon } from "@/client/features/projects/optic/DomainIcon";
import { DashPanel, ExternalPage } from "@/client/features/dashboard/parts";
import { connectedSearch, type SiteRow } from "./allSitesData";

type QuickWin = {
  id: string;
  site: SiteRow["project"];
  query: string;
  page: string;
  impressions: number;
  clicks: number;
  position: number;
};

const LIMIT = 50;

/**
 * Searches where one of our sites already ranks 5th to 20th, across every
 * site, biggest audience first: the pages where a content edit most plausibly
 * moves onto page one. Uses the striking-distance rows each site's Search
 * Console report already returns, so it costs nothing extra.
 */
export function AllSitesQuickWins({ rows }: { rows: SiteRow[] }) {
  const wins: QuickWin[] = rows.flatMap((row) =>
    (connectedSearch(row)?.strikingDistance ?? []).map((item) => ({
      id: `${row.project.id}:${item.query}`,
      site: row.project,
      ...item,
    })),
  );
  wins.sort((a, b) => b.impressions - a.impressions);

  return (
    <DashPanel
      id="all-sites-quick-wins"
      title="Quick wins"
      meta={`Ranking 5–20 · top ${Math.min(LIMIT, wins.length)} of ${wins.length}`}
      wide
    >
      {wins.length === 0 ? (
        <div className="o-dash-chart-empty">
          No searches ranking 5th to 20th yet.
        </div>
      ) : (
        <DataGrid
          label="Searches ranking 5th to 20th across all sites"
          columns={COLUMNS}
          rows={wins.slice(0, LIMIT)}
          getRowId={(win) => win.id}
        />
      )}
    </DashPanel>
  );
}

const COLUMNS: GridColumn<QuickWin>[] = [
  {
    id: "query",
    header: "Search",
    width: "minmax(120px, 1.4fr)",
    cell: (win) => <span className="truncate">{win.query}</span>,
  },
  {
    id: "site",
    header: "Site",
    width: "minmax(130px, 0.8fr)",
    hideBelow: 700,
    cell: ({ site }) => (
      <span className="flex min-w-0 items-center gap-2">
        <DomainIcon domain={site.domain} name={site.name} />
        <span className="truncate">{site.name}</span>
      </span>
    ),
  },
  {
    id: "page",
    header: "Page",
    width: "minmax(160px, 1.2fr)",
    hideBelow: 900,
    cell: (win) => <ExternalPage url={win.page} />,
  },
  {
    id: "position",
    header: "Position",
    width: "76px",
    align: "end",
    cell: (win) => formatPosition(win.position),
  },
  {
    id: "impressions",
    header: "Impressions",
    help: "How often Google showed the page for this search in the period.",
    width: "100px",
    align: "end",
    cell: (win) => formatCount(win.impressions),
  },
  {
    id: "clicks",
    header: "Clicks",
    width: "70px",
    hideBelow: 480,
    align: "end",
    cell: (win) => formatCount(win.clicks),
  },
];
