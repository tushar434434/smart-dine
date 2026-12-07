import React, { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, XCircle, ChefHat } from 'lucide-react';
import { apiClient, ApiEnvelope } from '../../../lib/api-client';
import { createStaffSocket } from '../../../lib/socket';
import { useAuthStore } from '../../../stores/auth.store';
import { Button } from '../../../components/ui/Button';
import { LoadingPanel, EmptyPanel, ErrorPanel } from '../../../components/ui/FeedbackStates';

interface DashboardOrder {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalAmount: string;
  tableSession: { table: { tableNumber: string } };
  items: Array<{ id: string; dishNameSnapshot: string; quantity: number }>;
}

export const OrdersQueuePage: React.FC = () => {
  const qc = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['restaurant-orders'],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<DashboardOrder[]>>('/orders');
      return res.data.data;
    },
  });

  useEffect(() => {
    if (!accessToken) return;
    const socket = createStaffSocket(accessToken);
    socket.on('order:new', () => qc.invalidateQueries({ queryKey: ['restaurant-orders'] }));
    socket.on('payment:confirmed', () => qc.invalidateQueries({ queryKey: ['restaurant-orders'] }));
    return () => {
      socket.disconnect();
    };
  }, [accessToken, qc]);

  const approveOrder = useMutation({
    mutationFn: (id: string) => apiClient.post(`/orders/${id}/approve`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['restaurant-orders'] }),
  });

  const advanceStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiClient.patch(`/orders/${id}/status`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['restaurant-orders'] }),
  });

  if (isLoading) return <LoadingPanel label="Loading live kitchen queue..." />;
  if (error) return <ErrorPanel message={error.message} onRetry={() => refetch()} />;
  if (!data || data.length === 0) {
    return <EmptyPanel title="No active orders" subtitle="New QR table orders will appear here in real time." />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-espresso-900">Live Orders Queue</h1>
        <span className="rounded-full bg-babyblue-100 px-3 py-1 text-xs font-semibold text-espresso-900">
          {data.length} orders
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {data.map((order) => {
          const isPending = order.status === 'PENDING_APPROVAL';
          return (
            <div
              key={order.id}
              className={`rounded-2xl border bg-cream-50 p-5 shadow-sm transition-all ${
                isPending ? 'border-babyblue-600 sd-attention-pulse' : 'border-cream-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase text-babyblue-700">
                    Table {order.tableSession.table.tableNumber}
                  </span>
                  <h2 className="text-lg font-bold text-espresso-900">{order.orderNumber}</h2>
                </div>
                <span className="rounded-lg bg-espresso-900 px-2.5 py-1 text-xs font-semibold text-cream-50">
                  {order.status}
                </span>
              </div>

              <ul className="mt-3 space-y-1 text-sm text-espresso-700">
                {order.items.map((item) => (
                  <li key={item.id}>
                    {item.quantity} × {item.dishNameSnapshot}
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-cream-300 pt-3">
                <span className="font-bold text-espresso-900">₹{Number(order.totalAmount).toFixed(2)}</span>
                <div className="flex gap-2">
                  {isPending && (
                    <Button size="sm" variant="secondary" onClick={() => approveOrder.mutate(order.id)}>
                      <CheckCircle2 className="h-4 w-4" /> Approve
                    </Button>
                  )}
                  {order.status === 'ACCEPTED' && (
                    <Button
                      size="sm"
                      onClick={() => advanceStatus.mutate({ id: order.id, status: 'PREPARING' })}
                    >
                      <ChefHat className="h-4 w-4" /> Start Preparing
                    </Button>
                  )}
                  {order.status === 'PREPARING' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => advanceStatus.mutate({ id: order.id, status: 'READY' })}
                    >
                      Mark Ready
                    </Button>
                  )}
                  {order.status === 'READY' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => advanceStatus.mutate({ id: order.id, status: 'SERVED' })}
                    >
                      Mark Served
                    </Button>
                  )}
                  {isPending && (
                    <Button size="sm" variant="danger" onClick={() => apiClient.post(`/orders/${order.id}/reject`, { reason: 'Kitchen busy' })}>
                      <XCircle className="h-4 w-4" /> Reject
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
