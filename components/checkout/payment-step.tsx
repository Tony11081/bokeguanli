"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useBagStore } from "@/lib/state/bag-store";
import { useCheckoutStore } from "@/lib/state/checkout-store";
import { isInvoiceModeClient } from "@/lib/utils/payment-mode";

export function PaymentStep() {
  const router = useRouter();
  const items = useBagStore((s) => s.items);
  const address = useCheckoutStore((s) => s.address);
  const shipping = useCheckoutStore((s) => s.shipping);
  const [loading, setLoading] = useState(false);

  const handleCheckout = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/checkout/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, address, shipping }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to create checkout session");

      if (data.url) {
        window.location.href = data.url;
      } else if (data.orderNumber) {
        router.push(`/order/success?orderNumber=${data.orderNumber}`);
      } else {
        router.push("/order/success");
      }
    } catch (err) {
      console.error(err);
      alert("Checkout is not available right now. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {isInvoiceModeClient ? (
        <div className="rounded-xl border border-border bg-contrast px-4 py-3 text-sm text-muted">
          Payment is handled via a secure hosted link (Stripe/PayPal). Please submit your request from the Bag page.
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-contrast px-4 py-3 text-sm text-muted">
            Stripe Checkout will open in a secure window. We’ll email your receipt after payment.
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
        </>
      )}
    </div>
  );
}
