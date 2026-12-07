export type WeeklyHours = Partial<Record<DayKey, [string, string][]>>;
export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export const DAYS: { key: DayKey; label: string; short: string }[] = [
  { key: "mon", label: "Monday", short: "Mon" },
  { key: "tue", label: "Tuesday", short: "Tue" },
  { key: "wed", label: "Wednesday", short: "Wed" },
  { key: "thu", label: "Thursday", short: "Thu" },
  { key: "fri", label: "Friday", short: "Fri" },
  { key: "sat", label: "Saturday", short: "Sat" },
  { key: "sun", label: "Sunday", short: "Sun" },
];

function to12h(t: string) {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return m ? `${hour}:${String(m).padStart(2, "0")} ${suffix}` : `${hour} ${suffix}`;
}

export function formatRanges(ranges: [string, string][] | undefined) {
  if (!ranges || ranges.length === 0) return "Closed";
  return ranges.map(([a, b]) => `${to12h(a)} – ${to12h(b)}`).join(", ");
}

/** Short summary like "Mon–Thu 8 AM – 5 PM · Sat 8 AM – 2 PM". */
export function summarizeHours(hours: WeeklyHours | null) {
  if (!hours) return null;
  const groups: { from: string; to: string; text: string }[] = [];
  for (const d of DAYS) {
    const text = formatRanges(hours[d.key]);
    if (text === "Closed") continue;
    const last = groups[groups.length - 1];
    const prevIdx = last ? DAYS.findIndex((x) => x.short === last.to) : -2;
    if (last && last.text === text && DAYS[prevIdx + 1]?.key === d.key) last.to = d.short;
    else groups.push({ from: d.short, to: d.short, text });
  }
  return groups.map((g) => `${g.from === g.to ? g.from : `${g.from}–${g.to}`} ${g.text}`).join(" · ");
}
