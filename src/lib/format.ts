export const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
export const usd = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const daysUntil = (d: Date) => Math.ceil((d.getTime() - Date.now()) / 86_400_000);
