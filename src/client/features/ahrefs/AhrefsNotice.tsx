import type { ReactNode } from "react";
import { ArrowSquareOutIcon, InfoIcon } from "@phosphor-icons/react";

// Our fork: Ahrefs' free tier (Ahrefs Webmaster Tools) already covers some of
// what this app does for your own verified sites, at no cost. Where it does,
// we point there instead of spending DataForSEO credits on the same data, and
// keep this app for what that free tier can't do (competitors, keyword
// research, rank and AI tracking, the combined view, accessibility checks).

/**
 * Own-site backlinks come from Ahrefs instead of paid DataForSEO calls. Read
 * where the dashboard decides, so flipping this restores the original panels.
 */
export const OWN_SITE_LINKS_IN_AHREFS = true;

const AHREFS_FREE_URL = "https://ahrefs.com/webmaster-tools";

function host(domain: string) {
  return domain
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
}

export function ahrefsBacklinksUrl(domain: string) {
  return `https://app.ahrefs.com/v2-site-explorer/backlinks/subdomains?target=${encodeURIComponent(host(domain))}`;
}

export function ahrefsOverviewUrl(domain: string) {
  return `https://app.ahrefs.com/v2-site-explorer/overview?target=${encodeURIComponent(host(domain))}`;
}

export const AHREFS_SITE_AUDIT_URL = "https://app.ahrefs.com/site-audit";

/** True when `target` is one of the given project domains (ignoring www). */
export function isOwnDomain(
  target: string | null | undefined,
  domains: Array<string | null | undefined>,
) {
  if (!target) return false;
  const wanted = host(target);
  return domains.some((domain) => domain && host(domain) === wanted);
}

function Links({ href, label }: { href?: string; label: string }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="o-btn o-btn-quiet o-sm"
        >
          {label}
          <ArrowSquareOutIcon aria-hidden />
          <span className="o-sr">(opens Ahrefs in a new tab)</span>
        </a>
      ) : null}
      <a
        href={AHREFS_FREE_URL}
        target="_blank"
        rel="noreferrer"
        className="text-xs text-[var(--o-ink-3)] underline-offset-2 hover:underline"
      >
        Set up Ahrefs free
        <span className="o-sr"> (opens in a new tab)</span>
      </a>
    </span>
  );
}

/** A quiet strip above a page's content: "free in Ahrefs, view it there". */
export function AhrefsNotice({
  children,
  href,
  label = "Open in Ahrefs",
}: {
  children: ReactNode;
  href?: string;
  label?: string;
}) {
  return (
    <aside
      aria-label="Free in Ahrefs"
      className="o-panel o-thick mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-[var(--o-pad)] py-3 text-sm"
    >
      <InfoIcon aria-hidden className="size-4 shrink-0 text-[var(--o-ink-3)]" />
      <p className="min-w-[200px] flex-1 text-[var(--o-ink-2)]">
        <strong className="font-medium text-[var(--o-ink)]">
          Free in Ahrefs.{" "}
        </strong>
        {children}
      </p>
      <Links href={href} label={label} />
    </aside>
  );
}

/** The same message as a dashboard panel, in place of a paid one. */
export function AhrefsPanel({
  id,
  title,
  children,
  href,
  label = "Open in Ahrefs",
}: {
  id: string;
  title: string;
  children: ReactNode;
  href?: string;
  label?: string;
}) {
  return (
    <section
      id={id}
      className="o-panel o-thick o-cast o-dash-panel"
      aria-labelledby={`${id}-title`}
    >
      <header className="o-dash-head">
        <h2 className="o-panel-title" id={`${id}-title`}>
          {title}
        </h2>
        <span className="o-dash-meta">Free in Ahrefs</span>
      </header>
      <div className="o-dash-body flex flex-col items-start gap-3 text-sm text-[var(--o-ink-2)]">
        <p>{children}</p>
        <Links href={href} label={label} />
      </div>
    </section>
  );
}
