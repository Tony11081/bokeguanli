import { NextResponse } from "next/server";
import { filterMockProducts, getProducts, searchProducts, type ProductSort } from "@/lib/data/products";
import { isProd } from "@/lib/utils/env";

export const revalidate = 0;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const category = searchParams.get("category");
  const limit = Number(searchParams.get("limit") ?? "12");
  const sort = (searchParams.get("sort") as ProductSort | null) ?? null;
  const isNew = searchParams.get("isNew") === "true";
  const tag = searchParams.get("tag");
  const minPrice = searchParams.get("minPrice");
  const maxPrice = searchParams.get("maxPrice");
  const availability = searchParams.get("availability");

  try {
    const products = q
      ? await searchProducts(q)
      : await getProducts({
          category,
          limit,
          sort,
          isNew,
          tag,
          minPrice: minPrice ? Number(minPrice) : null,
          maxPrice: maxPrice ? Number(maxPrice) : null,
          availability: availability === "in_stock" ? "in_stock" : null,
        });

    return NextResponse.json({ products });
  } catch (error) {
    console.warn("Products API falling back to mock data because Prisma is unavailable.", error);
    if (isProd) {
      return NextResponse.json({ error: "Unable to load products" }, { status: 500 });
    }
    const products = q
      ? filterMockProducts({ limit, tag: q })
      : filterMockProducts({
          category: category ?? undefined,
          limit,
          sort,
          isNew,
          tag,
          minPrice: minPrice ? Number(minPrice) : null,
          maxPrice: maxPrice ? Number(maxPrice) : null,
          availability: availability === "in_stock" ? "in_stock" : null,
        });
    return NextResponse.json({ products });
  }
}
