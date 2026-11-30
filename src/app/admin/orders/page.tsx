import Link from "next/link";
import type { OrderStatus, Prisma } from "@prisma/client";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  MapPin,
  MessageCircle,
  Package,
  PackageCheck,
  Phone,
  Search,
  ShoppingCart,
  Truck,
  XCircle,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { cn, formatPkr } from "@/lib/utils";
import { adminResendWhatsApp, adminSetOrderStatus } from "@/app/actions/admin-orders";
import { WhatsAppBadge } from "@/components/orders/OrderBits";
import { EditIconLink } from "@/components/admin/AdminActions";
import { ORDER_STATUS_TONE, PageHeader, TONES, TonePill, ghostButton } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const STATUSES = ["PLACED", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"] as const;
const STATUS_ICON = {
  PLACED: Clock,
  CONFIRMED: CheckCircle2,
  PACKED: Package,
  SHIPPED: Truck,
  DELIVERED: PackageCheck,
  CANCELLED: XCircle,
} as const;

type Props = { searchParams: Promise<{ status?: string; q?: string }> };

export default async function AdminOrdersPage({ searchParams }: Props) {
  const { status, q } = await searchParams;
  const filter = STATUSES.includes(status as OrderStatus) ? (status as OrderStatus) : undefined;
  const query = (q ?? "").trim();

  const where: Prisma.OrderWhereInput = {
    ...(filter ? { status: filter } : {}),
    ...(query
      ? {
          OR: [
            { orderNumber: { contains: query, mode: "insensitive" } },
            { shippingName: { contains: query, mode: "insensitive" } },
            { shippingPhone: { contains: query } },
            { shippingCity: { contains: query, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [orders, counts, revenue] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        items: true,
        _count: { select: { modificationRequests: { where: { status: "PENDING" } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.order.groupBy({ by: ["status"], _count: true, _sum: { totalPkr: true } }),
    prisma.order.aggregate({ where: { ...where, status: filter ?? { not: "CANCELLED" } }, _sum: { totalPkr: true } }),
  ]);
  const countFor = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const totalCount = counts.reduce((s, c) => s + c._count, 0);
  const href = (s?: string) => {
    const p = new URLSearchParams();
    if (s) p.set("status", s);
    if (query) p.set("q", query);
    const qs = p.toString();
    return qs ? `/admin/orders?${qs}` : "/admin/orders";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={ShoppingCart}
        tone="amber"
        title="Orders"
        subtitle="Fulfilment queue · Cash on Delivery · WhatsApp confirmations"
        actions={
          <Link href="/admin/requests" className={ghostButton}>
            <ClipboardList className="h-4 w-4" /> Change requests
          </Link>
        }
      />

      {/* Status overview */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {STATUSES.map((s) => {
          const tone = TONES[ORDER_STATUS_TONE[s]];
          const Icon = STATUS_ICON[s];
          return (
            <Link
              key={s}
              href={href(filter === s ? undefined : s)}
              className={cn(
                "card-lift rounded-2xl border bg-white p-4 shadow-sm",
                filter === s ? "border-transparent ring-2 " + tone.ring : "border-outline/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br text-white", tone.grad)}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="font-display text-2xl text-espresso">{countFor(s)}</span>
              </div>
              <p className={cn("mt-2 text-xs font-bold uppercase tracking-wide", tone.text)}>{s}</p>
            </Link>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-outline/40 bg-white p-3 shadow-sm">
        <form action="/admin/orders" className="relative min-w-[240px] flex-1">
          {filter ? <input type="hidden" name="status" value={filter} /> : null}
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-taupe" />
          <input
            name="q"
            defaultValue={query}
            placeholder="Search order no., name, phone or city…"
            className="w-full rounded-full border border-outline bg-surface py-2 pl-9 pr-3 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
          />
        </form>
        <div className="flex flex-wrap gap-1.5">
          <Link href={href()} className={cn("rounded-full px-3 py-1.5 text-xs font-semibold", !filter ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow" : "bg-surface-low text-espresso hover:bg-champagne")}>
            All ({totalCount})
          </Link>
          {query ? (
            <Link href={filter ? `/admin/orders?status=${filter}` : "/admin/orders"} className="rounded-full bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
              Clear search ✕
            </Link>
          ) : null}
        </div>
        <p className="ml-auto pr-2 text-sm text-taupe">
          {orders.length} shown · <span className="font-semibold text-espresso">{formatPkr(revenue._sum.totalPkr ?? 0)}</span>
        </p>
      </div>

      <div className="space-y-4">
        {orders.map((order) => {
          const tone = ORDER_STATUS_TONE[order.status] ?? "slate";
          return (
            <article key={order.id} className="card-lift overflow-hidden rounded-3xl border border-outline/40 bg-white shadow-sm">
              <div className={cn("h-1 bg-gradient-to-r", TONES[tone].grad)} />
              <div className="grid gap-5 p-5 lg:grid-cols-[1.2fr_1fr_auto]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/orders/${order.id}`} className="font-display text-xl text-espresso hover:text-primary">
                      {order.orderNumber}
                    </Link>
                    <TonePill tone={tone}>{order.status}</TonePill>
                    <WhatsAppBadge status={order.whatsappStatus} channel={order.confirmationChannel} response={order.customerResponse} />
                    {order._count.modificationRequests > 0 ? (
                      <Link href={`/admin/orders/${order.id}#requests`}>
                        <TonePill tone="rose">{order._count.modificationRequests} request{order._count.modificationRequests > 1 ? "s" : ""}</TonePill>
                      </Link>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-taupe">{order.createdAt.toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</p>
                  <div className="mt-3 flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-rose-400 text-sm font-bold text-white">
                      {order.shippingName.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 text-sm">
                      <p className="font-semibold text-espresso">{order.shippingName}</p>
                      <p className="flex flex-wrap items-center gap-x-3 text-xs text-taupe">
                        <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{order.shippingPhone}</span>
                        <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{order.shippingCity}</span>
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 truncate text-xs text-taupe" title={order.shippingAddress}>{order.shippingAddress}</p>
                  {order.shippingNotes ? <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-800">Note: {order.shippingNotes}</p> : null}
                </div>

                <div>
                  <ul className="space-y-2">
                    {order.items.slice(0, 3).map((item) => (
                      <li key={item.id} className="flex items-center gap-2 text-sm">
                        {item.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.image} alt="" className="h-9 w-9 rounded-lg object-cover" />
                        ) : (
                          <span className="h-9 w-9 rounded-lg bg-surface-container" />
                        )}
                        <span className="min-w-0 flex-1 truncate">
                          {item.name}
                          {item.shadeName ? <span className="text-taupe"> · {item.shadeName}</span> : null}
                        </span>
                        <span className="text-xs font-semibold text-taupe">×{item.qty}</span>
                      </li>
                    ))}
                  </ul>
                  {order.items.length > 3 ? <p className="mt-1 text-xs text-taupe">+{order.items.length - 3} more item(s)</p> : null}
                </div>

                <div className="flex flex-row items-start justify-between gap-3 lg:flex-col lg:items-end">
                  <div className="text-right">
                    <p className="font-display text-2xl text-espresso">{formatPkr(order.totalPkr)}</p>
                    <p className="text-xs text-taupe">{order.paymentMethod} · {order.items.reduce((s, i) => s + i.qty, 0)} units</p>
                  </div>
                  <div className="flex gap-1.5">
                    {order.status === "PLACED" && !order.confirmationChannel ? (
                      <form action={adminResendWhatsApp}>
                        <input type="hidden" name="id" value={order.id} />
                        <button
                          title={order.whatsappStatus === "SENT" ? "Resend WhatsApp" : "Send WhatsApp"}
                          aria-label="Send WhatsApp confirmation"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:-translate-y-0.5 hover:bg-emerald-100 hover:shadow-md"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </button>
                      </form>
                    ) : null}
                    <EditIconLink href={`/admin/orders/${order.id}`} label="Edit order" />
                  </div>
                </div>
              </div>

              <form action={adminSetOrderStatus} className="flex flex-wrap items-center gap-2 border-t border-outline/30 bg-surface-low/60 px-5 py-3">
                <input type="hidden" name="id" value={order.id} />
                <select name="status" defaultValue={order.status} className="rounded-full border border-outline bg-white px-3 py-1.5 text-xs font-semibold">
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  name="trackingNote"
                  defaultValue={order.trackingNote ?? ""}
                  placeholder="Courier / tracking number"
                  className="min-w-[200px] flex-1 rounded-full border border-outline bg-white px-3 py-1.5 text-xs"
                />
                <button className="rounded-full bg-gradient-to-r from-espresso to-primary px-4 py-1.5 text-xs font-semibold text-white shadow">
                  Update status
                </button>
              </form>
            </article>
          );
        })}
        {orders.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-outline bg-white p-12 text-center text-taupe">
            No orders match this view.
          </div>
        ) : null}
      </div>
    </div>
  );
}
