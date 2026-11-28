import { randomBytes } from "node:crypto";
import { Prisma, type ModificationType, type OrderStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { brandedEmail, sendEmail } from "@/lib/email";
import {
  appUrl,
  sendOrderConfirmationRequest,
  buildConfirmationText,
  sendWhatsAppText,
  toWhatsAppNumber,
  whatsappConfigured,
  whatsappSandbox,
} from "@/lib/whatsapp";
import { getSiteSettings } from "@/lib/site";

type Tx = Prisma.TransactionClient;
export type Actor = "CUSTOMER" | "ADMIN" | "SYSTEM" | "WHATSAPP";

/** Orders can be modified by the customer until they are packed. */
export const MODIFIABLE_STATUSES: OrderStatus[] = ["PLACED", "CONFIRMED"];

export function newConfirmationToken() {
  return randomBytes(18).toString("base64url");
}

export function shippingFor(subtotal: number) {
  return subtotal >= 5000 || subtotal === 0 ? 0 : 250;
}

export async function logOrderEvent(
  db: Tx | typeof prisma,
  orderId: string,
  actor: Actor,
  kind: string,
  message: string
) {
  await db.orderEvent.create({ data: { orderId, actor, kind, message } });
}

export async function recalcOrderTotals(tx: Tx, orderId: string) {
  const items = await tx.orderItem.findMany({ where: { orderId } });
  const subtotal = items.reduce((s, i) => s + i.unitPricePkr * i.qty, 0);
  const shipping = shippingFor(subtotal);
  await tx.order.update({
    where: { id: orderId },
    data: { subtotalPkr: subtotal, shippingPkr: shipping, totalPkr: subtotal + shipping },
  });
}

async function adjustStock(tx: Tx, variantId: string | null, delta: number) {
  // delta > 0 returns stock, delta < 0 takes stock
  if (!variantId || delta === 0) return;
  if (delta < 0) {
    const v = await tx.productVariant.findUnique({ where: { id: variantId } });
    if (!v || v.stock < -delta) {
      throw new Error(`Not enough stock for ${v?.shadeName ?? "the selected option"}`);
    }
  }
  await tx.productVariant.update({
    where: { id: variantId },
    data: { stock: { increment: delta } },
  });
}

/** Cancels an order and puts its stock back. No-op if already cancelled. */
export async function cancelOrderTx(tx: Tx, orderId: string) {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true },
  });
  if (order.status === "CANCELLED") return false;
  for (const item of order.items) {
    await adjustStock(tx, item.variantId, item.qty);
  }
  await tx.order.update({ where: { id: orderId }, data: { status: "CANCELLED" } });
  return true;
}

// ---------------------------------------------------------------------------
// Customer notifications (in-app + email)
// ---------------------------------------------------------------------------

export async function notifyCustomer(
  orderId: string,
  title: string,
  body: string
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { user: { select: { id: true, email: true } } },
  });
  if (!order) return;
  const link = `/account/orders/${order.orderNumber}`;
  if (order.userId) {
    await prisma.notification.create({
      data: { userId: order.userId, orderId, title, body, link },
    });
  }
  const email = order.user?.email || order.guestEmail;
  if (email) {
    const { html, text } = brandedEmail({
      heading: title,
      paragraphs: [`Hi ${order.shippingName},`, body],
      cta: order.userId ? { label: "View your order", url: `${appUrl()}${link}` } : undefined,
    });
    await sendEmail({ to: email, subject: `${title} · ${order.orderNumber}`, html, text }).catch(
      (e) => console.error("[notify] email failed", e)
    );
  }
}

// ---------------------------------------------------------------------------
// WhatsApp confirmation
// ---------------------------------------------------------------------------

/** Sends (or re-sends) the WhatsApp Confirm / Cancel message for an order. */
export async function sendOrderWhatsApp(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, user: { select: { phone: true } } },
  });
  if (!order) return;

  let token = order.confirmationToken;
  if (!token) {
    token = newConfirmationToken();
    await prisma.order.update({ where: { id: orderId }, data: { confirmationToken: token } });
  }

  // Registered contact number first, then the phone entered at checkout.
  const phone = order.user?.phone || order.shippingPhone;

  if (whatsappSandbox()) {
    const site = await getSiteSettings();
    const text = buildConfirmationText(
      {
        orderNumber: order.orderNumber,
        shippingName: order.shippingName,
        totalPkr: order.totalPkr,
        confirmationToken: token,
        items: order.items,
      },
      site.storeName
    );
    console.info(`[whatsapp:sandbox] to ${toWhatsAppNumber(phone) ?? phone}\n${text}\n[Confirm Order] [Cancel Order]`);
    await prisma.order.update({
      where: { id: orderId },
      data: { whatsappStatus: "SANDBOX", whatsappError: null },
    });
    await logOrderEvent(
      prisma,
      orderId,
      "SYSTEM",
      "WHATSAPP_SANDBOX",
      `Sandbox WhatsApp message prepared for ${phone} (not sent). Confirm/cancel page: /order-response/${token}`
    );
    return;
  }

  if (!whatsappConfigured()) {
    await prisma.order.update({
      where: { id: orderId },
      data: { whatsappStatus: "SKIPPED", whatsappError: "WhatsApp is not configured" },
    });
    console.info(
      `[whatsapp:not-configured] Order ${order.orderNumber} — confirm/cancel link: ${appUrl()}/order-response/${token}`
    );
    return;
  }

  try {
    const site = await getSiteSettings();
    await sendOrderConfirmationRequest(
      phone,
      {
        orderNumber: order.orderNumber,
        shippingName: order.shippingName,
        totalPkr: order.totalPkr,
        confirmationToken: token,
        items: order.items,
      },
      site.storeName
    );
    await prisma.order.update({
      where: { id: orderId },
      data: { whatsappStatus: "SENT", whatsappError: null },
    });
    await logOrderEvent(prisma, orderId, "SYSTEM", "WHATSAPP_SENT", `Confirmation message sent on WhatsApp to ${phone}`);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[whatsapp] send failed", message);
    await prisma.order.update({
      where: { id: orderId },
      data: { whatsappStatus: "FAILED", whatsappError: message.slice(0, 500) },
    });
    await logOrderEvent(prisma, orderId, "SYSTEM", "WHATSAPP_FAILED", "WhatsApp confirmation message could not be sent");
  }
}

export type ResponseResult =
  | { ok: true; status: OrderStatus; orderNumber: string; changed: boolean; message: string }
  | { ok: false; message: string };

/**
 * Applies the customer's Confirm / Cancel answer (from a WhatsApp button or
 * the /order-response page).
 */
export async function applyCustomerResponse(
  token: string,
  action: "confirm" | "cancel",
  channel: "WHATSAPP" | "WEB"
): Promise<ResponseResult> {
  const order = await prisma.order.findUnique({ where: { confirmationToken: token } });
  if (!order) return { ok: false, message: "We couldn't find this order." };

  const label = channel === "WHATSAPP" ? "via WhatsApp" : "online";
  let changed = false;
  let message: string;

  if (action === "confirm") {
    if (order.status === "PLACED") {
      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: { status: "CONFIRMED", customerRespondedAt: new Date(), confirmationChannel: channel, customerResponse: "CONFIRMED" },
        });
        await logOrderEvent(tx, order.id, channel === "WHATSAPP" ? "WHATSAPP" : "CUSTOMER", "CUSTOMER_CONFIRMED", `Customer confirmed the order ${label}`);
      });
      changed = true;
      message = `Thank you! Order ${order.orderNumber} is confirmed. We'll let you know when it ships.`;
    } else if (order.status === "CANCELLED") {
      message = `Order ${order.orderNumber} was already cancelled. Please place a new order if you'd like these items.`;
    } else {
      message = `Order ${order.orderNumber} is already ${order.status.toLowerCase()}.`;
    }
  } else {
    if (MODIFIABLE_STATUSES.includes(order.status)) {
      await prisma.$transaction(async (tx) => {
        await cancelOrderTx(tx, order.id);
        await tx.order.update({
          where: { id: order.id },
          data: { customerRespondedAt: new Date(), confirmationChannel: channel, customerResponse: "CANCELLED" },
        });
        await logOrderEvent(tx, order.id, channel === "WHATSAPP" ? "WHATSAPP" : "CUSTOMER", "CUSTOMER_CANCELLED", `Customer cancelled the order ${label}`);
      });
      changed = true;
      message = `Order ${order.orderNumber} has been cancelled. We hope to see you again soon.`;
    } else if (order.status === "CANCELLED") {
      message = `Order ${order.orderNumber} is already cancelled.`;
    } else {
      message = `Order ${order.orderNumber} is already ${order.status.toLowerCase()} and can no longer be cancelled here. Please contact us.`;
    }
  }

  const updated = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
  if (changed) {
    await notifyCustomer(
      order.id,
      action === "confirm" ? "Order confirmed" : "Order cancelled",
      message
    );
  }
  return { ok: true, status: updated.status, orderNumber: order.orderNumber, changed, message };
}

export async function replyOnWhatsApp(phone: string, text: string) {
  const to = toWhatsAppNumber(phone);
  if (to) await sendWhatsAppText(to, text).catch((e) => console.error("[whatsapp] reply failed", e));
}

// ---------------------------------------------------------------------------
// Modification requests
// ---------------------------------------------------------------------------

export const requestPayloadSchemas = {
  CHANGE_SHADE: z.object({ itemId: z.string().min(1), variantId: z.string().min(1) }),
  CHANGE_QUANTITY: z.object({ itemId: z.string().min(1), qty: z.coerce.number().int().min(1).max(20) }),
  REPLACE_PRODUCT: z.object({
    itemId: z.string().min(1),
    variantId: z.string().min(1),
    qty: z.coerce.number().int().min(1).max(20),
  }),
  CANCEL_ORDER: z.object({ reason: z.string().trim().max(500).optional().default("") }),
  CHANGE_ADDRESS: z.object({
    shippingName: z.string().trim().min(2).max(100),
    shippingPhone: z.string().trim().min(10).max(20),
    shippingCity: z.string().trim().min(2).max(80),
    shippingAddress: z.string().trim().min(5).max(400),
  }),
  SPECIAL_INSTRUCTIONS: z.object({ instructions: z.string().trim().min(2).max(600) }),
} satisfies Record<ModificationType, z.ZodType>;

export const REQUEST_LABELS: Record<ModificationType, string> = {
  CHANGE_SHADE: "Change shade",
  CHANGE_QUANTITY: "Change quantity",
  REPLACE_PRODUCT: "Replace product",
  CANCEL_ORDER: "Cancel order",
  CHANGE_ADDRESS: "Change delivery address",
  SPECIAL_INSTRUCTIONS: "Special instructions",
};

/** Builds the human-readable summary stored with a request. */
export async function describeRequest(
  orderId: string,
  type: ModificationType,
  payload: unknown
): Promise<string> {
  const item = async (id: string) =>
    prisma.orderItem.findFirst({ where: { id, orderId } });
  const variant = async (id: string) =>
    prisma.productVariant.findUnique({ where: { id }, include: { product: true } });

  switch (type) {
    case "CHANGE_SHADE": {
      const p = requestPayloadSchemas.CHANGE_SHADE.parse(payload);
      const [i, v] = await Promise.all([item(p.itemId), variant(p.variantId)]);
      if (!i || !v) throw new Error("Item or option not found");
      if (v.productId !== i.productId) throw new Error("That option belongs to a different product");
      return `${i.name}: ${i.shadeName ?? "—"} → ${v.shadeName}`;
    }
    case "CHANGE_QUANTITY": {
      const p = requestPayloadSchemas.CHANGE_QUANTITY.parse(payload);
      const i = await item(p.itemId);
      if (!i) throw new Error("Item not found");
      return `${i.name}${i.shadeName ? ` (${i.shadeName})` : ""}: qty ${i.qty} → ${p.qty}`;
    }
    case "REPLACE_PRODUCT": {
      const p = requestPayloadSchemas.REPLACE_PRODUCT.parse(payload);
      const [i, v] = await Promise.all([item(p.itemId), variant(p.variantId)]);
      if (!i || !v) throw new Error("Item or replacement not found");
      if (!v.product.isActive) throw new Error("That product is not available");
      return `Replace ${i.name}${i.shadeName ? ` (${i.shadeName})` : ""} ×${i.qty} with ${v.product.name} (${v.shadeName}) ×${p.qty}`;
    }
    case "CANCEL_ORDER": {
      const p = requestPayloadSchemas.CANCEL_ORDER.parse(payload);
      return p.reason ? `Cancel order — ${p.reason}` : "Cancel order";
    }
    case "CHANGE_ADDRESS": {
      const p = requestPayloadSchemas.CHANGE_ADDRESS.parse(payload);
      return `Deliver to ${p.shippingName}, ${p.shippingPhone}, ${p.shippingAddress}, ${p.shippingCity}`;
    }
    case "SPECIAL_INSTRUCTIONS": {
      const p = requestPayloadSchemas.SPECIAL_INSTRUCTIONS.parse(payload);
      return `Instructions: ${p.instructions}`;
    }
  }
}

/** Applies an approved request to the order. Throws on stock / state problems. */
export async function applyRequestTx(
  tx: Tx,
  orderId: string,
  type: ModificationType,
  payload: unknown
) {
  switch (type) {
    case "CHANGE_SHADE": {
      const p = requestPayloadSchemas.CHANGE_SHADE.parse(payload);
      const i = await tx.orderItem.findFirstOrThrow({ where: { id: p.itemId, orderId } });
      const v = await tx.productVariant.findUniqueOrThrow({ where: { id: p.variantId }, include: { product: true } });
      await adjustStock(tx, i.variantId, i.qty);
      await adjustStock(tx, v.id, -i.qty);
      await tx.orderItem.update({
        where: { id: i.id },
        data: {
          variantId: v.id,
          shadeName: v.shadeName,
          unitPricePkr: v.priceOverridePkr ?? v.product.basePricePkr,
        },
      });
      break;
    }
    case "CHANGE_QUANTITY": {
      const p = requestPayloadSchemas.CHANGE_QUANTITY.parse(payload);
      const i = await tx.orderItem.findFirstOrThrow({ where: { id: p.itemId, orderId } });
      await adjustStock(tx, i.variantId, i.qty - p.qty);
      await tx.orderItem.update({ where: { id: i.id }, data: { qty: p.qty } });
      break;
    }
    case "REPLACE_PRODUCT": {
      const p = requestPayloadSchemas.REPLACE_PRODUCT.parse(payload);
      const i = await tx.orderItem.findFirstOrThrow({ where: { id: p.itemId, orderId } });
      const v = await tx.productVariant.findUniqueOrThrow({ where: { id: p.variantId }, include: { product: true } });
      await adjustStock(tx, i.variantId, i.qty);
      await adjustStock(tx, v.id, -p.qty);
      await tx.orderItem.update({
        where: { id: i.id },
        data: {
          productId: v.productId,
          variantId: v.id,
          name: v.product.name,
          shadeName: v.shadeName,
          unitPricePkr: v.priceOverridePkr ?? v.product.basePricePkr,
          qty: p.qty,
          image: v.product.images[0] ?? null,
        },
      });
      break;
    }
    case "CANCEL_ORDER": {
      await cancelOrderTx(tx, orderId);
      return;
    }
    case "CHANGE_ADDRESS": {
      const p = requestPayloadSchemas.CHANGE_ADDRESS.parse(payload);
      await tx.order.update({ where: { id: orderId }, data: p });
      return;
    }
    case "SPECIAL_INSTRUCTIONS": {
      const p = requestPayloadSchemas.SPECIAL_INSTRUCTIONS.parse(payload);
      await tx.order.update({ where: { id: orderId }, data: { shippingNotes: p.instructions } });
      return;
    }
  }
  await recalcOrderTotals(tx, orderId);
}
