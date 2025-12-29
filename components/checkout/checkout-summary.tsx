"use client";
import Link from "next/link";
import { formatPrice } from "@/lib/utils/format";
import { useBagStore } from "@/lib/state/bag-store";
import { useCheckoutStore } from "@/lib/state/checkout-store";
import { Button } from "@/components/ui/button";

type SummaryProps = {
  ctaLabel?: string;
  onCheckout?: () => void;
  sticky?: boolean;
};

export function CheckoutSummary({ ctaLabel = "Checkout", onCheckout, sticky }: SummaryProps) {
  const items = useBagStore((s) => s.items);
  const shipping = useCheckoutStore((s) => s.shipping);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingCost = shipping?.price ?? 0;
  const total = subtotal + shippingCost;

  return (
    <div
      className={`space-y-4 rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)] ${
        sticky ? "md:sticky md:top-6" : ""
      }`}
    >
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted">Subtotal</span>
        <span className="font-medium">{formatPrice(subtotal)}</span>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted">Shipping</span>
        <span className="font-medium">
          {shipping ? formatPrice(shipping.price) : "Calculated at next step"}
        </span>
      </div>
      <div className="flex items-center justify-between text-base font-semibold">
        <span>Total</span>
        <span>{formatPrice(total)}</span>
      </div>
      {onCheckout && (
        <Button className="w-full rounded-full" size="lg" onClick={onCheckout}>
          {ctaLabel}
        </Button>
      )}
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <Link href="/policies" className="underline underline-offset-4">
          Shipping
        </Link>
        <span>|</span>
        <Link href="/policies" className="underline underline-offset-4">
          Returns
        </Link>
        <span>|</span>
        <span>Secure checkout | Tracked shipping</span>
      </div>
    </div>
  );
}
