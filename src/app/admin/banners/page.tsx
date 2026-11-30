import { Eye, EyeOff, Megaphone, Plus, Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";
import { deletePromoBanner, toggleBannerActive, upsertPromoBanner } from "@/app/actions/admin";
import { DeleteIconButton, ModalButton } from "@/components/admin/AdminActions";
import { PageHeader, Panel, TonePill, fieldClass, labelClass, primaryButton } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const ACCENTS = [
  "from-rose-500 to-pink-400",
  "from-amber-500 to-orange-400",
  "from-violet-500 to-fuchsia-400",
  "from-sky-500 to-cyan-400",
  "from-emerald-500 to-teal-400",
];

function BannerForm({ b }: { b?: { id: string; text: string; sortOrder: number; isActive: boolean } }) {
  return (
    <form action={upsertPromoBanner} className="space-y-4">
      {b ? <input type="hidden" name="id" value={b.id} /> : null}
      <div>
        <label className={labelClass}>Message</label>
        <textarea name="text" rows={2} required maxLength={140} defaultValue={b?.text} placeholder="e.g. Free delivery on orders over Rs 5,000 · Cash on Delivery" className={fieldClass} />
        <p className="mt-1 text-xs text-taupe">Keep it short — about 60–100 characters reads best.</p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Order</label>
          <input name="sortOrder" type="number" defaultValue={b?.sortOrder ?? 0} className={fieldClass} />
        </div>
        <label className="mt-6 flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" name="isActive" defaultChecked={b ? b.isActive : true} className="h-4 w-4 accent-emerald-600" />
          Show on website
        </label>
      </div>
      <button className={cn(primaryButton, "w-full justify-center")}>{b ? "Save banner" : "Add banner"}</button>
    </form>
  );
}

export default async function AdminBannersPage() {
  const banners = await prisma.promoBanner.findMany({ orderBy: { sortOrder: "asc" } });
  const live = banners.filter((b) => b.isActive);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Megaphone}
        tone="rose"
        title="Promo banners"
        subtitle={`${live.length} of ${banners.length} messages scrolling at the top of the store`}
        actions={
          <ModalButton title="Add banner" trigger={<><Plus className="h-4 w-4" /> Add banner</>} triggerClassName={primaryButton}>
            <BannerForm />
          </ModalButton>
        }
      />

      <Panel title="Live preview" icon={Sparkles} tone="rose">
        <div className="overflow-hidden rounded-2xl bg-espresso py-2.5 text-white">
          {live.length ? (
            <div className="marquee-track flex w-max gap-10 whitespace-nowrap px-4 text-xs font-semibold uppercase tracking-[0.14em]">
              {[...live, ...live].map((b, i) => (
                <span key={`${b.id}-${i}`} className="flex items-center gap-10">
                  {b.text}
                  <span className="text-primary-container">✦</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-center text-xs text-white/70">No live banners — the strip is hidden on the store.</p>
          )}
        </div>
        <p className="mt-2 text-xs text-taupe">This is how the announcement strip looks above the store header.</p>
      </Panel>

      <div className="space-y-3">
        {banners.map((b, i) => (
          <article key={b.id} className={cn("card-lift flex items-center gap-4 overflow-hidden rounded-3xl border bg-white p-4 pl-0 shadow-sm", b.isActive ? "border-outline/40" : "border-dashed border-outline opacity-75")}>
            <div className={cn("w-1.5 self-stretch rounded-r-full bg-gradient-to-b", ACCENTS[i % ACCENTS.length])} />
            <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br font-display text-lg text-white", ACCENTS[i % ACCENTS.length])}>
              {b.sortOrder}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-espresso">{b.text}</p>
              <div className="mt-1 flex items-center gap-2 text-xs text-taupe">
                <TonePill tone={b.isActive ? "emerald" : "slate"}>{b.isActive ? "Live" : "Hidden"}</TonePill>
                <span>{b.text.length} characters</span>
              </div>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <form action={toggleBannerActive}>
                <input type="hidden" name="id" value={b.id} />
                <button
                  title={b.isActive ? "Hide from store" : "Show on store"}
                  aria-label={b.isActive ? "Hide from store" : "Show on store"}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-xl border transition hover:-translate-y-0.5 hover:shadow-md",
                    b.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-600"
                  )}
                >
                  {b.isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
              </form>
              <ModalButton title="Edit banner">
                <BannerForm b={b} />
              </ModalButton>
              <DeleteIconButton action={deletePromoBanner} id={b.id} label="Delete banner" confirmText="Delete this banner?" />
            </div>
          </article>
        ))}
        {banners.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-outline bg-white p-12 text-center text-taupe">No banners yet — add your first message.</div>
        ) : null}
      </div>
    </div>
  );
}
