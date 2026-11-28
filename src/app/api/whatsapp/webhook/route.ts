import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { applyCustomerResponse, replyOnWhatsApp } from "@/lib/order-service";
import { parseButtonPayload } from "@/lib/whatsapp";

/** Meta webhook verification handshake. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");
  if (
    mode === "subscribe" &&
    process.env.WHATSAPP_VERIFY_TOKEN &&
    token === process.env.WHATSAPP_VERIFY_TOKEN
  ) {
    return new NextResponse(challenge ?? "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

function validSignature(raw: string, header: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) {
    // Without a secret we can't verify; tokens in payloads are still random.
    return process.env.NODE_ENV !== "production";
  }
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const given = header.slice("sha256=".length);
  return (
    expected.length === given.length &&
    timingSafeEqual(Buffer.from(expected), Buffer.from(given))
  );
}

type IncomingMessage = {
  from: string;
  type: string;
  button?: { payload?: string; text?: string };
  interactive?: { type: string; button_reply?: { id: string; title: string } };
};

type WebhookBody = {
  entry?: { changes?: { value?: { messages?: IncomingMessage[] } }[] }[];
};

/** Button taps from customers → order Confirmed / Cancelled. */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!validSignature(raw, request.headers.get("x-hub-signature-256"))) {
    return new NextResponse("Invalid signature", { status: 401 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return NextResponse.json({ ok: true });
  }

  const messages =
    body.entry?.flatMap((e) => e.changes?.flatMap((c) => c.value?.messages ?? []) ?? []) ?? [];

  for (const message of messages) {
    const payload =
      message.type === "button"
        ? message.button?.payload
        : message.type === "interactive"
          ? message.interactive?.button_reply?.id
          : null;
    const parsed = parseButtonPayload(payload);
    if (!parsed) continue;
    try {
      const result = await applyCustomerResponse(parsed.token, parsed.action, "WHATSAPP");
      await replyOnWhatsApp(message.from, result.message);
    } catch (e) {
      console.error("[whatsapp:webhook] failed to apply response", e);
    }
  }

  // Always 200 so Meta doesn't retry endlessly.
  return NextResponse.json({ ok: true });
}
