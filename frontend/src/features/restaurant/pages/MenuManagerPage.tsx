import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, UtensilsCrossed, ToggleLeft, ToggleRight } from 'lucide-react';
import { apiClient, ApiEnvelope } from '../../../lib/api-client';
import { Button } from '../../../components/ui/Button';
import { LoadingPanel, EmptyPanel, ErrorPanel } from '../../../components/ui/FeedbackStates';

interface Category {
  id: string;
  name: string;
  sortOrder: number;
}

interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: string;
  prepTimeMinutes: number;
  isVegetarian: boolean;
  category: Category;
  availability?: { isAvailable: boolean };
}

export const MenuManagerPage: React.FC = () => {
  const qc = useQueryClient();
  const [catName, setCatName] = useState('');
  const [dishName, setDishName] = useState('');
  const [dishPrice, setDishPrice] = useState('');
  const [dishDesc, setDishDesc] = useState('');
  const [selectedCatId, setSelectedCatId] = useState('');

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await apiClient.get<ApiEnvelope<Category[]>>('/categories')).data.data,
  });

  const { data: items = [], isLoading, error, refetch } = useQuery({
    queryKey: ['menu-items'],
    queryFn: async () => (await apiClient.get<ApiEnvelope<MenuItem[]>>('/menu-items')).data.data,
  });

  const createCategory = useMutation({
    mutationFn: (name: string) => apiClient.post('/categories', { name, sortOrder: categories.length }),
    onSuccess: () => {
      setCatName('');
      qc.invalidateQueries({ queryKey: ['categories'] });
    },
  });

  const createDish = useMutation({
    mutationFn: () =>
      apiClient.post('/menu-items', {
        categoryId: selectedCatId || categories[0]?.id,
        name: dishName,
        description: dishDesc || undefined,
        price: Number(dishPrice),
        taxRate: 5,
        prepTimeMinutes: 15,
        isVegetarian: true,
      }),
    onSuccess: () => {
      setDishName('');
      setDishPrice('');
      setDishDesc('');
      qc.invalidateQueries({ queryKey: ['menu-items'] });
    },
  });

  const toggleAvailability = useMutation({
    mutationFn: ({ id, isAvailable }: { id: string; isAvailable: boolean }) =>
      apiClient.patch(`/menu-items/${id}/availability`, { isAvailable }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['menu-items'] }),
  });

  if (isLoading) return <LoadingPanel label="Loading menu..." />;
  if (error) return <ErrorPanel message={error.message} onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-espresso-900">Menu Manager</h1>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Create Category */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (catName.trim()) createCategory.mutate(catName.trim());
          }}
          className="rounded-2xl border border-cream-300 bg-cream-50 p-5 space-y-3"
        >
          <h2 className="font-bold text-espresso-900">1. Add Category</h2>
          <div className="flex gap-2">
            <input
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="e.g., Coffee, Starters, Mains"
              required
              className="flex-1 rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-sm text-espresso-900"
            />
            <Button type="submit" variant="secondary" disabled={createCategory.isPending}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {categories.map((c) => (
              <span key={c.id} className="rounded-full bg-babyblue-100 px-3 py-1 text-xs font-semibold text-espresso-900">
                {c.name}
              </span>
            ))}
          </div>
        </form>

        {/* Create Menu Item */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (dishName && dishPrice && (selectedCatId || categories[0]?.id)) createDish.mutate();
          }}
          className="rounded-2xl border border-cream-300 bg-cream-50 p-5 space-y-3"
        >
          <h2 className="font-bold text-espresso-900">2. Add Dish</h2>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={selectedCatId || categories[0]?.id || ''}
              onChange={(e) => setSelectedCatId(e.target.value)}
              disabled={categories.length === 0}
              className="rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-sm text-espresso-900"
            >
              {categories.length === 0 && <option value="">Create a category first</option>}
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              min="1"
              value={dishPrice}
              onChange={(e) => setDishPrice(e.target.value)}
              placeholder="Price (₹)"
              required
              className="rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-sm text-espresso-900"
            />
          </div>
          <input
            value={dishName}
            onChange={(e) => setDishName(e.target.value)}
            placeholder="Dish name (e.g., Iced Mocha)"
            required
            className="w-full rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-sm text-espresso-900"
          />
          <input
            value={dishDesc}
            onChange={(e) => setDishDesc(e.target.value)}
            placeholder="Short description (optional)"
            className="w-full rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-sm text-espresso-900"
          />
          <Button type="submit" disabled={categories.length === 0 || createDish.isPending}>
            <UtensilsCrossed className="h-4 w-4" /> Add Dish
          </Button>
        </form>
      </div>

      {items.length === 0 ? (
        <EmptyPanel title="No dishes yet" subtitle="Create a category above, then add your first dish." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const available = item.availability?.isAvailable ?? true;
            return (
              <div key={item.id} className="rounded-2xl border border-cream-300 bg-cream-50 p-4 flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase text-babyblue-700">{item.category.name}</span>
                  <h3 className="font-bold text-espresso-900">{item.name}</h3>
                  {item.description && <p className="text-xs text-espresso-500 mt-1">{item.description}</p>}
                  <p className="mt-2 font-bold text-espresso-900">₹{Number(item.price).toFixed(2)}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-cream-300 flex items-center justify-between">
                  <span className={`text-xs font-semibold ${available ? 'text-emerald-700' : 'text-red-700'}`}>
                    {available ? 'Available' : 'Unavailable'}
                  </span>
                  <button
                    onClick={() => toggleAvailability.mutate({ id: item.id, isAvailable: !available })}
                    className="sd-pressable text-espresso-900 hover:text-babyblue-700"
                    title="Toggle availability"
                  >
                    {available ? <ToggleRight className="h-6 w-6 text-babyblue-600" /> : <ToggleLeft className="h-6 w-6 text-espresso-300" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
