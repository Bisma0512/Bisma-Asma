import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type Tone = "rose" | "amber" | "emerald" | "sky" | "violet" | "plum" | "slate";

export const TONES: Record<
  Tone,
  { grad: string; soft: string; text: string; ring: string; hex: string; dot: string }
> = {
  rose: { grad: "from-rose-500 to-pink-400", soft: "bg-rose-50", text: "text-rose-700", ring: "ring-rose-200", hex: "#f43f5e", dot: "bg-rose-500" },
  amber: { grad: "from-amber-500 to-orange-400", soft: "bg-amber-50", text: "text-amber-700", ring: "ring-amber-200", hex: "#f59e0b", dot: "bg-amber-500" },
  emerald: { grad: "from-emerald-500 to-teal-400", soft: "bg-emerald-50", text: "text-emerald-700", ring: "ring-emerald-200", hex: "#10b981", dot: "bg-emerald-500" },
  sky: { grad: "from-sky-500 to-cyan-400", soft: "bg-sky-50", text: "text-sky-700", ring: "ring-sky-200", hex: "#0ea5e9", dot: "bg-sky-500" },
  violet: { grad: "from-violet-500 to-fuchsia-400", soft: "bg-violet-50", text: "text-violet-700", ring: "ring-violet-200", hex: "#8b5cf6", dot: "bg-violet-500" },
  plum: { grad: "from-[#85513f] to-[#c88a75]", soft: "bg-champagne", text: "text-primary", ring: "ring-primary/20", hex: "#85513f", dot: "bg-primary" },
  slate: { grad: "from-slate-600 to-slate-400", soft: "bg-slate-100", text: "text-slate-700", ring: "ring-slate-200", hex: "#64748b", dot: "bg-slate-500" },
};

export function PageHeader({
  icon: Icon,
  title,
  subtitle,
  actions,
  tone = "plum",
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  tone?: Tone;
}) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-outline/40 bg-white p-5 shadow-sm md:p-6">
      <div
        className={cn(
          "pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-gradient-to-br opacity-15 blur-2xl",
          TONES[tone].grad
        )}
      />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md",
              TONES[tone].grad
            )}
          >
            <Icon className="h-6 w-6" />
          </span>
          <div>
            <h1 className="font-display text-2xl text-espresso md:text-3xl">{title}</h1>
            {subtitle ? <p className="mt-0.5 text-sm text-taupe">{subtitle}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export function Panel({
  title,
  icon: Icon,
  action,
  children,
  className,
  tone = "plum",
}: {
  title?: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  tone?: Tone;
}) {
  return (
    <section className={cn("rounded-3xl border border-outline/40 bg-white p-5 shadow-sm", className)}>
      {title ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg text-espresso">
            {Icon ? (
              <span className={cn("flex h-8 w-8 items-center justify-center rounded-xl", TONES[tone].soft, TONES[tone].text)}>
                <Icon className="h-4 w-4" />
              </span>
            ) : null}
            {title}
          </h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone,
  delta,
  children,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: LucideIcon;
  tone: Tone;
  delta?: number | null;
  children?: React.ReactNode;
}) {
  return (
    <div className="card-lift relative overflow-hidden rounded-3xl border border-outline/40 bg-white p-5 shadow-sm">
      <div className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r", TONES[tone].grad)} />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-taupe">{label}</p>
          <p className="mt-2 font-display text-3xl text-espresso">{value}</p>
        </div>
        <span className={cn("flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow", TONES[tone].grad)}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs">
        {delta != null && Number.isFinite(delta) ? (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 font-bold",
              delta >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
            )}
          >
            {delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(0)}%
          </span>
        ) : null}
        {sub ? <span className="text-taupe">{sub}</span> : null}
      </div>
      {children ? <div className="mt-3">{children}</div> : null}
    </div>
  );
}

export function TonePill({
  tone,
  children,
  className,
}: {
  tone: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ring-1",
        TONES[tone].soft,
        TONES[tone].text,
        TONES[tone].ring,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", TONES[tone].dot)} />
      {children}
    </span>
  );
}

export const ORDER_STATUS_TONE: Record<string, Tone> = {
  PLACED: "amber",
  CONFIRMED: "sky",
  PACKED: "violet",
  SHIPPED: "plum",
  DELIVERED: "emerald",
  CANCELLED: "rose",
};

export const fieldClass =
  "mt-1 w-full rounded-xl border border-outline bg-surface px-3 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";
export const labelClass = "text-xs font-bold uppercase tracking-wide text-taupe";
export const primaryButton =
  "inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-espresso to-primary px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg";
export const ghostButton =
  "inline-flex items-center gap-2 rounded-full border border-outline bg-white px-4 py-2.5 text-sm font-semibold text-espresso transition hover:border-primary hover:text-primary";
