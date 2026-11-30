import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

function csvCell(v: unknown) {
  const s = v == null ? "" : String(v);
  // Quote everything; neutralise spreadsheet formulas.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return new Response("Unauthorized", { status: 401 });

  const users = await prisma.user.findMany({
    where: { role: "USER" },
    orderBy: { createdAt: "desc" },
    include: {
      accounts: { select: { providerId: true } },
      orders: { select: { totalPkr: true, status: true } },
    },
  });

  const header = [
    "Customer ID", "Name", "Email", "Phone", "Sign-in method", "Access",
    "Orders", "Total spent (PKR)", "Joined", "Last login",
  ];
  const rows = users.map((u) => {
    const methods = [...new Set(u.accounts.map((a) => (a.providerId === "credential" ? "Email & password" : a.providerId === "google" ? "Google" : a.providerId)))];
    const spent = u.orders.filter((o) => o.status !== "CANCELLED").reduce((s, o) => s + o.totalPkr, 0);
    return [
      u.id, u.name, u.email, u.phone ?? "", methods.join(" + ") || "—",
      u.isSuspended ? "Suspended" : "Active", u.orders.length, spent,
      u.createdAt.toISOString(), u.lastLoginAt?.toISOString() ?? "",
    ];
  });
  const csv = "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="customers-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
