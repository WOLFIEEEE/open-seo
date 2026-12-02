import { useQuery } from "@tanstack/react-query";
import { WalletIcon } from "@phosphor-icons/react";
import { DashPanel, PanelError, Stat } from "@/client/features/dashboard/parts";
import { getDataforseoUsage } from "@/serverFunctions/allSites";

function usd(value: number) {
  return `$${value.toFixed(2)}`;
}

/**
 * DataForSEO money at a glance: what's left on the account, what this month
 * has cost, and how close it is to the monthly cap that pauses paid checks.
 */
export function AllSitesSpend() {
  const query = useQuery({
    queryKey: ["dataforseoUsage"],
    queryFn: () => getDataforseoUsage(),
    staleTime: 5 * 60_000,
  });
  const usage = query.data;
  const share =
    usage?.capUsd != null ? Math.min(1, usage.spentUsd / usage.capUsd) : null;
  const capped = share !== null && share >= 1;

  return (
    <DashPanel
      id="all-sites-spend"
      title="DataForSEO spend"
      icon={<WalletIcon aria-hidden />}
      meta={usage ? `This month (${usage.month})` : undefined}
    >
      {query.isError ? (
        <PanelError
          title="Couldn't read DataForSEO usage"
          error={query.error}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : !usage ? (
        <div className="o-dash-chart-empty">Loading…</div>
      ) : (
        <div className="o-dash-body">
          <dl className="o-dash-stats">
            <Stat label="Spent this month" value={usd(usage.spentUsd)} />
            <Stat
              label="Monthly cap"
              value={usage.capUsd != null ? usd(usage.capUsd) : "None"}
              nil={usage.capUsd == null}
            />
            <Stat
              label="Account balance"
              value={usage.balanceUsd != null ? usd(usage.balanceUsd) : "–"}
              nil={usage.balanceUsd == null}
            />
          </dl>
          {share !== null ? (
            <div
              role="meter"
              aria-label="Share of the monthly cap used"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(share * 100)}
              className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--o-hover)]"
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${share * 100}%`,
                  background: capped
                    ? "var(--o-bad, #c0392b)"
                    : "var(--o-accent)",
                }}
              />
            </div>
          ) : null}
          <p className="mt-3 text-sm text-muted-foreground">
            {capped
              ? "Cap reached: paid checks (rank tracking, AI tracking, research) are paused until next month."
              : "Paid checks pause automatically when the cap is reached. Search Console, Analytics and audits stay free."}
          </p>
        </div>
      )}
    </DashPanel>
  );
}
