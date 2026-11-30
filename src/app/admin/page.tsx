import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  PackageCheck,
  PieChart,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Trophy,
  UserPlus,
  Wallet,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { cn, formatPkr } from "@/lib/utils";
import { ORDER_STATUS_TONE, PageHeader, Panel, StatCard, TONES, TonePill } from "@/components/admin/ui";
import { AreaChart, BarList, ColumnChart, Donut, Sparkline } from "@/components/admin/charts";

export const dynamic = "force-dynamic";

const RANGES = [
  { key: "7d", label: "7 days", days: 7 },
  { key: "30d", label: "30 days", days: 30 },
  { key: "90d", label: "90 days", days: 90 },
  { key: "12m", label: "12 months", days: 365 },
  { key: "all", label: "All time", days: 0 },
] as const;

const STATUS_COLORS: Record<string, string> = {
  PLACED: TONES.amber.hex,
  CONFIRMED: TONES.sky.hex,
  PACKED: TONES.violet.hex,
  SHIPPED: "#c88a75",
  DELIVERED: TONES.emerald.hex,
  CANCELLED: TONES.rose.hex,
};

type Props = { searchParams: Promise<{ range?: string; category?: string }> };

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function pct(now: number, before: number) {
  if (before === 0) return now > 0 ? 100 : null;
  return ((now - before) / before) * 100;
}

function nowDate() {
  return new Date();
}

export default async function AdminDashboardPage({ searchParams }: Props) {
  const { range: rangeParam, category: categoryParam } = await searchParams;
  const range = RANGES.find((r) => r.key === rangeParam) ?? RANGES[1];
  const now = nowDate();

  const categories = await prisma.category.findMany({
    where: { products: { some: {} } },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true, slug: true },
  });
  const category = categories.find((c) => c.slug === categoryParam) ?? null;

  const firstOrder = await prisma.order.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } });
  const start =
    range.days > 0
      ? startOfDay(new Date(now.getTime() - (range.days - 1) * 864e5))
      : startOfDay(firstOrder?.createdAt ?? now);
  const spanMs = now.getTime() - start.getTime();
  const prevStart = new Date(start.getTime() - spanMs);

  const [orders, prevOrders, newCustomers, prevCustomers, lowStock, pendingRequests, recent] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: start } },
      select: {
        id: true, createdAt: true, status: true, totalPkr: true, shippingCity: true,
        customerResponse: true, whatsappStatus: true,
        items: { select: { name: true, qty: true, unitPricePkr: true, product: { select: { categoryId: true, category: { select: { name: true } } } } } },
      },
      orderBy: { createdAt: "asc" },
      take: 5000,
    }),
    range.days > 0
      ? prisma.order.findMany({
          where: { createdAt: { gte: prevStart, lt: start } },
          select: { status: true, totalPkr: true, items: { select: { qty: true, unitPricePkr: true, product: { select: { categoryId: true } } } } },
          take: 5000,
        })
      : Promise.resolve([]),
    prisma.user.count({ where: { role: "USER", createdAt: { gte: start } } }),
    range.days > 0 ? prisma.user.count({ where: { role: "USER", createdAt: { gte: prevStart, lt: start } } }) : Promise.resolve(0),
    prisma.productVariant.findMany({
      where: { stock: { lte: 20 }, product: { isActive: true, ...(category ? { categoryId: category.id } : {}) } },
      include: { product: { select: { name: true, id: true } } },
      take: 8,
      orderBy: { stock: "asc" },
    }),
    prisma.orderModificationRequest.count({ where: { status: "PENDING" } }),
    prisma.order.findMany({ take: 6, orderBy: { createdAt: "desc" }, select: { id: true, orderNumber: true, shippingName: true, shippingCity: true, totalPkr: true, status: true, createdAt: true } }),
  ]);

  // With a category filter, money and units come from that category's lines only.
  const inCat = (catId: string | null | undefined) => !category || catId === category.id;
  const orderValue = (o: { totalPkr: number; items: { qty: number; unitPricePkr: number; product: { categoryId: string } | null }[] }) =>
    category ? o.items.filter((i) => inCat(i.product?.categoryId)).reduce((s, i) => s + i.qty * i.unitPricePkr, 0) : o.totalPkr;

  const live = orders.filter((o) => o.status !== "CANCELLED" && (!category || o.items.some((i) => inCat(i.product?.categoryId))));
  const prevLive = prevOrders.filter((o) => o.status !== "CANCELLED" && (!category || o.items.some((i) => inCat(i.product?.categoryId))));
  const revenue = live.reduce((s, o) => s + orderValue(o), 0);
  const prevRevenue = prevLive.reduce((s, o) => s + orderValue(o), 0);
  const aov = live.length ? Math.round(revenue / live.length) : 0;
  const prevAov = prevLive.length ? Math.round(prevRevenue / prevLive.length) : 0;

  // Time buckets: daily up to 90 days, otherwise monthly.
  const monthly = range.days === 0 ? spanMs > 120 * 864e5 : range.days > 90;
  const buckets: { key: string; label: string; revenue: number; orders: number }[] = [];
  if (monthly) {
    const d = new Date(start.getFullYear(), start.getMonth(), 1);
    while (d <= now) {
      buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString("en-PK", { month: "short", year: "2-digit" }), revenue: 0, orders: 0 });
      d.setMonth(d.getMonth() + 1);
    }
  } else {
    const d = new Date(start);
    while (d <= now) {
      buckets.push({ key: d.toDateString(), label: d.toLocaleDateString("en-PK", { day: "numeric", month: "short" }), revenue: 0, orders: 0 });
      d.setDate(d.getDate() + 1);
    }
  }
  const bucketOf = (dt: Date) => buckets.find((b) => b.key === (monthly ? `${dt.getFullYear()}-${dt.getMonth()}` : dt.toDateString()));
  for (const o of live) {
    const b = bucketOf(o.createdAt);
    if (b) {
      b.revenue += orderValue(o);
      b.orders += 1;
    }
  }

  const statusCounts = Object.keys(STATUS_COLORS).map((s) => ({
    label: s.charAt(0) + s.slice(1).toLowerCase(),
    value: orders.filter((o) => o.status === s && (!category || o.items.some((i) => inCat(i.product?.categoryId)))).length,
    color: STATUS_COLORS[s],
  }));
  const ordersInView = statusCounts.reduce((s, x) => s + x.value, 0);

  const byCategory = new Map<string, number>();
  const byProduct = new Map<string, { qty: number; revenue: number }>();
  for (const o of live) {
    for (const it of o.items) {
      if (!inCat(it.product?.categoryId)) continue;
      const cat = it.product?.category.name ?? "Other";
      byCategory.set(cat, (byCategory.get(cat) ?? 0) + it.qty * it.unitPricePkr);
      const p = byProduct.get(it.name) ?? { qty: 0, revenue: 0 };
      p.qty += it.qty;
      p.revenue += it.qty * it.unitPricePkr;
      byProduct.set(it.name, p);
    }
  }
  const categorySales = [...byCategory.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  const topProducts = [...byProduct.entries()].map(([label, v]) => ({ label, value: v.revenue, sub: `${v.qty} sold` })).sort((a, b) => b.value - a.value).slice(0, 6);
  const byCity = new Map<string, number>();
  for (const o of live) byCity.set(o.shippingCity.trim() || "Unknown", (byCity.get(o.shippingCity.trim() || "Unknown") ?? 0) + 1);
  const cities = [...byCity.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 6);

  const responded = orders.filter((o) => o.customerResponse);
  const confirmed = responded.filter((o) => o.customerResponse === "CONFIRMED").length;
  const awaiting = orders.filter((o) => o.status === "PLACED" && !o.customerResponse).length;
  const pendingFulfil = orders.filter((o) => ["CONFIRMED", "PACKED"].includes(o.status)).length;

  const qs = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const next = { range: range.key, category: category?.slug ?? null, ...patch };
    if (next.range && next.range !== "30d") p.set("range", next.range);
    if (next.category) p.set("category", next.category);
    const s = p.toString();
    return s ? `/admin?${s}` : "/admin";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={LayoutDashboard}
        tone="plum"
        title="Executive dashboard"
        subtitle={`${range.label}${category ? ` · ${category.name}` : ""} · compared with the previous period`}
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-outline/40 bg-white p-3 shadow-sm">
        <span className="pl-2 text-xs font-bold uppercase tracking-wide text-taupe">Period</span>
        <div className="flex flex-wrap gap-1.5">
          {RANGES.map((r) => (
            <Link key={r.key} href={qs({ range: r.key })} className={cn("rounded-full px-3 py-1.5 text-xs font-semibold transition", r.key === range.key ? "bg-gradient-to-r from-espresso to-primary text-white shadow" : "bg-surface-low text-espresso hover:bg-champagne")}>
              {r.label}
            </Link>
          ))}
        </div>
        <span className="ml-auto pl-2 text-xs font-bold uppercase tracking-wide text-taupe">Category</span>
        <div className="flex flex-wrap gap-1.5">
          <Link href={qs({ category: null })} className={cn("rounded-full px-3 py-1.5 text-xs font-semibold", !category ? "bg-violet-600 text-white shadow" : "bg-surface-low text-espresso hover:bg-champagne")}>All</Link>
          {categories.map((c) => (
            <Link key={c.id} href={qs({ category: c.slug })} className={cn("rounded-full px-3 py-1.5 text-xs font-semibold", category?.id === c.id ? "bg-violet-600 text-white shadow" : "bg-surface-low text-espresso hover:bg-champagne")}>
              {c.name}
            </Link>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue" value={formatPkr(revenue)} icon={Wallet} tone="emerald" delta={range.days ? pct(revenue, prevRevenue) : null} sub={range.days ? "vs previous period" : "excl. cancelled"}>
          <Sparkline values={buckets.map((b) => b.revenue)} color={TONES.emerald.hex} />
        </StatCard>
        <StatCard label="Orders" value={String(live.length)} icon={ShoppingBag} tone="sky" delta={range.days ? pct(live.length, prevLive.length) : null} sub={`${ordersInView - live.length} cancelled`}>
          <Sparkline values={buckets.map((b) => b.orders)} color={TONES.sky.hex} />
        </StatCard>
        <StatCard label="Avg. order value" value={formatPkr(aov)} icon={TrendingUp} tone="violet" delta={range.days ? pct(aov, prevAov) : null} sub="per order" />
        <StatCard label="New customers" value={String(newCustomers)} icon={UserPlus} tone="rose" delta={range.days ? pct(newCustomers, prevCustomers) : null} sub="sign-ups" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <QuickTile href="/admin/orders?status=PLACED" icon={MessageCircle} tone="amber" label="Awaiting customer reply" value={awaiting} />
        <QuickTile href="/admin/orders?status=CONFIRMED" icon={PackageCheck} tone="violet" label="To pack & ship" value={pendingFulfil} />
        <QuickTile href="/admin/requests" icon={ClipboardList} tone="rose" label="Pending change requests" value={pendingRequests} />
        <QuickTile href="/admin/orders" icon={Sparkles} tone="emerald" label="WhatsApp confirm rate" value={responded.length ? `${Math.round((confirmed / responded.length) * 100)}%` : "—"} />
      </div>

      {/* Charts */}
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Revenue trend" icon={TrendingUp} tone="emerald" className="xl:col-span-2">
          <AreaChart id="rev" points={buckets.map((b) => ({ label: b.label, value: b.revenue }))} color={TONES.emerald.hex} />
        </Panel>
        <Panel title="Orders by status" icon={PieChart} tone="violet">
          <Donut segments={statusCounts} centerValue={String(ordersInView)} centerLabel="orders" />
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title={monthly ? "Orders per month" : "Orders per day"} icon={BarChart3} tone="amber" className="xl:col-span-2">
          <ColumnChart points={buckets.map((b) => ({ label: b.label, value: b.orders }))} colors={["#f59e0b", "#f43f5e"]} />
        </Panel>
        <Panel title="Sales by category" icon={PieChart} tone="sky">
          <BarList items={categorySales} format={formatPkr} />
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Top products" icon={Trophy} tone="amber">
          <BarList items={topProducts} format={formatPkr} colors={["#f59e0b", "#f97316", "#f43f5e", "#ec4899", "#8b5cf6", "#0ea5e9"]} />
        </Panel>
        <Panel title="Top cities" icon={MapPin} tone="rose">
          <BarList items={cities} format={(n) => `${n} order${n === 1 ? "" : "s"}`} colors={["#f43f5e", "#ec4899", "#8b5cf6", "#6366f1", "#0ea5e9", "#14b8a6"]} />
        </Panel>
        <Panel title="Low stock" icon={AlertTriangle} tone="rose" action={<Link href="/admin/products" className="text-sm font-semibold text-primary">Manage</Link>}>
          <ul className="space-y-2.5 text-sm">
            {lowStock.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-3">
                <Link href={`/admin/products/${v.product.id}`} className="flex min-w-0 items-center gap-2 hover:text-primary">
                  <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-outline" style={{ backgroundColor: v.shadeHex }} />
                  <span className="truncate">{v.product.name} · {v.shadeName}</span>
                </Link>
                <TonePill tone={v.stock <= 10 ? "rose" : "amber"}>{v.stock} left</TonePill>
              </li>
            ))}
            {lowStock.length === 0 ? <li className="text-taupe">Inventory looks healthy.</li> : null}
          </ul>
        </Panel>
      </div>

      <Panel title="Recent orders" icon={ShoppingBag} tone="sky" action={<Link href="/admin/orders" className="text-sm font-semibold text-primary">View all</Link>}>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {recent.map((o) => (
            <Link key={o.id} href={`/admin/orders/${o.id}`} className="card-lift flex items-center justify-between gap-3 rounded-2xl border border-outline/40 p-3">
              <div>
                <p className="font-semibold text-espresso">{o.orderNumber}</p>
                <p className="text-xs text-taupe">{o.shippingName} · {o.shippingCity}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold">{formatPkr(o.totalPkr)}</p>
                <TonePill tone={ORDER_STATUS_TONE[o.status] ?? "slate"}>{o.status}</TonePill>
              </div>
            </Link>
          ))}
          {recent.length === 0 ? <p className="text-sm text-taupe">No orders yet.</p> : null}
        </div>
      </Panel>
    </div>
  );
}

function QuickTile({
  href,
  icon: Icon,
  tone,
  label,
  value,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: keyof typeof TONES;
  label: string;
  value: number | string;
}) {
  return (
    <Link href={href} className={cn("card-lift flex items-center gap-3 rounded-2xl p-4 ring-1", TONES[tone].soft, TONES[tone].ring)}>
      <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white", TONES[tone].grad)}>
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="font-display text-2xl text-espresso">{value}</p>
        <p className={cn("text-xs font-semibold", TONES[tone].text)}>{label}</p>
      </div>
    </Link>
  );
}
