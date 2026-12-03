import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowClockwiseIcon,
  EnvelopeSimpleIcon,
  SparkleIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Btn } from "@/client/components/optic";
import { Markdown } from "@/client/components/Markdown";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { DashPanel, PanelError } from "@/client/features/dashboard/parts";
import {
  getAllSitesAiSummary,
  getAllSitesEmailStatus,
  sendAllSitesDigestNow,
} from "@/serverFunctions/allSites";

const SUMMARY_KEY = ["allSitesAiSummary"];

/**
 * A short read of every site, written by the AI model on your key: what
 * moved and what to do next. Cached for the day; Refresh writes a new one.
 * Also sends the weekly digest email on demand.
 */
export function AllSitesAiSummary() {
  const queryClient = useQueryClient();
  const summaryQuery = useQuery({
    queryKey: SUMMARY_KEY,
    queryFn: () => getAllSitesAiSummary({ data: { refresh: false } }),
    staleTime: 60 * 60_000,
    retry: false,
  });
  const refresh = useMutation({
    mutationFn: () => getAllSitesAiSummary({ data: { refresh: true } }),
    onSuccess: (summary) => queryClient.setQueryData(SUMMARY_KEY, summary),
    onError: (error) => toast.error(getStandardErrorMessage(error)),
  });
  const emailStatus = useQuery({
    queryKey: ["allSitesEmailStatus"],
    queryFn: () => getAllSitesEmailStatus(),
  });
  const sendDigest = useMutation({
    mutationFn: () => sendAllSitesDigestNow(),
    onSuccess: (result) =>
      result.sent
        ? toast.success("Digest sent. Check your inbox.")
        : toast.error("Email isn't set up yet: add RESEND_API_KEY in Coolify."),
    onError: (error) => toast.error(getStandardErrorMessage(error)),
  });

  const summary = summaryQuery.data;
  const emailReady = emailStatus.data?.configured === true;

  return (
    <DashPanel
      id="all-sites-ai-summary"
      title="This week, in brief"
      icon={<SparkleIcon aria-hidden />}
      meta={
        summary
          ? `Written ${new Date(summary.generatedAt).toLocaleString(undefined, {
              weekday: "short",
              hour: "numeric",
              minute: "2-digit",
            })}`
          : undefined
      }
      action={
        <span className="fork-dash-actions flex items-center gap-2">
          <Btn
            size="sm"
            variant="quiet"
            icon={<EnvelopeSimpleIcon aria-hidden />}
            disabled={!emailReady || sendDigest.isPending}
            title={
              emailReady
                ? "Email this week's digest now"
                : "Add RESEND_API_KEY and ALERT_EMAIL_TO in Coolify to send email"
            }
            onClick={() => sendDigest.mutate()}
          >
            {sendDigest.isPending ? "Sending…" : "Email digest"}
          </Btn>
          <Btn
            size="sm"
            variant="quiet"
            icon={<ArrowClockwiseIcon aria-hidden />}
            disabled={refresh.isPending || summaryQuery.isPending}
            onClick={() => refresh.mutate()}
          >
            {refresh.isPending ? "Writing…" : "Refresh"}
          </Btn>
        </span>
      }
      wide
    >
      {summaryQuery.isError ? (
        <PanelError
          title="Couldn't write the summary"
          error={summaryQuery.error}
          retrying={summaryQuery.isFetching}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : !summary ? (
        <div className="o-dash-chart-empty">Reading every site…</div>
      ) : (
        <div className="o-dash-body">
          <Markdown>{summary.text}</Markdown>
        </div>
      )}
    </DashPanel>
  );
}
