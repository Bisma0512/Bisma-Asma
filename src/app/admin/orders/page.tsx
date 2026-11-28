import Link from "next/link";
import type { OrderStatus } from "@prisma/client";
import { MessageCircle, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatPkr } from "@/lib/utils";
import { adminResendWhatsApp, adminSetOrderStatus } from "@/app/actions/admin-orders";
import { StatusBadge, WhatsAppBadge } from "@/components/orders/OrderBits";

export const dynamic = "force-dynamic";

const STATUSES = [
  "PLACED",
  "CONFIRMED",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;

type Props = { searchParams: Promise<{ status?: string }> };

export default async function AdminOrdersPage({ searchParams }: Props) {
  const { status } = await searchParams;
  const filter = STATUSES.includes(status as OrderStatus) ? (status as OrderStatus) : undefined;

  const [orders, counts] = await Promise.all([
    prisma.order.findMany({
      where: filter ? { status: filter } : undefined,
      include: {
        items: true,
        _count: { select: { modificationRequests: { where: { status: "PENDING" } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.order.groupBy({ by: ["status"], _count: true }),
  ]);
  const countFor = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const totalCount = counts.reduce((sum, c) => sum + c._count, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-espresso">Orders</h1>
          <p className="mt-1 text-taupe">Fulfillment queue · COD · WhatsApp confirmations</p>
        </div>
        <Link href="/admin/requests" className="rounded-full border border-outline bg-white px-4 py-2 text-sm font-semibold text-espresso hover:border-primary">
          Modification requests →
        </Link>
      </div>

      <nav className="flex flex-wrap gap-2">
        <FilterChip href="/admin/orders" active={!filter} label={`All (${totalCount})`} />
        {STATUSES.map((s) => (
          <FilterChip key={s} href={`/admin/orders?status=${s}`} active={filter === s} label={`${s} (${countFor(s)})`} />
        ))}
      </nav>

      <div className="space-y-4">
        {orders.map((order) => (
          <article
            key={order.id}
            className="rounded-2xl border border-outline/40 bg-white p-5 transition hover:shadow-md"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-xl text-espresso">{order.orderNumber}</p>
                  <StatusBadge status={order.status} />
                  <WhatsAppBadge
                    status={order.whatsappStatus}
                    channel={order.confirmationChannel}
                    response={order.customerResponse}
                  />
                  {order._count.modificationRequests > 0 ? (
                    <Link
                      href={`/admin/orders/${order.id}#requests`}
                      className="rounded-full bg-warning/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-warning"
                    >
                      {order._count.modificationRequests} pending request
                      {order._count.modificationRequests > 1 ? "s" : ""}
                    </Link>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-taupe">
                  {order.shippingName} · {order.shippingPhone} · {order.shippingCity}
                </p>
                <p className="mt-1 text-xs text-taupe">{order.shippingAddress}</p>
                {order.shippingNotes ? (
                  <p className="mt-1 text-xs text-espresso">Note: {order.shippingNotes}</p>
                ) : null}
                <ul className="mt-3 space-y-1 text-sm">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      {item.name}
                      {item.shadeName ? ` · ${item.shadeName}` : ""} ×{item.qty}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold">{formatPkr(order.totalPkr)}</p>
                <p className="text-xs uppercase tracking-wide text-taupe">
                  {order.createdAt.toLocaleString("en-PK")}
                </p>
                <Link
                  href={`/admin/orders/${order.id}`}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-outline px-3 py-1.5 text-xs font-semibold text-espresso hover:border-primary hover:text-primary"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit order
                </Link>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-outline/30 pt-4">
              <form action={adminSetOrderStatus} className="flex flex-1 flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={order.id} />
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wide text-taupe">Status</label>
                  <select
                    name="status"
                    defaultValue={order.status}
                    className="mt-1 block rounded-xl border border-outline px-3 py-2 text-sm"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-[220px] flex-1">
                  <label className="text-xs font-semibold uppercase tracking-wide text-taupe">Tracking note</label>
                  <input
                    name="trackingNote"
                    defaultValue={order.trackingNote ?? ""}
                    placeholder="Courier / tracking id"
                    className="mt-1 w-full rounded-xl border border-outline px-3 py-2 text-sm"
                  />
                </div>
                <button className="rounded-full bg-espresso px-4 py-2 text-sm font-semibold text-white hover:bg-primary">
                  Update
                </button>
              </form>
              {order.status === "PLACED" && !order.confirmationChannel ? (
                <form action={adminResendWhatsApp}>
                  <input type="hidden" name="id" value={order.id} />
                  <button className="inline-flex items-center gap-1.5 rounded-full border border-outline px-4 py-2 text-sm font-semibold text-espresso hover:border-success hover:text-success">
                    <MessageCircle className="h-4 w-4" />
                    {order.whatsappStatus === "SENT" ? "Resend WhatsApp" : "Send WhatsApp"}
                  </button>
                </form>
              ) : null}
            </div>
          </article>
        ))}
        {orders.length === 0 ? <p className="text-taupe">No orders here.</p> : null}
      </div>
    </div>
  );
}

function FilterChip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
        active ? "bg-espresso text-white" : "border border-outline bg-white text-espresso hover:border-primary"
      }`}
    >
      {label}
    </Link>
  );
}
