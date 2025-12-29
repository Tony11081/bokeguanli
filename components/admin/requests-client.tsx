"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/utils/format";

type RequestItem = {
  id: string;
  orderNumber: string;
  email: string;
  subtotal: string | number;
  currency: string;
  createdAt?: string;
  items: Array<{ id: string; titleSnapshot: string | null; qty: number; price: string | number; currency: string }>;
};

export function RequestsClient() {
  const [token, setToken] = useState("");
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<RequestItem | null>(null);
  const [link, setLink] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("uootd-admin-token");
    if (saved) setToken(saved);
  }, []);

  const fetchRequests = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/purchase/requests", {
        headers: token ? { "x-admin-token": token } : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to load requests");
      setRequests(data.requests);
      localStorage.setItem("uootd-admin-token", token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load requests");
    } finally {
      setLoading(false);
    }
  };

  const submitLink = async () => {
    if (!selected) return;
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/purchase/link", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { "x-admin-token": token } : {}),
        },
        body: JSON.stringify({
          orderNumber: selected.orderNumber,
          paypalInvoiceUrl: link,
          paymentLinkUrl: link,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to send link");
      setMessage("Payment link sent");
      setLink("");
      await fetchRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send link");
    }
  };

  const selectedItems = useMemo(() => selected?.items ?? [], [selected]);

  return (
    <div className="grid gap-6 md:grid-cols-[260px,1fr]">
      <div className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)]">
        <p className="text-xs uppercase tracking-[0.18em] text-muted">Admin token</p>
        <Input
          placeholder="Paste admin token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="w-full"
        />
        <Button className="w-full rounded-full" onClick={fetchRequests} loading={loading}>
          Load requests
        </Button>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {message && <p className="text-sm text-green-700">{message}</p>}
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="text-sm font-semibold">Awaiting payment link</p>
            <span className="text-xs text-muted">{requests.length} pending</span>
          </div>
          <div className="divide-y divide-border">
            {requests.length === 0 && <p className="p-4 text-sm text-muted">No pending requests.</p>}
            {requests.map((req) => (
              <button
                key={req.id}
                className={`w-full text-left transition hover:bg-contrast ${selected?.id === req.id ? "bg-contrast" : ""}`}
                onClick={() => {
                  setSelected(req);
                  setLink("");
                  setMessage(null);
                  setError(null);
                }}
              >
                <div className="flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold">{req.orderNumber}</p>
                    <p className="text-xs text-muted">{req.email}</p>
                  </div>
                  <div className="text-sm font-medium">
                    {formatPrice(Number(req.subtotal), req.currency ?? "USD")}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {selected && (
          <div className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-muted">Request</p>
                <p className="text-lg font-semibold">{selected.orderNumber}</p>
                <p className="text-sm text-muted">{selected.email}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold">
                  {formatPrice(Number(selected.subtotal), selected.currency ?? "USD")}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-contrast p-3 text-sm">
              <p className="text-xs uppercase tracking-[0.18em] text-muted">Items</p>
              <ul className="mt-2 space-y-1">
                {selectedItems.map((item) => (
                  <li key={item.id} className="flex items-center justify-between">
                    <span>
                      {item.qty} × {item.titleSnapshot}
                    </span>
                    <span className="text-muted">
                      {formatPrice(Number(item.price), item.currency ?? "USD")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.18em] text-muted">Payment link</p>
              <Input
                placeholder="https://..."
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
              <Button className="w-full rounded-full" onClick={submitLink} disabled={!link.trim()}>
                Send payment link
              </Button>
              <p className="text-xs text-muted">
                Accepts PayPal invoice URLs or hosted Stripe/checkout links. Customer receives an email.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
