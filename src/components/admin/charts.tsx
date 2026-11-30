/* Lightweight, dependency-free SVG charts (server-rendered). */

type Point = { label: string; value: number };

function niceMax(v: number) {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * exp;
}

function short(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(Math.round(n));
}

export function AreaChart({
  points,
  color = "#8b5cf6",
  height = 240,
  format = short,
  id,
}: {
  points: Point[];
  color?: string;
  height?: number;
  format?: (n: number) => string;
  id: string;
}) {
  const W = 720;
  const H = height;
  const pad = { l: 44, r: 12, t: 12, b: 28 };
  const max = niceMax(Math.max(...points.map((p) => p.value), 0));
  const n = Math.max(points.length - 1, 1);
  const x = (i: number) => pad.l + (i / n) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`;
  const every = Math.max(1, Math.ceil(points.length / 8));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Trend chart">
      <defs>
        <linearGradient id={`g-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <g key={f}>
          <line x1={pad.l} x2={W - pad.r} y1={y(max * f)} y2={y(max * f)} stroke="#ece3df" strokeDasharray={f ? "4 4" : undefined} />
          <text x={pad.l - 8} y={y(max * f) + 4} textAnchor="end" fontSize="11" fill="#7a706b">{format(max * f)}</text>
        </g>
      ))}
      {points.length > 0 ? (
        <>
          <path d={area} fill={`url(#g-${id})`} />
          <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={x(i)} cy={y(p.value)} r={points.length > 40 ? 0 : 3.5} fill="#fff" stroke={color} strokeWidth="2">
                <title>{`${p.label}: ${format(p.value)}`}</title>
              </circle>
              <rect x={x(i) - 6} y={pad.t} width="12" height={H - pad.t - pad.b} fill="transparent">
                <title>{`${p.label}: ${format(p.value)}`}</title>
              </rect>
              {i % every === 0 || i === points.length - 1 ? (
                <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#7a706b">{p.label}</text>
              ) : null}
            </g>
          ))}
        </>
      ) : null}
    </svg>
  );
}

export function ColumnChart({
  points,
  colors = ["#f59e0b", "#f97316"],
  height = 220,
}: {
  points: Point[];
  colors?: [string, string] | string[];
  height?: number;
}) {
  const W = 720;
  const H = height;
  const pad = { l: 32, r: 8, t: 10, b: 28 };
  const max = niceMax(Math.max(...points.map((p) => p.value), 0));
  const slot = (W - pad.l - pad.r) / Math.max(points.length, 1);
  const bw = Math.max(3, Math.min(28, slot * 0.6));
  const every = Math.max(1, Math.ceil(points.length / 8));
  const gid = `col-${colors.join("").replace(/#/g, "")}`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Column chart">
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={colors[0]} />
          <stop offset="100%" stopColor={colors[1] ?? colors[0]} />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((f) => {
        const yy = pad.t + (1 - f) * (H - pad.t - pad.b);
        return (
          <g key={f}>
            <line x1={pad.l} x2={W - pad.r} y1={yy} y2={yy} stroke="#ece3df" strokeDasharray={f ? "4 4" : undefined} />
            <text x={pad.l - 6} y={yy + 4} textAnchor="end" fontSize="11" fill="#7a706b">{short(max * f)}</text>
          </g>
        );
      })}
      {points.map((p, i) => {
        const h = (p.value / max) * (H - pad.t - pad.b);
        const cx = pad.l + slot * i + slot / 2;
        return (
          <g key={i}>
            <rect x={cx - bw / 2} y={H - pad.b - h} width={bw} height={Math.max(h, p.value ? 2 : 0)} rx={Math.min(6, bw / 2)} fill={`url(#${gid})`}>
              <title>{`${p.label}: ${p.value}`}</title>
            </rect>
            {i % every === 0 || i === points.length - 1 ? (
              <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill="#7a706b">{p.label}</text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

export function Donut({
  segments,
  centerLabel,
  centerValue,
}: {
  segments: { label: string; value: number; color: string }[];
  centerLabel: string;
  centerValue: string;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const R = 70;
  const C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <svg viewBox="0 0 200 200" className="h-44 w-44 shrink-0 -rotate-90" role="img" aria-label="Donut chart">
        <circle cx="100" cy="100" r={R} fill="none" stroke="#f3ece9" strokeWidth="26" />
        {total > 0
          ? segments.map((s) => {
              const len = (s.value / total) * C;
              const el = (
                <circle key={s.label} cx="100" cy="100" r={R} fill="none" stroke={s.color} strokeWidth="26" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc}>
                  <title>{`${s.label}: ${s.value}`}</title>
                </circle>
              );
              acc += len;
              return el;
            })
          : null}
        <g className="rotate-90" style={{ transformOrigin: "100px 100px" }}>
          <text x="100" y="96" textAnchor="middle" fontSize="26" fontWeight="700" fill="#1a1615">{centerValue}</text>
          <text x="100" y="118" textAnchor="middle" fontSize="11" fill="#7a706b">{centerLabel}</text>
        </g>
      </svg>
      <ul className="w-full space-y-2 text-sm">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
            <span className="font-semibold text-espresso">
              {s.value}
              <span className="ml-1 text-xs font-normal text-taupe">{total ? `${Math.round((s.value / total) * 100)}%` : ""}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BarList({
  items,
  format = (n: number) => String(n),
  colors = ["#ec4899", "#8b5cf6", "#0ea5e9", "#10b981", "#f59e0b", "#f43f5e", "#14b8a6", "#6366f1"],
  empty = "No data for this period.",
}: {
  items: { label: string; value: number; sub?: string }[];
  format?: (n: number) => string;
  colors?: string[];
  empty?: string;
}) {
  const max = Math.max(...items.map((i) => i.value), 0) || 1;
  if (items.length === 0) return <p className="py-6 text-center text-sm text-taupe">{empty}</p>;
  return (
    <ul className="space-y-3">
      {items.map((it, i) => (
        <li key={it.label}>
          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
            <span className="truncate text-espresso">{it.label}</span>
            <span className="shrink-0 font-semibold text-espresso">
              {format(it.value)}
              {it.sub ? <span className="ml-1 text-xs font-normal text-taupe">{it.sub}</span> : null}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-container">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max(3, (it.value / max) * 100)}%`,
                background: `linear-gradient(90deg, ${colors[i % colors.length]}, ${colors[(i + 1) % colors.length]})`,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Sparkline({ values, color = "#8b5cf6" }: { values: number[]; color?: string }) {
  const W = 120;
  const H = 32;
  const max = Math.max(...values, 1);
  const n = Math.max(values.length - 1, 1);
  const d = values.map((v, i) => `${i ? "L" : "M"}${((i / n) * W).toFixed(1)},${(H - (v / max) * (H - 4) - 2).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-8 w-full" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
