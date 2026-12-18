'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Search,
  Settings,
  User,
  LogIn,
  Heart,
  LogOut,
  X,
  Plus,
  MessageSquare,
  Car,
  Home,
  ChevronDown,
  LayoutGrid,
  Rows3,
} from 'lucide-react';
import { DEMO_USERS, useActiveUser } from './ActiveUserProvider';
import { AuthModal } from './AuthModal';
import { SubcategoryIllustration } from './SubcategoryIllustration';
import { CATEGORY_SUBCATEGORIES, PRODUCT_CATEGORIES } from '@/lib/domain/categories';
import { DealTypeOption } from '@/lib/domain/types';
import { BRAZIL_STATES, getCitiesByUF } from '@/lib/geo/brazil-locations';

const VEHICLE_DEAL_OPTIONS: { value: DealTypeOption; label: string }[] = [
  { value: 'no_dinheiro', label: 'No dinheiro' },
  { value: 'menor_valor', label: 'Aceita menor valor' },
  { value: 'maior_valor', label: 'Aceita maior valor' },
  { value: 'troca_na_orelha', label: 'Troca na orelha' },
];

const PROPERTY_DEAL_OPTIONS: { value: DealTypeOption; label: string }[] = [
  { value: 'no_dinheiro', label: 'No dinheiro' },
  { value: 'imovel_menor_valor', label: 'Aceita imóvel de menor valor' },
  { value: 'imovel_maior_valor', label: 'Aceita imóvel de maior valor' },
  { value: 'imovel_mesmo_preco', label: 'Aceita imóvel no mesmo preço' },
  { value: 'carro_mais_dinheiro', label: 'Aceita carro + parte em dinheiro' },
];

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    userId,
    setUserId,
    currentUser,
    notifications,
    isAuthenticated,
    authProvider,
    userAvatarUrl,
    openAuthModal,
    login,
    logout,
    favorites,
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
    toggleFeedViewMode,
    clearAllFilters,
  } = useActiveUser();

  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [openCategoryMenu, setOpenCategoryMenu] = useState<string | null>(null);
  const [openDealMenu, setOpenDealMenu] = useState<'vehicle' | 'property' | null>(null);
  const [showLocationMenu, setShowLocationMenu] = useState(false);
  const [draftUf, setDraftUf] = useState<string>('');
  const [draftCity, setDraftCity] = useState<string>('');
  const [showAdminPasswordModal, setShowAdminPasswordModal] = useState(false);
  const [showCompleteProfileModal, setShowCompleteProfileModal] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminPasswordError, setAdminPasswordError] = useState('');
  const [profileCompleted, setProfileCompleted] = useState(false);
  const [stage2Completed, setStage2Completed] = useState(false);
  const [cnhImported, setCnhImported] = useState(false);
  const [faceValidated, setFaceValidated] = useState(false);
  const [justApproved, setJustApproved] = useState(false);
  const [firstListingDone, setFirstListingDone] = useState(false);
  const [anunciarModelSelected, setAnunciarModelSelected] = useState(false);
  const [permutaModelSelected, setPermutaModelSelected] = useState(false);

  useEffect(() => {
    const syncProfileStatus = () => {
      setProfileCompleted(window.localStorage.getItem('mp_profile_completed') === 'true');
      setStage2Completed(window.localStorage.getItem('mp_stage2_completed') === 'true');
      setCnhImported(window.sessionStorage.getItem('mp_cnh_imported') === 'true');
      setFaceValidated(window.sessionStorage.getItem('mp_face_validated') === 'true');
      setJustApproved(window.sessionStorage.getItem('mp_just_approved') === 'true');
      setFirstListingDone(window.localStorage.getItem('mp_first_listing_done') === 'true');
      setAnunciarModelSelected(
        window.sessionStorage.getItem('mp_anunciar_model_selected') === 'true'
      );
      setPermutaModelSelected(
        window.sessionStorage.getItem('mp_permuta_model_selected') === 'true'
      );
    };
    syncProfileStatus();
    window.addEventListener('mp-profile-updated', syncProfileStatus);
    window.addEventListener('storage', syncProfileStatus);
    return () => {
      window.removeEventListener('mp-profile-updated', syncProfileStatus);
      window.removeEventListener('storage', syncProfileStatus);
    };
  }, []);

  // Sincroniza status de cadastro concluído a partir do servidor (/api/profile) ao autenticar
  useEffect(() => {
    if (!isAuthenticated || !userId) return;
    let active = true;
    fetch(`/api/profile?userId=${encodeURIComponent(userId)}`, {
      headers: { 'x-user-id': userId },
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const p = d?.profile;
        const hasWhatsapp =
          typeof p?.whatsapp === 'string' && p.whatsapp.replace(/\D/g, '').length >= 10;
        const hasAddress = Boolean(p?.street && p?.streetNumber && p?.neighborhood);
        const stage2Done = Boolean(hasWhatsapp && (p?.whatsappVerified || hasAddress));
        if (stage2Done) {
          window.localStorage.setItem('mp_stage2_completed', 'true');
        }
        const isDone = Boolean(hasWhatsapp && p?.faceVerified);
        if (isDone) {
          window.localStorage.setItem('mp_profile_completed', 'true');
          setProfileCompleted(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, userId]);

  // Limpa o aviso único "Cadastro Aprovado" assim que o usuário sai da página inicial
  useEffect(() => {
    if (pathname !== '/' && justApproved) {
      window.sessionStorage.removeItem('mp_just_approved');
      setJustApproved(false);
    }
  }, [pathname, justApproved]);
  const categoryNavRef = useRef<HTMLElement | null>(null);
  const dealMenuRef = useRef<HTMLDivElement | null>(null);
  const locationMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (categoryNavRef.current && !categoryNavRef.current.contains(e.target as Node)) {
        setOpenCategoryMenu(null);
      }
      if (dealMenuRef.current && !dealMenuRef.current.contains(e.target as Node)) {
        setOpenDealMenu(null);
      }
      if (locationMenuRef.current && !locationMenuRef.current.contains(e.target as Node)) {
        setShowLocationMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push('/');
  };

  const isUserAreaPage = [
    '/perfil',
    '/anunciar',
    '/favoritos',
    '/negociacoes',
    '/meus-anuncios',
  ].some((p) => pathname?.startsWith(p));

  return (
    <>
      {/* BARRA SUPERIOR VERDE — Largura total, mesma altura da barra de categorias */}
      <div ref={locationMenuRef} className="relative z-50 w-full bg-logo-green text-logo-purple">
        <div className="mx-auto flex w-full max-w-[1024px] items-center justify-between gap-x-3 px-3 py-2 text-[15px] font-semibold sm:px-0">
          <span className="truncate text-logo-purple">
            {activeUf && activeCity
              ? `${activeUf}, ${activeCity}`
              : activeUf
                ? `${activeUf}, Campo Grande`
                : activeCity
                  ? `MS, ${activeCity}`
                  : 'MS, Campo Grande'}
          </span>

          <button
            type="button"
            onClick={() => {
              setShowSettingsMenu(false);
              setShowProfileMenu(false);
              setOpenDealMenu(null);
              setDraftUf(activeUf ?? '');
              setDraftCity(activeCity ?? '');
              setShowLocationMenu((v) => !v);
            }}
            className="shrink-0 text-[10px] font-bold text-logo-purple transition hover:underline"
          >
            escolher outra cidade
          </button>
        </div>

        {showLocationMenu && (
          <div className="absolute left-0 right-0 top-full z-50 px-3 sm:px-0">
            <div className="mx-auto mt-1 flex w-full max-w-[1024px] justify-end">
              <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-3.5 text-slate-900 shadow-xl">
                <p className="text-xs font-bold text-slate-900">Filtrar por localização</p>
                <div className="mt-2.5 space-y-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      UF
                    </label>
                    <select
                      value={draftUf}
                      onChange={(e) => {
                        setDraftUf(e.target.value);
                        setDraftCity('');
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                    >
                      <option value="">Todas as UFs</option>
                      {BRAZIL_STATES.map((st) => (
                        <option key={st.uf} value={st.uf}>
                          {st.uf}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Cidade
                    </label>
                    {draftUf && getCitiesByUF(draftUf).length > 0 ? (
                      <select
                        value={draftCity}
                        onChange={(e) => setDraftCity(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                      >
                        <option value="">Todas as cidades</option>
                        {getCitiesByUF(draftUf).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={draftCity}
                        onChange={(e) => setDraftCity(e.target.value)}
                        placeholder="Digite a cidade..."
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400"
                      />
                    )}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveUf(null);
                      setActiveCity(null);
                      setDraftUf('');
                      setDraftCity('');
                      setShowLocationMenu(false);
                      router.push('/');
                    }}
                    className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    Limpar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveUf(draftUf || null);
                      setActiveCity(draftCity.trim() || null);
                      setShowLocationMenu(false);
                      router.push('/');
                    }}
                    className="rounded-lg bg-logo-purple px-3 py-1.5 text-xs font-bold text-white hover:bg-logo-purple-light"
                  >
                    Aplicar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex w-full max-w-[1024px] flex-wrap items-center justify-between gap-x-[10px] gap-y-2.5 px-3 py-2.5 sm:flex-nowrap sm:gap-0 sm:px-0 sm:py-3">
        {/* LOGO — À esquerda no mobile com 10px de distância da busca; 280 px no desktop */}
        <Link
          href="/"
          onClick={() => {
            clearAllFilters();
            setOpenCategoryMenu(null);
            setOpenDealMenu(null);
          }}
          className="order-1 flex w-[calc(42%-5px)] shrink-0 items-center justify-start sm:w-[280px]"
          title="PropostaCasada — Ver últimos anúncios publicados"
        >
          <img
            src="/logo-proposta-casada.png"
            alt="PropostaCasada — Negociação Protegida"
            className="h-[51px] w-full object-contain object-left sm:h-[58px] sm:w-auto sm:max-w-[280px]"
          />
        </Link>

        {/* BARRA DE BUSCA — Mais larga e +10% mais alta no mobile; central no desktop */}
        <form
          onSubmit={handleSearchSubmit}
          className="order-2 flex w-[calc(58%-5px)] items-center sm:ml-[25px] sm:w-auto sm:min-w-0 sm:flex-1"
        >
          <div className="relative flex w-full items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-logo-purple sm:left-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar marca, modelo, casa, bar, fazenda, cidade..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-logo-purple focus:bg-white focus:outline-none sm:h-auto sm:py-2 sm:pr-9 sm:pl-10"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                title="Limpar busca"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </form>

        {/* CAIXA DE FILTRO CARRO (VERDE) E IMÓVEL (ROXO) — Coluna esquerda alargada e +10% mais alta no mobile */}
        <div className="order-3 flex min-w-0 flex-1 items-center sm:ml-3 sm:flex-none">
          <div className="flex w-full items-center gap-1 rounded-xl border border-slate-200 bg-[#f3f4f6] p-1 shadow-2xs sm:inline-flex sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setActiveListingType('vehicle');
                setActiveDealType(null);
                if (
                  activeCategory &&
                  ['Residências', 'Comerciais', 'Rurais'].includes(activeCategory)
                ) {
                  setActiveCategory(null);
                  setActiveSubcategory(null);
                }
                if (pathname !== '/') router.push('/');
              }}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold transition sm:flex-none sm:px-2.5 sm:py-1.5 ${
                activeListingType !== 'property'
                  ? 'bg-logo-green text-logo-purple-950 shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-white/70'
              }`}
              title="Filtrar Carros e Veículos"
            >
              <Car className="h-3.5 w-3.5" />
              <span>Carro</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveListingType('property');
                setActiveDealType(null);
                if (
                  activeCategory &&
                  !['Residências', 'Comerciais', 'Rurais'].includes(activeCategory)
                ) {
                  setActiveCategory(null);
                  setActiveSubcategory(null);
                }
                if (pathname !== '/') router.push('/');
              }}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold transition sm:flex-none sm:px-2.5 sm:py-1.5 ${
                activeListingType === 'property'
                  ? 'bg-logo-purple text-white shadow-xs'
                  : 'bg-transparent text-slate-600 hover:bg-white/70'
              }`}
              title="Filtrar Imóveis"
            >
              <Home className="h-3.5 w-3.5" />
              <span>Imóvel</span>
            </button>
          </div>
        </div>

        {/* LADO DIREITO — Engrenagem, Porta de Saída e Meu Perfil (nesta ordem, +10% mais altos no mobile) */}
        <div className="order-4 flex shrink-0 items-center justify-end gap-1.5 sm:ml-4 sm:gap-2">
          {/* 1. Engrenagem (Acesso Administrativo — independente de perfil, somente senha) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowSettingsMenu(false);
                setShowProfileMenu(false);
                setOpenDealMenu(null);
                setShowLocationMenu(false);
                setAdminPasswordInput('');
                setAdminPasswordError('');
                setShowAdminPasswordModal(true);
              }}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3f4f6] text-logo-purple shadow-sm transition hover:bg-uva-50 hover:shadow sm:h-9 sm:w-9"
              title="Acesso Administrativo (somente senha)"
              aria-label="Acesso Administrativo"
            >
              <Settings className="h-[18px] w-[18px]" />
            </button>
          </div>

          {/* 2. Porta de saída (Sair da conta quando autenticado) */}
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => {
                logout();
                setShowProfileMenu(false);
                setShowSettingsMenu(false);
              }}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3f4f6] text-red-600 shadow-sm transition hover:bg-red-50 hover:shadow sm:h-9 sm:w-9"
              title="Sair da conta"
              aria-label="Sair"
            >
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          )}

          {/* 3. Meu Perfil / Entrar */}
          {!isAuthenticated ? (
            <button
              type="button"
              onClick={openAuthModal}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#f3f4f6] px-3 text-xs font-bold text-logo-purple shadow-sm transition hover:bg-uva-50 hover:shadow sm:h-9"
              title="Cadastrar ou Entrar com Google / Facebook"
            >
              <LogIn className="h-[18px] w-[18px]" />
              <span>Entrar</span>
            </button>
          ) : (
            <Link
              href="/perfil"
              onClick={() => {
                setShowProfileMenu(false);
                setShowSettingsMenu(false);
              }}
              className="inline-flex h-10 items-center gap-2 overflow-hidden rounded-xl bg-[#f3f4f6] px-3 text-xs font-bold text-slate-800 shadow-sm transition hover:bg-uva-50 hover:shadow sm:h-9"
              title={`Meu Perfil — ${currentUser.label}`}
              aria-label="Meu Perfil"
            >
              <User className="h-[18px] w-[18px] shrink-0 text-logo-purple" />
              <span className="flex flex-col items-start text-left leading-tight">
                <span className="max-w-[110px] truncate text-slate-800">
                  {currentUser.label.split(' ')[0]}
                </span>
                <span
                  className={`text-left text-[9px] font-extrabold ${
                    profileCompleted
                      ? 'text-yellow-700'
                      : stage2Completed
                        ? 'text-slate-600'
                        : 'text-amber-700'
                  }`}
                >
                  {profileCompleted
                    ? 'Cadastro Ouro'
                    : stage2Completed
                      ? 'Cadastro Prata'
                      : 'Cadastro Bronze'}
                </span>
              </span>
            </Link>
          )}
        </div>
      </div>
      </header>

      {/* BARRA DE CATEGORIAS (só aparece após escolher uma categoria) OU BARRA DE ACESSOS DO PERFIL */}
      {(isUserAreaPage || Boolean(activeCategory)) && (
      <nav
        ref={categoryNavRef}
        aria-label={isUserAreaPage ? 'Menu da conta' : 'Categorias de produtos'}
        className="sticky top-0 z-40 border-b border-slate-200 bg-[#f5f6f8] shadow-2xs"
      >
        {isUserAreaPage ? (
          <div className="mx-auto w-full max-w-[1024px] px-3 py-2 sm:px-0">
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xs sm:grid-cols-5">
              {[
                {
                  href: '/perfil',
                  label: 'MEU PERFIL',
                  icon: <User className="h-4 w-4 shrink-0" />,
                  active: pathname?.startsWith('/perfil'),
                },
                {
                  href: '/anunciar',
                  label: 'ANUNCIAR',
                  icon: <Plus className="h-4 w-4 shrink-0" strokeWidth={2.5} />,
                  active: pathname?.startsWith('/anunciar'),
                },
                {
                  href: '/favoritos',
                  label: 'FAVORITO',
                  icon: (
                    <Heart
                      className={`h-4 w-4 shrink-0 ${
                        isAuthenticated && favorites.length > 0 && !pathname?.startsWith('/favoritos')
                          ? 'fill-red-600 text-red-600'
                          : ''
                      }`}
                    />
                  ),
                  active: pathname?.startsWith('/favoritos'),
                },
                {
                  href: '/negociacoes',
                  label: 'NEGOCIAÇÃO',
                  icon: <MessageSquare className="h-4 w-4 shrink-0" />,
                  active: pathname?.startsWith('/negociacoes'),
                },
                {
                  href: '/meus-anuncios',
                  label: 'MEUS ANÚNCIOS',
                  icon: <Car className="h-4 w-4 shrink-0" />,
                  active: pathname?.startsWith('/meus-anuncios'),
                },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    if (!isAuthenticated) {
                      e.preventDefault();
                      openAuthModal();
                      return;
                    }
                    if (item.href === '/anunciar' && !profileCompleted) {
                      e.preventDefault();
                      setShowCompleteProfileModal(true);
                    }
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-extrabold uppercase tracking-tight transition ${
                    item.active
                      ? 'bg-logo-purple text-white shadow-xs'
                      : 'bg-white text-logo-purple hover:bg-uva-50'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        ) : (
        <div className="mx-auto flex w-full max-w-[1024px] items-center justify-between gap-2 px-3 py-1.5 sm:px-0">
          {/* Caixa à esquerda: "Categorias" (fixa o nome da categoria escolhida) + menu vertical */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() =>
                setOpenCategoryMenu((prev) => (prev === '__categories__' ? null : '__categories__'))
              }
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold shadow-2xs transition ${
                activeCategory || openCategoryMenu === '__categories__'
                  ? activeListingType === 'property' ||
                    ['Residências', 'Comerciais', 'Rurais'].includes(activeCategory ?? '')
                    ? 'border-2 border-logo-purple bg-white text-logo-purple'
                    : 'border-2 border-logo-green bg-white text-logo-purple-950'
                  : activeListingType === 'property'
                    ? 'border border-slate-300 bg-white text-slate-800 hover:border-logo-purple hover:text-logo-purple'
                    : 'border border-slate-300 bg-white text-slate-800 hover:border-logo-green hover:text-logo-purple-950'
              }`}
              aria-expanded={openCategoryMenu === '__categories__'}
            >
              <span className="max-w-[120px] truncate">
                {activeCategory ?? 'Categorias'}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                  openCategoryMenu === '__categories__' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openCategoryMenu === '__categories__' && (
              <div className="absolute left-0 top-full z-50 mt-1.5 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                <ul className="max-h-[65vh] space-y-0.5 overflow-y-auto">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory(null);
                        setActiveSubcategory(null);
                        setOpenCategoryMenu(null);
                        router.push('/');
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                        !activeCategory
                          ? 'bg-logo-purple text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-logo-purple'
                      }`}
                    >
                      <span>Todas as categorias</span>
                    </button>
                  </li>
                  {PRODUCT_CATEGORIES.filter((category) => {
                    const isPropertyCategory = ['Residências', 'Comerciais', 'Rurais'].includes(
                      category
                    );
                    return activeListingType === 'property'
                      ? isPropertyCategory
                      : !isPropertyCategory;
                  }).map((category) => {
                    const isSelected = activeCategory === category;
                    return (
                      <li key={category}>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveCategory(category);
                            setActiveSubcategory(null);
                            setOpenCategoryMenu(null);
                            router.push('/');
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
                            isSelected
                              ? 'bg-uva-50 font-extrabold text-logo-purple'
                              : 'text-slate-700 hover:bg-slate-50 hover:text-logo-purple'
                          }`}
                        >
                          <span>{category}</span>
                          <span className="text-[11px] font-bold text-slate-400">
                            {CATEGORY_SUBCATEGORIES[category]?.length ?? 0}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Caixinhas visuais de subcategorias (com desenho do veículo/imóvel + nome) */}
          <div
            className={`min-w-0 flex-1 py-0.5 ${
              activeCategory === 'Carros'
                ? 'flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-11 md:gap-1.5 md:overflow-visible'
                : activeCategory === 'Residências'
                  ? 'flex items-stretch gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-10 md:gap-1.5 md:overflow-visible'
                  : 'flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
            }`}
          >
            {activeCategory && CATEGORY_SUBCATEGORIES[activeCategory] ? (
              CATEGORY_SUBCATEGORIES[activeCategory].map((sub) => {
                const isSubSelected = activeSubcategory === sub;
                const isPropertyCat = ['Residências', 'Comerciais', 'Rurais'].includes(
                  activeCategory
                );
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => {
                      setActiveSubcategory(isSubSelected ? null : sub);
                      if (pathname !== '/') router.push('/');
                    }}
                    className={`flex shrink-0 flex-col items-center rounded-xl bg-white px-2 transition ${
                      activeCategory === 'Carros'
                        ? 'justify-center py-1.5 md:w-full md:px-1'
                        : activeCategory === 'Residências'
                          ? 'h-[62px] justify-start pt-1.5 pb-1 md:w-full md:px-1'
                          : 'justify-center py-1.5'
                    } ${
                      isSubSelected
                        ? isPropertyCat
                          ? 'border-2 border-logo-purple shadow-xs'
                          : 'border-2 border-logo-green shadow-xs'
                        : isPropertyCat
                          ? 'border border-slate-200/90 hover:border-logo-purple/50 hover:shadow-2xs'
                          : 'border border-slate-200/90 hover:border-logo-green hover:shadow-2xs'
                    }`}
                  >
                    <SubcategoryIllustration
                      category={activeCategory}
                      subcategory={sub}
                      className="h-7 w-12 shrink-0"
                    />
                    <span
                      className={`mt-0.5 flex items-center justify-center text-center text-[10px] leading-[1.1] ${
                        activeCategory === 'Residências'
                          ? 'h-[22px] max-w-[72px] whitespace-normal line-clamp-2'
                          : activeCategory === 'Carros'
                            ? 'w-full truncate whitespace-nowrap md:text-[9.5px]'
                            : 'whitespace-nowrap'
                      } ${
                        isSubSelected
                          ? isPropertyCat
                            ? 'font-extrabold text-logo-purple'
                            : 'font-extrabold text-logo-purple-950'
                          : 'font-semibold text-slate-700'
                      }`}
                    >
                      {sub}
                    </span>
                  </button>
                );
              })
            ) : null}
          </div>

          {/* Botão de alternância Visualização Vertical / Horizontal (apenas desktop; mobile é sempre vertical) */}
          <button
            type="button"
            onClick={() => {
              toggleFeedViewMode();
              if (pathname !== '/') router.push('/');
            }}
            className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition md:inline-flex ${
              feedViewMode === 'vertical'
                ? 'border-logo-purple bg-logo-purple text-white'
                : 'border-slate-300 bg-white text-logo-purple hover:border-logo-purple hover:bg-uva-50'
            }`}
            title={
              feedViewMode === 'vertical'
                ? 'Mudar para visualização horizontal'
                : 'Mudar para visualização vertical (3 colunas)'
            }
            aria-label="Alternar visualização vertical ou horizontal"
          >
            {feedViewMode === 'vertical' ? (
              <Rows3 className="h-4 w-4" />
            ) : (
              <LayoutGrid className="h-4 w-4" />
            )}
          </button>
        </div>
        )}
      </nav>
      )}
      {showAdminPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-logo-purple">Acesso Administrativo</h2>
              <button
                type="button"
                onClick={() => setShowAdminPasswordModal(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Digite a senha para acessar o painel administrativo.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (adminPasswordInput === 'admin123') {
                  window.sessionStorage.setItem('mp_admin_unlocked', 'true');
                  setShowAdminPasswordModal(false);
                  setAdminPasswordInput('');
                  setAdminPasswordError('');
                  router.push('/admin');
                } else {
                  setAdminPasswordError('Senha incorreta.');
                }
              }}
              className="mt-3 space-y-3"
            >
              <input
                type="password"
                autoFocus
                value={adminPasswordInput}
                onChange={(e) => {
                  setAdminPasswordInput(e.target.value);
                  if (adminPasswordError) setAdminPasswordError('');
                }}
                placeholder="Digite a senha"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-logo-purple focus:bg-white focus:outline-none"
              />
              {adminPasswordError && (
                <p className="text-xs font-semibold text-red-600">{adminPasswordError}</p>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdminPasswordModal(false)}
                  className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-logo-purple px-4 py-2 text-xs font-bold text-white hover:bg-logo-purple-light"
                >
                  Entrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showCompleteProfileModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setShowCompleteProfileModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Conclua seu cadastro"
        >
          <div
            className="w-full max-w-sm rounded-2xl border-2 border-logo-green bg-white p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-uva-50 text-logo-purple">
              <User className="h-6 w-6" />
            </div>
            <h2 className="mt-3 text-base font-extrabold text-slate-900">
              Conclua seu cadastro para liberar o +anuncio.
            </h2>
            <p className="mt-1.5 text-xs text-slate-500">
              Finalize todos os dados obrigatórios e a validação no seu perfil para começar a anunciar.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowCompleteProfileModal(false)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCompleteProfileModal(false);
                  router.push('/perfil');
                }}
                className="rounded-xl bg-logo-green px-4 py-2 text-xs font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover"
              >
                Concluir Cadastro
              </button>
            </div>
          </div>
        </div>
      )}
      <AuthModal />
    </>
  );
}
