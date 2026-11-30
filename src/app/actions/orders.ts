"use server";

import { revalidatePath } from "next/cache";
import type { ModificationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { logActivity } from "@/lib/activity";
import {
  MODIFIABLE_STATUSES,
  REQUEST_LABELS,
  applyCustomerResponse,
  describeRequest,
  logOrderEvent,
  requestPayloadSchemas,
} from "@/lib/order-service";

export type RequestFormState = { ok?: boolean; error?: string; message?: string };

const TYPES = Object.keys(requestPayloadSchemas) as ModificationType[];

export async function submitModificationRequest(
  _prev: RequestFormState,
  formData: FormData
): Promise<RequestFormState> {
  const session = await getSession();
  if (!session?.user) return { error: "Please sign in to request changes." };

  const orderNumber = String(formData.get("orderNumber") || "");
  const type = String(formData.get("type") || "") as ModificationType;
  const customerNote = String(formData.get("customerNote") || "").trim().slice(0, 500) || null;
  if (!TYPES.includes(type)) return { error: "Choose what you would like to change." };

  const order = await prisma.order.findUnique({ where: { orderNumber } });
  if (!order || order.userId !== session.user.id) return { error: "Order not found." };
  if (!MODIFIABLE_STATUSES.includes(order.status)) {
    return {
      error: `This order is already ${order.status.toLowerCase()} and can no longer be changed online. Please contact us.`,
    };
  }

  const raw = Object.fromEntries(
    [...formData.entries()]
      .filter(([k]) => !["orderNumber", "type", "customerNote"].includes(k) && !k.startsWith("$"))
      .map(([k, v]) => [k, String(v)])
  );
  const parsed = requestPayloadSchemas[type].safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  }

  let summary: string;
  try {
    summary = await describeRequest(order.id, type, parsed.data);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Invalid request." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.orderModificationRequest.create({
      data: {
        orderId: order.id,
        userId: session.user.id,
        type,
        payload: parsed.data,
        summary,
        customerNote,
      },
    });
    await logOrderEvent(tx, order.id, "CUSTOMER", "REQUEST_SUBMITTED", `${REQUEST_LABELS[type]} requested: ${summary}`);
  });

  await logActivity(session.user.id, "REQUEST", `${REQUEST_LABELS[type]} requested on ${orderNumber}: ${summary}`);
  revalidatePath(`/account/orders/${orderNumber}`);
  revalidatePath("/admin/requests");
  revalidatePath("/admin/orders");
  return { ok: true, message: "Request submitted — we'll notify you once it's reviewed." };
}

export async function withdrawModificationRequest(formData: FormData) {
  const session = await getSession();
  if (!session?.user) return;
  const id = String(formData.get("id") || "");
  const request = await prisma.orderModificationRequest.findUnique({
    where: { id },
    include: { order: true },
  });
  if (!request || request.userId !== session.user.id || request.status !== "PENDING") return;
  await prisma.$transaction(async (tx) => {
    await tx.orderModificationRequest.update({
      where: { id },
      data: { status: "REJECTED", adminNote: "Withdrawn by customer", resolvedAt: new Date(), resolvedBy: "customer" },
    });
    await logOrderEvent(tx, request.orderId, "CUSTOMER", "REQUEST_WITHDRAWN", `Customer withdrew request: ${request.summary}`);
  });
  revalidatePath(`/account/orders/${request.order.orderNumber}`);
  revalidatePath("/admin/requests");
}

export async function markNotificationsRead() {
  const session = await getSession();
  if (!session?.user) return;
  await prisma.notification.updateMany({
    where: { userId: session.user.id, isRead: false },
    data: { isRead: true },
  });
  revalidatePath("/account");
}

export type RespondState = { message?: string; error?: string; status?: string };

/** Confirm / Cancel from the /order-response/[token] page. */
export async function respondToOrder(
  _prev: RespondState,
  formData: FormData
): Promise<RespondState> {
  const token = String(formData.get("token") || "");
  const action = String(formData.get("action") || "");
  if (action !== "confirm" && action !== "cancel") return { error: "Unknown action." };
  const result = await applyCustomerResponse(token, action, "WEB");
  if (!result.ok) return { error: result.message };
  revalidatePath("/admin/orders");
  return { message: result.message, status: result.status };
}
