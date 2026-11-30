import { redirect } from "next/navigation";
import { CalendarDays, KeyRound, LogIn, MonitorSmartphone, ShieldCheck, UserCircle, UserPen } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { changeAdminPassword, updateAdminProfile } from "@/app/actions/admin";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { Panel, TonePill, fieldClass, labelClass, primaryButton } from "@/components/admin/ui";
import { deviceLabel } from "@/lib/activity";

export const dynamic = "force-dynamic";

function fmt(d: Date | null | undefined) {
  return d ? d.toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" }) : "—";
}

export default async function AdminProfilePage() {
  const session = await requireAdmin();
  if (!session) redirect("/login?next=/admin/profile");

  const [user, sessions, logins] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id } }),
    prisma.session.findMany({ where: { userId: session.user.id }, orderBy: { updatedAt: "desc" } }),
    prisma.userActivity.findMany({ where: { userId: session.user.id, type: "LOGIN" }, orderBy: { createdAt: "desc" }, take: 6 }),
  ]);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-outline/40 bg-white shadow-sm">
        <div className="h-32 bg-gradient-to-r from-espresso via-primary to-rose-400" />
        <div className="flex flex-wrap items-end justify-between gap-4 px-6 pb-6">
          <div className="-mt-12 flex items-end gap-4">
            {session.user.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={session.user.image} alt="" className="h-24 w-24 rounded-3xl border-4 border-white object-cover shadow-lg" />
            ) : (
              <span className="flex h-24 w-24 items-center justify-center rounded-3xl border-4 border-white bg-gradient-to-br from-amber-400 to-rose-500 font-display text-4xl text-white shadow-lg">
                {session.user.name.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="pb-1">
              <h1 className="font-display text-3xl text-espresso">{session.user.name}</h1>
              <p className="text-sm text-taupe">{session.user.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <TonePill tone="violet"><ShieldCheck className="h-3 w-3" />Administrator</TonePill>
            <SignOutButton label="Log out" />
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: CalendarDays, label: "Admin since", value: user?.createdAt.toLocaleDateString("en-PK", { dateStyle: "long" }) ?? "—", tone: "from-sky-500 to-cyan-400" },
          { icon: LogIn, label: "Last sign-in", value: fmt(user?.lastLoginAt), tone: "from-violet-500 to-fuchsia-400" },
          { icon: MonitorSmartphone, label: "Active sessions", value: String(sessions.length), tone: "from-emerald-500 to-teal-400" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 rounded-3xl border border-outline/40 bg-white p-4 shadow-sm">
            <span className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br text-white ${s.tone}`}><s.icon className="h-5 w-5" /></span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-taupe">{s.label}</p>
              <p className="font-semibold text-espresso">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Profile details" icon={UserPen} tone="sky">
          <form action={updateAdminProfile} className="space-y-5">
            <div>
              <label className={labelClass}>Display name</label>
              <input name="name" defaultValue={session.user.name} required className={fieldClass} />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input value={session.user.email} disabled className={`${fieldClass} cursor-not-allowed opacity-70`} />
            </div>
            <ImageUploadField name="image" label="Profile photo" defaultValue={session.user.image} />
            <button className={primaryButton}><UserCircle className="h-4 w-4" /> Save profile</button>
          </form>
        </Panel>

        <Panel title="Change password" icon={KeyRound} tone="amber">
          <form action={changeAdminPassword} className="space-y-5">
            <div>
              <label className={labelClass}>Current password</label>
              <input name="currentPassword" type="password" required autoComplete="current-password" className={fieldClass} />
            </div>
            <div>
              <label className={labelClass}>New password</label>
              <input name="newPassword" type="password" required minLength={8} autoComplete="new-password" className={fieldClass} />
              <p className="mt-1 text-xs text-taupe">At least 8 characters. Mix letters, numbers and a symbol.</p>
            </div>
            <button className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5">
              <KeyRound className="h-4 w-4" /> Update password
            </button>
          </form>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Signed-in devices" icon={MonitorSmartphone} tone="emerald">
          <ul className="space-y-2">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-low px-3 py-2.5 text-sm">
                <span className="flex items-center gap-2"><MonitorSmartphone className="h-4 w-4 text-emerald-600" />{deviceLabel(s.userAgent)}{s.ipAddress ? <span className="text-xs text-taupe">· {s.ipAddress}</span> : null}</span>
                <span className="text-xs text-taupe">{fmt(s.updatedAt)}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Recent sign-ins" icon={LogIn} tone="violet">
          {logins.length === 0 ? (
            <p className="text-sm text-taupe">Sign-ins are recorded from now on.</p>
          ) : (
            <ol className="relative space-y-3 border-l-2 border-outline/50 pl-5">
              {logins.map((l) => (
                <li key={l.id} className="relative text-sm">
                  <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-violet-500 ring-4 ring-white" />
                  <p className="text-espresso">{l.message}</p>
                  <p className="text-xs text-taupe">{fmt(l.createdAt)}{l.ipAddress ? ` · IP ${l.ipAddress}` : ""}</p>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}
