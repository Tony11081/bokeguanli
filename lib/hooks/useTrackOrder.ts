"use client";

import { useMutation } from "@tanstack/react-query";
import type { OrderWithRelations } from "@/lib/data/orders";

type TrackOrderPayload = {
  orderNumber: string;
  email: string;
};

async function trackOrder(payload: TrackOrderPayload) {
  const res = await fetch("/api/order/track", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (res.status === 404) {
    return null;
  }

  if (!res.ok) {
    throw new Error("Unable to find order");
  }

  const json = (await res.json()) as { order?: OrderWithRelations };
  return json.order ?? null;
}

export function useTrackOrder() {
  return useMutation({
    mutationFn: trackOrder,
  });
}
