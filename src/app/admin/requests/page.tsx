import Link from "next/link";
import type { RequestStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { StatusBadge } from "@/components/orders/OrderBits";
import { RequestDecision } from "@/components/admin/RequestDecision";
import { REQUEST_LABELS } from "@/lib/order-service";

export const dynamic = "force-dynamic";

const TABS: RequestStatus[] = ["PENDING", "APPROVED", "REJECTED"];

type Props = { searchParams: Promise<{ status?: string }> };

export default async function AdminRequestsPage({ searchParams }: Props) {
  const { status } = await searchParams;
  const tab = TABS.includes(status as RequestStatus) ? (status as RequestStatus) : "PENDING";

  const [requests, counts] = await Promise.all([
    prisma.orderModificationRequest.findMany({
      where: { status: tab },
      include: { order: true, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: tab === "PENDING" ? "asc" : "desc" },
      take: 100,
    }),
    prisma.orderModificationRequest.groupBy({ by: ["status"], _count: true }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl text-espresso">Modification requests</h1>
        <p className="mt-1 text-taupe">
          Shade, quantity, product, address, instruction and cancellation requests from customers.
          Approving applies the change to the order (stock and totals update automatically).
        </p>
      </div>

      <nav className="flex gap-2">
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/admin/requests?status=${t}`}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              t === tab ? "bg-espresso text-white" : "border border-outline bg-white text-espresso hover:border-primary"
            }`}
          >
            {t} ({counts.find((c) => c.status === t)?._count ?? 0})
          </Link>
        ))}
      </nav>

      <div className="grid gap-4 lg:grid-cols-2">
        {requests.map((r) => (
          <article key={r.id} className="rounded-2xl border border-outline/40 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <p className="font-semibold text-espresso">{REQUEST_LABELS[r.type]}</p>
                <StatusBadge status={r.status} kind="request" />
              </div>
              <Link href={`/admin/orders/${r.orderId}`} className="text-sm font-semibold text-primary">
                {r.order.orderNumber} →
              </Link>
            </div>
            <p className="mt-2 text-sm text-espresso">{r.summary}</p>
            {r.customerNote ? <p className="mt-1 text-xs text-taupe">Customer note: {r.customerNote}</p> : null}
            {r.adminNote ? <p className="mt-1 text-xs text-taupe">Admin note: {r.adminNote}</p> : null}
            <p className="mt-2 text-xs text-taupe">
              {r.user ? `${r.user.name} · ${r.user.email}` : r.order.shippingName} · order {r.order.status.toLowerCase()} ·{" "}
              {r.createdAt.toLocaleString("en-PK")}
              {r.resolvedBy ? ` · by ${r.resolvedBy}` : ""}
            </p>
            {r.status === "PENDING" ? <RequestDecision id={r.id} /> : null}
          </article>
        ))}
      </div>
      {requests.length === 0 ? <p className="text-taupe">Nothing here.</p> : null}
    </div>
  );
}
