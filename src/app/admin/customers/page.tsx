import Link from "next/link";
import { Download, ShieldCheck, ShieldOff, UserPlus, Users, UserRoundCheck, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatPkr } from "@/lib/utils";
import { PageHeader, StatCard, ghostButton, primaryButton } from "@/components/admin/ui";
import { CustomersTable, type CustomerRow } from "@/components/admin/CustomersTable";

export const dynamic = "force-dynamic";

function daysAgo(days: number) {
  return Date.now() - days * 864e5;
}

export default async function AdminCustomersPage() {
  const users = await prisma.user.findMany({
    where: { role: "USER" },
    orderBy: { createdAt: "desc" },
    include: {
      accounts: { select: { providerId: true } },
      orders: { select: { totalPkr: true, status: true } },
      sessions: { select: { updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 1 },
      _count: { select: { modificationRequests: true } },
    },
  });

  const rows: CustomerRow[] = users.map((u, i) => {
    const providers = [...new Set(u.accounts.map((a) => a.providerId))];
    const spent = u.orders.filter((o) => o.status !== "CANCELLED").reduce((s, o) => s + o.totalPkr, 0);
    const lastActive = [u.sessions[0]?.updatedAt, u.lastLoginAt].filter(Boolean).sort((a, b) => b!.getTime() - a!.getTime())[0] ?? null;
    return {
      id: u.id,
      number: users.length - i,
      name: u.name,
      email: u.email,
      phone: u.phone,
      image: u.image,
      hasPassword: providers.includes("credential"),
      hasGoogle: providers.includes("google"),
      isSuspended: u.isSuspended,
      orders: u.orders.length,
      requests: u._count.modificationRequests,
      spent,
      joined: u.createdAt.toISOString(),
      lastLogin: u.lastLoginAt?.toISOString() ?? null,
      lastActive: lastActive?.toISOString() ?? null,
    };
  });

  const active = rows.filter((r) => !r.isSuspended).length;
  const monthAgo = daysAgo(30);
  const newThisMonth = rows.filter((r) => new Date(r.joined).getTime() > monthAgo).length;
  const totalSpent = rows.reduce((s, r) => s + r.spent, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Users}
        tone="violet"
        title="Customer accounts & security"
        subtitle="Logins, sign-in method, access, passwords and full activity for every shopper"
        actions={
          <>
            <a href="/admin/customers/export" className={ghostButton}>
              <Download className="h-4 w-4" /> Export CSV
            </a>
            <Link href="/admin/customers/new" className={primaryButton}>
              <UserPlus className="h-4 w-4" /> Add customer
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Customers" value={String(rows.length)} sub={`${newThisMonth} joined in 30 days`} icon={Users} tone="violet" />
        <StatCard label="Active access" value={String(active)} sub="Can sign in" icon={ShieldCheck} tone="emerald" />
        <StatCard label="Suspended" value={String(rows.length - active)} sub="Blocked from signing in" icon={ShieldOff} tone="rose" />
        <StatCard label="Customer spend" value={formatPkr(totalSpent)} sub="Excluding cancelled" icon={Wallet} tone="amber" />
      </div>

      <CustomersTable rows={rows} />

      <p className="flex items-center gap-2 text-xs text-taupe">
        <UserRoundCheck className="h-4 w-4" />
        Passwords are stored encrypted and can never be read — not even by admins. Use the key button to set a new one.
      </p>
    </div>
  );
}
