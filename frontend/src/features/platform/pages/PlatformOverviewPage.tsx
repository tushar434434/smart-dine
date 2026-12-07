import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient, ApiEnvelope } from '../../../lib/api-client';
import { LoadingPanel, ErrorPanel } from '../../../components/ui/FeedbackStates';

interface PlatformAnalytics {
  totalRestaurants: number;
  activeRestaurants: number;
  totalOrders: number;
}

export const PlatformOverviewPage: React.FC = () => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['platform-analytics'],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<PlatformAnalytics>>('/platform/analytics');
      return res.data.data;
    },
  });

  if (isLoading) return <LoadingPanel label="Loading platform metrics..." />;
  if (error || !data) return <ErrorPanel message={error?.message ?? 'Access denied'} onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-espresso-900">SmartDine Platform Overview</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Registered Restaurants', value: data.totalRestaurants },
          { label: 'Active Tenants', value: data.activeRestaurants },
          { label: 'Total Platform Orders', value: data.totalOrders },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-cream-300 bg-cream-50 p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-espresso-500">{stat.label}</p>
            <p className="mt-2 text-3xl font-bold text-espresso-900">{stat.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
