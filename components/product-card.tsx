import { Heart, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Price } from "@/components/ui/price";
import type { ProductWithRelations } from "@/lib/data/products";
import { cn } from "@/lib/utils/cn";
import { decimalToNumber } from "@/lib/utils/money";
import { Skeleton } from "@/components/ui/skeleton";

type ProductCardProps = {
  product: ProductWithRelations;
  className?: string;
  href?: string;
  showBadges?: boolean;
};

export function ProductCard({ product, className, href, showBadges = true }: ProductCardProps) {
  const cover = product.images.find((image) => image.isCover) ?? product.images[0];
  const price = decimalToNumber(product.price);
  const isVideo = product.tags.includes("video");
  const [loaded, setLoaded] = useState(false);

  const meta = product.tags.find((tag) => !["video", "editorial"].includes(tag));
  const availabilityLabel = product.inventory > 0 ? "Ready to ship" : "Backorder";

  return (
    <Link
      href={href ?? `/product/${product.slug}`}
      className={cn("group flex flex-col gap-3 text-ink", className)}
      prefetch
    >
      <div className="relative overflow-hidden rounded-lg border border-border bg-surface">
        <div className="relative aspect-[3/4]">
          {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
          {cover ? (
            <Image
              src={cover.url}
              alt={cover.alt ?? product.titleEn}
              fill
              sizes="(min-width: 1024px) 320px, 50vw"
              className={cn(
                "object-cover transition duration-500 group-hover:scale-[1.02]",
                loaded ? "opacity-100" : "opacity-0",
              )}
              onLoadingComplete={() => setLoaded(true)}
              priority={showBadges}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-contrast text-sm text-muted">
              Image coming soon
            </div>
          )}
        </div>

        <div className="absolute right-3 top-3 flex flex-col gap-2">
          <HeartBubble />
          {isVideo && (
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-surface backdrop-blur">
              <Play size={16} />
            </span>
          )}
        </div>

        {showBadges && (
          <div className="absolute left-3 top-3 flex flex-wrap gap-2">
            {product.isNew && <Badge tone="accent">New</Badge>}
            {product.isBestSeller && <Badge tone="solid">Best seller</Badge>}
          </div>
        )}
      </div>

      <div className="space-y-1">
        <Price amount={price} currency={product.currency} className="text-sm font-medium" />
        <h3 className="font-display text-lg leading-[1.2] line-clamp-2">{product.titleEn}</h3>
        <p className="text-[12px] uppercase tracking-[0.18em] text-muted">
          {meta ?? product.category?.nameEn ?? "Product"}
        </p>
        <p className="text-[12px] text-muted">
          <span className="mr-1 text-[16px] align-middle">|</span>
          {availabilityLabel}
        </p>
      </div>
    </Link>
  );
}

function HeartBubble() {
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/80 text-ink shadow-[var(--shadow-float)] backdrop-blur transition hover:scale-105">
      <Heart size={16} />
    </span>
  );
}
