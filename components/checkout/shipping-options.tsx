"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useCheckoutStore, type ShippingMethod } from "@/lib/state/checkout-store";

const methods: ShippingMethod[] = [
  { id: "standard", label: "Standard", eta: "3-5 business days", price: 15 },
  { id: "express", label: "Express", eta: "1-2 business days", price: 35 },
];

export function ShippingOptions() {
  const router = useRouter();
  const saved = useCheckoutStore((s) => s.shipping);
  const setShipping = useCheckoutStore((s) => s.setShipping);
  const address = useCheckoutStore((s) => s.address);
  const [selected, setSelected] = useState<ShippingMethod | null>(saved ?? methods[0]);

  useEffect(() => {
    if (!address) {
      router.push("/checkout/address");
    }
  }, [address, router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selected) {
      setShipping(selected);
      router.push("/checkout/payment");
    }
  };

  return (
    <form className="space-y-3" onSubmit={handleSubmit}>
      {methods.map((method) => {
        const active = selected?.id === method.id;
        return (
          <label
            key={method.id}
            className={`flex cursor-pointer items-center justify-between rounded-xl border bg-surface px-4 py-3 transition ${
              active ? "border-ink" : "border-border hover:border-ink/70"
            }`}
          >
            <div className="space-y-1">
              <p className="font-medium">{method.label}</p>
              <p className="text-xs text-muted">{method.eta}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">${method.price}</span>
              <input
                type="radio"
                name="shipping"
                className="h-4 w-4 accent-ink"
                checked={active}
                onChange={() => setSelected(method)}
              />
            </div>
          </label>
        );
      })}
      <Button type="submit" size="lg" className="rounded-full">
        Continue to payment
      </Button>
    </form>
  );
}
