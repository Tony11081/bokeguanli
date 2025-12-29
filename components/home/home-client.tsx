"use client";

import { format } from "date-fns";
import type { Category } from "@prisma/client";
import { useEffect, useMemo, useState } from "react";
import { Filter } from "lucide-react";
import { MasonryGrid } from "@/components/home/masonry-grid";
import { Tabs } from "@/components/home/tabs";
import { ViewToggle } from "@/components/home/view-toggle";
import { FilterModal } from "@/components/home/filter-modal";
import { SortMenu, type SortOption } from "@/components/home/sort-menu";
import { HomeHero } from "@/components/home/home-hero";
import { useProducts } from "@/lib/hooks/useProducts";
import { cn } from "@/lib/utils/cn";
import { Chip } from "@/components/ui/chip";
import { useToast } from "@/lib/hooks/useToast";

type HomeClientProps = {
  categories: Category[];
  stats: {
    total: number;
    newCount: number;
    lastUpdated: string | null;
  };
};

const sortOptions: SortOption[] = [
  { label: "Newest", value: "newest" },
  { label: "Price: Low to High", value: "price_asc" },
  { label: "Price: High to Low", value: "price_desc" },
  { label: "Popular", value: "popular" },
  { label: "Ready to ship", value: "ready" },
];

type FiltersState = {
  category: string | null;
  minPrice: string;
  maxPrice: string;
  availability: boolean;
};

export function HomeClient({ categories, stats }: HomeClientProps) {
  const [tab, setTab] = useState<"all" | "new" | "videos" | "editorial">("all");
  const [view, setView] = useState<"editorial" | "shop">("editorial");
  const [sort, setSort] = useState<string>("newest");
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<FiltersState>({
    category: null,
    minPrice: "",
    maxPrice: "",
    availability: false,
  });
  const { toast } = useToast();

  const queryParams = useMemo(() => {
    const minPrice = filters.minPrice ? Number(filters.minPrice) : null;
    const maxPrice = filters.maxPrice ? Number(filters.maxPrice) : null;
    const tag = tab === "videos" ? "video" : tab === "editorial" ? "editorial" : undefined;

    return {
      category: filters.category ?? undefined,
      sort,
      isNew: tab === "new",
      tag,
      minPrice,
      maxPrice,
      availability: filters.availability ? ("in_stock" as const) : undefined,
      limit: 30,
    };
  }, [filters, sort, tab]);

  const { data: products = [], isFetching, isError, error, refetch } = useProducts(queryParams);

  useEffect(() => {
    if (!isError) return;
    const message = error instanceof Error ? error.message : "Unable to load products.";
    toast({
      title: "Products unavailable",
      description: message,
      variant: "error",
    });
  }, [error, isError, toast]);

  const lastUpdated = stats.lastUpdated ? format(new Date(stats.lastUpdated), "MMM d, yyyy") : "Today";
  const activeFilterCount =
    Number(Boolean(filters.category)) +
    Number(Boolean(filters.minPrice)) +
    Number(Boolean(filters.maxPrice)) +
    Number(Boolean(filters.availability));

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pb-24 pt-2 sm:px-6 md:px-8">
      <HomeHero stats={{ ...stats, lastUpdated: stats.lastUpdated ? new Date(stats.lastUpdated) : null }} />

      <div className="rounded-2xl border border-border bg-surface shadow-[var(--shadow-soft)]">
        <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-muted">
            <span className="font-semibold text-ink">New {stats.newCount.toLocaleString()}</span>
            <span className="text-muted">|</span>
            <span>Total {stats.total.toLocaleString()}</span>
            <span className="text-muted">|</span>
            <span>Updated {lastUpdated}</span>
          </div>
        </div>

        <Tabs value={tab} onChange={setTab} />

        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <ViewToggle view={view} onChange={setView} />
          <div className="flex items-center gap-2">
            <SortMenu options={sortOptions} value={sort} onChange={setSort} />
            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              className={cn(
                "flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-sm shadow-sm transition hover:border-ink/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink",
              )}
            >
              <Filter size={14} />
              <span>
                Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
              </span>
            </button>
          </div>
        </div>

        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-4 pb-2 text-sm">
            {filters.category && (
              <FilterChip
                label={categories.find((c) => c.slug === filters.category)?.nameEn ?? filters.category}
                onClear={() => setFilters((prev) => ({ ...prev, category: null }))}
              />
            )}
            {filters.minPrice && (
              <FilterChip
                label={`Min $${filters.minPrice}`}
                onClear={() => setFilters((prev) => ({ ...prev, minPrice: "" }))}
              />
            )}
            {filters.maxPrice && (
              <FilterChip
                label={`Max $${filters.maxPrice}`}
                onClear={() => setFilters((prev) => ({ ...prev, maxPrice: "" }))}
              />
            )}
            {filters.availability && (
              <FilterChip label="Ready to ship" onClear={() => setFilters((prev) => ({ ...prev, availability: false }))} />
            )}
            <button
              type="button"
              className="text-xs font-medium uppercase tracking-[0.18em] text-muted underline-offset-4 hover:text-ink"
              onClick={() =>
                setFilters({
                  category: null,
                  minPrice: "",
                  maxPrice: "",
                  availability: false,
                })
              }
            >
              Clear all
            </button>
          </div>
        )}

        {isError && (
          <div className="mx-4 mb-4 rounded-lg border border-border bg-contrast px-4 py-3 text-sm text-muted">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>Unable to load products right now.</span>
              <button
                type="button"
                onClick={() => refetch()}
                className="text-xs uppercase tracking-[0.18em] text-ink underline underline-offset-4"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        <div className="px-4 pb-6">
          <MasonryGrid products={products} isLoading={isFetching} view={view} />
        </div>
      </div>

      <FilterModal
        open={filterOpen}
        onOpenChange={setFilterOpen}
        categories={categories}
        initial={filters}
        onApply={(value) => setFilters(value)}
        onClear={() =>
          setFilters({
            category: null,
            minPrice: "",
            maxPrice: "",
            availability: false,
          })
        }
      />
    </div>
  );
}

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <Chip
      active
      tone="accent"
      onClick={onClear}
      className="border-border bg-contrast text-ink"
      aria-label={`Clear ${label}`}
    >
      {label}
    </Chip>
  );
}
