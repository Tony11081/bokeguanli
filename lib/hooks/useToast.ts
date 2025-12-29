"use client";

import { useToastStore } from "@/lib/state/toast-store";

export function useToast() {
  const push = useToastStore((s) => s.push);
  return {
    toast: push,
  };
}
