import "server-only";

type Provider = "OpenAI" | "Anthropic";
export async function providerCost(provider: Provider, start: Date) {
  const openai = provider === "OpenAI";
  const key = openai ? process.env.OPENAI_COSTS_ADMIN_KEY : process.env.ANTHROPIC_COSTS_ADMIN_KEY;
  const scope = openai ? process.env.OPENAI_COSTS_PROJECT_ID : process.env.ANTHROPIC_COSTS_WORKSPACE_ID;
  if (!key || !scope) return "Reporting credential and scope required";
  const url = new URL(openai ? "https://api.openai.com/v1/organization/costs" : "https://api.anthropic.com/v1/organizations/cost_report");
  url.searchParams.set("limit", "31");
  if (openai) {
    url.searchParams.set("start_time", String(start.getTime() / 1000));
    url.searchParams.set("project_ids", scope);
    url.searchParams.set("group_by", "project_id");
  } else {
    url.searchParams.set("starting_at", start.toISOString());
    url.searchParams.set("group_by[]", "workspace_id");
  }
  const headers: Record<string, string> = openai ? { Authorization: "Bearer " + key } : { "x-api-key": key, "anthropic-version": "2023-06-01" };
  try {
    let usd = 0;
    for (let page = 0; page < 8; page++) {
      const response = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(5000) });
      if (!response.ok) return "Report unavailable (HTTP " + response.status + ")";
      const body = await response.json();
      for (const bucket of body.data) for (const row of bucket.results) {
        if ((openai ? row.project_id : row.workspace_id) !== scope) continue;
        const currency = openai ? row.amount.currency : row.currency;
        const amount = Number(openai ? row.amount.value : row.amount);
        if (String(currency).toUpperCase() !== "USD" || !Number.isFinite(amount)) return "Unsupported billing currency or amount";
        usd += openai ? amount : amount / 100;
      }
      if (!body.has_more) return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(usd);
      if (!body.next_page) break;
      url.searchParams.set("page", body.next_page);
    }
    return "Report incomplete";
  } catch { return "Report temporarily unavailable"; }
}
