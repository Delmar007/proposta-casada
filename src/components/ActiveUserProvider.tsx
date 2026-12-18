'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { DealTypeOption, NegotiationNotification } from '@/lib/domain/types';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client';

export type SocialAuthProvider = 'google' | 'facebook';

export interface DemoUserOption {
  id: string;
  label: string;
  roleLabel: string;
  isAdmin: boolean;
}

export const DEMO_USERS: DemoUserOption[] = [
  { id: 'buyer-1', label: 'Comprador A (João)', roleLabel: 'Comprador', isAdmin: false },
  { id: 'buyer-2', label: 'Comprador B (Mariana)', roleLabel: 'Comprador', isAdmin: false },
  { id: 'seller-1', label: 'Vendedor (Carlos)', roleLabel: 'Proprietário', isAdmin: false },
  { id: 'admin-1', label: 'Ana Paula (Moderadora)', roleLabel: 'Moderação', isAdmin: true },
  { id: 'admin-2', label: 'Roberto (Supervisor)', roleLabel: 'Análise Superior', isAdmin: true },
];

interface ActiveUserContextValue {
  userId: string;
  setUserId: (id: string) => void;
  currentUser: DemoUserOption;
  notifications: NegotiationNotification[];
  refreshNotifications: () => Promise<void>;
  isAuthenticated: boolean;
  authProvider: SocialAuthProvider | null;
  userAvatarUrl: string | null;
  userEmail: string;
  showAuthModal: boolean;
  authError: string | null;
  clearAuthError: () => void;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (userId?: string) => void;
  loginWithProvider: (provider: SocialAuthProvider) => Promise<void>;
  logout: () => void;
  favorites: string[];
  toggleFavorite: (vehicleId: string) => void;
  isFavorite: (vehicleId: string) => boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  activeCategory: string | null;
  setActiveCategory: (cat: string | null) => void;
  activeSubcategory: string | null;
  setActiveSubcategory: (sub: string | null) => void;
  activeListingType: 'vehicle' | 'property' | null;
  setActiveListingType: (t: 'vehicle' | 'property' | null) => void;
  activeDealType: DealTypeOption | null;
  setActiveDealType: (d: DealTypeOption | null) => void;
  activeUf: string | null;
  setActiveUf: (uf: string | null) => void;
  activeCity: string | null;
  setActiveCity: (city: string | null) => void;
  feedViewMode: 'horizontal' | 'vertical';
  setFeedViewMode: (mode: 'horizontal' | 'vertical') => void;
  toggleFeedViewMode: () => void;
  clearAllFilters: () => void;
}

const ActiveUserContext = createContext<ActiveUserContextValue | null>(null);

export function ActiveUserProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserIdState] = useState<string>('buyer-1');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authProvider, setAuthProvider] = useState<SocialAuthProvider | null>(null);
  const [oauthUserName, setOauthUserName] = useState<string | null>(null);
  const [oauthUserEmail, setOauthUserEmail] = useState<string | null>(null);
  const [userAvatarUrl, setUserAvatarUrl] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>(['veh-1']);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeSubcategory, setActiveSubcategory] = useState<string | null>(null);
  const [activeListingType, setActiveListingType] = useState<'vehicle' | 'property' | null>(null);
  const [activeDealType, setActiveDealType] = useState<DealTypeOption | null>(null);
  const [activeUf, setActiveUfState] = useState<string | null>(null);
  const [activeCity, setActiveCityState] = useState<string | null>(null);
  const [feedViewMode, setFeedViewModeState] = useState<'horizontal' | 'vertical'>('horizontal');
  const [notifications, setNotifications] = useState<NegotiationNotification[]>([]);

  const setFeedViewMode = (mode: 'horizontal' | 'vertical') => {
    setFeedViewModeState(mode);
    window.localStorage.setItem('mp_feed_view_mode', mode);
  };

  const toggleFeedViewMode = () => {
    setFeedViewMode(feedViewMode === 'horizontal' ? 'vertical' : 'horizontal');
  };

  const setActiveUf = (uf: string | null) => {
    setActiveUfState(uf);
    if (uf) {
      window.localStorage.setItem('mp_active_uf', uf);
    } else {
      window.localStorage.removeItem('mp_active_uf');
    }
  };

  const setActiveCity = (city: string | null) => {
    setActiveCityState(city);
    if (city) {
      window.localStorage.setItem('mp_active_city', city);
    } else {
      window.localStorage.removeItem('mp_active_city');
    }
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setActiveCategory(null);
    setActiveSubcategory(null);
    setActiveListingType(null);
    setActiveDealType(null);
  };

  useEffect(() => {
    const saved = window.localStorage.getItem('mp_active_user_id');
    if (saved && DEMO_USERS.some((u) => u.id === saved)) {
      setUserIdState(saved);
    }
    const savedUf = window.localStorage.getItem('mp_active_uf');
    if (savedUf) {
      setActiveUfState(savedUf);
    }
    const savedCity = window.localStorage.getItem('mp_active_city');
    if (savedCity) {
      setActiveCityState(savedCity);
    }
    const savedViewMode = window.localStorage.getItem('mp_feed_view_mode');
    if (savedViewMode === 'vertical' || savedViewMode === 'horizontal') {
      setFeedViewModeState(savedViewMode);
    }
    const savedAuth = window.localStorage.getItem('mp_is_authenticated');
    if (savedAuth === 'true') {
      setIsAuthenticated(true);
    }
    const savedProvider = window.localStorage.getItem('mp_auth_provider');
    if (savedProvider === 'google' || savedProvider === 'facebook') {
      setAuthProvider(savedProvider);
    }
    const savedFavs = window.localStorage.getItem('mp_favorites');
    if (savedFavs) {
      try {
        const parsed = JSON.parse(savedFavs);
        if (Array.isArray(parsed)) setFavorites(parsed);
      } catch {
        // ignore
      }
    }

    // Captura erros retornados pelo Facebook/Google/Supabase na URL de callback
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const rawOauthErr =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error');
    if (rawOauthErr) {
      const decoded = rawOauthErr.replace(/\+/g, ' ');
      let friendly = `Não foi possível concluir o login social: ${decoded}`;
      if (/email/i.test(decoded)) {
        friendly =
          'O Facebook não forneceu seu e-mail para o login. Verifique se a sua conta do Facebook possui um e-mail confirmado e se a permissão "email" está ativa no aplicativo Meta.';
      } else if (/redirect|uri|url/i.test(decoded)) {
        friendly =
          'URL de retorno não autorizada nas configurações do Facebook Login / Supabase Auth.';
      } else if (/access_denied|cancel/i.test(decoded)) {
        friendly = 'Login cancelado ou acesso negado na tela do provedor.';
      }
      setAuthError(friendly);
      setShowAuthModal(true);
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);
    }

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      if (supabase) {
        const applySession = (session: { user?: { app_metadata?: Record<string, unknown>; user_metadata?: Record<string, unknown>; email?: string } } | null) => {
          if (!session?.user) return;
          setIsAuthenticated(true);
          window.localStorage.setItem('mp_is_authenticated', 'true');
          setAuthError(null);
          setShowAuthModal(false);
          const provider = session.user.app_metadata?.provider;
          if (provider === 'google' || provider === 'facebook') {
            setAuthProvider(provider);
            window.localStorage.setItem('mp_auth_provider', provider);
          }
          const metaName =
            session.user.user_metadata?.full_name ||
            session.user.user_metadata?.name ||
            session.user.email;
          if (metaName) setOauthUserName(String(metaName));
          if (session.user.email) setOauthUserEmail(String(session.user.email));
          const metaAvatar =
            session.user.user_metadata?.avatar_url ||
            session.user.user_metadata?.picture;
          if (metaAvatar) setUserAvatarUrl(String(metaAvatar));
        };

        const authCode = searchParams.get('code');
        if (authCode) {
          supabase.auth
            .exchangeCodeForSession(authCode)
            .then(({ data, error }) => {
              if (error) {
                setAuthError(`Erro ao concluir autenticação social: ${error.message}`);
                setShowAuthModal(true);
              } else if (data?.session) {
                applySession(data.session);
                window.history.replaceState({}, document.title, window.location.pathname);
              }
            })
            .catch(() => {});
        }

        supabase.auth.getSession().then(({ data }) => {
          applySession(data.session);
        });

        const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
          applySession(session);
        });

        return () => {
          sub.subscription.unsubscribe();
        };
      }
    }
  }, []);

  const setUserId = (id: string) => {
    setUserIdState(id);
    window.localStorage.setItem('mp_active_user_id', id);
  };

  const clearAuthError = () => setAuthError(null);
  const openAuthModal = () => setShowAuthModal(true);
  const closeAuthModal = () => setShowAuthModal(false);

  const login = (targetUserId?: string) => {
    if (targetUserId) {
      setUserId(targetUserId);
    }
    setIsAuthenticated(true);
    window.localStorage.setItem('mp_is_authenticated', 'true');
  };

  const loginWithProvider = async (provider: SocialAuthProvider) => {
    setAuthError(null);
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider,
          options: {
            redirectTo: window.location.origin,
            scopes: provider === 'facebook' ? 'public_profile,email' : undefined,
          },
        });
        if (error) {
          setAuthError(
            `Não foi possível iniciar o login com ${provider === 'facebook' ? 'Facebook' : 'Google'}: ${error.message}`
          );
          return;
        }
        if (data?.url && typeof window !== 'undefined') {
          window.location.assign(data.url);
        }
        return;
      }
    }
    setAuthProvider(provider);
    window.localStorage.setItem('mp_auth_provider', provider);
    login(userId);
    setShowAuthModal(false);
  };

  const logout = () => {
    setIsAuthenticated(false);
    setAuthProvider(null);
    setOauthUserName(null);
    setUserAvatarUrl(null);
    window.localStorage.setItem('mp_is_authenticated', 'false');
    window.localStorage.removeItem('mp_auth_provider');
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      supabase?.auth.signOut().catch(() => {});
    }
  };

  const toggleFavorite = (vehicleId: string) => {
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    setFavorites((prev) => {
      const next = prev.includes(vehicleId)
        ? prev.filter((id) => id !== vehicleId)
        : [...prev, vehicleId];
      window.localStorage.setItem('mp_favorites', JSON.stringify(next));
      return next;
    });
  };

  const isFavorite = (vehicleId: string) => favorites.includes(vehicleId);

  const refreshNotifications = async () => {
    try {
      const res = await fetch('/api/notifications', {
        headers: { 'x-user-id': userId },
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications ?? []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    refreshNotifications();
    const timer = setInterval(refreshNotifications, 5000);
    return () => clearInterval(timer);
  }, [userId]);

  const baseUser = DEMO_USERS.find((u) => u.id === userId) ?? DEMO_USERS[0];
  const currentUser: DemoUserOption = oauthUserName
    ? { ...baseUser, label: oauthUserName }
    : baseUser;

  return (
    <ActiveUserContext.Provider
      value={{
        userId,
        setUserId,
        currentUser,
        notifications,
        refreshNotifications,
        isAuthenticated,
        authProvider,
        userAvatarUrl,
        userEmail: oauthUserEmail ?? `${userId}@propostacasada.com.br`,
        showAuthModal,
        authError,
        clearAuthError,
        openAuthModal,
        closeAuthModal,
        login,
        loginWithProvider,
        logout,
        favorites,
        toggleFavorite,
        isFavorite,
        searchQuery,
        setSearchQuery,
        activeCategory,
        setActiveCategory,
        activeSubcategory,
        setActiveSubcategory,
        activeListingType,
        setActiveListingType,
        activeDealType,
        setActiveDealType,
        activeUf,
        setActiveUf,
        activeCity,
        setActiveCity,
        feedViewMode,
        setFeedViewMode,
        toggleFeedViewMode,
        clearAllFilters,
      }}
    >
      {children}
    </ActiveUserContext.Provider>
  );
}

export function useActiveUser() {
  const ctx = useContext(ActiveUserContext);
  if (!ctx) {
    throw new Error('useActiveUser must be used within ActiveUserProvider');
  }
  return ctx;
}
