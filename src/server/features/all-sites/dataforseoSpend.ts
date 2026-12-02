import { AppError } from "@/server/lib/errors";

// Our fork: a running total of DataForSEO spend for the calendar month (UTC),
// kept in KV and added to after every paid call, and an optional monthly cap
// (DATAFORSEO_MONTHLY_CAP_USD) checked before each one. Self-hosted OpenSEO
// has no metering of its own. KV writes can race, so this is a guard rail
// accurate to a call or two, not an invoice.

const KEEP_SECONDS = 60 * 60 * 24 * 400;

function monthKey(now = new Date()) {
  return `dataforseo:spend:${now.toISOString().slice(0, 7)}`;
}

// Read the Workers env directly (not via runtime-env, which DataForSEO unit
// tests mock): outside a Worker, and in the audit Worker that has no KV
// binding, nothing is recorded or capped.
async function workersEnv(): Promise<Cloudflare.Env | null> {
  try {
    return (await import("cloudflare:workers")).env;
  } catch {
    return null;
  }
}

async function kv(): Promise<KVNamespace | null> {
  return (await workersEnv())?.KV ?? null;
}

export async function getMonthlyDataforseoSpend(): Promise<number> {
  const store = await kv();
  if (!store) return 0;
  const value = Number(await store.get(monthKey()));
  return Number.isFinite(value) ? value : 0;
}

export async function recordDataforseoSpend(costUsd: unknown) {
  const store = await kv();
  if (!store || typeof costUsd !== "number" || !(costUsd > 0)) return;
  const spent = await getMonthlyDataforseoSpend();
  await store.put(monthKey(), String(spent + costUsd), {
    expirationTtl: KEEP_SECONDS,
  });
}

export async function getMonthlyCapUsd(): Promise<number | null> {
  const raw =
    process.env.DATAFORSEO_MONTHLY_CAP_USD ??
    (await workersEnv())?.DATAFORSEO_MONTHLY_CAP_USD;
  const cap = Number(raw);
  return Number.isFinite(cap) && cap > 0 ? cap : null;
}

/** Throws INSUFFICIENT_CREDITS once this month's spend reaches the cap. */
export async function assertUnderDataforseoCap() {
  const cap = await getMonthlyCapUsd();
  if (cap === null) return;
  const spent = await getMonthlyDataforseoSpend();
  if (spent >= cap) {
    throw new AppError(
      "INSUFFICIENT_CREDITS",
      `DataForSEO monthly cap of $${cap} reached ($${spent.toFixed(2)} spent this month)`,
      { provider: "dataforseo", cap: String(cap), spent: spent.toFixed(4) },
    );
  }
}
