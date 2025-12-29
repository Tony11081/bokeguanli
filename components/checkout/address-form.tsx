"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useCheckoutStore, type Address } from "@/lib/state/checkout-store";

export function AddressForm() {
  const router = useRouter();
  const stored = useCheckoutStore((s) => s.address);
  const setAddress = useCheckoutStore((s) => s.setAddress);
  const [form, setForm] = useState<Address>(
    stored ?? {
      fullName: "",
      email: "",
      phone: "",
      country: "United States",
      address1: "",
      address2: "",
      city: "",
      state: "",
      postalCode: "",
    },
  );

  const handleChange = (key: keyof Address) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [key]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAddress(form);
    router.push("/checkout/shipping");
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <Input label="Full name" required value={form.fullName} onChange={handleChange("fullName")} />
      <Input label="Email" type="email" required value={form.email} onChange={handleChange("email")} />
      <Input label="Phone" required value={form.phone} onChange={handleChange("phone")} placeholder="+1 555 123 4567" />
      <Input label="Country" required value={form.country} onChange={handleChange("country")} />
      <Input label="Address line 1" required value={form.address1} onChange={handleChange("address1")} />
      <Input label="Address line 2" value={form.address2} onChange={handleChange("address2")} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="City" required value={form.city} onChange={handleChange("city")} />
        <Input label="State/Province" required value={form.state} onChange={handleChange("state")} />
        <Input label="ZIP/Postal code" required value={form.postalCode} onChange={handleChange("postalCode")} />
      </div>
      <Button type="submit" size="lg" className="rounded-full">
        Continue to shipping
      </Button>
    </form>
  );
}
