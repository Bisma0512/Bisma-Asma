/**
 * WhatsApp Business Cloud API (Meta) integration.
 *
 * Env:
 *   WHATSAPP_TOKEN            permanent / system-user access token
 *   WHATSAPP_PHONE_NUMBER_ID  sender phone number id
 *   WHATSAPP_TEMPLATE_NAME    approved template with 2 quick-reply buttons
 *                             (recommended — required to start a conversation)
 *   WHATSAPP_TEMPLATE_LANG    template language code (default "en")
 *   WHATSAPP_VERIFY_TOKEN     any string, used when registering the webhook
 *   WHATSAPP_APP_SECRET       Meta app secret, used to verify webhook signatures
 *
 * Button payloads are `CONFIRM:<token>` / `CANCEL:<token>`; the webhook at
 * /api/whatsapp/webhook turns a tap into an order status change.
 */

const GRAPH = "https://graph.facebook.com/v21.0";

/**
 * WHATSAPP_MODE=sandbox (default) — nothing is sent to Meta. The message is
 * written to the server log and the order confirmation page shows a WhatsApp
 * preview with working Confirm / Cancel buttons.
 * WHATSAPP_MODE=live — real messages through the Cloud API (needs the keys).
 */
export function whatsappSandbox() {
  return (process.env.WHATSAPP_MODE || "sandbox").toLowerCase() !== "live";
}

export function whatsappConfigured() {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

/** Pakistani numbers → E.164 digits without "+", e.g. 03001234567 → 923001234567 */
export function toWhatsAppNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) digits = `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("3")) digits = `92${digits}`;
  return digits.length >= 11 ? digits : null;
}

export function appUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.BETTER_AUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

async function callGraph(body: Record<string, unknown>) {
  const res = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ messaging_product: "whatsapp", ...body }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`WhatsApp API ${res.status}: ${detail.slice(0, 300)}`);
  }
  return res.json();
}

export async function sendWhatsAppText(to: string, text: string) {
  if (whatsappSandbox()) {
    console.info(`[whatsapp:sandbox] reply to ${to}:\n${text}`);
    return;
  }
  if (!whatsappConfigured()) return;
  await callGraph({ to, type: "text", text: { preview_url: false, body: text } });
}

export type OrderForWhatsApp = {
  orderNumber: string;
  shippingName: string;
  totalPkr: number;
  confirmationToken: string;
  items: { name: string; shadeName: string | null; qty: number }[];
};

function pkr(n: number) {
  return `Rs ${n.toLocaleString("en-PK")}`;
}

export function orderSummaryLine(order: OrderForWhatsApp) {
  const items = order.items
    .slice(0, 5)
    .map((i) => `${i.name}${i.shadeName ? ` (${i.shadeName})` : ""} ×${i.qty}`)
    .join(", ");
  const more = order.items.length > 5 ? ` +${order.items.length - 5} more` : "";
  return `${items}${more}`;
}

/** Intro + order summary + instructions (used for live and sandbox messages). */
export function buildConfirmationText(order: OrderForWhatsApp, storeName: string) {
  const respondUrl = `${appUrl()}/order-response/${order.confirmationToken}`;
  return [
    `Assalam-o-Alaikum ${order.shippingName}! 🌸`,
    `Thank you for shopping at ${storeName} — beauty, beautifully curated: skincare, makeup, hair care, fragrances and more, delivered Cash on Delivery across Pakistan.`,
    "",
    `🧾 Order ${order.orderNumber}`,
    orderSummaryLine(order),
    `Total: ${pkr(order.totalPkr)} (COD)`,
    "",
    "Please confirm your order using the buttons below.",
    `Or respond online: ${respondUrl}`,
  ].join("\n");
}

/**
 * Sends the "please confirm your order" message with Confirm / Cancel buttons.
 * Uses the approved template when WHATSAPP_TEMPLATE_NAME is set, otherwise an
 * interactive button message (only delivered inside a 24h customer window).
 */
export async function sendOrderConfirmationRequest(
  toPhone: string,
  order: OrderForWhatsApp,
  storeName: string
) {
  const to = toWhatsAppNumber(toPhone);
  if (!to) throw new Error(`Invalid WhatsApp number: ${toPhone}`);

  const confirmId = `CONFIRM:${order.confirmationToken}`;
  const cancelId = `CANCEL:${order.confirmationToken}`;
  const template = process.env.WHATSAPP_TEMPLATE_NAME;

  if (template) {
    // Template body must have 4 variables: {{1}} name, {{2}} order no,
    // {{3}} items, {{4}} total — and two QUICK_REPLY buttons.
    return callGraph({
      to,
      type: "template",
      template: {
        name: template,
        language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: order.shippingName },
              { type: "text", text: order.orderNumber },
              { type: "text", text: orderSummaryLine(order).slice(0, 900) },
              { type: "text", text: pkr(order.totalPkr) },
            ],
          },
          {
            type: "button",
            sub_type: "quick_reply",
            index: "0",
            parameters: [{ type: "payload", payload: confirmId }],
          },
          {
            type: "button",
            sub_type: "quick_reply",
            index: "1",
            parameters: [{ type: "payload", payload: cancelId }],
          },
        ],
      },
    });
  }

  const body = buildConfirmationText(order, storeName);

  return callGraph({
    to,
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: body.slice(0, 1024) },
      action: {
        buttons: [
          { type: "reply", reply: { id: confirmId, title: "Confirm Order" } },
          { type: "reply", reply: { id: cancelId, title: "Cancel Order" } },
        ],
      },
    },
  });
}

/** Parse a button payload / reply id. */
export function parseButtonPayload(
  payload: string | undefined | null
): { action: "confirm" | "cancel"; token: string } | null {
  if (!payload) return null;
  const [kind, token] = payload.split(":");
  if (!token) return null;
  if (kind === "CONFIRM") return { action: "confirm", token };
  if (kind === "CANCEL") return { action: "cancel", token };
  return null;
}
