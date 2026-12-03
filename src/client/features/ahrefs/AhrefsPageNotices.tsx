import { useQuery } from "@tanstack/react-query";
import { projectsQueryOptions } from "@/client/features/projects/projectQueries";
import {
  AHREFS_SITE_AUDIT_URL,
  AhrefsNotice,
  ahrefsBacklinksUrl,
  ahrefsOverviewUrl,
  isOwnDomain,
} from "./AhrefsNotice";

// Our fork: the "free in Ahrefs" notices at the top of the pages that overlap
// with Ahrefs' free tier. Each page adds one line; the wording lives here.

function useProjectDomains(projectId: string) {
  const projects = useQuery(projectsQueryOptions()).data ?? [];
  const domains = projects.map((project) => project.domain);
  const current = projects.find((project) => project.id === projectId)?.domain;
  return { domains, current: current ?? null };
}

/** Backlinks: own sites are free in Ahrefs; this page is for competitors. */
export function BacklinksAhrefsNotice({
  projectId,
  target,
}: {
  projectId: string;
  target?: string | null;
}) {
  const { domains, current } = useProjectDomains(projectId);
  if (target && isOwnDomain(target, domains)) {
    return (
      <AhrefsNotice href={ahrefsBacklinksUrl(target)}>
        This is one of your own sites. Ahrefs&rsquo; free tier shows its
        backlinks, new and lost links and broken links at no cost, so check them
        there and save this page&rsquo;s DataForSEO credits for competitors.
      </AhrefsNotice>
    );
  }
  if (target) return null;
  return (
    <AhrefsNotice href={current ? ahrefsBacklinksUrl(current) : undefined}>
      For your own sites, Ahrefs&rsquo; free tier shows every backlink, new and
      lost links and broken links at no cost. Use this page for competitors and
      other sites, which that free tier can&rsquo;t look up.
    </AhrefsNotice>
  );
}

/** Domain Overview: own-site keywords are free in Ahrefs. */
export function DomainAhrefsNotice({
  projectId,
  target,
}: {
  projectId: string;
  target?: string | null;
}) {
  const { domains, current } = useProjectDomains(projectId);
  if (target && isOwnDomain(target, domains)) {
    return (
      <AhrefsNotice href={ahrefsOverviewUrl(target)}>
        This is one of your own sites. Ahrefs&rsquo; free tier shows its organic
        keywords, top pages and traffic at no cost, and GSC Insights here has
        your real Google numbers.
      </AhrefsNotice>
    );
  }
  if (target) return null;
  return (
    <AhrefsNotice href={current ? ahrefsOverviewUrl(current) : undefined}>
      For your own sites, Ahrefs&rsquo; free tier shows organic keywords, top
      pages and traffic at no cost. Use this page for competitors, which that
      free tier can&rsquo;t look up.
    </AhrefsNotice>
  );
}

/** Site Audit: Ahrefs crawls far more pages free; ours adds accessibility. */
export function AuditAhrefsNotice() {
  return (
    <AhrefsNotice href={AHREFS_SITE_AUDIT_URL}>
      Ahrefs&rsquo; free tier crawls up to 5,000 pages a month per verified site
      with its full set of technical checks. Use it for big crawls;
      Rankora&rsquo;s audit adds accessibility checks (form labels, empty links
      and buttons, page language) that Ahrefs doesn&rsquo;t focus on.
    </AhrefsNotice>
  );
}
