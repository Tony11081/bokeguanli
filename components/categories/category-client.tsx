"use client";

import { useEffect } from "react";
import { MasonryGrid } from "@/components/home/masonry-grid";
import { useProducts } from "@/lib/hooks/useProducts";
import { useToast } from "@/lib/hooks/useToast";

type Props = {
  slug: string;
  name: string;
};

export function CategoryClient({ slug, name }: Props) {
  const { data: products = [], isFetching, isError, error, refetch } = useProducts({ category: slug, limit: 30 });
  const { toast } = useToast();

  useEffect(() => {
    if (!isError) return;
    const message = error instanceof Error ? error.message : "Unable to load category products.";
    toast({
      title: "Category unavailable",
      description: message,
      variant: "error",
    });
  }, [error, isError, toast]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-muted">
        <span>
          {products.length} {products.length === 1 ? "item" : "items"} in {name}
        </span>
        {isError && (
          <button
            type="button"
            onClick={() => refetch()}
            className="text-xs uppercase tracking-[0.18em] text-ink underline underline-offset-4"
          >
            Retry
          </button>
        )}
      </div>
      <MasonryGrid products={products} isLoading={isFetching} view="shop" />
    </div>
  );
}
