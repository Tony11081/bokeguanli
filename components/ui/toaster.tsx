"use client";

import * as Toast from "@radix-ui/react-toast";
import { X } from "lucide-react";
import { useToastStore } from "@/lib/state/toast-store";
import { cn } from "@/lib/utils/cn";

const variantStyles = {
  info: "border-border bg-surface text-ink",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  error: "border-red-200 bg-red-50 text-red-900",
};

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <Toast.Provider swipeDirection="right">
      {toasts.map((toast) => (
        <Toast.Root
          key={toast.id}
          open
          duration={toast.duration ?? 4000}
          onOpenChange={(open) => {
            if (!open) dismiss(toast.id);
          }}
          className={cn(
            "grid grid-cols-[1fr_auto] items-start gap-4 rounded-2xl border px-4 py-3 shadow-[var(--shadow-soft)]",
            variantStyles[toast.variant ?? "info"],
          )}
        >
          <div className="space-y-1">
            <Toast.Title className="text-sm font-semibold">{toast.title}</Toast.Title>
            {toast.description && (
              <Toast.Description className="text-xs text-muted">
                {toast.description}
              </Toast.Description>
            )}
          </div>
          <Toast.Action asChild altText="Dismiss">
            <button
              type="button"
              className="rounded-full p-1 text-muted transition hover:text-ink"
              onClick={() => dismiss(toast.id)}
            >
              <X size={14} />
            </button>
          </Toast.Action>
        </Toast.Root>
      ))}
      <Toast.Viewport className="fixed bottom-4 right-4 z-[9999] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3 md:bottom-6 md:right-6 md:w-[360px]" />
    </Toast.Provider>
  );
}
