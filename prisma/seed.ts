import { OrderStatus, Prisma, PrismaClient, TrackingStatus } from "@prisma/client";

const prisma = new PrismaClient();

const categorySeeds: Array<{ name: string; slug: string; parentSlug?: string }> = [
  { name: "Editorial", slug: "editorial" },
  { name: "Ready-to-Wear", slug: "ready-to-wear" },
  { name: "Outerwear", slug: "outerwear", parentSlug: "ready-to-wear" },
  { name: "Accessories", slug: "accessories" },
  { name: "Bags", slug: "bags", parentSlug: "accessories" },
  { name: "Footwear", slug: "footwear" },
  { name: "Fragrance", slug: "fragrance" },
];

type ProductSeed = {
  slug: string;
  title: string;
  price: number;
  currency?: string;
  description: string;
  categorySlug?: string;
  tags?: string[];
  isNew?: boolean;
  isBestSeller?: boolean;
  inventory?: number;
  images: Array<{ url: string; alt?: string; label?: string; isCover?: boolean }>;
};

const productSeeds: ProductSeed[] = [
  {
    slug: "sculpted-wool-coat",
    title: "Sculpted Wool Coat",
    price: 1890,
    currency: "USD",
    description: "Double-faced wool with structured shoulders and a sweeping lapel designed for layered editorials.",
    categorySlug: "outerwear",
    tags: ["coat", "wool", "editorial"],
    isNew: true,
    inventory: 8,
    images: [
      {
        url: "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=1200&q=80",
        alt: "Minimalist wool coat draped on a hanger",
        isCover: true,
      },
      {
        url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=80",
        alt: "Close up of wool texture",
      },
    ],
  },
  {
    slug: "silk-trench",
    title: "Whisper Silk Trench",
    price: 1480,
    currency: "USD",
    description: "Liquid silk trench with a waist tie and matte hardware for understated drape.",
    categorySlug: "outerwear",
    tags: ["trench", "silk", "editorial"],
    isNew: true,
    inventory: 12,
    images: [
      {
        url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=1200&q=80",
        alt: "Model wearing a beige silk trench",
        isCover: true,
      },
      {
        url: "https://images.unsplash.com/photo-1530023367847-a683933f4177?auto=format&fit=crop&w=1200&q=80",
        alt: "Belt detail on a trench coat",
      },
    ],
  },
  {
    slug: "atelier-shoulder-bag",
    title: "Atelier Shoulder Bag",
    price: 1280,
    description: "Curved silhouette in calfskin with hand-painted edges and brushed metal clasp.",
    categorySlug: "bags",
    tags: ["bag", "leather", "best seller"],
    isBestSeller: true,
    inventory: 18,
    images: [
      {
        url: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1200&q=80",
        alt: "Champagne leather shoulder bag on a marble plinth",
        isCover: true,
      },
      {
        url: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1200&q=80",
        alt: "Detail of a leather bag clasp",
      },
    ],
  },
  {
    slug: "pearl-drop-earrings",
    title: "Pearl Drop Earrings",
    price: 640,
    description: "Baroque pearls suspended from satin gold hooks with subtle asymmetry.",
    categorySlug: "accessories",
    tags: ["jewelry", "pearls"],
    inventory: 30,
    images: [
      {
        url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=80",
        alt: "Pearl earrings on linen",
        isCover: true,
      },
    ],
  },
  {
    slug: "crepe-midi-dress",
    title: "Crepe Midi Dress",
    price: 980,
    description: "Bias-cut crepe with architectural seams and an extended cuff for evening layering.",
    categorySlug: "ready-to-wear",
    tags: ["dress", "editorial", "video"],
    isBestSeller: true,
    inventory: 22,
    images: [
      {
        url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=80",
        alt: "Black midi dress on a mannequin",
        isCover: true,
      },
    ],
  },
  {
    slug: "handwoven-loafers",
    title: "Handwoven Loafers",
    price: 720,
    description: "Pointed toe loafers with handwoven uppers and a cushioned leather insole.",
    categorySlug: "footwear",
    tags: ["shoes", "handcrafted"],
    inventory: 14,
    images: [
      {
        url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=80",
        alt: "Minimal leather loafers",
        isCover: true,
      },
    ],
  },
  {
    slug: "amber-oud-parfum",
    title: "Amber Oud Parfum",
    price: 320,
    description: "Smoky oud and resin over amber with soft leather undertones.",
    categorySlug: "fragrance",
    tags: ["fragrance", "amber"],
    inventory: 40,
    images: [
      {
        url: "https://images.unsplash.com/photo-1506617420156-8e4536971650?auto=format&fit=crop&w=1200&q=80",
        alt: "Perfume bottle on stone",
        isCover: true,
      },
    ],
  },
];

async function main() {
  console.log("Resetting existing data...");
  await prisma.verificationToken.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.shipment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.wishlistItem.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  const categoryIds: Record<string, string> = {};

  for (const category of categorySeeds) {
    const created = await prisma.category.create({
      data: {
        nameEn: category.name,
        slug: category.slug,
        parentId: category.parentSlug ? categoryIds[category.parentSlug] : null,
        status: "ACTIVE",
      },
    });

    categoryIds[category.slug] = created.id;
  }

  const productIds: Record<string, string> = {};

  for (const product of productSeeds) {
    const created = await prisma.product.create({
      data: {
        slug: product.slug,
        titleEn: product.title,
        price: new Prisma.Decimal(product.price),
        currency: product.currency ?? "USD",
        descriptionEn: product.description,
        categoryId: product.categorySlug ? categoryIds[product.categorySlug] : null,
        tags: product.tags ?? [],
        isNew: product.isNew ?? false,
        isBestSeller: product.isBestSeller ?? false,
        isActive: true,
        inventory: product.inventory ?? 12,
        images: {
          create: product.images.map((image, index) => ({
            url: image.url,
            alt: image.alt ?? product.title,
            label: image.label,
            isCover: image.isCover ?? index === 0,
            sortOrder: index,
          })),
        },
      },
    });

    productIds[product.slug] = created.id;
  }

  const demoUser = await prisma.user.create({
    data: {
      email: "demo@uootd.com",
      name: "Avery Curator",
      image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=400&q=80",
    },
  });

  await prisma.wishlistItem.createMany({
    data: [
      { userId: demoUser.id, productId: productIds["atelier-shoulder-bag"] },
      { userId: demoUser.id, productId: productIds["crepe-midi-dress"] },
    ],
  });

  const today = new Date();
  const iso = (d: Date) => d.toISOString();

  await prisma.order.create({
    data: {
      orderNumber: "UOOTD-24001",
      email: "guest@uootd.com",
      status: OrderStatus.SHIPPED,
      subtotal: new Prisma.Decimal(3170),
      shippingTotal: new Prisma.Decimal(30),
      taxTotal: new Prisma.Decimal(220),
      total: new Prisma.Decimal(3420),
      currency: "USD",
      shippingAddress: {
        fullName: "Guest Client",
        line1: "18 Rue de Rivoli",
        city: "Paris",
        country: "France",
        postalCode: "75001",
        phone: "+33 1 23 45 67 89",
      },
      billingAddress: {
        fullName: "Guest Client",
        line1: "18 Rue de Rivoli",
        city: "Paris",
        country: "France",
        postalCode: "75001",
      },
      items: {
        create: [
          {
            productId: productIds["sculpted-wool-coat"],
            qty: 1,
            price: new Prisma.Decimal(1890),
            currency: "USD",
            titleSnapshot: "Sculpted Wool Coat",
          },
          {
            productId: productIds["atelier-shoulder-bag"],
            qty: 1,
            price: new Prisma.Decimal(1280),
            currency: "USD",
            titleSnapshot: "Atelier Shoulder Bag",
          },
        ],
      },
      shipments: {
        create: [
          {
            carrier: "DHL",
            trackingNumber: "DHL8736421",
            status: TrackingStatus.IN_TRANSIT,
            statusHistory: [
              {
                timestamp: iso(new Date(today.getTime() - 2 * 24 * 60 * 60 * 1000)),
                status: TrackingStatus.LABEL_CREATED,
                message: "Label created",
              },
              {
                timestamp: iso(new Date(today.getTime() - 1 * 24 * 60 * 60 * 1000)),
                status: TrackingStatus.IN_TRANSIT,
                message: "Departed Paris facility",
              },
              {
                timestamp: iso(new Date()),
                status: TrackingStatus.IN_TRANSIT,
                message: "Arrived at regional hub",
              },
            ],
            estimatedDelivery: new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000),
          },
        ],
      },
    },
  });

  console.log("Seeded categories, products, wishlist, and a demo order.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

