import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, QrCode, ExternalLink, RefreshCw } from 'lucide-react';
import { apiClient, ApiEnvelope } from '../../../lib/api-client';
import { Button } from '../../../components/ui/Button';
import { LoadingPanel, EmptyPanel, ErrorPanel } from '../../../components/ui/FeedbackStates';

interface RestaurantTable {
  id: string;
  tableNumber: string;
  capacity: number;
  qrToken: string;
  status: string;
}

interface GeneratedQr {
  tableId: string;
  publicUrl: string;
  qrDataUrl: string;
}

export const TablesQrPage: React.FC = () => {
  const qc = useQueryClient();
  const [tableNumber, setTableNumber] = useState('');
  const [capacity, setCapacity] = useState('4');
  const [qrPreview, setQrPreview] = useState<GeneratedQr | null>(null);

  const { data: tables = [], isLoading, error, refetch } = useQuery({
    queryKey: ['tables'],
    queryFn: async () => (await apiClient.get<ApiEnvelope<RestaurantTable[]>>('/tables')).data.data,
  });

  const createTable = useMutation({
    mutationFn: () => apiClient.post('/tables', { tableNumber, capacity: Number(capacity) }),
    onSuccess: () => {
      setTableNumber('');
      qc.invalidateQueries({ queryKey: ['tables'] });
    },
  });

  const generateQr = useMutation({
    mutationFn: async (tableId: string) =>
      (await apiClient.post<ApiEnvelope<GeneratedQr>>(`/tables/${tableId}/qr`)).data.data,
    onSuccess: (data) => {
      setQrPreview(data);
      qc.invalidateQueries({ queryKey: ['tables'] });
    },
  });

  if (isLoading) return <LoadingPanel label="Loading restaurant tables..." />;
  if (error) return <ErrorPanel message={error.message} onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-espresso-900">Tables & QR Management</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (tableNumber.trim()) createTable.mutate();
        }}
        className="rounded-2xl border border-cream-300 bg-cream-50 p-5 flex flex-wrap items-end gap-3"
      >
        <div>
          <label className="block text-xs font-semibold text-espresso-700 mb-1">Table Number</label>
          <input
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
            placeholder="e.g., T-01"
            required
            className="rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-sm text-espresso-900"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-espresso-700 mb-1">Seats</label>
          <input
            type="number"
            min="1"
            max="30"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            className="w-24 rounded-xl border border-cream-300 bg-cream-100 px-3 py-2 text-sm text-espresso-900"
          />
        </div>
        <Button type="submit" variant="secondary" disabled={createTable.isPending}>
          <Plus className="h-4 w-4" /> Add Table
        </Button>
      </form>

      {qrPreview && (
        <div className="sd-modal-enter rounded-2xl border-2 border-babyblue-600 bg-cream-50 p-6 flex flex-col sm:flex-row items-center gap-6">
          <img src={qrPreview.qrDataUrl} alt="Table QR Code" className="h-44 w-44 rounded-xl border border-cream-300" />
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-espresso-900">QR Code Ready!</h2>
            <p className="text-xs text-espresso-500 break-all">{qrPreview.publicUrl}</p>
            <div className="flex flex-wrap gap-2 pt-2">
              <a
                href={qrPreview.publicUrl}
                target="_blank"
                rel="noreferrer"
                className="sd-pressable inline-flex items-center gap-1.5 rounded-xl bg-espresso-900 px-4 py-2 text-xs font-semibold text-cream-50"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open Customer Menu
              </a>
              <a
                href={qrPreview.qrDataUrl}
                download={`table-qr-${qrPreview.tableId}.png`}
                className="sd-pressable inline-flex items-center gap-1.5 rounded-xl bg-babyblue-400 px-4 py-2 text-xs font-semibold text-espresso-900"
              >
                Download PNG
              </a>
            </div>
          </div>
        </div>
      )}

      {tables.length === 0 ? (
        <EmptyPanel title="No tables configured" subtitle="Add your first table above to generate its QR ordering link." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((t) => (
            <div key={t.id} className="rounded-2xl border border-cream-300 bg-cream-50 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-espresso-900">Table {t.tableNumber}</h3>
                  <span className="rounded-full bg-babyblue-100 px-2.5 py-0.5 text-xs font-semibold text-espresso-900">
                    {t.capacity} seats
                  </span>
                </div>
                <p className="mt-1 text-xs text-espresso-500">Status: {t.status}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-cream-300 flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => generateQr.mutate(t.id)} disabled={generateQr.isPending}>
                  <QrCode className="h-4 w-4" /> Generate / Rotate QR
                </Button>
                <Button size="sm" variant="outline" onClick={() => generateQr.mutate(t.id)}>
                  <RefreshCw className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
