"use server";

import { revalidatePath } from "next/cache";
import { hashPassword } from "better-auth/crypto";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/session";
import {
  createCustomerSchema,
  formatZodError,
} from "@/lib/validation/auth";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function assertUniqueCustomerCredentials(
  email: string,
  phone: string,
): Promise<ActionResult> {
  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email }, { phone }],
    },
    select: { email: true, phone: true },
  });
  if (!existing) return { ok: true };
  if (existing.email === email) {
    return { ok: false, error: "This email is already registered" };
  }
  if (existing.phone === phone) {
    return { ok: false, error: "This phone number is already registered" };
  }
  return { ok: false, error: "Account already exists" };
}

export async function validateRegisterInput(input: unknown): Promise<
  | { ok: true; data: { name: string; email: string; phone: string; password: string } }
  | { ok: false; error: string }
> {
  const parsed = createCustomerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: formatZodError(parsed.error) };
  }
  const unique = await assertUniqueCustomerCredentials(
    parsed.data.email,
    parsed.data.phone,
  );
  if (!unique.ok) return unique;
  return {
    ok: true,
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      password: parsed.data.password,
    },
  };
}

export async function createCustomerAction(
  formData: FormData,
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Unauthorized" };

  const parsed = createCustomerSchema.safeParse({
    name: String(formData.get("name") || ""),
    email: String(formData.get("email") || ""),
    phone: String(formData.get("phone") || ""),
    password: String(formData.get("password") || ""),
    confirmPassword: String(formData.get("confirmPassword") || ""),
  });
  if (!parsed.success) {
    return { ok: false, error: formatZodError(parsed.error) };
  }

  const { name, email, phone, password } = parsed.data;
  const unique = await assertUniqueCustomerCredentials(email, phone);
  if (!unique.ok) return unique;

  const hashed = await hashPassword(password);
  const user = await prisma.user.create({
    data: {
      name,
      email,
      phone,
      emailVerified: false,
      role: Role.USER,
    },
  });
  await prisma.account.create({
    data: {
      userId: user.id,
      accountId: user.id,
      providerId: "credential",
      password: hashed,
    },
  });

  revalidatePath("/admin/customers");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Admin customer management
// ---------------------------------------------------------------------------

const STRONG_PASSWORD = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

async function adminOrError() {
  const session = await requireAdmin();
  return session;
}

export type AdminFormState = { ok?: boolean; error?: string; message?: string };

export async function adminSetCustomerPassword(
  _prev: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const admin = await adminOrError();
  if (!admin) return { error: "Unauthorized" };
  const userId = String(formData.get("userId") || "");
  const password = String(formData.get("password") || "");
  const signOut = formData.get("signOutEverywhere") === "on";
  if (!STRONG_PASSWORD.test(password)) {
    return { error: "Use at least 8 characters with a letter, a number and a special character." };
  }
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== Role.USER) return { error: "Customer not found." };

  const hashed = await hashPassword(password);
  const existing = await prisma.account.findFirst({
    where: { userId, providerId: "credential" },
  });
  if (existing) {
    await prisma.account.update({ where: { id: existing.id }, data: { password: hashed } });
  } else {
    // Google-only customers get an email + password login as well.
    await prisma.account.create({
      data: { userId, accountId: userId, providerId: "credential", password: hashed },
    });
  }
  if (signOut) await prisma.session.deleteMany({ where: { userId } });
  await logActivity(userId, "PASSWORD_CHANGED", `Password changed by admin (${admin.user.name})`);
  revalidatePath("/admin/customers");
  return { ok: true, message: signOut ? "Password updated and customer signed out everywhere." : "Password updated." };
}

export async function adminToggleSuspend(formData: FormData) {
  const admin = await adminOrError();
  if (!admin) return;
  const userId = String(formData.get("id") || "");
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== Role.USER) return;
  const suspend = !user.isSuspended;
  await prisma.user.update({ where: { id: userId }, data: { isSuspended: suspend } });
  if (suspend) await prisma.session.deleteMany({ where: { userId } });
  await logActivity(
    userId,
    suspend ? "SUSPENDED" : "ACTIVATED",
    `${suspend ? "Access suspended" : "Access re-activated"} by admin (${admin.user.name})`,
  );
  revalidatePath("/admin/customers");
}

export async function adminUpdateCustomer(
  _prev: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const admin = await adminOrError();
  if (!admin) return { error: "Unauthorized" };
  const userId = String(formData.get("userId") || "");
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const phone = String(formData.get("phone") || "").trim() || null;
  if (name.length < 2) return { error: "Name is too short." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter a valid email." };
  const clash = await prisma.user.findFirst({
    where: { id: { not: userId }, OR: [{ email }, ...(phone ? [{ phone }] : [])] },
    select: { email: true },
  });
  if (clash) return { error: clash.email === email ? "Email already used by another account." : "Phone already used by another account." };
  await prisma.user.update({ where: { id: userId }, data: { name, email, phone } });
  await logActivity(userId, "PROFILE", `Profile updated by admin (${admin.user.name})`);
  revalidatePath("/admin/customers");
  return { ok: true, message: "Customer updated." };
}

export async function adminDeleteCustomer(formData: FormData) {
  const admin = await adminOrError();
  if (!admin) return;
  const userId = String(formData.get("id") || "");
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== Role.USER) return;
  // Orders are kept (userId is set to null) so sales history stays intact.
  await prisma.user.delete({ where: { id: userId } });
  revalidatePath("/admin/customers");
}

export type ActivityItem = {
  id: string;
  type: string;
  message: string;
  at: string;
  detail?: string | null;
  link?: string | null;
};

export async function getCustomerActivity(userId: string): Promise<{
  items: ActivityItem[];
  devices: { id: string; device: string; ip: string | null; lastSeen: string }[];
} | null> {
  const admin = await adminOrError();
  if (!admin) return null;
  const [logs, orders, requests, sessions] = await Promise.all([
    prisma.userActivity.findMany({
      where: { userId, type: { notIn: ["ORDER_PLACED", "REQUEST"] } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, orderNumber: true, totalPkr: true, status: true, createdAt: true, _count: { select: { items: true } } },
    }),
    prisma.orderModificationRequest.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { order: { select: { id: true, orderNumber: true } } },
    }),
    prisma.session.findMany({ where: { userId }, orderBy: { updatedAt: "desc" } }),
  ]);
  const { deviceLabel } = await import("@/lib/activity");
  const items: ActivityItem[] = [
    ...logs.map((l) => ({
      id: l.id,
      type: l.type,
      message: l.message,
      at: l.createdAt.toISOString(),
      detail: l.ipAddress ? `IP ${l.ipAddress}` : null,
    })),
    ...orders.map((o) => ({
      id: `o-${o.id}`,
      type: "ORDER_PLACED",
      message: `Placed order ${o.orderNumber} · ${o._count.items} item${o._count.items === 1 ? "" : "s"} · Rs ${o.totalPkr.toLocaleString("en-PK")}`,
      at: o.createdAt.toISOString(),
      detail: `Status: ${o.status}`,
      link: `/admin/orders/${o.id}`,
    })),
    ...requests.map((r) => ({
      id: `r-${r.id}`,
      type: "REQUEST",
      message: `Change request on ${r.order.orderNumber}: ${r.summary}`,
      at: r.createdAt.toISOString(),
      detail: `Request ${r.status.toLowerCase()}`,
      link: `/admin/orders/${r.order.id}#requests`,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return {
    items,
    devices: sessions.map((s) => ({
      id: s.id,
      device: deviceLabel(s.userAgent),
      ip: s.ipAddress,
      lastSeen: s.updatedAt.toISOString(),
    })),
  };
}
