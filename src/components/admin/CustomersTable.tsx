"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  MonitorSmartphone,
  Package,
  Phone,
  Search,
  ShieldCheck,
  UserCog,
} from "lucide-react";
import {
  adminDeleteCustomer,
  adminSetCustomerPassword,
  adminToggleSuspend,
  adminUpdateCustomer,
  getCustomerActivity,
  type ActivityItem,
  type AdminFormState,
} from "@/app/actions/customers";
import { DeleteIconButton, ModalButton } from "@/components/admin/AdminActions";
import { cn, formatPkr } from "@/lib/utils";

export type CustomerRow = {
  id: string;
  number: number;
  name: string;
  email: string;
  phone: string | null;
  image: string | null;
  hasPassword: boolean;
  hasGoogle: boolean;
  isSuspended: boolean;
  orders: number;
  requests: number;
  spent: number;
  joined: string;
  lastLogin: string | null;
  lastActive: string | null;
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "suspended", label: "Suspended" },
  { key: "google", label: "Google" },
  { key: "email", label: "Email" },
  { key: "buyers", label: "Has orders" },
] as const;

const AVATAR_COLORS = [
  "from-rose-500 to-pink-400",
  "from-violet-500 to-fuchsia-400",
  "from-sky-500 to-cyan-400",
  "from-amber-500 to-orange-400",
  "from-emerald-500 to-teal-400",
];

function fmt(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

function ago(iso: string | null) {
  if (!iso) return "Never";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-PK");
}

const ctrl =
  "inline-flex h-9 w-9 items-center justify-center rounded-xl border transition hover:-translate-y-0.5 hover:shadow-md";

export function CustomersTable({ rows }: { rows: CustomerRow[] }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "active" && r.isSuspended) return false;
      if (filter === "suspended" && !r.isSuspended) return false;
      if (filter === "google" && !r.hasGoogle) return false;
      if (filter === "email" && !r.hasPassword) return false;
      if (filter === "buyers" && r.orders === 0) return false;
      if (!needle) return true;
      return [r.name, r.email, r.phone ?? "", String(r.number)].some((v) => v.toLowerCase().includes(needle));
    });
  }, [rows, q, filter]);

  return (
    <section className="rounded-3xl border border-outline/40 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline/40 p-4">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-semibold transition",
                filter === f.key
                  ? "bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white shadow"
                  : "bg-surface-low text-espresso hover:bg-champagne"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-taupe" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email, phone, ID…"
            className="w-full rounded-full border border-outline bg-surface py-2 pl-9 pr-3 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
          />
        </label>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1080px] text-left text-sm">
          <thead className="bg-surface-low text-[11px] uppercase tracking-[0.1em] text-taupe">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Login & contact</th>
              <th className="px-4 py-3">Password / sign-in</th>
              <th className="px-4 py-3">Orders</th>
              <th className="px-4 py-3">Access</th>
              <th className="px-4 py-3">Last login</th>
              <th className="px-4 py-3 text-right">Admin controls</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={r.id} className={cn("border-t border-outline/30 transition hover:bg-violet-50/40", r.isSuspended && "bg-rose-50/40")}>
                <td className="px-4 py-3 font-semibold text-taupe">#{r.number}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {r.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.image} alt="" className="h-10 w-10 rounded-full object-cover" />
                    ) : (
                      <span className={cn("flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br text-sm font-bold text-white", AVATAR_COLORS[i % AVATAR_COLORS.length])}>
                        {r.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div>
                      <p className="font-semibold text-espresso">{r.name}</p>
                      <p className="text-xs text-taupe">Joined {new Date(r.joined).toLocaleDateString("en-PK")}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <p className="flex items-center gap-1.5 text-espresso"><Mail className="h-3.5 w-3.5 text-taupe" />{r.email}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-taupe"><Phone className="h-3.5 w-3.5" />{r.phone || "No phone"}</p>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {r.hasPassword ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        <KeyRound className="h-3 w-3" /> Password set · ••••••
                      </span>
                    ) : null}
                    {r.hasGoogle ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                        <span className="font-bold">G</span> Google
                      </span>
                    ) : null}
                    {!r.hasPassword && !r.hasGoogle ? <span className="text-xs text-taupe">—</span> : null}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <p className="flex items-center gap-1.5 font-semibold"><Package className="h-3.5 w-3.5 text-amber-600" />{r.orders}</p>
                  <p className="text-xs text-taupe">{formatPkr(r.spent)}</p>
                </td>
                <td className="px-4 py-3">
                  {r.isSuspended ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-bold uppercase text-rose-700"><Ban className="h-3 w-3" />Suspended</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold uppercase text-emerald-700"><CheckCircle2 className="h-3 w-3" />Active</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-espresso">{ago(r.lastLogin)}</p>
                  <p className="text-xs text-taupe" title={`Last active ${fmt(r.lastActive)}`}>{fmt(r.lastLogin)}</p>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1.5">
                    <ModalButton
                      title={`Activity · ${r.name}`}
                      icon={Activity}
                      wide
                      triggerClassName={cn(ctrl, "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100")}
                    >
                      <ActivityPanel userId={r.id} />
                    </ModalButton>
                    <ModalButton
                      title={`Change password · ${r.name}`}
                      icon={KeyRound}
                      triggerClassName={cn(ctrl, "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100")}
                    >
                      <PasswordForm userId={r.id} hasPassword={r.hasPassword} />
                    </ModalButton>
                    <ModalButton title={`Edit · ${r.name}`}>
                      <EditForm row={r} />
                    </ModalButton>
                    <form action={adminToggleSuspend}>
                      <input type="hidden" name="id" value={r.id} />
                      <button
                        title={r.isSuspended ? "Activate access" : "Suspend access"}
                        aria-label={r.isSuspended ? "Activate access" : "Suspend access"}
                        className={cn(
                          ctrl,
                          r.isSuspended
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        )}
                      >
                        {r.isSuspended ? <ShieldCheck className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                      </button>
                    </form>
                    <DeleteIconButton
                      action={adminDeleteCustomer}
                      id={r.id}
                      label="Delete customer"
                      confirmText={`Delete ${r.name}'s account? Their orders are kept, but they will no longer be able to sign in.`}
                    />
                  </div>
                </td>
              </tr>
            ))}
            {shown.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-taupe">No customers match.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p className="border-t border-outline/40 px-4 py-3 text-xs text-taupe">
        Showing {shown.length} of {rows.length} customers
      </p>
    </section>
  );
}

const input =
  "mt-1 w-full rounded-xl border border-outline bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const lbl = "text-xs font-bold uppercase tracking-wide text-taupe";

function Result({ state }: { state: AdminFormState }) {
  if (state.error) return <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p>;
  if (state.ok) return <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.message}</p>;
  return null;
}

function PasswordForm({ userId, hasPassword }: { userId: string; hasPassword: boolean }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(adminSetCustomerPassword, {});
  const [show, setShow] = useState(false);
  return (
    <form action={action} data-keep-open className="space-y-4">
      <input type="hidden" name="userId" value={userId} />
      <Result state={state} />
      {!hasPassword ? (
        <p className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-700">
          This customer signs in with Google. Setting a password also lets them sign in with email.
        </p>
      ) : null}
      <div>
        <label className={lbl} htmlFor={`pw-${userId}`}>New password</label>
        <div className="relative">
          <input id={`pw-${userId}`} name="password" type={show ? "text" : "password"} required minLength={8} autoComplete="new-password" className={`${input} pr-10`} />
          <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-taupe" aria-label={show ? "Hide password" : "Show password"}>
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <p className="mt-1 text-xs text-taupe">Min 8 characters · letter · number · special character</p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="signOutEverywhere" defaultChecked className="h-4 w-4 accent-amber-600" />
        Sign the customer out on all devices
      </label>
      <button disabled={pending} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 py-3 text-sm font-semibold text-white shadow disabled:opacity-60">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
        Set new password
      </button>
    </form>
  );
}

function EditForm({ row }: { row: CustomerRow }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(adminUpdateCustomer, {});
  return (
    <form action={action} data-keep-open className="space-y-4">
      <input type="hidden" name="userId" value={row.id} />
      <Result state={state} />
      <div><label className={lbl}>Full name</label><input name="name" defaultValue={row.name} required className={input} /></div>
      <div><label className={lbl}>Email (used to sign in)</label><input name="email" type="email" defaultValue={row.email} required className={input} /></div>
      <div><label className={lbl}>Phone</label><input name="phone" defaultValue={row.phone ?? ""} placeholder="03XXXXXXXXX" className={input} /></div>
      <button disabled={pending} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-sky-600 to-cyan-500 py-3 text-sm font-semibold text-white shadow disabled:opacity-60">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCog className="h-4 w-4" />}
        Save changes
      </button>
    </form>
  );
}

const ACTIVITY_STYLE: Record<string, { tone: string; label: string }> = {
  LOGIN: { tone: "bg-sky-500", label: "Login" },
  SIGNUP: { tone: "bg-violet-500", label: "Sign-up" },
  ORDER_PLACED: { tone: "bg-amber-500", label: "Order" },
  REQUEST: { tone: "bg-fuchsia-500", label: "Request" },
  PASSWORD_RESET: { tone: "bg-orange-500", label: "Password" },
  PASSWORD_CHANGED: { tone: "bg-orange-500", label: "Password" },
  SUSPENDED: { tone: "bg-rose-500", label: "Suspended" },
  ACTIVATED: { tone: "bg-emerald-500", label: "Activated" },
  PROFILE: { tone: "bg-slate-500", label: "Profile" },
};

function ActivityPanel({ userId }: { userId: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof getCustomerActivity>> | undefined>();
  const [type, setType] = useState("ALL");

  useEffect(() => {
    let alive = true;
    getCustomerActivity(userId).then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [userId]);

  if (data === undefined) {
    return <p className="flex items-center gap-2 py-10 text-sm text-taupe"><Loader2 className="h-4 w-4 animate-spin" /> Loading activity…</p>;
  }
  if (data === null) return <p className="text-sm text-rose-700">Not allowed.</p>;

  const types = ["ALL", ...new Set(data.items.map((i) => i.type))];
  const items: ActivityItem[] = type === "ALL" ? data.items : data.items.filter((i) => i.type === type);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Mini label="Logins" value={data.items.filter((i) => i.type === "LOGIN").length} tone="from-sky-500 to-cyan-400" />
        <Mini label="Orders" value={data.items.filter((i) => i.type === "ORDER_PLACED").length} tone="from-amber-500 to-orange-400" />
        <Mini label="Change requests" value={data.items.filter((i) => i.type === "REQUEST").length} tone="from-fuchsia-500 to-pink-400" />
      </div>

      <div>
        <p className={lbl}>Signed-in devices ({data.devices.length})</p>
        {data.devices.length === 0 ? (
          <p className="mt-2 text-sm text-taupe">Not signed in on any device.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {data.devices.map((d) => (
              <li key={d.id} className="flex items-center justify-between rounded-xl bg-surface-low px-3 py-2 text-sm">
                <span className="flex items-center gap-2"><MonitorSmartphone className="h-4 w-4 text-sky-600" />{d.device}{d.ip ? <span className="text-xs text-taupe">· {d.ip}</span> : null}</span>
                <span className="text-xs text-taupe">{ago(d.lastSeen)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <div className="flex flex-wrap gap-1.5">
          {types.map((t) => (
            <button key={t} type="button" onClick={() => setType(t)} className={cn("rounded-full px-3 py-1 text-xs font-semibold", type === t ? "bg-espresso text-white" : "bg-surface-low text-espresso hover:bg-champagne")}>
              {t === "ALL" ? "All" : (ACTIVITY_STYLE[t]?.label ?? t)}
            </button>
          ))}
        </div>
        {items.length === 0 ? (
          <p className="mt-4 text-sm text-taupe">No activity recorded yet. New logins, orders and requests appear here.</p>
        ) : (
          <ol className="relative mt-4 space-y-4 border-l-2 border-outline/50 pl-5">
            {items.map((it) => (
              <li key={it.id} className="relative">
                <span className={cn("absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-white", ACTIVITY_STYLE[it.type]?.tone ?? "bg-slate-400")} />
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm text-espresso">
                    {it.type === "LOGIN" ? <LogIn className="mr-1 inline h-3.5 w-3.5 text-sky-600" /> : null}
                    {it.link ? <Link href={it.link} className="hover:text-primary hover:underline">{it.message}</Link> : it.message}
                  </p>
                  <span className="text-xs text-taupe">{fmt(it.at)}</span>
                </div>
                {it.detail ? <p className="text-xs text-taupe">{it.detail}</p> : null}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Mini({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={cn("rounded-2xl bg-gradient-to-br p-4 text-white shadow", tone)}>
      <p className="text-[11px] font-bold uppercase tracking-wide opacity-90">{label}</p>
      <p className="mt-1 font-display text-3xl">{value}</p>
    </div>
  );
}
