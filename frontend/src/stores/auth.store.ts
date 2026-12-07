import { create } from 'zustand';

export interface MembershipSummary {
  restaurantId: string;
  restaurantName: string;
  restaurantSlug: string;
  role: 'RESTAURANT_OWNER' | 'RESTAURANT_STAFF';
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  globalRole: 'PLATFORM_SUPER_ADMIN' | 'USER';
  memberships: MembershipSummary[];
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  activeRestaurantId: string | null;
  setSession: (user: AuthUser, accessToken: string) => void;
  setAccessToken: (token: string) => void;
  setActiveRestaurantId: (id: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  activeRestaurantId: null,
  setSession: (user, accessToken) =>
    set({
      user,
      accessToken,
      activeRestaurantId: user.memberships[0]?.restaurantId ?? null,
    }),
  setAccessToken: (accessToken) => set({ accessToken }),
  setActiveRestaurantId: (activeRestaurantId) => set({ activeRestaurantId }),
  logout: () => set({ user: null, accessToken: null, activeRestaurantId: null }),
}));
