import React, { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiEnvelope } from '../../../lib/api-client';
import { createCustomerOrderSocket } from '../../../lib/socket';
import { StatusStepper } from '../../../components/ui/StatusStepper';
import { LoadingPanel, ErrorPanel } from '../../../components/ui/FeedbackStates';

interface TrackedOrder {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalAmount: string;
  restaurant: { name: string };
  tableSession: { table: { tableNumber: string } };
  items: Array<{ id: string; dishNameSnapshot: string; quantity: number; lineTotal: string }>;
}

export const OrderTrackingPage: React.FC = () => {
  const { trackingToken } = useParams<{ trackingToken: string }>();
  const qc = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['tracked-order', trackingToken],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<TrackedOrder>>(`/public/orders/${trackingToken}`);
      return res.data.data;
    },
    enabled: Boolean(trackingToken),
  });

  useEffect(() => {
    if (!trackingToken) return;
    const socket = createCustomerOrderSocket(trackingToken);
    socket.on('order:status', () => qc.invalidateQueries({ queryKey: ['tracked-order', trackingToken] }));
    socket.on('payment:confirmed', () => qc.invalidateQueries({ queryKey: ['tracked-order', trackingToken] }));
    return () => {
      socket.disconnect();
    };
  }, [trackingToken, qc]);

  if (isLoading) return <LoadingPanel label="Fetching live order status..." />;
  if (error || !data) return <ErrorPanel message={error?.message ?? 'Order not found'} onRetry={() => refetch()} />;

  return (
    <div className="min-h-screen bg-cream-100 p-4 sm:p-8">
      <div className="mx-auto max-w-2xl space-y-6 rounded-3xl border border-cream-300 bg-cream-50 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cream-300 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-babyblue-700">
              {data.restaurant.name} • Table {data.tableSession.table.tableNumber}
            </p>
            <h1 className="text-2xl font-bold text-espresso-900">Order {data.orderNumber}</h1>
          </div>
          <span className="rounded-full bg-babyblue-100 px-3 py-1 text-xs font-bold text-espresso-900">
            Payment: {data.paymentStatus}
          </span>
        </div>

        <StatusStepper currentStatus={data.status} />

        <div className="space-y-2 rounded-2xl bg-cream-100 p-4">
          <h2 className="text-sm font-bold text-espresso-900">Order Summary</h2>
          {data.items.map((item) => (
            <div key={item.id} className="flex justify-between text-sm text-espresso-700">
              <span>
                {item.quantity} × {item.dishNameSnapshot}
              </span>
              <span className="font-semibold">₹{Number(item.lineTotal).toFixed(2)}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-cream-300 pt-2 text-base font-bold text-espresso-900">
            <span>Total</span>
            <span>₹{Number(data.totalAmount).toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
