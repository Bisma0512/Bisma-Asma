import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { formatPkr } from "@/lib/utils";
import { OrderStepper } from "@/components/store/OrderStepper";
import { OrderTimeline, StatusBadge } from "@/components/orders/OrderBits";
import { ModificationRequestForm } from "@/components/orders/ModificationRequestForm";
import { withdrawModificationRequest } from "@/app/actions/orders";
import { MODIFIABLE_STATUSES, REQUEST_LABELS } from "@/lib/order-service";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ orderNumber: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { orderNumber } = await params;
  return { title: `Order ${orderNumber}` };
}

export default async function OrderDetailPage({ params }: Props) {
  const { orderNumber } = await params;
  const session = await getSession();
  if (!session?.user) redirect(`/login?next=/account/orders/${orderNumber}`);

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      items: true,
      modificationRequests: { orderBy: { createdAt: "desc" } },
      events: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order || order.userId !== session.user.id) notFound();

  const canModify = MODIFIABLE_STATUSES.includes(order.status);

  let itemsWithVariants: {
    id: string;
    name: string;
    shadeName: string | null;
    qty: number;
    productId: string | null;
    variants: { id: string; shadeName: string; stock: number; pricePkr: number }[];
  }[] = [];
  let catalog: {
    id: string;
    name: string;
    category: string;
    variants: { id: string; shadeName: string; stock: number; pricePkr: number }[];
  }[] = [];

  if (canModify) {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      include: { variants: true, category: true },
      orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
    });
    const toVariants = (p: (typeof products)[number]) =>
      p.variants.map((v) => ({
        id: v.id,
        shadeName: v.shadeName,
        stock: v.stock,
        pricePkr: v.priceOverridePkr ?? p.basePricePkr,
      }));
    const byId = new Map(products.map((p) => [p.id, p]));
    itemsWithVariants = order.items.map((i) => {
      const p = i.productId ? byId.get(i.productId) : undefined;
      return {
        id: i.id,
        name: i.name,
        shadeName: i.shadeName,
        qty: i.qty,
        productId: i.productId,
        variants: p ? toVariants(p) : [],
      };
    });
    catalog = products.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category.name,
      variants: toVariants(p),
    }));
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:px-6">
      <Link
        href="/account"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> My Orders
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-espresso">
            Order {order.orderNumber}
          </h1>
          <p className="mt-1 text-sm text-taupe">
            Placed {order.createdAt.toLocaleString("en-PK", { dateStyle: "long", timeStyle: "short" })} · Cash on Delivery
          </p>
        </div>
        <StatusBadge status={order.status} className="text-xs" />
      </div>

      <div className="mt-6 animate-fade-up">
        <OrderStepper status={order.status} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-outline/40 bg-white p-5">
          <h2 className="font-display text-xl text-espresso">Order details</h2>
          <ul className="mt-4 divide-y divide-outline/30">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-3">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image} alt="" className="h-14 w-14 rounded-xl object-cover" />
                ) : (
                  <span className="h-14 w-14 rounded-xl bg-surface-container" />
                )}
                <div className="flex-1">
                  <p className="text-sm font-semibold text-espresso">{item.name}</p>
                  <p className="text-xs text-taupe">
                    {item.shadeName ? `${item.shadeName} · ` : ""}Qty {item.qty} · {formatPkr(item.unitPricePkr)} each
                  </p>
                </div>
                <p className="text-sm font-semibold">{formatPkr(item.unitPricePkr * item.qty)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-outline/30 pt-3 text-sm">
            <div className="flex justify-between"><dt className="text-taupe">Subtotal</dt><dd>{formatPkr(order.subtotalPkr)}</dd></div>
            <div className="flex justify-between"><dt className="text-taupe">Shipping</dt><dd>{order.shippingPkr ? formatPkr(order.shippingPkr) : "Free"}</dd></div>
            <div className="flex justify-between font-bold"><dt>Total</dt><dd>{formatPkr(order.totalPkr)}</dd></div>
          </dl>
        </section>

        <section className="space-y-4 rounded-2xl border border-outline/40 bg-white p-5 text-sm">
          <div>
            <h2 className="font-display text-xl text-espresso">Delivery</h2>
            <p className="mt-2 font-semibold">{order.shippingName}</p>
            <p className="text-taupe">{order.shippingPhone}</p>
            <p className="text-taupe">{order.shippingAddress}, {order.shippingCity}</p>
          </div>
          {order.shippingNotes ? (
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-taupe">Special instructions</p>
              <p className="mt-1">{order.shippingNotes}</p>
            </div>
          ) : null}
          {order.trackingNote ? (
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-taupe">Tracking</p>
              <p className="mt-1">{order.trackingNote}</p>
            </div>
          ) : null}
          {order.confirmationChannel ? (
            <p className="rounded-lg bg-surface-low px-3 py-2 text-xs text-taupe">
              You responded {order.confirmationChannel === "WHATSAPP" ? "on WhatsApp" : "online"}
              {order.customerRespondedAt ? ` on ${order.customerRespondedAt.toLocaleString("en-PK")}` : ""}.
            </p>
          ) : null}
        </section>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="font-display text-2xl text-espresso">Request changes</h2>
          {canModify ? (
            <>
              <p className="mt-1 text-sm text-taupe">
                Change a shade or quantity, swap a product, update your address,
                add instructions or ask to cancel. Our team reviews every request.
              </p>
              <div className="mt-4">
                <ModificationRequestForm
                  orderNumber={order.orderNumber}
                  items={itemsWithVariants}
                  catalog={catalog}
                  address={{
                    shippingName: order.shippingName,
                    shippingPhone: order.shippingPhone,
                    shippingCity: order.shippingCity,
                    shippingAddress: order.shippingAddress,
                  }}
                  notes={order.shippingNotes}
                />
              </div>
            </>
          ) : (
            <p className="mt-3 rounded-2xl border border-outline/40 bg-white p-5 text-sm text-taupe">
              This order is {order.status.toLowerCase()}, so it can no longer be
              changed online. Need help? Contact us and quote {order.orderNumber}.
            </p>
          )}
        </section>

        <section className="space-y-8">
          <div>
            <h2 className="font-display text-2xl text-espresso">Your requests</h2>
            {order.modificationRequests.length === 0 ? (
              <p className="mt-3 text-sm text-taupe">No requests yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {order.modificationRequests.map((r) => (
                  <li key={r.id} className="rounded-2xl border border-outline/40 bg-white p-4 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-espresso">{REQUEST_LABELS[r.type]}</p>
                      <StatusBadge status={r.status} kind="request" />
                    </div>
                    <p className="mt-1 text-taupe">{r.summary}</p>
                    {r.customerNote ? <p className="mt-1 text-xs text-taupe">Your note: {r.customerNote}</p> : null}
                    {r.adminNote ? <p className="mt-1 text-xs text-espresso">Team: {r.adminNote}</p> : null}
                    <div className="mt-2 flex items-center justify-between text-xs text-taupe">
                      <span>
                        {r.createdAt.toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}
                        {r.resolvedAt ? ` · reviewed ${r.resolvedAt.toLocaleDateString("en-PK")}` : ""}
                      </span>
                      {r.status === "PENDING" ? (
                        <form action={withdrawModificationRequest}>
                          <input type="hidden" name="id" value={r.id} />
                          <button className="font-semibold text-critical hover:underline">Withdraw</button>
                        </form>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h2 className="font-display text-2xl text-espresso">Modification history</h2>
            <div className="mt-4">
              <OrderTimeline events={order.events} />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
