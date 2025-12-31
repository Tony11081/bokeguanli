import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PdpContent } from "@/components/product/pdp-content";
import { getProductBySlug } from "@/lib/data/products";
import Link from "next/link";
import { paymentMode } from "@/lib/utils/env";
import { BRAND_NAME, DEFAULT_OG_IMAGE, absoluteUrl } from "@/lib/utils/site";

type Props = {
  params: { slug: string };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProductBySlug(params.slug);
  if (!product) {
    return {
      title: "Product",
      robots: { index: false, follow: false },
    };
  }

  const title = product.titleEn;
  const description =
    product.descriptionEn ??
    "Luxury editorial selection with secure checkout and tracked delivery.";
  const url = absoluteUrl(`/product/${product.slug}`);
  const heroImage = product.images[0]?.url;
  const ogImage = heroImage
    ? heroImage.startsWith("http")
      ? heroImage
      : absoluteUrl(heroImage)
    : absoluteUrl(DEFAULT_OG_IMAGE);

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "product",
      url,
      title,
      description,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 1600,
          alt: product.titleEn,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = params;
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

  const productUrl = absoluteUrl(`/product/${product.slug}`);
  const price = product.discountedPrice ?? Number(product.price);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.titleEn,
    description: product.descriptionEn ?? "",
    image: product.images.map((img) => (img.url.startsWith("http") ? img.url : absoluteUrl(img.url))),
    sku: product.slug,
    brand: {
      "@type": "Brand",
      name: BRAND_NAME,
    },
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: product.currency,
      price: Number.isFinite(price) ? price.toFixed(2) : "0.00",
      availability: product.inventory > 0 ? "https://schema.org/InStock" : "https://schema.org/BackOrder",
    },
  };

  return (
    <main className="min-h-screen bg-background px-4 pb-20 pt-4 sm:px-6 md:px-8">
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PdpContent product={product} paymentMode={paymentMode} />
    </main>
  );
}
