import type { SiteRow } from "./allSitesData";
import { SITE_COLUMNS } from "./AllSitesTable";

const [SITE_COLUMN, ...STAT_COLUMNS] = SITE_COLUMNS;

/**
 * The By site table as one card per site, for phones: the name on top and
 * every column as a labelled value below, two to a row. Reuses the table's
 * column definitions so the two never drift apart.
 */
export function AllSitesSiteCards({ rows }: { rows: SiteRow[] }) {
  return (
    <ul className="divide-y divide-[var(--o-line)] border-t border-[var(--o-line)]">
      {rows.map((row) => (
        <li key={row.project.id} className="px-[var(--o-pad)] py-3">
          <div className="text-[15px] font-medium">{SITE_COLUMN.cell(row)}</div>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
            {STAT_COLUMNS.map((column) => (
              <div key={column.id} className="min-w-0">
                <dt className="text-xs text-[var(--o-ink-3)]">
                  {column.header}
                </dt>
                <dd className="mt-0.5 text-sm tabular-nums break-words">
                  {column.cell(row)}
                </dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}
