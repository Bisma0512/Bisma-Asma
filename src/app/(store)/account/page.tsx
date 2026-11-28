import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { OrderStepper } from "@/components/store/OrderStepper";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { formatPkr } from "@/lib/utils";
import { StatusBadge } from "@/components/orders/OrderBits";
import { markNotificationsRead } from "@/app/actions/orders";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login?next=/account");

  const [orders, notifications] = await Promise.all([
    prisma.order.findMany({
      where: { userId: session.user.id },
      include: {
        items: true,
        _count: { select: { modificationRequests: { where: { status: "PENDING" } } } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.notification.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);
  const unread = notifications.filter((n) => !n.isRead).length;

  const active = orders.find(
    (o) => !["DELIVERED", "CANCELLED"].includes(o.status)
  );

  const phone = (session.user as { phone?: string | null }).phone;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-espresso">
            Welcome back, {session.user.name.split(" ")[0]}
          </h1>
          <p className="mt-2 text-taupe">{session.user.email}</p>
          {phone ? <p className="mt-1 text-sm text-taupe">{phone}</p> : null}
        </div>
        <SignOutButton label="Log out" />
      </div>

      {active ? (
        <section className="mt-10 rounded-2xl border border-outline/40 bg-white p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl text-espresso">
              Active order {active.orderNumber}
            </h2>
            <div className="flex items-center gap-3">
              <StatusBadge status={active.status} />
              <Link
                href={`/account/orders/${active.orderNumber}`}
                className="text-sm font-semibold text-primary"
              >
                View / change order
              </Link>
            </div>
          </div>
          <OrderStepper status={active.status} />
          <ul className="mt-4 space-y-1 text-sm text-taupe">
            {active.items.map((item) => (
              <li key={item.id}>
                {item.name}
                {item.shadeName ? ` · ${item.shadeName}` : ""} ×{item.qty}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-10">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl text-espresso">
            Notifications
            {unread > 0 ? (
              <span className="ml-2 rounded-full bg-primary px-2 py-0.5 align-middle font-sans text-xs font-bold text-white">
                {unread} new
              </span>
            ) : null}
          </h2>
          {unread > 0 ? (
            <form action={markNotificationsRead}>
              <button className="text-sm font-semibold text-primary">Mark all read</button>
            </form>
          ) : null}
        </div>
        {notifications.length === 0 ? (
          <p className="mt-3 text-sm text-taupe">You&apos;re all caught up.</p>
        ) : (
          <ul className="mt-4 divide-y divide-outline/30 rounded-2xl border border-outline/40 bg-white">
            {notifications.map((n) => (
              <li key={n.id} className="flex gap-3 px-4 py-3 text-sm">
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? "bg-outline" : "bg-primary"}`}
                />
                <div className="flex-1">
                  <p className="font-semibold text-espresso">{n.title}</p>
                  <p className="text-taupe">{n.body}</p>
                  <p className="mt-0.5 text-xs text-taupe">
                    {n.createdAt.toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
                {n.link ? (
                  <Link href={n.link} className="self-center text-xs font-semibold text-primary">
                    View
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="font-display text-2xl text-espresso">My Orders</h2>
        {orders.length === 0 ? (
          <p className="mt-4 text-taupe">
            No orders yet.{" "}
            <Link href="/shop" className="text-primary">
              Shop now
            </Link>
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-outline/40 bg-white">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-outline/40 bg-surface-low text-xs uppercase tracking-wide text-taupe">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-b border-outline/30">
                    <td className="px-4 py-3 font-semibold">{order.orderNumber}</td>
                    <td className="px-4 py-3 text-taupe">
                      {order.createdAt.toLocaleDateString("en-PK")}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={order.status} />
                      {order._count.modificationRequests > 0 ? (
                        <span className="ml-2 text-xs text-warning">
                          {order._count.modificationRequests} request pending
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">{formatPkr(order.totalPkr)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/account/orders/${order.orderNumber}`}
                        className="font-semibold text-primary"
                      >
                        View details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
