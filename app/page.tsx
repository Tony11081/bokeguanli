import { HomeClient } from "@/components/home/home-client";
import { getCategories, getProductStats } from "@/lib/data/products";
import Link from "next/link";
import type { Category } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function Home() {
  let categories: Category[] = [];
  let stats: { total: number; newCount: number; lastUpdated: Date | null } = {
    total: 0,
    newCount: 0,
    lastUpdated: null,
  };
  let hasError = false;

  try {
    const [loadedCategories, loadedStats] = await Promise.all([getCategories(), getProductStats()]);
    categories = loadedCategories;
    stats = loadedStats;
  } catch (error) {
    console.error("Home page failed to load", error);
    hasError = true;
  }

  if (hasError) {
    return (
      <main className="min-h-screen bg-background px-4 pb-20 pt-10 sm:px-6 md:px-8">
        <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-border bg-surface p-6 text-center shadow-[var(--shadow-soft)]">
          <p className="text-xs uppercase tracking-[0.2em] text-muted">Catalog</p>
          <h1 className="font-display text-3xl">We are refreshing the edit</h1>
          <p className="text-sm text-muted">
            The catalog is temporarily unavailable. Please refresh or try again shortly.
          </p>
          <div className="pt-4">
            <Link href="/" className="text-sm underline underline-offset-4">
              Retry
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background text-ink">
      <HomeClient
        categories={categories}
        stats={{
          ...stats,
          lastUpdated: stats.lastUpdated ? stats.lastUpdated.toISOString() : null,
        }}
      />
    </main>
  );
}
