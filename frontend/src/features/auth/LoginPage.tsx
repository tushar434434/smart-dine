import React from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiEnvelope } from '../../lib/api-client';
import { AuthUser, useAuthStore } from '../../stores/auth.store';
import { Button } from '../../components/ui/Button';

interface LoginForm {
  email: string;
  password: string;
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const { register, handleSubmit, formState: { isSubmitting }, setError } = useForm<LoginForm>();

  const onSubmit = async (values: LoginForm) => {
    try {
      const res = await apiClient.post<ApiEnvelope<{ user: AuthUser; accessToken: string }>>('/auth/login', values);
      setSession(res.data.data.user, res.data.data.accessToken);
      if (res.data.data.user.globalRole === 'PLATFORM_SUPER_ADMIN') {
        navigate('/platform');
      } else {
        navigate('/dashboard/orders');
      }
    } catch (err) {
      setError('root', { message: err instanceof Error ? err.message : 'Login failed' });
    }
  };

  return (
    <div className="min-h-screen bg-cream-100 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="sd-modal-enter w-full max-w-md space-y-5 rounded-3xl border border-cream-300 bg-cream-50 p-8 shadow-lg"
      >
        <div>
          <span className="rounded-full bg-babyblue-100 px-3 py-1 text-xs font-bold text-espresso-900">
            SmartDine SaaS
          </span>
          <h1 className="mt-3 text-2xl font-bold text-espresso-900">Sign in to your restaurant</h1>
          <p className="text-sm text-espresso-500">Manage tables, QR menus, and live orders.</p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-espresso-700 mb-1">Email</label>
            <input
              type="email"
              required
              {...register('email')}
              className="w-full rounded-xl border border-cream-300 bg-cream-100 px-3.5 py-2.5 text-sm text-espresso-900 focus:border-babyblue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-espresso-700 mb-1">Password</label>
            <input
              type="password"
              required
              {...register('password')}
              className="w-full rounded-xl border border-cream-300 bg-cream-100 px-3.5 py-2.5 text-sm text-espresso-900 focus:border-babyblue-600 focus:outline-none"
            />
          </div>
        </div>

        <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Sign In'}
        </Button>
      </form>
    </div>
  );
};
