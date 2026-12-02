import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchUserData } from "@/server/lib/dataforseo/appendix";
import { isEmailConfigured } from "@/server/email/resend";
import {
  getMonthlyCapUsd,
  getMonthlyDataforseoSpend,
} from "@/server/features/all-sites/dataforseoSpend";
import { sendWeeklyDigest } from "@/server/features/all-sites/digest";
import { getPortfolioSummary } from "@/server/features/all-sites/portfolioSummary";
import { getQueryOverlap } from "@/server/features/all-sites/siteSearch";
import { requireAuthenticatedContext } from "@/serverFunctions/middleware";

// Our fork: the organization-wide reads and actions behind the All sites page.

/** Searches where two or more of the organization's sites rank. Free (GSC). */
export const getAllSitesQueryOverlap = createServerFn({ method: "POST" })
  .middleware(requireAuthenticatedContext)
  .handler(async ({ context }) => getQueryOverlap(context.organizationId));

/** DataForSEO balance (free appendix call), this month's spend and the cap. */
export const getDataforseoUsage = createServerFn({ method: "POST" })
  .middleware(requireAuthenticatedContext)
  .handler(async () => {
    const [spentUsd, capUsd, balanceUsd] = await Promise.all([
      getMonthlyDataforseoSpend(),
      getMonthlyCapUsd(),
      fetchUserData()
        .then((data) => data?.money?.balance ?? null)
        // No key, or DataForSEO is down: show spend without the balance.
        .catch(() => null),
    ]);
    return {
      month: new Date().toISOString().slice(0, 7),
      spentUsd,
      capUsd,
      balanceUsd,
    };
  });

/** Today's AI read of every site, cached; `refresh` asks the model again. */
export const getAllSitesAiSummary = createServerFn({ method: "POST" })
  .middleware(requireAuthenticatedContext)
  .validator(z.object({ refresh: z.boolean() }))
  .handler(async ({ data, context }) =>
    getPortfolioSummary(context.organizationId, data.refresh),
  );

/** Whether the digest can be emailed (Resend key and recipient are set). */
export const getAllSitesEmailStatus = createServerFn({ method: "POST" })
  .middleware(requireAuthenticatedContext)
  .handler(async () => ({ configured: await isEmailConfigured() }));

/** Emails this week's digest now, the same one the Monday cron sends. */
export const sendAllSitesDigestNow = createServerFn({ method: "POST" })
  .middleware(requireAuthenticatedContext)
  .handler(async ({ context }) => sendWeeklyDigest(context.organizationId));
