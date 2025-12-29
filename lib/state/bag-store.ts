import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type BagItem = {
  productId: string;
  slug?: string;
  title: string;
  price: number;
  currency: string;
  quantity: number;
  image?: string;
  badge?: string;
};

type BagState = {
  items: BagItem[];
  addItem: (item: BagItem) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clear: () => void;
  totals: () => { subtotal: number; count: number };
};

const fallbackStorage: Storage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
  clear: () => undefined,
  key: () => null,
  length: 0,
};

export const useBagStore = create<BagState>()(
  persist<BagState>(
    (set, get) => ({
      items: [],
      addItem: (item) =>
        set((state) => {
          const existing = state.items.find((entry) => entry.productId === item.productId);
          if (existing) {
            return {
              items: state.items.map((entry) =>
                entry.productId === item.productId
                  ? { ...entry, quantity: entry.quantity + item.quantity }
                  : entry,
              ),
            };
          }
          return { items: [...state.items, item] };
        }),
      updateQuantity: (productId, quantity) =>
        set((state) => ({
          items: state.items
            .map((entry) => (entry.productId === productId ? { ...entry, quantity } : entry))
            .filter((entry) => entry.quantity > 0),
        })),
      removeItem: (productId) =>
        set((state) => ({
          items: state.items.filter((entry) => entry.productId !== productId),
        })),
      clear: () => set({ items: [] }),
      totals: () => {
        const { items } = get();
        const subtotal = items.reduce((sum, entry) => sum + entry.price * entry.quantity, 0);
        const count = items.reduce((sum, entry) => sum + entry.quantity, 0);
        return { subtotal, count };
      },
    }),
    {
      name: "uootd-bag",
      storage: createJSONStorage(() =>
        typeof window === "undefined" ? fallbackStorage : localStorage,
      ),
      version: 1,
    },
  ),
);
