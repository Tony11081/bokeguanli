import { notFound } from "next/navigation";
import { PdpContent } from "@/components/product/pdp-content";
import { getProductBySlug } from "@/lib/data/products";

type Props = {
  params: Promise<{ slug: string }>;
};

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-background px-4 pb-20 pt-4 sm:px-6 md:px-8">
      <PdpContent product={product} />
    </main>
  );
}
