import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Images, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { deleteHomeSlide } from "@/app/actions/admin";
import { DeleteIconButton, EditIconLink } from "@/components/admin/AdminActions";
import { PageHeader, TonePill, primaryButton } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminSlidesPage() {
  const slides = await prisma.homeSlide.findMany({ orderBy: { sortOrder: "asc" } });
  const live = slides.filter((s) => s.isActive).length;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Images}
        tone="violet"
        title="Home slides"
        subtitle={`${live} of ${slides.length} slides live in the homepage slider`}
        actions={
          <Link href="/admin/slides/new" className={primaryButton}>
            <Plus className="h-4 w-4" /> Add slide
          </Link>
        }
      />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {slides.map((slide) => (
          <article key={slide.id} className="card-lift group overflow-hidden rounded-3xl border border-outline/40 bg-white shadow-sm">
            <div className="relative aspect-[16/9] bg-surface-container">
              <Image src={slide.imageUrl} alt={slide.title || "Slide"} fill className="object-cover transition duration-500 group-hover:scale-105" unoptimized />
              <div className="absolute inset-0 bg-gradient-to-t from-espresso/80 via-espresso/10 to-transparent" />
              <div className="absolute left-3 top-3 flex gap-1.5">
                <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-espresso">#{slide.sortOrder}</span>
                <TonePill tone={slide.isActive ? "emerald" : "slate"} className="bg-white/90">{slide.isActive ? "Live" : "Hidden"}</TonePill>
              </div>
              <div className="absolute inset-x-4 bottom-3 text-white">
                <p className="font-display text-xl drop-shadow">{slide.title || "Untitled slide"}</p>
                {slide.subtitle ? <p className="text-sm opacity-90">{slide.subtitle}</p> : null}
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 p-4">
              <p className="min-w-0 truncate text-xs text-taupe">{slide.linkUrl ? `Links to ${slide.linkUrl}` : "No link"}</p>
              <div className="flex shrink-0 gap-1.5">
                {slide.linkUrl ? (
                  <Link href={slide.linkUrl} target="_blank" title="Open link" aria-label="Open link" className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-outline/60 bg-white text-taupe transition hover:-translate-y-0.5 hover:text-primary hover:shadow-md">
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                ) : null}
                <EditIconLink href={`/admin/slides/${slide.id}`} label="Edit slide" />
                <DeleteIconButton action={deleteHomeSlide} id={slide.id} label="Delete slide" confirmText="Delete this slide?" />
              </div>
            </div>
          </article>
        ))}
        <Link href="/admin/slides/new" className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-violet-200 bg-violet-50/40 text-violet-700 transition hover:border-violet-400 hover:bg-violet-50">
          <Plus className="h-8 w-8" />
          <span className="text-sm font-semibold">Add a new slide</span>
        </Link>
      </div>
    </div>
  );
}
