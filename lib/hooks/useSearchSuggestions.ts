"use client";

import { useQuery } from "@tanstack/react-query";
import type { Category } from "@prisma/client";
import type { ProductWithRelations } from "@/lib/data/products";

type SuggestionsResponse = {
  products: ProductWithRelations[];
  categories: Category[];
  brands: string[];
};

async function fetchSuggestions(term: string) {
  const params = new URLSearchParams({ q: term });
  const res = await fetch(`/api/search?${params.toString()}`);
  if (!res.ok) {
    throw new Error("Unable to fetch search suggestions");
  }
  return (await res.json()) as SuggestionsResponse;
}

export function useSearchSuggestions(term: string) {
  return useQuery({
    queryKey: ["search-suggestions", term],
    queryFn: () => fetchSuggestions(term),
    enabled: term.trim().length > 0,
  });
}
