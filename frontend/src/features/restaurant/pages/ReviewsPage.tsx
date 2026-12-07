import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { apiClient, ApiEnvelope } from '../../../lib/api-client';
import { LoadingPanel, EmptyPanel, ErrorPanel } from '../../../components/ui/FeedbackStates';

interface Review {
  id: string;
  rating: number;
  comment?: string;
  createdAt: string;
  order: { orderNumber: string };
}

export const ReviewsPage: React.FC = () => {
  const { data: reviews = [], isLoading, error, refetch } = useQuery({
    queryKey: ['reviews'],
    queryFn: async () => (await apiClient.get<ApiEnvelope<Review[]>>('/reviews')).data.data,
  });

  if (isLoading) return <LoadingPanel label="Loading customer reviews..." />;
  if (error) return <ErrorPanel message={error.message} onRetry={() => refetch()} />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-espresso-900">Customer Reviews</h1>
      {reviews.length === 0 ? (
        <EmptyPanel title="No reviews yet" subtitle="Verified reviews from completed orders will appear here." />
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-2xl border border-cream-300 bg-cream-50 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-babyblue-700">Order {r.order.orderNumber}</span>
                <span className="inline-flex items-center gap-1 font-bold text-espresso-900">
                  <Star className="h-4 w-4 fill-babyblue-400 text-babyblue-600" /> {r.rating}/5
                </span>
              </div>
              {r.comment && <p className="mt-2 text-sm text-espresso-700">{r.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
