/**
 * Brings an existing database in line with the B&A Beauty catalogue
 * (prisma/catalogue.ts) without wiping orders, customers or settings.
 *
 *   npx tsx scripts/sync-catalogue.ts --dry-run   # show what would change
 *   npx tsx scripts/sync-catalogue.ts             # apply
 *
 * - Creates/updates the six catalogue categories and 110 products.
 * - Old products that appear in past orders are hidden (isActive = false)
 *   so order history keeps working; the rest are deleted.
 * - Old categories left empty are deleted.
 * - Home slides that link to removed categories are re-pointed.
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { CATEGORIES, buildCatalogue, skuFor } from "../prisma/catalogue";

const prisma = new PrismaClient();
const dryRun = process.argv.includes("--dry-run");

const SLIDE_LINK_MAP: Record<string, string> = {
  "/shop/lips": "/shop/makeup",
  "/shop/cheeks": "/shop/makeup",
  "/shop/complexion": "/shop/makeup",
  "/shop/eyes": "/shop/makeup",
  "/shop/sets": "/shop",
  "/shop/tools": "/shop/beauty-tools-accessories",
};

async function main() {
  const catalogue = buildCatalogue();
  const catalogueSlugs = new Set(catalogue.map((p) => p.slug));
  const categorySlugs = new Set(CATEGORIES.map((c) => c.slug));
  console.log(
    `${dryRun ? "[dry run] " : ""}Syncing ${CATEGORIES.length} categories / ${catalogue.length} products…`
  );

  // 1. Categories
  const categoryIds = new Map<string, string>();
  for (const c of CATEGORIES) {
    const existing = await prisma.category.findUnique({ where: { slug: c.slug } });
    if (dryRun) {
      console.log(`${existing ? "update" : "create"} category ${c.name}`);
      categoryIds.set(c.slug, existing?.id ?? `new:${c.slug}`);
      continue;
    }
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      create: {
        name: c.name,
        slug: c.slug,
        description: c.description,
        sortOrder: c.sortOrder,
      },
      update: { name: c.name, description: c.description, sortOrder: c.sortOrder },
    });
    categoryIds.set(c.slug, row.id);
  }

  // 2. Retire products that are not in the catalogue
  const legacy = await prisma.product.findMany({
    where: { slug: { notIn: [...catalogueSlugs] } },
    select: { id: true, name: true, _count: { select: { orderItems: true } } },
  });
  const toHide = legacy.filter((p) => p._count.orderItems > 0);
  const toDelete = legacy.filter((p) => p._count.orderItems === 0);
  console.log(
    `Old products: ${toDelete.length} to delete, ${toHide.length} to hide (they appear in past orders)`
  );
  if (!dryRun) {
    if (toHide.length) {
      await prisma.product.updateMany({
        where: { id: { in: toHide.map((p) => p.id) } },
        data: { isActive: false, isFeatured: false },
      });
    }
    // Variants of hidden products that were ordered must survive; others cascade.
    if (toDelete.length) {
      await prisma.product.deleteMany({
        where: { id: { in: toDelete.map((p) => p.id) } },
      });
    }
  }

  // 3. Create / update catalogue products
  let created = 0;
  let updated = 0;
  for (const [i, item] of catalogue.entries()) {
    const categoryId = categoryIds.get(item.categorySlug)!;
    const existing = await prisma.product.findUnique({
      where: { slug: item.slug },
      include: { variants: { include: { _count: { select: { orderItems: true } } } } },
    });
    if (dryRun) {
      if (existing) updated++;
      else created++;
      continue;
    }
    const data = {
      name: item.name,
      description: item.description,
      categoryId,
      basePricePkr: item.basePricePkr,
      compareAtPkr: item.compareAtPkr,
      images: item.images,
      badges: item.badges,
      isFeatured: item.isFeatured,
      isActive: true,
    };
    if (!existing) {
      await prisma.product.create({
        data: {
          ...data,
          slug: item.slug,
          variants: {
            create: item.variants.map((v, si) => ({
              ...v,
              sku: skuFor(i, si),
              stock: 40 + ((i + si) % 60),
            })),
          },
        },
      });
      created++;
    } else {
      // Keep admin-edited images/prices if they changed them; refresh names & category.
      await prisma.product.update({
        where: { id: existing.id },
        data: {
          name: data.name,
          categoryId: data.categoryId,
          isActive: true,
        },
      });
      updated++;
    }
  }
  console.log(`Products: ${created} created, ${updated} already present (name/category refreshed)`);

  // 4. Remove legacy categories that are now empty
  const oldCategories = await prisma.category.findMany({
    where: { slug: { notIn: [...categorySlugs] } },
    select: { id: true, name: true, _count: { select: { products: true } } },
  });
  for (const c of oldCategories) {
    if (c._count.products === 0 || dryRun) {
      console.log(
        c._count.products === 0
          ? `delete empty category ${c.name}`
          : `keep category ${c.name} (${c._count.products} products before cleanup)`
      );
      if (!dryRun && c._count.products === 0) {
        await prisma.category.delete({ where: { id: c.id } });
      }
    } else {
      console.log(`keep category ${c.name}: still holds ${c._count.products} hidden products`);
    }
  }

  // 5. Re-point home slides
  const slides = await prisma.homeSlide.findMany();
  for (const s of slides) {
    const next = s.linkUrl ? SLIDE_LINK_MAP[s.linkUrl] : undefined;
    if (next) {
      console.log(`slide "${s.title ?? s.id}": ${s.linkUrl} → ${next}`);
      if (!dryRun) {
        await prisma.homeSlide.update({ where: { id: s.id }, data: { linkUrl: next } });
      }
    }
  }

  console.log(dryRun ? "Dry run finished — nothing written." : "Catalogue sync complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
