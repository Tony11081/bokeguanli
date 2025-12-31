"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Truck, PhoneCall } from "lucide-react";
import type { ProductWithRelations } from "@/lib/data/products";
import { getProductPrice } from "@/lib/utils/pricing";
import { formatPrice } from "@/lib/utils/format";
import { useBagStore } from "@/lib/state/bag-store";
import { Button } from "@/components/ui/button";
import { PdpLightbox } from "@/components/product/pdp-lightbox";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/lib/hooks/useToast";
import { trackEvent } from "@/lib/analytics/client";

type Props = {
  product: ProductWithRelations;
  paymentMode?: "invoice" | "stripe";
};

export function PdpContent({ product, paymentMode = "invoice" }: Props) {
  const isInvoiceMode = paymentMode !== "stripe";
  const router = useRouter();
  const hero = product.images[0];
  const gallery = product.images.slice(1);
  const images = product.images.map((img) => ({
    url: img.url,
    alt: img.alt ?? product.titleEn,
  }));
  const price = getProductPrice(product);
  const addItem = useBagStore((s) => s.addItem);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifyLoading, setNotifyLoading] = useState(false);
  const [notifySent, setNotifySent] = useState(false);
  const { toast } = useToast();

  const availability = product.inventory > 0 ? "Ready to ship" : "Backorder";
  const isOutOfStock = product.inventory <= 0;
  const trustItems = [
    { icon: ShieldCheck, label: "Secure checkout" },
    { icon: Truck, label: "Tracked shipping" },
    { icon: PhoneCall, label: "Support" },
  ];

  const handleAdd = () => {
    addItem({
      productId: product.id,
      slug: product.slug,
      title: product.titleEn,
      price: price,
      currency: product.currency,
      quantity: 1,
      image: product.images[0]?.url,
    });
    trackEvent("add_to_bag", { productId: product.id, slug: product.slug, price, currency: product.currency });
    toast({
      title: "Added to bag",
      description: product.titleEn,
      variant: "success",
    });
  };

  const handleRequest = () => {
    handleAdd();
    trackEvent("request_invoice", { productId: product.id, slug: product.slug });
    router.push("/bag");
  };

  const handleNotify = async () => {
    if (!notifyEmail.trim()) {
      toast({
        title: "Email required",
        description: "Enter your email to get a back-in-stock alert.",
        variant: "error",
      });
      return;
    }
    if (notifyLoading) return;
    setNotifyLoading(true);
    try {
      const res = await fetch("/api/stock/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, email: notifyEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Unable to subscribe");
      }
      setNotifySent(true);
      trackEvent("stock_notify_submitted", { productId: product.id, slug: product.slug });
      toast({
        title: "You’re on the list",
        description: "We’ll email you when this item is back in stock.",
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "Unable to subscribe",
        description: error instanceof Error ? error.message : "Try again later.",
        variant: "error",
      });
    } finally {
      setNotifyLoading(false);
    }
  };

  useEffect(() => {
    trackEvent("product_view", { productId: product.id, slug: product.slug, price, currency: product.currency });
  }, [product.id, product.slug, price, product.currency]);

  return (
    <div className="pb-28">
      <div className="space-y-3">
        {hero && (
          <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-border bg-contrast">
            <Image
              src={hero.url}
              alt={hero.alt ?? product.titleEn}
              fill
              priority
              sizes="100vw"
              className="object-cover"
              onClick={() => {
                setActiveIndex(0);
                setLightboxOpen(true);
              }}
            />
          </div>
        )}

        <div className="columns-2 gap-3 md:columns-3">
          {gallery.map((img, idx) => (
            <button
              key={img.id}
              className="mb-3 block w-full overflow-hidden rounded-xl border border-border bg-contrast"
              onClick={() => {
                setActiveIndex(idx + 1);
                setLightboxOpen(true);
              }}
            >
              <div className="relative aspect-[3/4]">
                <Image
                  src={img.url}
                  alt={img.alt ?? product.titleEn}
                  fill
                  sizes="(min-width: 768px) 33vw, 50vw"
                  className="object-cover transition duration-500 hover:scale-[1.02]"
                  loading="lazy"
                />
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h1 className="font-display text-2xl leading-tight">{product.titleEn}</h1>
            <p className="text-sm text-muted">
              {availability} | Tracked
            </p>
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold">{formatPrice(price, product.currency)}</p>
            {product.isNew && <Badge tone="accent" className="mt-2">New</Badge>}
          </div>
        </div>

        <p className="text-sm leading-7 text-muted">{product.descriptionEn}</p>

        <div className="flex flex-wrap items-center gap-3">
          {isInvoiceMode ? (
            <>
              <Button
                size="lg"
                className="rounded-full px-6"
                onClick={handleRequest}
              >
                Request invoice
              </Button>
              <Button variant="ghost" size="lg" className="rounded-full px-6" onClick={handleAdd}>
                Add to bag
              </Button>
            </>
          ) : (
            <>
              <Button size="lg" className="rounded-full px-6" onClick={handleAdd}>
                Add to bag
              </Button>
              <span title="Stripe will enable Buy now once configured">
                <Button variant="ghost" size="lg" className="rounded-full px-6" disabled>
                  Buy now
                </Button>
              </span>
            </>
          )}
        </div>
        {!isInvoiceMode && (
          <p className="text-xs text-muted">Buy now will be enabled when Stripe is configured.</p>
        )}

        {isOutOfStock && (
          <div className="mt-2 rounded-xl border border-border bg-contrast px-4 py-3">
            <p className="text-sm font-medium">Out of stock</p>
            <p className="text-xs text-muted">
              Leave your email and we’ll notify you as soon as this item returns.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                placeholder="Email address"
                value={notifyEmail}
                onChange={(event) => setNotifyEmail(event.target.value)}
                className="w-full rounded-full border border-border bg-surface px-4 py-2 text-sm"
              />
              <Button
                size="sm"
                className="rounded-full"
                loading={notifyLoading}
                onClick={handleNotify}
                disabled={notifyLoading || notifySent}
              >
                {notifySent ? "Subscribed" : "Notify me"}
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-contrast px-4 py-3">
          {trustItems.map((item) => (
            <div key={item.label} className="flex items-center gap-2 text-sm text-muted">
              <item.icon size={16} className="text-ink" />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 shadow-[0_-8px_30px_rgba(0,0,0,0.1)] md:hidden">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-muted">Price</p>
            <p className="text-lg font-semibold">{formatPrice(price, product.currency)}</p>
          </div>
          <Button fullWidth size="lg" className="rounded-full" onClick={handleAdd}>
            Add to bag
          </Button>
        </div>
      </div>

      <PdpLightbox
        open={lightboxOpen}
        images={images}
        index={activeIndex}
        onClose={() => setLightboxOpen(false)}
        onNavigate={setActiveIndex}
      />
    </div>
  );
}
