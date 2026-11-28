"use server";

import { revalidatePath } from "next/cache";
import type { OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import {
  REQUEST_LABELS,
  applyRequestTx,
  cancelOrderTx,
  logOrderEvent,
  notifyCustomer,
  recalcOrderTotals,
  sendOrderWhatsApp,
} from "@/lib/order-service";

async function assertAdmin() {
  const session = await requireAdmin();
  if (!session) throw new Error("Unauthorized");
  return session;
}

function revalidateOrder(orderId: string, orderNumber?: string) {
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/requests");
  revalidatePath("/account");
  if (orderNumber) revalidatePath(`/account/orders/${orderNumber}`);
  revalidatePath("/track");
}

const STATUS_COPY: Record<OrderStatus, string> = {
  PLACED: "Your order has been placed.",
  CONFIRMED: "Your order is confirmed.",
  PACKED: "Your order has been packed and will ship soon.",
  SHIPPED: "Your order is out for delivery.",
  DELIVERED: "Your order has been delivered. Enjoy!",
  CANCELLED: "Your order has been cancelled.",
};

export type AdminActionState = { ok?: boolean; error?: string };

export async function approveRequest(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const session = await assertAdmin();
  const id = String(formData.get("id"));
  const adminNote = String(formData.get("adminNote") || "").trim() || null;
  const request = await prisma.orderModificationRequest.findUnique({
    where: { id },
    include: { order: true },
  });
  if (!request || request.status !== "PENDING") return { error: "Request is no longer pending." };

  try {
    await prisma.$transaction(async (tx) => {
      await applyRequestTx(tx, request.orderId, request.type, request.payload);
      await tx.orderModificationRequest.update({
        where: { id },
        data: { status: "APPROVED", adminNote, resolvedAt: new Date(), resolvedBy: session.user.email },
      });
      await logOrderEvent(tx, request.orderId, "ADMIN", "REQUEST_APPROVED", `Approved — ${request.summary}${adminNote ? ` (${adminNote})` : ""}`);
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not apply the change." };
  }

  await notifyCustomer(
    request.orderId,
    `${REQUEST_LABELS[request.type]} approved`,
    `Your request was approved: ${request.summary}.${adminNote ? ` Note from our team: ${adminNote}` : ""}`
  );
  revalidateOrder(request.orderId, request.order.orderNumber);
  return { ok: true };
}

export async function rejectRequest(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const session = await assertAdmin();
  const id = String(formData.get("id"));
  const adminNote = String(formData.get("adminNote") || "").trim() || null;
  const request = await prisma.orderModificationRequest.findUnique({
    where: { id },
    include: { order: true },
  });
  if (!request || request.status !== "PENDING") return { error: "Request is no longer pending." };

  await prisma.$transaction(async (tx) => {
    await tx.orderModificationRequest.update({
      where: { id },
      data: { status: "REJECTED", adminNote, resolvedAt: new Date(), resolvedBy: session.user.email },
    });
    await logOrderEvent(tx, request.orderId, "ADMIN", "REQUEST_REJECTED", `Rejected — ${request.summary}${adminNote ? ` (${adminNote})` : ""}`);
  });
  await notifyCustomer(
    request.orderId,
    `${REQUEST_LABELS[request.type]} not approved`,
    `We couldn't make this change: ${request.summary}.${adminNote ? ` Reason: ${adminNote}` : ""}`
  );
  revalidateOrder(request.orderId, request.order.orderNumber);
  return { ok: true };
}

/** Status + tracking (used by the orders list and the order edit page). */
export async function adminSetOrderStatus(formData: FormData) {
  await assertAdmin();
  const id = String(formData.get("id"));
  const status = String(formData.get("status")) as OrderStatus;
  const trackingNote = String(formData.get("trackingNote") || "").trim() || null;
  const order = await prisma.order.findUniqueOrThrow({ where: { id } });

  await prisma.$transaction(async (tx) => {
    if (status === "CANCELLED") {
      await cancelOrderTx(tx, id);
    } else if (order.status === "CANCELLED") {
      throw new Error("Cancelled orders cannot be re-opened — stock was already returned.");
    }
    await tx.order.update({ where: { id }, data: { status, trackingNote } });
    if (status !== order.status) {
      await logOrderEvent(tx, id, "ADMIN", "STATUS_CHANGED", `Status ${order.status} → ${status}`);
    }
    if (trackingNote !== order.trackingNote && trackingNote) {
      await logOrderEvent(tx, id, "ADMIN", "TRACKING_UPDATED", `Tracking note: ${trackingNote}`);
    }
  });

  if (status !== order.status) {
    await notifyCustomer(id, `Order ${status.toLowerCase()}`, STATUS_COPY[status]);
  }
  revalidateOrder(id, order.orderNumber);
}

export async function adminUpdateOrderDetails(formData: FormData) {
  await assertAdmin();
  const id = String(formData.get("id"));
  const order = await prisma.order.findUniqueOrThrow({ where: { id } });
  const data = {
    shippingName: String(formData.get("shippingName") || "").trim(),
    shippingPhone: String(formData.get("shippingPhone") || "").trim(),
    shippingCity: String(formData.get("shippingCity") || "").trim(),
    shippingAddress: String(formData.get("shippingAddress") || "").trim(),
    shippingNotes: String(formData.get("shippingNotes") || "").trim() || null,
  };
  if (!data.shippingName || !data.shippingPhone || !data.shippingCity || !data.shippingAddress) {
    throw new Error("Name, phone, city and address are required");
  }
  const changed = (Object.keys(data) as (keyof typeof data)[]).filter(
    (k) => (order[k] ?? null) !== data[k]
  );
  if (changed.length === 0) return;
  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id }, data });
    await logOrderEvent(tx, id, "ADMIN", "DETAILS_EDITED", `Admin updated ${changed.join(", ")}`);
  });
  await notifyCustomer(id, "Order details updated", "Our team updated the delivery details on your order.");
  revalidateOrder(id, order.orderNumber);
}

export async function adminUpdateOrderItem(formData: FormData) {
  await assertAdmin();
  const itemId = String(formData.get("itemId"));
  const qty = Math.max(1, Math.min(50, Number(formData.get("qty") || 1)));
  const variantId = String(formData.get("variantId") || "");
  const item = await prisma.orderItem.findUniqueOrThrow({ where: { id: itemId }, include: { order: true } });

  await prisma.$transaction(async (tx) => {
    if (variantId && variantId !== item.variantId) {
      await applyRequestTx(tx, item.orderId, "CHANGE_SHADE", { itemId, variantId });
    }
    if (qty !== item.qty) {
      await applyRequestTx(tx, item.orderId, "CHANGE_QUANTITY", { itemId, qty });
    }
    const after = await tx.orderItem.findUniqueOrThrow({ where: { id: itemId } });
    await logOrderEvent(
      tx,
      item.orderId,
      "ADMIN",
      "ITEM_EDITED",
      `Admin edited ${item.name}: ${item.shadeName ?? "—"} ×${item.qty} → ${after.shadeName ?? "—"} ×${after.qty}`
    );
  });
  await notifyCustomer(item.orderId, "Order updated", `Our team updated ${item.name} on your order.`);
  revalidateOrder(item.orderId, item.order.orderNumber);
}

export async function adminRemoveOrderItem(formData: FormData) {
  await assertAdmin();
  const itemId = String(formData.get("itemId"));
  const item = await prisma.orderItem.findUniqueOrThrow({ where: { id: itemId }, include: { order: true } });
  const count = await prisma.orderItem.count({ where: { orderId: item.orderId } });
  if (count <= 1) throw new Error("An order needs at least one item — cancel the order instead.");

  await prisma.$transaction(async (tx) => {
    if (item.variantId) {
      await tx.productVariant.update({ where: { id: item.variantId }, data: { stock: { increment: item.qty } } });
    }
    await tx.orderItem.delete({ where: { id: itemId } });
    await recalcOrderTotals(tx, item.orderId);
    await logOrderEvent(tx, item.orderId, "ADMIN", "ITEM_REMOVED", `Admin removed ${item.name}${item.shadeName ? ` (${item.shadeName})` : ""} ×${item.qty}`);
  });
  await notifyCustomer(item.orderId, "Order updated", `${item.name} was removed from your order.`);
  revalidateOrder(item.orderId, item.order.orderNumber);
}

export async function adminAddOrderItem(formData: FormData) {
  await assertAdmin();
  const orderId = String(formData.get("orderId"));
  const variantId = String(formData.get("variantId") || "");
  const qty = Math.max(1, Math.min(50, Number(formData.get("qty") || 1)));
  if (!variantId) throw new Error("Choose a product");
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });

  await prisma.$transaction(async (tx) => {
    const v = await tx.productVariant.findUniqueOrThrow({ where: { id: variantId }, include: { product: true } });
    if (v.stock < qty) throw new Error(`Only ${v.stock} left of ${v.product.name} (${v.shadeName})`);
    await tx.productVariant.update({ where: { id: v.id }, data: { stock: { decrement: qty } } });
    await tx.orderItem.create({
      data: {
        orderId,
        productId: v.productId,
        variantId: v.id,
        name: v.product.name,
        shadeName: v.shadeName,
        unitPricePkr: v.priceOverridePkr ?? v.product.basePricePkr,
        qty,
        image: v.product.images[0] ?? null,
      },
    });
    await recalcOrderTotals(tx, orderId);
    await logOrderEvent(tx, orderId, "ADMIN", "ITEM_ADDED", `Admin added ${v.product.name} (${v.shadeName}) ×${qty}`);
  });
  await notifyCustomer(orderId, "Order updated", "Our team added an item to your order.");
  revalidateOrder(orderId, order.orderNumber);
}

export async function adminResendWhatsApp(formData: FormData) {
  await assertAdmin();
  const id = String(formData.get("id"));
  await sendOrderWhatsApp(id);
  revalidateOrder(id);
}
