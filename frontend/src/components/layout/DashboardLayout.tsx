import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, UtensilsCrossed, QrCode, MessageSquare, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '../../stores/auth.store';

export const DashboardLayout: React.FC = () => {
  const { pathname } = useLocation();
  const user = useAuthStore((s) => s.user);

  const nav = [
    { to: '/dashboard/orders', label: 'Live Orders', icon: LayoutDashboard },
    { to: '/dashboard/menu', label: 'Menu Manager', icon: UtensilsCrossed },
    { to: '/dashboard/tables', label: 'Tables & QR', icon: QrCode },
    { to: '/dashboard/reviews', label: 'Reviews', icon: MessageSquare },
  ];

  return (
    <div className="min-h-screen bg-cream-100 flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-espresso-900 text-cream-50 p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 pb-6 border-b border-espresso-700">
            <div className="h-9 w-9 rounded-xl bg-babyblue-400 text-espresso-900 flex items-center justify-center font-black">
              SD
            </div>
            <div>
              <p className="font-bold tracking-tight">SmartDine</p>
              <p className="text-xs text-babyblue-300">Hospitality OS</p>
            </div>
          </div>

          <nav className="mt-5 space-y-1.5">
            {nav.map(({ to, label, icon: Icon }) => {
              const active = pathname.startsWith(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-fast ${
                    active
                      ? 'bg-babyblue-400 text-espresso-900 font-semibold'
                      : 'text-cream-200 hover:bg-espresso-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
            {user?.globalRole === 'PLATFORM_SUPER_ADMIN' && (
              <Link
                to="/platform"
                className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-babyblue-300 hover:bg-espresso-800"
              >
                <ShieldCheck className="h-4 w-4" />
                Platform Admin
              </Link>
            )}
          </nav>
        </div>

        <p className="mt-8 text-xs text-espresso-300">{user?.email ?? 'Authenticated Session'}</p>
      </aside>

      <main className="flex-1 p-6 md:p-8 max-w-6xl w-full">
        <Outlet />
      </main>
    </div>
  );
};
