/**
 * Small single-series column chart (one hue, so no legend). Each column has a
 * hover/focus tooltip, and a table version is included for screen readers.
 */
export function ColumnChart({ title, data, valueLabel }: { title: string; data: { label: string; value: number }[]; valueLabel: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const ticks = [max, Math.round(max / 2), 0];
  return (
    <figure>
      <figcaption className="sr-only">{title}</figcaption>
      <div className="grid grid-cols-[auto_1fr] gap-3">
        <div aria-hidden className="flex h-44 flex-col justify-between text-right text-xs text-ink-muted tabular-nums">
          {ticks.map((t, i) => (
            <span key={i}>{t}</span>
          ))}
        </div>
        <div className="relative h-44 border-b border-line">
          <div className="absolute inset-x-0 top-0 border-t border-dashed border-line/70" />
          <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-line/70" />
          <div className="relative flex h-full items-end gap-1.5">
            {data.map((d) => (
              <div key={d.label} className="group relative flex h-full flex-1 items-end justify-center" tabIndex={0} role="img" aria-label={`${d.label}: ${d.value} ${valueLabel}`}>
                <div className="w-full max-w-10 rounded-t-[4px] bg-brand transition-colors group-hover:bg-navy group-focus:bg-navy" style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 2 : 0 }} />
                <div aria-hidden className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-lg bg-navy px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg group-hover:block group-focus:block">
                  <strong>{d.value}</strong> {valueLabel}
                  <br />
                  {d.label}
                </div>
              </div>
            ))}
          </div>
        </div>
        <span />
        <div aria-hidden className="flex gap-1.5 text-center text-[11px] text-ink-muted">
          {data.map((d) => (
            <span key={d.label} className="flex-1 truncate">
              {d.label}
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Period</th>
            <th>{valueLabel}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <td>{d.label}</td>
              <td>{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Horizontal bars for a ranked list (e.g. top ZIP codes). Values are always printed as text. */
export function RankedBars({ rows, empty }: { rows: { label: string; value: number }[]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-ink-muted">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate font-semibold text-navy">{r.label}</span>
          <span className="h-2.5 rounded-full bg-sky">
            <span className="block h-full rounded-full bg-brand" style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="tabular-nums text-ink-muted">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}
