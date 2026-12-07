import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { ShoppingBag, Search, Plus, Minus, Sparkles } from 'lucide-react';
import { apiClient, ApiEnvelope } from '../../../lib/api-client';
import { useCartStore } from '../../../stores/cart.store';
import { Button } from '../../../components/ui/Button';
import { LoadingPanel, ErrorPanel } from '../../../components/ui/FeedbackStates';

interface PublicMenuResponse {
  sessionToken: string;
  table: { tableNumber: string; capacity: number };
  restaurant: { name: string; slug: string; description?: string; currency: string };
  categories: Array<{
    id: string;
    name: string;
    menuItems: Array<{
      id: string;
      name: string;
      description?: string;
      price: string;
      prepTimeMinutes: number;
      isVegetarian: boolean;
      availability?: { isAvailable: boolean };
    }>;
  }>;
}

export const CustomerMenuPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const { items, addItem, updateQty, clearCart, setSessionToken } = useCartStore();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-qr', token],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<PublicMenuResponse>>(`/public/qr/${token}`);
      setSessionToken(res.data.data.sessionToken);
      return res.data.data;
    },
    enabled: Boolean(token),
  });

  const placeOrder = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post<ApiEnvelope<{ trackingToken: string }>>(
        '/public/orders',
        {
          sessionToken: data?.sessionToken,
          items: items.map((i) => ({ menuItemId: i.menuItemId, quantity: i.quantity })),
        },
        { headers: { 'Idempotency-Key': crypto.randomUUID() } }
      );
      return res.data.data;
    },
    onSuccess: (order) => {
      clearCart();
      navigate(`/track/${order.trackingToken}`);
    },
  });

  if (isLoading) return <LoadingPanel label="Opening your table menu..." />;
  if (error || !data) return <ErrorPanel message={error?.message ?? 'Unable to load menu'} onRetry={() => refetch()} />;

  const cartCount = items.reduce((acc, i) => acc + i.quantity, 0);
  const cartTotal = items.reduce((acc, i) => acc + i.price * i.quantity, 0);

  return (
    <div className="min-h-screen bg-cream-100 pb-28">
      <header className="sticky top-0 z-20 border-b border-cream-300 bg-espresso-900 text-cream-50 px-4 py-4 shadow-sm">
        <div className="mx-auto max-w-4xl flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-babyblue-400/20 px-2.5 py-0.5 text-xs font-medium text-babyblue-300">
              <Sparkles className="h-3 w-3" /> Table {data.table.tableNumber}
            </span>
            <h1 className="mt-1 text-xl font-bold tracking-tight">{data.restaurant.name}</h1>
          </div>
          <div className="relative rounded-xl bg-espresso-800 px-3 py-2 text-xs">
            <ShoppingBag className="inline h-4 w-4 text-babyblue-400 mr-1" />
            <span key={cartCount} className="sd-badge-pop inline-block font-bold text-babyblue-300">
              {cartCount}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-5 space-y-6">
        <div className="relative">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-espresso-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dishes..."
            className="w-full rounded-xl border border-cream-300 bg-cream-50 py-2.5 pl-10 pr-4 text-sm text-espresso-900 placeholder:text-espresso-500 focus:border-babyblue-600 focus:outline-none focus:ring-2 focus:ring-babyblue-300/60"
          />
        </div>

        {data.categories.map((category) => {
          const filtered = category.menuItems.filter((item) =>
            item.name.toLowerCase().includes(search.toLowerCase())
          );
          if (filtered.length === 0) return null;

          return (
            <section key={category.id} className="space-y-3">
              <h2 className="text-lg font-bold text-espresso-900 border-b border-cream-300 pb-1.5">
                {category.name}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {filtered.map((dish) => {
                  const isAvailable = dish.availability?.isAvailable ?? true;
                  const cartEntry = items.find((i) => i.menuItemId === dish.id);
                  return (
                    <article
                      key={dish.id}
                      className={`rounded-2xl border p-4 transition-all duration-normal ${
                        isAvailable
                          ? 'border-cream-300 bg-cream-50 hover:border-babyblue-400 hover:shadow-md'
                          : 'border-cream-300/60 bg-cream-200/70 opacity-65'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-espresso-900">{dish.name}</h3>
                          {dish.description && (
                            <p className="mt-1 text-xs text-espresso-500 line-clamp-2">{dish.description}</p>
                          )}
                          <p className="mt-2 text-sm font-bold text-espresso-900">
                            ₹{Number(dish.price).toFixed(2)}
                            <span className="ml-2 text-xs font-normal text-espresso-500">
                              • {dish.prepTimeMinutes}m
                            </span>
                          </p>
                        </div>

                        {!isAvailable ? (
                          <span className="rounded-lg bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-800">
                            Unavailable
                          </span>
                        ) : cartEntry ? (
                          <div className="flex items-center gap-2 rounded-xl bg-babyblue-100 px-2 py-1">
                            <button
                              aria-label="Decrease quantity"
                              onClick={() => updateQty(dish.id, -1)}
                              className="sd-pressable rounded-lg p-1 text-espresso-900 hover:bg-babyblue-300/60"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="text-sm font-bold text-espresso-900">{cartEntry.quantity}</span>
                            <button
                              aria-label="Increase quantity"
                              onClick={() => updateQty(dish.id, 1)}
                              className="sd-pressable rounded-lg p-1 text-espresso-900 hover:bg-babyblue-300/60"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              addItem({ menuItemId: dish.id, name: dish.name, price: Number(dish.price) })
                            }
                          >
                            Add
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>

      {cartCount > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-30 mx-auto max-w-4xl">
          <div className="sd-modal-enter flex items-center justify-between rounded-2xl bg-espresso-900 px-5 py-3.5 text-cream-50 shadow-xl">
            <div>
              <p className="text-xs text-babyblue-300">{cartCount} items selected</p>
              <p className="text-base font-bold">₹{cartTotal.toFixed(2)} + taxes</p>
            </div>
            <Button
              variant="secondary"
              disabled={placeOrder.isPending}
              onClick={() => placeOrder.mutate()}
            >
              {placeOrder.isPending ? 'Placing Order...' : 'Place Order'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
