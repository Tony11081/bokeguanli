"use client";

import { useQuery } from "@tanstack/react-query";
import type { ProductWithRelations } from "@/lib/data/products";

async function fetchProducts(queryString: string) {
  const res = await fetch(`/api/products${queryString}`);
  if (!res.ok) {
    throw new Error("Unable to load products");
  }
  const json = (await res.json()) as { products: ProductWithRelations[] };
  return json.products;
}

export function useProducts(params?: {
  q?: string;
  category?: string;
  tag?: string;
  sort?: string;
  isNew?: boolean;
  minPrice?: number | null;
  maxPrice?: number | null;
  availability?: "in_stock" | null;
  limit?: number;
}) {
  const searchParams = new URLSearchParams();
  if (params?.q) searchParams.set("q", params.q);
  if (params?.category) searchParams.set("category", params.category);
  if (params?.tag) searchParams.set("tag", params.tag);
  if (params?.sort) searchParams.set("sort", params.sort);
  if (params?.isNew) searchParams.set("isNew", String(params.isNew));
  if (params?.minPrice) searchParams.set("minPrice", String(params.minPrice));
  if (params?.maxPrice) searchParams.set("maxPrice", String(params.maxPrice));
  if (params?.availability) searchParams.set("availability", params.availability);
  if (params?.limit) searchParams.set("limit", String(params.limit));

  const queryString = searchParams.toString() ? `?${searchParams.toString()}` : "";

  return useQuery({
    queryKey: ["products", params],
    queryFn: () => fetchProducts(queryString),
  });
}
