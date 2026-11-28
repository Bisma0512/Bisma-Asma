import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatPkr } from "@/lib/utils";
import {
  adminAddOrderItem,
  adminRemoveOrderItem,
  adminSetOrderStatus,
  adminUpdateOrderDetails,
  adminUpdateOrderItem,
} from "@/app/actions/admin-orders";
import { OrderTimeline, StatusBadge, WhatsAppBadge } from "@/components/orders/OrderBits";
import { RequestDecision } from "@/components/admin/RequestDecision";
import { REQUEST_LABELS } from "@/lib/order-service";

export const dynamic = "force-dynamic";

const STATUSES = ["PLACED", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"] as const;
const field = "mt-1 w-full rounded-xl border border-outline px-3 py-2 text-sm";
const lbl = "text-xs font-semibold uppercase tracking-wide text-taupe";

type Props = { params: Promise<{ id: string }> };

export default async function AdminOrderEditPage({ params }: Props) {
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: { include: { product: { include: { variants: true } } } },
      modificationRequests: { orderBy: { createdAt: "desc" } },
      events: { orderBy: { createdAt: "desc" } },
      user: { select: { name: true, email: true, phone: true } },
    },
  });
  if (!order) notFound();

  const products = await prisma.product.findMany({
    where: { isActive: true },
    include: { variants: true, category: true },
    orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
  });
  const locked = order.status === "CANCELLED";

  return (
    <div className="space-y-8">
      <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
        <ArrowLeft className="h-4 w-4" /> All orders
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-espresso">Edit order {order.orderNumber}</h1>
          <p className="mt-1 text-sm text-taupe">
            {order.createdAt.toLocaleString("en-PK")} ·{" "}
            {order.user ? `${order.user.name} (${order.user.email})` : `Guest${order.guestEmail ? ` · ${order.guestEmail}` : ""}`}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <StatusBadge status={order.status} />
            <WhatsAppBadge status={order.whatsappStatus} channel={order.confirmationChannel} response={order.customerResponse} />
          </div>
          {order.whatsappError ? <p className="mt-1 text-xs text-critical">{order.whatsappError}</p> : null}
        </div>
        <p className="text-2xl font-bold">{formatPkr(order.totalPkr)}</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {/* Items */}
          <section className="rounded-2xl border border-outline/40 bg-white p-5">
            <h2 className="font-display text-xl text-espresso">Items</h2>
            <div className="mt-4 space-y-3">
              {order.items.map((item) => (
                <div key={item.id} className="flex flex-wrap items-end gap-3 rounded-xl bg-surface-low p-3">
                  <div className="min-w-[180px] flex-1">
                    <p className="text-sm font-semibold text-espresso">{item.name}</p>
                    <p className="text-xs text-taupe">{formatPkr(item.unitPricePkr)} each · line {formatPkr(item.unitPricePkr * item.qty)}</p>
                  </div>
                  <form action={adminUpdateOrderItem} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="itemId" value={item.id} />
                    <div>
                      <label className={lbl}>Shade / option</label>
                      <select name="variantId" defaultValue={item.variantId ?? ""} disabled={locked} className={field}>
                        {item.product?.variants.length ? (
                          item.product.variants.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.shadeName} ({v.stock} in stock)
                            </option>
                          ))
                        ) : (
                          <option value="">{item.shadeName ?? "—"}</option>
                        )}
                      </select>
                    </div>
                    <div>
                      <label className={lbl}>Qty</label>
                      <input name="qty" type="number" min={1} max={50} defaultValue={item.qty} disabled={locked} className={`${field} w-20`} />
                    </div>
                    <button disabled={locked} className="rounded-full bg-espresso px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">
                      Save
                    </button>
                  </form>
                  <form action={adminRemoveOrderItem}>
                    <input type="hidden" name="itemId" value={item.id} />
                    <button
                      disabled={locked || order.items.length <= 1}
                      title="Remove item"
                      className="rounded-full border border-outline p-2 text-critical hover:border-critical disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              ))}
            </div>
            {!locked ? (
              <form action={adminAddOrderItem} className="mt-4 flex flex-wrap items-end gap-2 border-t border-outline/30 pt-4">
                <input type="hidden" name="orderId" value={order.id} />
                <div className="min-w-[260px] flex-1">
                  <label className={lbl}>Add product</label>
                  <select name="variantId" className={field} defaultValue="">
                    <option value="" disabled>
                      Choose product & option…
                    </option>
                    {products.map((p) => (
                      <optgroup key={p.id} label={`${p.category.name} · ${p.name}`}>
                        {p.variants.map((v) => (
                          <option key={v.id} value={v.id} disabled={v.stock < 1}>
                            {p.name} — {v.shadeName} · {formatPkr(v.priceOverridePkr ?? p.basePricePkr)} ({v.stock})
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={lbl}>Qty</label>
                  <input name="qty" type="number" min={1} max={50} defaultValue={1} className={`${field} w-20`} />
                </div>
                <button className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white">Add item</button>
              </form>
            ) : null}
            <dl className="mt-4 space-y-1 border-t border-outline/30 pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-taupe">Subtotal</dt><dd>{formatPkr(order.subtotalPkr)}</dd></div>
              <div className="flex justify-between"><dt className="text-taupe">Shipping</dt><dd>{formatPkr(order.shippingPkr)}</dd></div>
              <div className="flex justify-between font-bold"><dt>Total</dt><dd>{formatPkr(order.totalPkr)}</dd></div>
            </dl>
          </section>

          {/* Delivery */}
          <section className="rounded-2xl border border-outline/40 bg-white p-5">
            <h2 className="font-display text-xl text-espresso">Delivery details</h2>
            <form action={adminUpdateOrderDetails} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={order.id} />
              <div><label className={lbl}>Name</label><input name="shippingName" defaultValue={order.shippingName} className={field} required /></div>
              <div><label className={lbl}>Phone</label><input name="shippingPhone" defaultValue={order.shippingPhone} className={field} required /></div>
              <div><label className={lbl}>City</label><input name="shippingCity" defaultValue={order.shippingCity} className={field} required /></div>
              <div className="sm:col-span-2"><label className={lbl}>Address</label><textarea name="shippingAddress" rows={2} defaultValue={order.shippingAddress} className={field} required /></div>
              <div className="sm:col-span-2"><label className={lbl}>Special instructions</label><textarea name="shippingNotes" rows={2} defaultValue={order.shippingNotes ?? ""} className={field} /></div>
              <div className="sm:col-span-2">
                <button className="rounded-full bg-espresso px-4 py-2 text-sm font-semibold text-white">Save details</button>
              </div>
            </form>
          </section>

          {/* Status */}
          <section className="rounded-2xl border border-outline/40 bg-white p-5">
            <h2 className="font-display text-xl text-espresso">Status & tracking</h2>
            <form action={adminSetOrderStatus} className="mt-4 flex flex-wrap items-end gap-3">
              <input type="hidden" name="id" value={order.id} />
              <div>
                <label className={lbl}>Status</label>
                <select name="status" defaultValue={order.status} className={field}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="min-w-[220px] flex-1">
                <label className={lbl}>Tracking note</label>
                <input name="trackingNote" defaultValue={order.trackingNote ?? ""} className={field} />
              </div>
              <button className="rounded-full bg-espresso px-4 py-2 text-sm font-semibold text-white">Update</button>
            </form>
          </section>
        </div>

        <div className="space-y-6">
          <section id="requests" className="rounded-2xl border border-outline/40 bg-white p-5">
            <h2 className="font-display text-xl text-espresso">Customer requests</h2>
            {order.modificationRequests.length === 0 ? (
              <p className="mt-3 text-sm text-taupe">No requests for this order.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {order.modificationRequests.map((r) => (
                  <li key={r.id} className="rounded-xl border border-outline/40 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">{REQUEST_LABELS[r.type]}</p>
                      <StatusBadge status={r.status} kind="request" />
                    </div>
                    <p className="mt-1 text-taupe">{r.summary}</p>
                    {r.customerNote ? <p className="mt-1 text-xs">Customer: {r.customerNote}</p> : null}
                    {r.adminNote ? <p className="mt-1 text-xs">Admin: {r.adminNote}</p> : null}
                    <p className="mt-1 text-xs text-taupe">
                      {r.createdAt.toLocaleString("en-PK")}
                      {r.resolvedBy ? ` · ${r.resolvedBy}` : ""}
                    </p>
                    {r.status === "PENDING" ? <RequestDecision id={r.id} /> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-outline/40 bg-white p-5">
            <h2 className="font-display text-xl text-espresso">Modification history</h2>
            <div className="mt-4">
              <OrderTimeline events={order.events} audience="admin" />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
