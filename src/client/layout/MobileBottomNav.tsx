import { Link, useLocation } from "@tanstack/react-router";
import type { LinkOptions } from "@tanstack/react-router";
import {
  ChartLineUpIcon,
  ClipboardTextIcon,
  ListIcon,
  SquaresFourIcon,
  StackIcon,
  type Icon,
} from "@phosphor-icons/react";
import { cn } from "cn";
import { useSidebar } from "@/client/components/ui/sidebar";

// Our fork: a phone tab bar for the pages used most. Everything else stays
// in the sidebar, which "More" opens as a drawer.

type Tab = {
  label: string;
  icon: Icon;
  link: LinkOptions;
  /** Path prefix that marks the tab as the current page. */
  match: string;
  exact?: boolean;
};

function getTabs(projectId: string | null): Tab[] {
  if (!projectId) {
    return [
      {
        label: "Home",
        icon: SquaresFourIcon,
        link: { to: "/" },
        match: "/",
        exact: true,
      },
      {
        label: "All sites",
        icon: StackIcon,
        link: { to: "/sites" },
        match: "/sites",
      },
    ];
  }
  const base = `/p/${projectId}`;
  const params = { projectId };
  return [
    {
      label: "Dashboard",
      icon: SquaresFourIcon,
      link: { to: "/p/$projectId", params, search: {} },
      match: base,
      exact: true,
    },
    {
      label: "All sites",
      icon: StackIcon,
      link: { to: "/sites" },
      match: "/sites",
    },
    {
      label: "Search",
      icon: ChartLineUpIcon,
      link: { to: "/p/$projectId/search-performance", params, search: {} },
      match: `${base}/search-performance`,
    },
    {
      label: "Audit",
      icon: ClipboardTextIcon,
      link: { to: "/p/$projectId/audit", params, search: {} },
      match: `${base}/audit`,
    },
  ];
}

function isCurrent(pathname: string, tab: Tab) {
  const path = pathname.replace(/\/$/, "") || "/";
  return tab.exact ? path === tab.match : path.startsWith(tab.match);
}

const tabClass =
  "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium leading-none outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary";

export function MobileBottomNav({ projectId }: { projectId: string | null }) {
  const { pathname } = useLocation();
  const { openMobile, setOpenMobile } = useSidebar();
  const tabs = getTabs(projectId);
  const onTab = tabs.some((tab) => isCurrent(pathname, tab));

  return (
    <nav
      aria-label="Quick navigation"
      className="flex shrink-0 items-stretch gap-1 border-t border-border bg-card/95 px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
    >
      {tabs.map((tab) => {
        const current = isCurrent(pathname, tab);
        const TabIcon = tab.icon;
        return (
          <Link
            key={tab.label}
            {...tab.link}
            aria-current={current ? "page" : undefined}
            onClick={() => setOpenMobile(false)}
            className={cn(
              tabClass,
              current ? "text-primary" : "text-muted-foreground",
            )}
          >
            <TabIcon className="size-6" weight={current ? "fill" : "regular"} />
            <span className="max-w-full truncate">{tab.label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        aria-expanded={openMobile}
        aria-label="More pages"
        onClick={() => setOpenMobile(!openMobile)}
        className={cn(
          tabClass,
          openMobile || !onTab ? "text-primary" : "text-muted-foreground",
        )}
      >
        <ListIcon className="size-6" weight={openMobile ? "bold" : "regular"} />
        <span>More</span>
      </button>
    </nav>
  );
}
