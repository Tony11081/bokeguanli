"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/lib/hooks/useToast";

type Order = {
  id: string;
  orderNumber: string;
  email: string;
  status: string;
  total: string;
  currency: string;
  createdAt: string;
  items: Array<{ id: string }>;
};

export function OrdersClient() {
  const toast = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (status) params.set("status", status);
      const res = await fetch(`/api/admin/orders?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Unable to load orders");
      }
      setOrders(json.data?.orders ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load orders");
    } finally {
      setLoading(false);
    }
  }, [query, status, toast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const downloadExport = async () => {
    try {
      const res = await fetch("/api/admin/orders/export");
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error?.message ?? "Export failed");
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "orders.csv";
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          label="Search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by order number or email"
        />
        <label className="flex flex-col gap-2 text-sm text-ink">
          <span className="font-medium text-ink">Status</span>
          <select
            className="rounded-md border border-border bg-surface px-4 py-3 text-sm text-ink"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">All</option>
            <option value="PENDING">Pending</option>
            <option value="AWAITING_PAYMENT_LINK">Awaiting link</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="PROCESSING">Processing</option>
            <option value="SHIPPED">Shipped</option>
            <option value="DELIVERED">Delivered</option>
            <option value="CANCELED">Canceled</option>
          </select>
        </label>
        <Button variant="ghost" onClick={loadOrders}>
          Refresh
        </Button>
        <Button variant="ghost" onClick={downloadExport}>
          Export CSV
        </Button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface p-4">
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading orders...</p>
        ) : orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">No orders found.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border/60 text-xs uppercase tracking-[0.2em] text-muted-foreground">
              <tr>
                <th className="py-2 pr-2">Order</th>
                <th className="py-2 pr-2">Email</th>
                <th className="py-2 pr-2">Status</th>
                <th className="py-2 pr-2">Total</th>
                <th className="py-2 pr-2">Items</th>
                <th className="py-2 pr-2">Date</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-border/40">
                  <td className="py-3 pr-2">
                    <Link href={`/admin/orders/${order.id}`} className="underline underline-offset-4">
                      {order.orderNumber}
                    </Link>
                  </td>
                  <td className="py-3 pr-2">{order.email}</td>
                  <td className="py-3 pr-2">{order.status}</td>
                  <td className="py-3 pr-2">
                    {order.currency} {order.total}
                  </td>
                  <td className="py-3 pr-2">{order.items?.length ?? 0}</td>
                  <td className="py-3 pr-2">{new Date(order.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
