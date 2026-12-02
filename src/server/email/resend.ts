import { AppError } from "@/server/lib/errors";
import { getOptionalEnvValue } from "@/server/lib/runtime-env";

// Our fork: transactional email through Resend for the alert and digest
// emails. Needs RESEND_API_KEY and ALERT_EMAIL_TO; ALERT_EMAIL_FROM must be an
// address on a domain verified in Resend.

export type EmailResult =
  | { sent: true }
  | { sent: false; reason: "not_configured" };

export async function isEmailConfigured() {
  return Boolean(
    (await getOptionalEnvValue("RESEND_API_KEY")) &&
    (await getOptionalEnvValue("ALERT_EMAIL_TO")),
  );
}

export async function sendEmail(message: {
  subject: string;
  html: string;
  text: string;
}): Promise<EmailResult> {
  const apiKey = await getOptionalEnvValue("RESEND_API_KEY");
  const to = await getOptionalEnvValue("ALERT_EMAIL_TO");
  if (!apiKey || !to) return { sent: false, reason: "not_configured" };
  const from =
    (await getOptionalEnvValue("ALERT_EMAIL_FROM")) ??
    "Rankora <onboarding@resend.dev>";

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: to.split(",").map((address) => address.trim()),
      subject: message.subject,
      html: message.html,
      text: message.text,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const body = (await response.text()).slice(0, 300);
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      `Resend HTTP ${response.status}: ${body}`,
      { provider: "resend", providerStatus: String(response.status) },
    );
  }
  return { sent: true };
}
