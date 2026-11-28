import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatPkr } from "@/lib/utils";
import { OrderResponseButtons } from "@/components/store/OrderResponseButtons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Confirm your order",
  robots: { index: false },
};

type Props = { params: Promise<{ token: string }> };

export default async function OrderResponsePage({ params }: Props) {
  const { token } = await params;
  const order = await prisma.order.findUnique({
    where: { confirmationToken: token },
    include: { items: true },
  });
  if (!order) notFound();

  return (
    <div className="mx-auto max-w-xl px-4 py-14 md:px-6">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
        Order {order.orderNumber}
      </p>
      <h1 className="mt-3 font-display text-4xl text-espresso">
        Hi {order.shippingName.split(" ")[0]}, please confirm your order
      </h1>
      <ul className="mt-8 space-y-2 rounded-2xl border border-outline/40 bg-white p-5 text-sm">
        {order.items.map((item) => (
          <li key={item.id} className="flex justify-between gap-3">
            <span>
              {item.name}
              {item.shadeName ? ` · ${item.shadeName}` : ""} ×{item.qty}
            </span>
            <span>{formatPkr(item.unitPricePkr * item.qty)}</span>
          </li>
        ))}
        <li className="flex justify-between gap-3 border-t border-outline/30 pt-2 font-bold">
          <span>Total (Cash on Delivery)</span>
          <span>{formatPkr(order.totalPkr)}</span>
        </li>
      </ul>
      <p className="mt-4 text-sm text-taupe">
        Delivering to {order.shippingAddress}, {order.shippingCity}
      </p>
      <OrderResponseButtons token={token} status={order.status} />
    </div>
  );
}
