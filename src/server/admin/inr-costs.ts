import "server-only";

type Quote = { rate: number; date: string };
// Last verified reference rate. The date is shown even when the feed is unavailable.
let lastQuote: Quote = { rate: 92.78, date: "2026-12-10" };

export async function getInrQuote(): Promise<Quote> {
  try {
    const response = await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR", {
      next: { revalidate: 6 * 3600 }, signal: AbortSignal.timeout(4000),
    });
    if (response.ok) {
      const quote = await response.json();
      if (quote.base === "USD" && /^\d{4}-\d{2}-\d{2}$/.test(quote.date) && quote.date >= lastQuote.date &&
          Number.isFinite(quote.rates?.INR) && quote.rates.INR > 0) {
        lastQuote = { date: quote.date, rate: quote.rates.INR };
      }
    }
  } catch { /* Use the most recent dated quote. */ }
  return lastQuote;
}

export function costInRupees(dollars: number | string | null, quote: Quote) {
  if (typeof dollars !== "number") return dollars ?? "—";
  const rupees = dollars * quote.rate;
  if (rupees > 0 && rupees < 0.01) return "< ₹0.01";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(rupees);
}
