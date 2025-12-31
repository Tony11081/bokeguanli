import { Prisma } from "@prisma/client";
import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import { mockCategories, mockProducts } from "./mock-data";
import { isProd } from "@/lib/utils/env";
import { applyDiscount, getActiveDiscounts, resolveDiscountPercent } from "@/lib/utils/discounts";

export type ProductWithRelations = Prisma.ProductGetPayload<{
  include: { images: true; category: true };
}> & {
  discountedPrice?: number;
  discountPercent?: number;
};

export type CategoryWithChildren = Prisma.CategoryGetPayload<{
  include: { children: true };
}>;

export type CategoryWithRelations = Prisma.CategoryGetPayload<{
  include: { parent: true; children: true };
}>;

export type ProductSort =
  | "newest"
  | "price_asc"
  | "price_desc"
  | "popular"
  | "ready";

export type ProductQueryOptions = {
  limit?: number;
  category?: string | null;
  tag?: string | null;
  sort?: ProductSort | null;
  isNew?: boolean;
  minPrice?: number | null;
  maxPrice?: number | null;
  availability?: "in_stock" | null;
};

export async function getProducts(options: ProductQueryOptions = {}): Promise<ProductWithRelations[]> {
  noStore();

  try {
    const where: Prisma.ProductWhereInput = { isActive: true };

    if (options.category) {
      where.category = { slug: options.category };
    }

    if (options.tag) {
      where.tags = { has: options.tag };
    }

    if (options.isNew) {
      where.isNew = true;
    }

    if (options.minPrice || options.maxPrice) {
      where.price = {};
      if (options.minPrice) {
        where.price.gte = new Prisma.Decimal(options.minPrice);
      }
      if (options.maxPrice) {
        where.price.lte = new Prisma.Decimal(options.maxPrice);
      }
    }

    if (options.availability === "in_stock") {
      where.inventory = { gt: 0 };
    }

    const orderBy: Prisma.ProductOrderByWithRelationInput[] = [];

    switch (options.sort) {
      case "price_asc":
        orderBy.push({ price: "asc" });
        break;
      case "price_desc":
        orderBy.push({ price: "desc" });
        break;
      case "popular":
        orderBy.push({ isBestSeller: "desc" }, { inventory: "desc" }, { createdAt: "desc" });
        break;
      case "ready":
        orderBy.push({ inventory: "desc" }, { isBestSeller: "desc" });
        where.inventory = { gt: 0 };
        break;
      case "newest":
      default:
        orderBy.push({ createdAt: "desc" });
        break;
    }

    if (!options.sort) {
      orderBy.push({ isBestSeller: "desc" }, { isNew: "desc" });
    }

    const products = await prisma.product.findMany({
      where,
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        category: true,
      },
      orderBy,
      take: options.limit ?? 24,
    });
    return await applyDiscounts(products);
  } catch (error) {
    if (isProd) {
      throw error;
    }
    console.warn("Prisma unavailable, using mock products.", error instanceof Error ? error.message : error);
    return filterMockProducts(options);
  }
}

export async function getFeaturedProducts(limit = 12) {
  return getProducts({ limit, sort: "popular" });
}

export async function getProductBySlug(slug: string): Promise<ProductWithRelations | null> {
  noStore();
  try {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        category: true,
      },
    });
    if (!product || !product.isActive) return null;
    const [withDiscount] = await applyDiscounts([product]);
    return withDiscount ?? null;
  } catch (error) {
    if (isProd) {
      throw error;
    }
    const fallback = filterMockProducts({}).find((p) => p.slug === slug);
    return fallback ?? null;
  }
}

export async function searchProducts(query: string): Promise<ProductWithRelations[]> {
  noStore();
  const term = query.trim();
  if (!term) return [];

  try {
    const products = await prisma.product.findMany({
      where: {
        OR: [
          { titleEn: { contains: term, mode: "insensitive" } },
          { descriptionEn: { contains: term, mode: "insensitive" } },
          { tags: { hasSome: [term.toLowerCase()] } },
        ],
        isActive: true,
      },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        category: true,
      },
      orderBy: [{ isBestSeller: "desc" }, { isNew: "desc" }],
      take: 24,
    });
    return await applyDiscounts(products);
  } catch {
    if (isProd) {
      throw new Error("Search unavailable");
    }
    const lower = term.toLowerCase();
    return filterMockProducts({ limit: 24 }).filter(
      (p) =>
        p.titleEn.toLowerCase().includes(lower) ||
        (p.descriptionEn ?? "").toLowerCase().includes(lower) ||
        p.tags.some((tag) => tag.toLowerCase().includes(lower)),
    );
  }
}

export async function getProductsByCategory(
  slug: string,
  limit = 24,
): Promise<ProductWithRelations[]> {
  return getProducts({ category: slug, limit });
}

function buildMockCategoryTree() {
  const base = mockCategories()
    .filter((category) => category.status === "ACTIVE")
    .map((category) => ({
      ...category,
      children: [] as typeof category[],
    }));
  const map = new Map(base.map((category) => [category.id, category]));
  base.forEach((category) => {
    if (category.parentId) {
      map.get(category.parentId)?.children.push(category);
    }
  });
  return { categories: base, map };
}

export async function getCategories(): Promise<CategoryWithChildren[]> {
  noStore();
  try {
    return await prisma.category.findMany({
      where: { status: "ACTIVE" },
      include: { children: { where: { status: "ACTIVE" } } },
      orderBy: [{ parentId: "asc" }, { nameEn: "asc" }],
    });
  } catch (error) {
    if (isProd) {
      throw error;
    }
    console.warn("Prisma unavailable, using mock categories.", error instanceof Error ? error.message : error);
    return buildMockCategoryTree().categories as CategoryWithChildren[];
  }
}

export async function getCategoryBySlug(slug: string): Promise<CategoryWithRelations | null> {
  noStore();
  try {
    return await prisma.category.findFirst({
      where: { slug, status: "ACTIVE" },
      include: { parent: true, children: { where: { status: "ACTIVE" } } },
    });
  } catch (error) {
    if (isProd) {
      throw error;
    }
    const { categories, map } = buildMockCategoryTree();
    const fallback = categories.find((category) => category.slug === slug);
    if (!fallback) return null;
    const parent = fallback.parentId ? map.get(fallback.parentId) ?? null : null;
    return {
      ...fallback,
      parent,
      children: fallback.children ?? [],
    } as CategoryWithRelations;
  }
}

export async function getProductStats() {
  noStore();
  try {
    const [total, newCount, latestUpdate] = await Promise.all([
      prisma.product.count(),
      prisma.product.count({ where: { isNew: true } }),
      prisma.product.findFirst({ select: { updatedAt: true }, orderBy: { updatedAt: "desc" } }),
    ]);

    return {
      total,
      newCount,
      lastUpdated: latestUpdate?.updatedAt ?? null,
    };
  } catch {
    if (isProd) {
      throw new Error("Stats unavailable");
    }
    const products = filterMockProducts({});
    const total = products.length;
    const newCount = products.filter((p) => p.isNew).length;
    const lastUpdated = new Date();
    return { total, newCount, lastUpdated };
  }
}

export async function getLiveSuggestions(query: string) {
  noStore();
  const term = query.trim();
  if (!term) return { products: [], categories: [] };

  try {
    const [products, categories] = await Promise.all([
      prisma.product.findMany({
        where: {
          OR: [
            { titleEn: { contains: term, mode: "insensitive" } },
            { tags: { hasSome: [term.toLowerCase()] } },
          ],
          isActive: true,
        },
        include: { images: { orderBy: { sortOrder: "asc" } }, category: true },
        take: 6,
      }),
      prisma.category.findMany({
        where: { nameEn: { contains: term, mode: "insensitive" }, status: "ACTIVE" },
        take: 6,
      }),
    ]);

    const brandTags = Array.from(
      new Set(
        products
          .flatMap((product) => product.tags)
          .filter((tag) => tag.toLowerCase().includes(term.toLowerCase())),
      ),
    ).slice(0, 6);

    const discountedProducts = await applyDiscounts(products);
    return { products: discountedProducts, categories, brands: brandTags };
  } catch {
    if (isProd) {
      throw new Error("Suggestions unavailable");
    }
    const products = filterMockProducts({ limit: 6 }).filter(
      (p) =>
        p.titleEn.toLowerCase().includes(term.toLowerCase()) ||
        p.tags.some((tag) => tag.toLowerCase().includes(term.toLowerCase())),
    );
    const categories = mockCategories().filter((c) =>
      c.nameEn.toLowerCase().includes(term.toLowerCase()),
    );
    const brandTags = Array.from(
      new Set(
        products
          .flatMap((product) => product.tags)
          .filter((tag) => tag.toLowerCase().includes(term.toLowerCase())),
      ),
    ).slice(0, 6);
    return { products, categories, brands: brandTags };
  }
}

export function filterMockProducts(options: ProductQueryOptions): ProductWithRelations[] {
  const products = mockProducts();
  let filtered = [...products];

  filtered = filtered.filter((product) => product.isActive !== false);
  if (options.category) {
    filtered = filtered.filter((p) => p.category?.slug === options.category);
  }
  if (options.tag) {
    filtered = filtered.filter((p) => p.tags.includes(options.tag!));
  }
  if (options.isNew) {
    filtered = filtered.filter((p) => p.isNew);
  }
  if (options.minPrice) {
    filtered = filtered.filter((p) => Number(p.price) >= options.minPrice!);
  }
  if (options.maxPrice) {
    filtered = filtered.filter((p) => Number(p.price) <= options.maxPrice!);
  }
  if (options.availability === "in_stock") {
    filtered = filtered.filter((p) => p.inventory > 0);
  }

  const sortValue = options.sort ?? "newest";
  filtered.sort((a, b) => {
    switch (sortValue) {
      case "price_asc":
        return Number(a.price) - Number(b.price);
      case "price_desc":
        return Number(b.price) - Number(a.price);
      case "popular":
        return Number(b.isBestSeller) - Number(a.isBestSeller) || b.inventory - a.inventory;
      case "ready":
        return b.inventory - a.inventory;
      case "newest":
      default:
        return (b.createdAt?.getTime?.() ?? 0) - (a.createdAt?.getTime?.() ?? 0);
    }
  });

  return filtered.slice(0, options.limit ?? 24);
}

async function applyDiscounts(products: Prisma.ProductGetPayload<{ include: { images: true; category: true } }>[]) {
  if (products.length === 0) return [];
  const discounts = await getActiveDiscounts();
  return products.map((product) => {
    const basePrice = Number(product.price);
    const percent = resolveDiscountPercent(product.id, product.categoryId, discounts);
    if (!percent) return product as ProductWithRelations;
    return {
      ...product,
      discountPercent: percent,
      discountedPrice: applyDiscount(basePrice, percent),
    } as ProductWithRelations;
  });
}
