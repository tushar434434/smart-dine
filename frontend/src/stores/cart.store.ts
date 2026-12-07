import { create } from 'zustand';

export interface CartItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  specialRequest?: string;
}

interface CartState {
  sessionToken: string | null;
  items: CartItem[];
  setSessionToken: (token: string) => void;
  addItem: (item: Omit<CartItem, 'quantity'>) => void;
  updateQty: (menuItemId: string, delta: number) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>((set) => ({
  sessionToken: null,
  items: [],
  setSessionToken: (sessionToken) => set({ sessionToken }),
  addItem: (incoming) =>
    set((state) => {
      const existing = state.items.find((i) => i.menuItemId === incoming.menuItemId);
      if (existing) {
        return {
          items: state.items.map((i) =>
            i.menuItemId === incoming.menuItemId ? { ...i, quantity: i.quantity + 1 } : i
          ),
        };
      }
      return { items: [...state.items, { ...incoming, quantity: 1 }] };
    }),
  updateQty: (menuItemId, delta) =>
    set((state) => ({
      items: state.items
        .map((i) => (i.menuItemId === menuItemId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    })),
  clearCart: () => set({ items: [] }),
}));
