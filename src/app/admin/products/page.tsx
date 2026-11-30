import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Eye, Package, Plus, Search, Star } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { cn, formatPkr } from "@/lib/utils";
import { deleteProduct } from "@/app/actions/admin";
import { DeleteIconButton, EditIconLink } from "@/components/admin/AdminActions";
import { PageHeader, TonePill, primaryButton } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string; category?: string; stock?: string }> };

export default async function AdminProductsPage({ searchParams }: Props) {
  const { q, category, stock } = await searchParams;
  const query = (q ?? "").trim();

  const categories = await prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true, slug: true } });
  const where: Prisma.ProductWhereInput = {
    ...(query ? { name: { contains: query, mode: "insensitive" } } : {}),
    ...(category ? { category: { slug: category } } : {}),
    ...(stock === "low" ? { variants: { some: { stock: { lte: 20 } } } } : {}),
    ...(stock === "hidden" ? { isActive: false } : {}),
  };
  const products = await prisma.product.findMany({
    where,
    include: { category: true, variants: true, _count: { select: { orderItems: true } } },
    orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
  });

  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const next = { q: query || undefined, category, stock, ...patch };
    Object.entries(next).forEach(([k, v]) => v && p.set(k, v));
    const s = p.toString();
    return s ? `/admin/products?${s}` : "/admin/products";
  };
  const chip = (active: boolean) =>
    cn("rounded-full px-3 py-1.5 text-xs font-semibold transition", active ? "bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow" : "bg-surface-low text-espresso hover:bg-champagne");

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Package}
        tone="rose"
        title="Products"
        subtitle={`${products.length} products in this view`}
        actions={
          <Link href="/admin/products/new" className={primaryButton}>
            <Plus className="h-4 w-4" /> Add product
          </Link>
        }
      />

      <div className="space-y-3 rounded-3xl border border-outline/40 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <form action="/admin/products" className="relative min-w-[240px] flex-1">
            {category ? <input type="hidden" name="category" value={category} /> : null}
            {stock ? <input type="hidden" name="stock" value={stock} /> : null}
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-taupe" />
            <input name="q" defaultValue={query} placeholder="Search products…" className="w-full rounded-full border border-outline bg-surface py-2 pl-9 pr-3 text-sm outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100" />
          </form>
          <div className="flex gap-1.5">
            <Link href={link({ stock: undefined })} className={chip(!stock)}>All stock</Link>
            <Link href={link({ stock: "low" })} className={chip(stock === "low")}>Low stock</Link>
            <Link href={link({ stock: "hidden" })} className={chip(stock === "hidden")}>Hidden</Link>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Link href={link({ category: undefined })} className={chip(!category)}>All categories</Link>
          {categories.map((c) => (
            <Link key={c.id} href={link({ category: c.slug })} className={chip(category === c.slug)}>{c.name}</Link>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-3xl border border-outline/40 bg-white shadow-sm">
        <table className="w-full min-w-[880px] text-left text-sm">
          <thead className="bg-surface-low text-[11px] uppercase tracking-[0.1em] text-taupe">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const total = p.variants.reduce((s, v) => s + v.stock, 0);
              const low = p.variants.some((v) => v.stock <= 20);
              return (
                <tr key={p.id} className="border-t border-outline/30 transition hover:bg-rose-50/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {p.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.images[0]} alt="" className="h-12 w-12 rounded-xl object-cover" />
                      ) : (
                        <span className="h-12 w-12 rounded-xl bg-surface-container" />
                      )}
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 font-semibold text-espresso">
                          {p.name}
                          {p.isFeatured ? <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> : null}
                        </p>
                        <div className="mt-1 flex gap-1">
                          {p.variants.slice(0, 6).map((v) => (
                            <span key={v.id} title={`${v.shadeName} · ${v.stock}`} className="h-3 w-3 rounded-full border border-outline" style={{ backgroundColor: v.shadeHex }} />
                          ))}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-taupe">{p.category.name}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{formatPkr(p.basePricePkr)}</p>
                    {p.compareAtPkr ? <p className="text-xs text-taupe line-through">{formatPkr(p.compareAtPkr)}</p> : null}
                  </td>
                  <td className="px-4 py-3">
                    <TonePill tone={total === 0 ? "rose" : low ? "amber" : "emerald"}>{total} units</TonePill>
                  </td>
                  <td className="px-4 py-3">
                    <TonePill tone={p.isActive ? "sky" : "slate"}>{p.isActive ? "Live" : "Hidden"}</TonePill>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <Link href={`/product/${p.slug}`} target="_blank" title="View in store" aria-label="View in store" className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-outline/60 bg-white text-taupe transition hover:-translate-y-0.5 hover:text-primary hover:shadow-md">
                        <Eye className="h-4 w-4" />
                      </Link>
                      <EditIconLink href={`/admin/products/${p.id}`} label="Edit product" />
                      <DeleteIconButton
                        action={deleteProduct}
                        id={p.id}
                        label="Delete product"
                        confirmText={
                          p._count.orderItems > 0
                            ? `${p.name} appears in ${p._count.orderItems} order line(s). Deleting keeps the orders but removes the product. Continue?`
                            : `Delete ${p.name}?`
                        }
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
            {products.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-taupe">No products match.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
