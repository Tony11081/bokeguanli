import { NextResponse } from "next/server";
import { getLiveSuggestions } from "@/lib/data/products";
import { isProd } from "@/lib/utils/env";

export const revalidate = 0;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const limit = Number(searchParams.get("limit") ?? "6");

  try {
    const { products, categories, brands = [] } = await getLiveSuggestions(q);
    return NextResponse.json({
      products: products.slice(0, limit),
      categories: categories.slice(0, 6),
      brands: brands.slice(0, 6),
    });
  } catch (error) {
    console.error("Live search failed", error);
    if (isProd) {
      return NextResponse.json({ error: "Unable to fetch suggestions" }, { status: 500 });
    }
    return NextResponse.json({ products: [], categories: [], brands: [] });
  }
}
