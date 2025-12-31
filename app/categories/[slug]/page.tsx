import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryClient } from "@/components/categories/category-client";
import { getCategoryBySlug } from "@/lib/data/products";
import { BRAND_NAME, absoluteUrl } from "@/lib/utils/site";

type Props = {
  params: { slug: string };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await getCategoryBySlug(params.slug);
  if (!category) {
    return {
      title: "Category",
      robots: { index: false, follow: false },
    };
  }
  const title = category.nameEn;
  const description = `Explore curated ${category.nameEn.toLowerCase()} from the ${BRAND_NAME} edit.`;
  const url = absoluteUrl(`/categories/${category.slug}`);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = params;
  let category;
  try {
    category = await getCategoryBySlug(slug);
  } catch (error) {
    console.error("Category page failed to load", error);
    return (
      <main className="min-h-screen bg-background px-4 pb-20 pt-8 sm:px-6 md:px-8">
        <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-border bg-surface p-6 text-center shadow-[var(--shadow-soft)]">
          <p className="text-xs uppercase tracking-[0.2em] text-muted">Category</p>
          <h1 className="font-display text-3xl">Unable to load category</h1>
          <p className="text-sm text-muted">
            This category is temporarily unavailable. Please return to the category list.
          </p>
          <div className="pt-4">
            <Link href="/categories" className="text-sm underline underline-offset-4">
              Back to categories
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!category) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-background px-4 pb-20 pt-8 sm:px-6 md:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-muted">Category</p>
          <h1 className="font-display text-3xl leading-tight">{category.nameEn}</h1>
          {category.parent && (
            <Link href="/categories" className="text-sm underline underline-offset-4">
              Back to categories
            </Link>
          )}
        </div>
        <CategoryClient slug={category.slug} name={category.nameEn} />
      </div>
    </main>
  );
}
