import React from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export const LoadingPanel: React.FC<{ label?: string }> = ({ label = 'Loading SmartDine...' }) => (
  <div className="flex flex-col items-center justify-center py-16 text-espresso-500">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-cream-300 border-t-babyblue-600 mb-3" />
    <p className="text-sm font-medium">{label}</p>
  </div>
);

export const EmptyPanel: React.FC<{ title: string; subtitle: string }> = ({ title, subtitle }) => (
  <div className="rounded-2xl border border-dashed border-cream-300 bg-cream-50 p-10 text-center">
    <Inbox className="mx-auto mb-3 h-9 w-9 text-espresso-300" />
    <h3 className="text-base font-semibold text-espresso-900">{title}</h3>
    <p className="mt-1 text-sm text-espresso-500">{subtitle}</p>
  </div>
);

export const ErrorPanel: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="rounded-2xl border border-red-200 bg-red-50/70 p-6 text-center">
    <AlertCircle className="mx-auto mb-2 h-8 w-8 text-red-700" />
    <p className="text-sm font-semibold text-red-900">{message}</p>
    {onRetry && (
      <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
        <RefreshCw className="h-3.5 w-3.5" /> Try Again
      </Button>
    )}
  </div>
);
