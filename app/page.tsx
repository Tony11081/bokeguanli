import { HomeClient } from "@/components/home/home-client";
import { getCategories, getProductStats } from "@/lib/data/products";

export default async function Home() {
  const [categories, stats] = await Promise.all([getCategories(), getProductStats()]);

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
