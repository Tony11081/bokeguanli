import { notFound } from "next/navigation";
import { PdpContent } from "@/components/product/pdp-content";
import { getProductBySlug } from "@/lib/data/products";
import Link from "next/link";
import { paymentMode } from "@/lib/utils/env";

type Props = {
  params: Promise<{ slug: string }>;
};

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  let product;
  try {
    product = await getProductBySlug(slug);
  } catch (error) {
    console.error("Product page failed to load", error);
    return (
      <main className="min-h-screen bg-background px-4 pb-20 pt-10 sm:px-6 md:px-8">
        <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-border bg-surface p-6 text-center shadow-[var(--shadow-soft)]">
          <p className="text-xs uppercase tracking-[0.2em] text-muted">Product</p>
          <h1 className="font-display text-3xl">Unable to load product</h1>
          <p className="text-sm text-muted">
            This product is temporarily unavailable. Please refresh or return to the catalog.
          </p>
          <div className="pt-4">
            <Link href="/" className="text-sm underline underline-offset-4">
              Back to home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!product) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-background px-4 pb-20 pt-4 sm:px-6 md:px-8">
      <PdpContent product={product} paymentMode={paymentMode} />
    </main>
  );
}
