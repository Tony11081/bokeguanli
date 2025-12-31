"use client";

import Image from "next/image";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useBagStore } from "@/lib/state/bag-store";
import { formatPrice } from "@/lib/utils/format";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { Button } from "@/components/ui/button";
import { useToast } from "@/lib/hooks/useToast";
import { trackEvent } from "@/lib/analytics/client";

type BagClientProps = {
  paymentMode?: "invoice" | "stripe";
};

export function BagClient({ paymentMode = "invoice" }: BagClientProps) {
  const isInvoiceMode = paymentMode !== "stripe";
  const items = useBagStore((s) => s.items);
  const updateQuantity = useBagStore((s) => s.updateQuantity);
  const removeItem = useBagStore((s) => s.removeItem);
  const clear = useBagStore((s) => s.clear);

  const [email, setEmail] = useState("");
  const [cardholder, setCardholder] = useState("");
  const [country, setCountry] = useState("");
  const [address1, setAddress1] = useState("");
  const [address2, setAddress2] = useState("");
  const [city, setCity] = useState("");
  const [postal, setPostal] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [requestNumber, setRequestNumber] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const summary = useMemo(() => {
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shippingEstimate = subtotal > 0 ? 25 : 0;
    const total = subtotal + shippingEstimate;
    return { subtotal, shippingEstimate, total };
  }, [items]);

  useEffect(() => {
    if (items.length > 0) {
      trackEvent("bag_view", { items: items.length, total: summary.total });
    }
  }, [items.length, summary.total]);

  const submitRequest = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setRequestNumber(null);
    trackEvent("purchase_request_started", { items: items.length, total: summary.total });
    try {
      const res = await fetch("/api/purchase/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
          email,
          cardholderName: cardholder,
          billingCountry: country,
          billingAddress: {
            line1: address1,
            line2: address2,
            city,
            postalCode: postal,
          },
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { orderNumber?: string; error?: string; message?: string; requestId?: string }
        | null;
      if (!res.ok) {
        const message = data?.message ?? data?.error ?? "Unable to submit request";
        const requestId = data?.requestId ? ` (ref: ${data.requestId})` : "";
        throw new Error(`${message}${requestId}`);
      }
      if (!data?.orderNumber) {
        throw new Error("Request accepted but order number is missing.");
      }
      setRequestNumber(data.orderNumber);
      clear();
      trackEvent("purchase_request_success", { orderNumber: data.orderNumber, total: summary.total });
      toast({
        title: "Request received",
        description: `Reference ${data.orderNumber}`,
        variant: "success",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to submit request";
      setError(message);
      trackEvent("purchase_request_failed", { message });
      toast({
        title: "Request failed",
        description: message,
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 text-center">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.2em] text-muted">Bag</p>
          <h1 className="font-display text-2xl">Your bag is empty</h1>
          <p className="text-sm text-muted">
            Curate your edit - add pieces you love and checkout when ready.
          </p>
        </div>
        <Button asChild><Link href="/">Back to home</Link></Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 md:flex-row">
      <div className="flex-1 space-y-4">
        {items.map((item) => (
          <div
            key={item.productId}
            className="flex gap-4 rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)]"
          >
            <div className="relative h-28 w-24 overflow-hidden rounded-lg border border-border bg-contrast">
              {item.image ? (
                <Image
                  src={item.image}
                  alt={item.title}
                  fill
                  sizes="120px"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-muted">
                  No image
                </div>
              )}
            </div>

            <div className="flex flex-1 flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <h2 className="font-medium">{item.title}</h2>
                  {item.badge && (
                    <span className="text-xs uppercase tracking-[0.18em] text-muted">
                      {item.badge}
                    </span>
                  )}
                  <p className="text-xs text-muted">Ready to ship | Tracked</p>
                </div>
                <button
                  type="button"
                  className="text-muted transition hover:text-ink"
                  onClick={() => {
                    removeItem(item.productId);
                    trackEvent("bag_item_removed", { productId: item.productId });
                  }}
                  aria-label="Remove item"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3">
                <QuantityStepper
                  value={item.quantity}
                  min={1}
                  max={9}
                  onChange={(val) => {
                    updateQuantity(item.productId, val);
                    trackEvent("bag_quantity_changed", { productId: item.productId, qty: val });
                  }}
                />
                <p className="text-base font-semibold">
                  {formatPrice(item.price * item.quantity, item.currency)}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="w-full md:w-[320px]">
        {isInvoiceMode ? (
          <div className="space-y-4 rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">Subtotal</span>
              <span className="font-medium">{formatPrice(summary.subtotal)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">Shipping (est.)</span>
              <span className="font-medium">{formatPrice(summary.shippingEstimate)}</span>
            </div>
            <div className="flex items-center justify-between text-base font-semibold">
              <span>Total</span>
              <span>{formatPrice(summary.total)}</span>
            </div>

            <div className="space-y-2 pt-2">
              <p className="text-xs uppercase tracking-[0.18em] text-muted">Billing details</p>
              <input
                className="w-full rounded-lg border border-border bg-contrast px-3 py-2 text-sm"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <input
                className="w-full rounded-lg border border-border bg-contrast px-3 py-2 text-sm"
                placeholder="Cardholder name"
                value={cardholder}
                onChange={(e) => setCardholder(e.target.value)}
                required
              />
              <input
                className="w-full rounded-lg border border-border bg-contrast px-3 py-2 text-sm"
                placeholder="Billing country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                required
              />
              <input
                className="w-full rounded-lg border border-border bg-contrast px-3 py-2 text-sm"
                placeholder="Address line 1 (optional)"
                value={address1}
                onChange={(e) => setAddress1(e.target.value)}
              />
              <input
                className="w-full rounded-lg border border-border bg-contrast px-3 py-2 text-sm"
                placeholder="Address line 2 (optional)"
                value={address2}
                onChange={(e) => setAddress2(e.target.value)}
              />
              <input
                className="w-full rounded-lg border border-border bg-contrast px-3 py-2 text-sm"
                placeholder="City (optional)"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <input
                className="w-full rounded-lg border border-border bg-contrast px-3 py-2 text-sm"
                placeholder="Postal code (optional)"
                value={postal}
                onChange={(e) => setPostal(e.target.value)}
              />
            </div>

            {error && <p className="rounded-lg bg-contrast px-3 py-2 text-sm text-red-600">{error}</p>}
            {requestNumber && (
              <div className="space-y-2 rounded-lg border border-border bg-contrast p-3 text-sm">
                <p className="font-semibold">Request received</p>
                <p className="text-muted">Reference: {requestNumber}</p>
                <Link
                  className="text-ink underline underline-offset-4"
                  href={`/track-order?orderNumber=${requestNumber}&email=${encodeURIComponent(email)}`}
                >
                  Track request
                </Link>
              </div>
            )}

            <Button
              className="w-full rounded-full"
              size="lg"
              onClick={submitRequest}
              disabled={
                submitting ||
                !email.trim() ||
                !cardholder.trim() ||
                !country.trim() ||
                items.length === 0
              }
              loading={submitting}
            >
              Submit request
            </Button>
            {(!email.trim() || !cardholder.trim() || !country.trim()) && (
              <p className="text-xs text-muted">
                Email, cardholder name, and country are required to submit.
              </p>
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
              <span>Secure, hosted payment link will be emailed</span>
            </div>
          </div>
        ) : (
          <div className="space-y-4 rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">Subtotal</span>
              <span className="font-medium">{formatPrice(summary.subtotal)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">Shipping (est.)</span>
              <span className="font-medium">{formatPrice(summary.shippingEstimate)}</span>
            </div>
            <div className="flex items-center justify-between text-base font-semibold">
              <span>Total</span>
              <span>{formatPrice(summary.total)}</span>
            </div>
            <Link
              href="/checkout/address"
              onClick={() => trackEvent("checkout_start", { items: items.length, total: summary.total })}
            >
              <Button className="w-full rounded-full" size="lg">
                Checkout
              </Button>
            </Link>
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
        )}
      </div>
    </div>
  );
}
