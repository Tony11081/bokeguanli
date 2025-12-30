"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useBagStore } from "@/lib/state/bag-store";
import { useCheckoutStore } from "@/lib/state/checkout-store";
import { useToast } from "@/lib/hooks/useToast";

type PaymentStepProps = {
  paymentMode?: "invoice" | "stripe";
};

export function PaymentStep({ paymentMode = "invoice" }: PaymentStepProps) {
  const isInvoiceMode = paymentMode !== "stripe";
  const router = useRouter();
  const items = useBagStore((s) => s.items);
  const address = useCheckoutStore((s) => s.address);
  const shipping = useCheckoutStore((s) => s.shipping);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleCheckout = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/checkout/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, address, shipping }),
      });
      const data = (await res.json().catch(() => null)) as
        | { url?: string; orderNumber?: string; error?: string; message?: string; requestId?: string }
        | null;
      if (!res.ok) {
        const message = data?.message ?? data?.error ?? "Unable to create checkout session";
        const requestId = data?.requestId ? ` (ref: ${data.requestId})` : "";
        throw new Error(`${message}${requestId}`);
      }

      if (data?.url) {
        window.location.href = data.url;
      } else if (data?.orderNumber) {
        router.push(`/order/success?orderNumber=${data.orderNumber}`);
      } else {
        router.push("/order/success");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Checkout is not available right now.";
      toast({
        title: "Checkout unavailable",
        description: message,
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {isInvoiceMode ? (
        <div className="rounded-xl border border-border bg-contrast px-4 py-3 text-sm text-muted">
          Payment is handled via a secure hosted link (Stripe/PayPal). Please submit your request from the Bag page.
          <div className="mt-3">
            <Button variant="ghost" size="sm" onClick={() => router.push("/bag")}>
              Back to bag
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-contrast px-4 py-3 text-sm text-muted">
            Stripe Checkout will open in a secure window. We&apos;ll email your receipt after payment.
          </div>
          <Button
            size="lg"
            className="w-full rounded-full"
            onClick={handleCheckout}
            loading={loading}
            disabled={!address || !shipping || items.length === 0}
          >
            Proceed to payment
          </Button>
          {(!address || !shipping || items.length === 0) && (
            <p className="text-xs text-muted">
              Add items, enter address, and choose shipping before continuing.
            </p>
          )}
        </>
      )}
    </div>
  );
}
