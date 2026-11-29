import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  tool,
  type UIMessage,
} from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/site";

export const maxDuration = 60;

/**
 * Model selection:
 * - GOOGLE_GENERATIVE_AI_API_KEY set -> Google Gemini directly (free tier key
 *   from aistudio.google.com). Model: GEMINI_MODEL, default gemini-3.5-flash-lite.
 * - otherwise -> Vercel AI Gateway (AI_GATEWAY_API_KEY / OIDC), model
 *   AI_AGENT_MODEL, default anthropic/claude-haiku-5.5.
 */
function chatModel() {
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    // Newer Gemini models are served through Google's Interactions API.
    return google.interactions(process.env.GEMINI_MODEL || "gemini-3.5-flash-lite");
  }
  return process.env.AI_AGENT_MODEL || "anthropic/claude-haiku-5.5";
}

function textLength(message: UIMessage) {
  return message.parts.reduce(
    (n, p) => n + (p.type === "text" ? p.text.length : 0),
    0
  );
}

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  // Keep the public assistant cheap and abuse-resistant.
  if (!Array.isArray(messages) || messages.length === 0) {
    return new Response("Bad request", { status: 400 });
  }
  const recent = messages.slice(-16);
  if (recent.some((m) => m.role === "user" && textLength(m) > 1200)) {
    return new Response("Message too long", { status: 413 });
  }

  const [site, categories] = await Promise.all([
    getSiteSettings(),
    prisma.category.findMany({
      where: { products: { some: { isActive: true } } },
      orderBy: { sortOrder: "asc" },
      select: { name: true, slug: true },
    }),
  ]);

  const system = `You are "Aura", the friendly beauty assistant for ${site.storeName} (B&A Beauty), an online beauty store in Pakistan.
Tone: warm, concise, helpful. Reply in the customer's language (English, Urdu or Roman Urdu). Keep answers short (2–5 sentences or a short list).

Store facts:
- Categories: ${categories.map((c) => `${c.name} (/shop/${c.slug})`).join(", ")}.
- Payment: Cash on Delivery across Pakistan. Free delivery on orders over Rs 5,000; otherwise Rs 250.
- After ordering, customers get a WhatsApp message to Confirm or Cancel the order.
- Logged-in customers can change shade, quantity, product, address or instructions, or request cancellation, from My Account → order details, until the order is packed.
- Forgot password: use "Forgot password?" on the sign-in page.
${site.storeAddress ? `- Store address: ${site.storeAddress}.` : ""}${site.storePhone ? `\n- Phone / WhatsApp: ${site.storePhone}.` : ""}

Rules:
- Use the searchProducts tool before recommending products; only recommend products it returns, with their price in PKR and a markdown link like [B&A Glow Serum](/product/slug).
- Use trackOrder when someone asks about an order; it needs the order number (e.g. BA-12345) and the phone number used at checkout.
- Never invent prices, stock, discounts or policies. If unsure, suggest contacting the store.
- You give general beauty tips only, not medical advice; for skin conditions suggest a dermatologist.`;

  const result = streamText({
    model: chatModel(),
    onError: ({ error }) => {
      console.error("[chat] model error:", error instanceof Error ? error.message : error);
    },
    system,
    messages: await convertToModelMessages(recent),
    stopWhen: isStepCount(4),
    // Never leave the customer waiting: give up after 25s and show the error.
    abortSignal: AbortSignal.any([req.signal, AbortSignal.timeout(25_000)]),
    tools: {
      searchProducts: tool({
        description:
          "Search the store's active products by keywords, optionally within a category slug and under a max price (PKR).",
        inputSchema: z.object({
          query: z.string().describe("Keywords, e.g. 'vitamin c serum', 'red lipstick', 'oud'"),
          categorySlug: z.string().optional(),
          maxPricePkr: z.number().optional(),
        }),
        execute: async ({ query, categorySlug, maxPricePkr }) => {
          const words = query
            .split(/\s+/)
            .map((w) => w.trim())
            .filter((w) => w.length > 2)
            .slice(0, 5);
          const products = await prisma.product.findMany({
            where: {
              isActive: true,
              ...(categorySlug ? { category: { slug: categorySlug } } : {}),
              ...(maxPricePkr ? { basePricePkr: { lte: maxPricePkr } } : {}),
              ...(words.length
                ? {
                    OR: words.flatMap((w) => [
                      { name: { contains: w, mode: "insensitive" as const } },
                      { description: { contains: w, mode: "insensitive" as const } },
                    ]),
                  }
                : {}),
            },
            include: { category: true, variants: true },
            orderBy: [{ isFeatured: "desc" }, { basePricePkr: "asc" }],
            take: 6,
          });
          return products.map((p) => ({
            name: p.name,
            url: `/product/${p.slug}`,
            category: p.category.name,
            pricePkr: p.basePricePkr,
            options: p.variants.filter((v) => v.stock > 0).map((v) => v.shadeName),
            inStock: p.variants.some((v) => v.stock > 0),
          }));
        },
      }),
      trackOrder: tool({
        description: "Look up an order's status by order number and the phone used at checkout.",
        inputSchema: z.object({
          orderNumber: z.string(),
          phone: z.string(),
        }),
        execute: async ({ orderNumber, phone }) => {
          const digits = (s: string) => s.replace(/\D/g, "").slice(-10);
          const order = await prisma.order.findUnique({
            where: { orderNumber: orderNumber.trim().toUpperCase() },
            include: { items: { select: { name: true, qty: true } } },
          });
          if (!order || digits(order.shippingPhone) !== digits(phone)) {
            return { found: false };
          }
          return {
            found: true,
            status: order.status,
            totalPkr: order.totalPkr,
            items: order.items.map((i) => `${i.name} ×${i.qty}`),
            trackingNote: order.trackingNote,
            placedOn: order.createdAt.toDateString(),
          };
        },
      }),
    },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}
