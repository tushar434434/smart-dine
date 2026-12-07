import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/query-client';
import { LoginPage } from './features/auth/LoginPage';
import { CustomerMenuPage } from './features/customer/pages/CustomerMenuPage';
import { OrderTrackingPage } from './features/customer/pages/OrderTrackingPage';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { OrdersQueuePage } from './features/restaurant/pages/OrdersQueuePage';
import { MenuManagerPage } from './features/restaurant/pages/MenuManagerPage';
import { TablesQrPage } from './features/restaurant/pages/TablesQrPage';
import { ReviewsPage } from './features/restaurant/pages/ReviewsPage';
import { PlatformOverviewPage } from './features/platform/pages/PlatformOverviewPage';

export const App: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/r/:slug/t/:token" element={<CustomerMenuPage />} />
        <Route path="/track/:trackingToken" element={<OrderTrackingPage />} />

        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<Navigate to="orders" replace />} />
          <Route path="orders" element={<OrdersQueuePage />} />
          <Route path="menu" element={<MenuManagerPage />} />
          <Route path="tables" element={<TablesQrPage />} />
          <Route path="reviews" element={<ReviewsPage />} />
        </Route>

        <Route path="/platform" element={<DashboardLayout />}>
          <Route index element={<PlatformOverviewPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
