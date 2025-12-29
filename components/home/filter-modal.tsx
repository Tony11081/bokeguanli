"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useState } from "react";
import type { Category } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";

type FilterState = {
  category: string | null;
  minPrice: string;
  maxPrice: string;
  availability: boolean;
};

type FilterModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  initial: FilterState;
  onApply: (value: FilterState) => void;
  onClear: () => void;
};

export function FilterModal({
  open,
  onOpenChange,
  categories,
  initial,
  onApply,
  onClear,
}: FilterModalProps) {
  const [draft, setDraft] = useState<FilterState>(initial);

  const handleOpenChange = (next: boolean) => {
    if (next) {
      setDraft(initial);
    }
    onOpenChange(next);
  };

  const handleApply = () => {
    onApply(draft);
    onOpenChange(false);
  };

  const handleClear = () => {
    setDraft({ category: null, minPrice: "", maxPrice: "", availability: false });
    onClear();
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-x-4 top-[10%] z-50 mx-auto max-h-[80vh] max-w-xl rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-soft)] focus:outline-none">
          <div className="flex items-center justify-between">
            <Dialog.Title className="font-display text-xl">Filters</Dialog.Title>
            <Dialog.Close className="rounded-full p-2 text-muted transition hover:bg-contrast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
              <X size={16} />
            </Dialog.Close>
          </div>

          <div className="mt-6 space-y-6">
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.18em] text-muted">Category</p>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                <button
                  type="button"
                  className={cn(
                    "rounded-full border px-3 py-2 text-sm transition",
                    draft.category === null
                      ? "border-ink bg-contrast text-ink"
                      : "border-border text-muted hover:text-ink",
                  )}
                  onClick={() => setDraft((prev) => ({ ...prev, category: null }))}
                >
                  All
                </button>
                {categories.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    className={cn(
                      "rounded-full border px-3 py-2 text-sm transition",
                      draft.category === category.slug
                        ? "border-ink bg-contrast text-ink"
                        : "border-border text-muted hover:text-ink",
                    )}
                    onClick={() => setDraft((prev) => ({ ...prev, category: category.slug }))}
                  >
                    {category.nameEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Min price"
                placeholder="$0"
                inputMode="numeric"
                value={draft.minPrice}
                onChange={(e) => setDraft((prev) => ({ ...prev, minPrice: e.target.value }))}
              />
              <Input
                label="Max price"
                placeholder="$2500"
                inputMode="numeric"
                value={draft.maxPrice}
                onChange={(e) => setDraft((prev) => ({ ...prev, maxPrice: e.target.value }))}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3">
              <div>
                <p className="text-sm font-medium">Ready to ship</p>
                <p className="text-xs text-muted">Only show items in stock</p>
              </div>
              <button
                type="button"
                className={cn(
                  "h-5 w-10 rounded-full border border-border bg-contrast transition",
                  draft.availability ? "border-ink bg-ink" : "",
                )}
                role="switch"
                aria-checked={draft.availability}
                onClick={() =>
                  setDraft((prev) => ({ ...prev, availability: !prev.availability }))
                }
              >
                <span
                  className={cn(
                    "block h-4 w-4 translate-x-0.5 rounded-full bg-surface transition",
                    draft.availability && "translate-x-5",
                  )}
                />
              </button>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            <Button variant="ghost" size="sm" onClick={handleClear}>
              Clear
            </Button>
            <div className="flex gap-2">
              <Dialog.Close asChild>
                <Button variant="subtle" size="sm">
                  Close
                </Button>
              </Dialog.Close>
              <Button variant="primary" size="sm" onClick={handleApply}>
                Apply filters
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
