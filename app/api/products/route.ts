import { filterMockProducts, getProducts, searchProducts, type ProductSort } from "@/lib/data/products";
import { isProd } from "@/lib/utils/env";
import { createApiContext, jsonError, jsonOk, logApiError, logApiSuccess, logApiWarning } from "@/lib/utils/api";

export const revalidate = 0;

export async function GET(request: Request) {
  const ctx = createApiContext(request);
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

    logApiSuccess(ctx, 200, {
      q,
      category,
      tag,
      sort,
      isNew,
      limit,
      count: products.length,
    });
    return jsonOk({ products }, ctx);
  } catch (error) {
    if (isProd) {
      logApiError(ctx, 500, error, {
        q,
        category,
        tag,
        sort,
        isNew,
        limit,
      });
      return jsonError("Unable to load products", 500, ctx);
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
    logApiWarning(ctx, 200, {
      q,
      category,
      tag,
      sort,
      isNew,
      limit,
      count: products.length,
      fallback: "mock",
      error: error instanceof Error ? error.message : String(error),
    });
    return jsonOk({ products }, ctx);
  }
}
