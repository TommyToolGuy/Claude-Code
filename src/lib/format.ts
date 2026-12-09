export const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
export const usd = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
