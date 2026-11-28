import { PrismaClient, Role } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";
import { CATEGORIES, buildCatalogue, skuFor } from "./catalogue";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Bisma & Asma Cosmetics…");

  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.homeSlide.deleteMany();
  await prisma.promoBanner.deleteMany();
  await prisma.siteSettings.deleteMany();

  await prisma.siteSettings.create({
    data: {
      id: "default",
      storeName: "Bisma & Asma Cosmetics",
      facebookUrl: "https://facebook.com/bismaasmacosmetics",
      instagramUrl: "https://instagram.com/bismaasmacosmetics",
    },
  });

  await prisma.promoBanner.createMany({
    data: [
      {
        text: "Complimentary delivery on orders over Rs 5,000 · Cash on Delivery",
        sortOrder: 0,
        isActive: true,
      },
      {
        text: "New: the B&A Beauty catalogue — skincare, makeup, hair, fragrance & body care",
        sortOrder: 1,
        isActive: true,
      },
      {
        text: "Beauty, beautifully curated — crafted for Pakistani skin tones",
        sortOrder: 2,
        isActive: true,
      },
    ],
  });

  await prisma.homeSlide.createMany({
    data: [
      {
        imageUrl:
          "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=2000&q=90",
        title: "Luminous Beauty",
        subtitle: "Shop the viral edit",
        linkUrl: "/shop",
        sortOrder: 0,
        isActive: true,
      },
      {
        imageUrl:
          "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=2000&q=90",
        title: "Soft Glam Makeup",
        subtitle: "Lips, cheeks & eyes",
        linkUrl: "/shop/makeup",
        sortOrder: 1,
        isActive: true,
      },
      {
        imageUrl:
          "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=2000&q=90",
        title: "Glow Skincare",
        subtitle: "Serums, creams & mists",
        linkUrl: "/shop/skincare",
        sortOrder: 2,
        isActive: true,
      },
      {
        imageUrl:
          "https://images.unsplash.com/photo-1522337660859-02fbefca4702?auto=format&fit=crop&w=2000&q=90",
        title: "Signature Fragrances",
        subtitle: "Golden Aura, Elegant Oud & more",
        linkUrl: "/shop/fragrances",
        sortOrder: 3,
        isActive: true,
      },
    ],
  });

  const categoryMap = new Map<string, string>();
  for (const c of CATEGORIES) {
    const created = await prisma.category.create({
      data: {
        name: c.name,
        slug: c.slug,
        description: c.description,
        sortOrder: c.sortOrder,
      },
    });
    categoryMap.set(c.slug, created.id);
  }

  const catalog = buildCatalogue();
  console.log(`Creating ${catalog.length} products…`);

  for (const [i, item] of catalog.entries()) {
    await prisma.product.create({
      data: {
        name: item.name,
        slug: item.slug,
        description: item.description,
        categoryId: categoryMap.get(item.categorySlug)!,
        basePricePkr: item.basePricePkr,
        compareAtPkr: item.compareAtPkr,
        images: item.images,
        badges: item.badges,
        isFeatured: item.isFeatured,
        isActive: true,
        variants: {
          create: item.variants.map((v, si) => ({
            shadeName: v.shadeName,
            shadeHex: v.shadeHex,
            priceOverridePkr: v.priceOverridePkr,
            sku: skuFor(i, si),
            stock: 40 + ((i + si) % 60),
          })),
        },
      },
    });
  }

  const password = await hashPassword("Admin123!ChangeMe");
  const admin = await prisma.user.create({
    data: {
      name: "Bisma Admin",
      email: "admin@bismaasma.pk",
      emailVerified: true,
      role: Role.ADMIN,
    },
  });
  await prisma.account.create({
    data: {
      userId: admin.id,
      accountId: admin.id,
      providerId: "credential",
      password,
    },
  });

  console.log(`Seeded ${catalog.length} products.`);
  console.log(`Admin: ${admin.email} / Admin123!ChangeMe`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
