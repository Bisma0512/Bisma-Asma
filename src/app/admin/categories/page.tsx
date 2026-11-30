import Link from "next/link";
import { ExternalLink, FolderTree, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";
import { deleteCategory, upsertCategory } from "@/app/actions/admin";
import { DeleteIconButton, ModalButton } from "@/components/admin/AdminActions";
import { PageHeader, fieldClass, labelClass, primaryButton } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const CARD_TONES = [
  "from-rose-500 to-pink-400",
  "from-violet-500 to-fuchsia-400",
  "from-sky-500 to-cyan-400",
  "from-amber-500 to-orange-400",
  "from-emerald-500 to-teal-400",
  "from-indigo-500 to-blue-400",
];

function CategoryForm({ c }: { c?: { id: string; name: string; description: string | null; sortOrder: number } }) {
  return (
    <form action={upsertCategory} className="space-y-4">
      {c ? <input type="hidden" name="id" value={c.id} /> : null}
      <div><label className={labelClass}>Name</label><input name="name" defaultValue={c?.name} required className={fieldClass} /></div>
      <div><label className={labelClass}>Description</label><textarea name="description" rows={2} defaultValue={c?.description ?? ""} className={fieldClass} /></div>
      <div><label className={labelClass}>Sort order</label><input name="sortOrder" type="number" defaultValue={c?.sortOrder ?? 0} className={fieldClass} /></div>
      <button className={cn(primaryButton, "w-full justify-center")}>{c ? "Save category" : "Add category"}</button>
    </form>
  );
}

export default async function AdminCategoriesPage() {
  const categories = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      _count: { select: { products: true } },
      products: { where: { isActive: true }, select: { images: true }, take: 1 },
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        icon={FolderTree}
        tone="sky"
        title="Categories"
        subtitle={`${categories.length} categories organise the storefront menus`}
        actions={
          <ModalButton
            title="Add category"
            trigger={<><Plus className="h-4 w-4" /> Add category</>}
            triggerClassName={primaryButton}
          >
            <CategoryForm />
          </ModalButton>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {categories.map((c, i) => {
          const img = c.products[0]?.images[0];
          return (
            <article key={c.id} className="card-lift overflow-hidden rounded-3xl border border-outline/40 bg-white shadow-sm">
              <div className={cn("relative h-28 bg-gradient-to-br", CARD_TONES[i % CARD_TONES.length])}>
                {img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={img} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-luminosity" />
                ) : null}
                <span className="absolute left-4 top-4 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-espresso">#{c.sortOrder}</span>
                <span className="absolute bottom-3 left-4 font-display text-2xl text-white drop-shadow">{c.name}</span>
              </div>
              <div className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-espresso">{c._count.products} products</p>
                  <p className="truncate text-xs text-taupe">{c.description || `/shop/${c.slug}`}</p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <Link href={`/shop/${c.slug}`} target="_blank" title="View in store" aria-label="View in store" className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-outline/60 bg-white text-taupe transition hover:-translate-y-0.5 hover:text-primary hover:shadow-md">
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                  <ModalButton title={`Edit ${c.name}`}>
                    <CategoryForm c={c} />
                  </ModalButton>
                  <DeleteIconButton
                    action={deleteCategory}
                    id={c.id}
                    label="Delete category"
                    disabled={c._count.products > 0}
                    confirmText={`Delete the ${c.name} category?`}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <p className="text-xs text-taupe">A category can only be deleted once it has no products.</p>
    </div>
  );
}
