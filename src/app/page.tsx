'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, Heart, Sparkles, Lock, Repeat, Filter, X, Plus } from 'lucide-react';
import { PublicVehicle } from '@/lib/domain/types';
import { useActiveUser } from '@/components/ActiveUserProvider';
import { VehicleFeedBox } from '@/components/VehicleFeedBox';
import { BrandLogo } from '@/components/BrandLogo';
import {
  BANNERS_UPDATED_EVENT,
  BannerItem,
  fetchPersistedBanners,
} from '@/lib/banners/banner-store';

export default function MarketplaceHomePage() {
  const [vehicles, setVehicles] = useState<PublicVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [customBanners, setCustomBanners] = useState<BannerItem[]>([]);
  const [bannerIndex, setBannerIndex] = useState(0);

  // Filtros laterais (coluna 1 de 4)
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [showBrandPicker, setShowBrandPicker] = useState(false);
  const [minFipe, setMinFipe] = useState('');
  const [maxFipe, setMaxFipe] = useState('');
  const [minYear, setMinYear] = useState('');
  const [maxYear, setMaxYear] = useState('');
  const [maxKm, setMaxKm] = useState('');
  const [fuelFilter, setFuelFilter] = useState('');
  const [transmissionFilter, setTransmissionFilter] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const {
    searchQuery,
    favorites,
    activeCategory,
    activeSubcategory,
    activeListingType,
    activeDealType,
    activeUf,
    activeCity,
    feedViewMode,
    clearAllFilters,
  } = useActiveUser();

  useEffect(() => {
    fetch('/api/vehicles', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setVehicles(d.vehicles ?? []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let activeMount = true;
    const syncBanners = async () => {
      const all = await fetchPersistedBanners();
      if (!activeMount) return;
      const active = all.filter((b) => b.active && b.imageUrl);
      setCustomBanners(active);
      setBannerIndex((prev) => (active.length > 0 ? prev % active.length : 0));
    };
    void syncBanners();
    window.addEventListener(BANNERS_UPDATED_EVENT, syncBanners);
    window.addEventListener('storage', syncBanners);
    return () => {
      activeMount = false;
      window.removeEventListener(BANNERS_UPDATED_EVENT, syncBanners);
      window.removeEventListener('storage', syncBanners);
    };
  }, []);

  useEffect(() => {
    if (customBanners.length <= 1) return;
    const current = customBanners[bannerIndex] ?? customBanners[0];
    const ms = Math.max(1, current.durationSeconds || 5) * 1000;
    const timer = window.setTimeout(() => {
      setBannerIndex((prev) => (prev + 1) % customBanners.length);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [customBanners, bannerIndex]);

  const normalizeText = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const filteredVehicles = useMemo(() => {
    const sorted = [...vehicles].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return sorted.filter((v) => {
      const itemCategory = v.category || (v.listingType === 'property' ? 'Residências' : 'Carros');
      const itemListingType: 'vehicle' | 'property' =
        v.listingType ??
        (['Residências', 'Comerciais', 'Rurais'].includes(itemCategory) ? 'property' : 'vehicle');

      if (activeListingType && itemListingType !== activeListingType) {
        return false;
      }

      if (activeDealType) {
        if (!Array.isArray(v.dealTypes) || !v.dealTypes.includes(activeDealType)) {
          return false;
        }
      }

      if (activeUf && normalizeText(v.state) !== normalizeText(activeUf)) {
        return false;
      }

      if (activeCity && normalizeText(v.city) !== normalizeText(activeCity)) {
        return false;
      }

      if (activeCategory && normalizeText(itemCategory) !== normalizeText(activeCategory)) {
        return false;
      }

      if (activeSubcategory) {
        const normActiveSub = normalizeText(activeSubcategory);
        if (v.subcategory && normalizeText(v.subcategory) === normActiveSub) {
          // correspondência exata com a subcategoria salva no anúncio
        } else {
          const subTokens = normActiveSub
            .split(/[\/\s]+/)
            .filter((t) => t.length >= 2);
          const haystack = normalizeText(
            [
              v.subcategory ?? '',
              v.propertyType ?? '',
              v.brand,
              v.model,
              v.version,
              v.description,
              itemCategory,
            ].join(' ')
          );
          const matchesSub =
            haystack.includes(normActiveSub) ||
            subTokens.some((tok) => haystack.includes(tok));
          if (!matchesSub) return false;
        }
      }

      if (
        selectedBrands.length > 0 &&
        !selectedBrands.some((b) => normalizeText(b) === normalizeText(v.brand))
      ) {
        return false;
      }
      if (minFipe && v.fipePrice < Number(minFipe)) return false;
      if (maxFipe && v.fipePrice > Number(maxFipe)) return false;
      if (minYear && v.manufactureYear < Number(minYear)) return false;
      if (maxYear && v.manufactureYear > Number(maxYear)) return false;
      if (maxKm && v.mileage > Number(maxKm)) return false;
      if (fuelFilter && !normalizeText(v.fuel).includes(normalizeText(fuelFilter))) return false;
      if (
        transmissionFilter &&
        !normalizeText(v.transmission).includes(normalizeText(transmissionFilter))
      ) {
        return false;
      }

      const q = normalizeText(searchQuery.trim());
      if (q) {
        const searchable = normalizeText(
          [
            v.brand,
            v.model,
            v.version,
            itemCategory,
            v.propertyType ?? '',
            v.description,
            v.engine ?? '',
            v.fuel,
            v.color,
            v.city,
            v.state,
          ].join(' ')
        );
        if (!searchable.includes(q)) return false;
      }

      return true;
    });
  }, [
    vehicles,
    searchQuery,
    activeCategory,
    activeSubcategory,
    activeListingType,
    activeDealType,
    activeUf,
    activeCity,
    selectedBrands,
    minFipe,
    maxFipe,
    minYear,
    maxYear,
    maxKm,
    fuelFilter,
    transmissionFilter,
  ]);

  // Agrupa marcas e modelos disponíveis no feed + marcas populares para o seletor com logo
  const brandModelsMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const v of vehicles) {
      if (v.listingType === 'property' || !v.brand) continue;
      if (!map.has(v.brand)) map.set(v.brand, new Set());
      if (v.model) map.get(v.brand)!.add(v.model);
    }
    const popular = [
      'Toyota',
      'Honda',
      'Volkswagen',
      'Chevrolet',
      'Fiat',
      'Jeep',
      'Hyundai',
      'Ford',
      'BMW',
      'Mercedes-Benz',
      'Audi',
      'BYD',
    ];
    for (const b of popular) {
      if (!map.has(b)) map.set(b, new Set());
    }
    return map;
  }, [vehicles]);

  const availableBrands = useMemo(() => Array.from(brandModelsMap.keys()), [brandModelsMap]);

  const toggleBrandFilter = (brand: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]
    );
  };

  const hasSidebarFilter = Boolean(
    selectedBrands.length > 0 ||
      minFipe ||
      maxFipe ||
      minYear ||
      maxYear ||
      maxKm ||
      fuelFilter ||
      transmissionFilter
  );

  const clearSidebarFilters = () => {
    setSelectedBrands([]);
    setShowBrandPicker(false);
    setMinFipe('');
    setMaxFipe('');
    setMinYear('');
    setMaxYear('');
    setMaxKm('');
    setFuelFilter('');
    setTransmissionFilter('');
  };

  const hasActiveFilter = Boolean(
    activeCategory ||
      activeSubcategory ||
      activeListingType ||
      activeDealType ||
      activeUf ||
      activeCity ||
      searchQuery.trim() ||
      hasSidebarFilter
  );

  const activeBanner = customBanners.length > 0 ? customBanners[bannerIndex % customBanners.length] : null;
  const activeBannerAnimClass =
    activeBanner?.transition === 'top-to-bottom'
      ? 'animate-banner-top-to-bottom'
      : activeBanner?.transition === 'fade'
        ? 'animate-banner-fade'
        : 'animate-banner-side-to-side';

  const SHOW_HOME_BANNER = false;

  return (
    <div className="mx-auto w-full max-w-[1024px]">
      {/* =====================================================================
          BANNER PRINCIPAL — Ocultado temporariamente na página inicial
          (estrutura interna e painel /admin mantidos intactos)
         ===================================================================== */}
      {SHOW_HOME_BANNER && (activeBanner ? (
        <section className="relative h-[156px] w-full max-w-[1024px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm sm:h-[195px] md:h-[250px]">
          <div key={activeBanner.id} className={`h-full w-full ${activeBannerAnimClass}`}>
            {activeBanner.linkUrl ? (
              <Link href={activeBanner.linkUrl} className="block h-full w-full">
                <img
                  src={activeBanner.imageUrl}
                  alt={activeBanner.title}
                  className="h-full w-full object-cover"
                />
              </Link>
            ) : (
              <img
                src={activeBanner.imageUrl}
                alt={activeBanner.title}
                className="h-full w-full object-cover"
              />
            )}
          </div>

          {customBanners.length > 1 && (
            <div className="absolute bottom-2.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/40 px-2.5 py-1 backdrop-blur-xs">
              {customBanners.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBannerIndex(i)}
                  aria-label={`Ver banner ${i + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    i === bannerIndex % customBanners.length
                      ? 'w-5 bg-logo-green'
                      : 'w-2 bg-white/60 hover:bg-white'
                  }`}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
      <section className="relative flex min-h-[156px] w-full max-w-[1024px] flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-uva-700 via-uva-600 to-uva-700 p-3 text-white shadow-sm sm:min-h-[195px] sm:p-4 md:h-[250px] md:p-5">
        {/* Background decorativo automotivo */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=1400&q=80')",
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-uva-900/90 via-uva-700/75 to-uva-700/40" />

        {/* Topo do Banner */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-uva-300/40 bg-uva-900/50 px-2.5 py-0.5 text-[10px] font-bold text-uva-100 backdrop-blur-xs sm:px-3 sm:py-1 sm:text-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-uva-300 sm:h-4 sm:w-4" />
            Privacidade & Negociação Protegida
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs sm:px-3 sm:py-1 sm:text-xs">
            <Sparkles className="h-3 w-3 text-uva-200 sm:h-3.5 sm:w-3.5" />
            Integrado à Tabela FIPE Oficial
          </span>
        </div>

        {/* Centro do Banner */}
        <div className="relative z-10 my-2 max-w-2xl space-y-1 sm:my-3 md:my-0 md:space-y-1.5">
          <h1 className="text-base font-extrabold leading-tight tracking-tight text-white sm:text-2xl md:text-[28px]">
            Compre, venda ou negocie com permuta sem expor seus dados pessoais
          </h1>
          <p className="text-[11px] leading-snug text-slate-100/90 sm:text-xs">
            Escolha modelo e versão direto pela API FIPE, envie propostas à vista ou com seu
            veículo na troca + complemento em dinheiro e converse pelos Favoritos com moderação e
            anonimato.
          </p>
        </div>

        {/* Rodapé do Banner */}
        <div className="relative z-10 grid grid-cols-3 gap-1.5 sm:gap-2.5">
          <div className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2 py-1.5 backdrop-blur-xs sm:gap-2.5 sm:px-3.5 sm:py-2.5">
            <Lock className="h-3.5 w-3.5 shrink-0 text-uva-200 sm:h-4 sm:w-4" />
            <div className="min-w-0">
              <p className="truncate text-[10px] font-bold text-white sm:text-xs">Identidade Anônima</p>
              <p className="hidden truncate text-[11px] text-slate-100/80 sm:block">
                Sem CPF, telefone ou WhatsApp exposto
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2 py-1.5 backdrop-blur-xs sm:gap-2.5 sm:px-3.5 sm:py-2.5">
            <Repeat className="h-3.5 w-3.5 shrink-0 text-uva-200 sm:h-4 sm:w-4" />
            <div className="min-w-0">
              <p className="truncate text-[10px] font-bold text-white sm:text-xs">Permuta + Dinheiro</p>
              <p className="hidden truncate text-[11px] text-slate-100/80 sm:block">
                Cálculo automático e fotos sem EXIF
              </p>
            </div>
          </div>

          <Link
            href="/negociacoes"
            className="flex items-center justify-between gap-1.5 rounded-xl border border-uva-300/40 bg-uva-500/90 px-2 py-1.5 text-white transition hover:bg-uva-500 sm:gap-2.5 sm:px-3.5 sm:py-2.5"
          >
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
              <Heart className="h-3.5 w-3.5 shrink-0 fill-white sm:h-4 sm:w-4" />
              <div className="min-w-0">
                <p className="truncate text-[10px] font-bold sm:text-xs">Chat Protegido</p>
                <p className="hidden truncate text-[11px] text-uva-50 sm:block">
                  {favorites.length} favorito(s) • Moderação ativa
                </p>
              </div>
            </div>
          </Link>
        </div>
      </section>
      ))}

      {/* =====================================================================
          FEED DE VEÍCULOS — 4 colunas no desktop:
          Coluna 1 (esquerda): Caixa de Filtro
          Colunas 2-4 (direita): Anúncios horizontais ou 2 colunas verticais
          Mobile: Apenas visualização vertical (1 coluna)
         ===================================================================== */}
      <section className="mt-2">
        {hasActiveFilter && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-logo-purple/20 bg-white px-4 py-2.5 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-logo-purple">
                <Filter className="h-3.5 w-3.5" />
                Filtro ativo:
              </span>
              {(activeUf || activeCity) && (
                <span className="rounded-full bg-logo-green-50 px-2.5 py-0.5 font-bold text-slate-900">
                  {[activeUf, activeCity].filter(Boolean).join(', ')}
                </span>
              )}
              {activeListingType && (
                <span className="rounded-full bg-uva-50 px-2.5 py-0.5 font-bold text-uva-700">
                  {activeListingType === 'vehicle' ? 'Carro' : 'Imóvel'}
                  {activeDealType ? ` → ${activeDealType.replace(/_/g, ' ')}` : ''}
                </span>
              )}
              {activeCategory && (
                <span className="rounded-full bg-logo-purple-50 px-2.5 py-0.5 font-bold text-logo-purple">
                  {activeCategory}
                  {activeSubcategory ? ` → ${activeSubcategory}` : ''}
                </span>
              )}
              {searchQuery.trim() && (
                <span className="rounded-full bg-logo-green-50 px-2.5 py-0.5 font-bold text-logo-purple-950">
                  Busca: &ldquo;{searchQuery.trim()}&rdquo;
                </span>
              )}
              <span className="text-slate-500">
                ({filteredVehicles.length}{' '}
                {filteredVehicles.length === 1 ? 'resultado' : 'resultados'})
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                clearAllFilters();
                clearSidebarFilters();
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              <X className="h-3.5 w-3.5" />
              Limpar filtro
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4 md:items-start">
          {/* COLUNA 1 (ESQUERDA): Caixa de Marcas com Logo + Caixa de Filtros */}
          <aside className="space-y-3 md:col-span-1">
            <div className="space-y-3 md:sticky md:top-[76px]">
              {/* Caixa Separador por Marcas com Logo (estilo Make and model) */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-sm">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-slate-900">Marca e modelo</span>
                  {selectedBrands.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedBrands([])}
                      className="text-xs font-bold text-logo-purple transition hover:underline"
                    >
                      Limpar
                    </button>
                  )}
                </div>

                {/* Marcas selecionadas (ou sugestões iniciais) */}
                {selectedBrands.length > 0 ? (
                  <div className="mb-2.5 space-y-2">
                    {selectedBrands.map((brand) => {
                      const models = Array.from(brandModelsMap.get(brand) ?? []);
                      return (
                        <div
                          key={brand}
                          className="flex items-center gap-2.5 rounded-2xl border border-slate-800/85 bg-white px-2.5 py-2 shadow-2xs"
                        >
                          <BrandLogo brand={brand} size={28} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-extrabold leading-tight text-slate-900">
                              {brand}
                            </p>
                            <p className="truncate text-[10.5px] text-slate-500">
                              {models.length > 0 ? models.join(', ') : 'Todos os modelos'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleBrandFilter(brand)}
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white transition hover:bg-red-600"
                            title={`Remover ${brand}`}
                            aria-label={`Remover ${brand}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mb-2.5 space-y-1.5">
                    {availableBrands.slice(0, 3).map((brand) => {
                      const models = Array.from(brandModelsMap.get(brand) ?? []);
                      return (
                        <button
                          key={brand}
                          type="button"
                          onClick={() => toggleBrandFilter(brand)}
                          className="flex w-full items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-2.5 py-2 text-left transition hover:border-logo-purple/60 hover:bg-slate-50/70"
                        >
                          <BrandLogo brand={brand} size={28} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-extrabold leading-tight text-slate-900">
                              {brand}
                            </p>
                            <p className="truncate text-[10.5px] text-slate-500">
                              {models.length > 0 ? models.join(', ') : 'Ver anúncios'}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowBrandPicker((v) => !v)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-logo-purple py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-logo-purple-light"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{showBrandPicker ? 'Fechar marcas' : 'Adicionar marca'}</span>
                </button>

                {showBrandPicker && (
                  <div className="mt-2.5 max-h-48 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-1.5">
                    {availableBrands.map((brand) => {
                      const isSel = selectedBrands.includes(brand);
                      return (
                        <button
                          key={brand}
                          type="button"
                          onClick={() => toggleBrandFilter(brand)}
                          className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-xs font-bold transition ${
                            isSel
                              ? 'bg-logo-purple text-white'
                              : 'bg-white text-slate-800 hover:bg-uva-50 hover:text-logo-purple'
                          }`}
                        >
                          <BrandLogo brand={brand} size={22} />
                          <span className="truncate">{brand}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Caixa de Filtros Técnicos */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-sm">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((v) => !v)}
                className="flex w-full items-center justify-between md:cursor-default"
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-logo-purple">
                  <Filter className="h-4 w-4" />
                  Filtros
                </span>
                <span className="text-[11px] font-bold text-slate-500 md:hidden">
                  {mobileFiltersOpen ? 'Ocultar' : 'Abrir'}
                </span>
              </button>

              <div className={`${mobileFiltersOpen ? 'mt-3 block' : 'hidden'} space-y-3 md:mt-3 md:block`}>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">
                    Preço FIPE (R$)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="number"
                      min={0}
                      value={minFipe}
                      onChange={(e) => setMinFipe(e.target.value)}
                      placeholder="Mín."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      value={maxFipe}
                      onChange={(e) => setMaxFipe(e.target.value)}
                      placeholder="Máx."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">
                    Ano
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="number"
                      min={1950}
                      max={2030}
                      value={minYear}
                      onChange={(e) => setMinYear(e.target.value)}
                      placeholder="De"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                    />
                    <input
                      type="number"
                      min={1950}
                      max={2030}
                      value={maxYear}
                      onChange={(e) => setMaxYear(e.target.value)}
                      placeholder="Até"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">
                    KM máxima
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={maxKm}
                    onChange={(e) => setMaxKm(e.target.value)}
                    placeholder="Ex.: 80000"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">
                    Combustível
                  </label>
                  <select
                    value={fuelFilter}
                    onChange={(e) => setFuelFilter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                  >
                    <option value="">Todos</option>
                    <option value="Flex">Flex</option>
                    <option value="Gasolina">Gasolina</option>
                    <option value="Diesel">Diesel</option>
                    <option value="Híbrido">Híbrido</option>
                    <option value="Elétrico">Elétrico</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">
                    Câmbio
                  </label>
                  <select
                    value={transmissionFilter}
                    onChange={(e) => setTransmissionFilter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                  >
                    <option value="">Todos</option>
                    <option value="Automático">Automático</option>
                    <option value="Manual">Manual</option>
                    <option value="CVT">CVT</option>
                  </select>
                </div>

                {(hasSidebarFilter || hasActiveFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      clearAllFilters();
                      clearSidebarFilters();
                    }}
                    className="w-full rounded-xl bg-slate-100 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
              </div>
            </div>
          </aside>

          {/* COLUNAS 2, 3 E 4 (DIREITA): Anúncios horizontais ou 2 colunas verticais */}
          <div className="md:col-span-3">
            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="mx-auto w-full max-w-[380px] aspect-[9/16] animate-pulse rounded-2xl border border-slate-200 bg-white md:max-w-none md:aspect-auto md:h-[260px]"
                  />
                ))}
              </div>
            ) : filteredVehicles.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                <p className="text-sm font-bold text-slate-800">
                  Nenhum anúncio encontrado para os filtros selecionados.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Ajuste ou limpe os filtros para visualizar todos os anúncios disponíveis.
                </p>
              </div>
            ) : (
              <div
                className={
                  feedViewMode === 'vertical'
                    ? 'grid grid-cols-1 gap-4 md:grid-cols-2'
                    : 'space-y-4'
                }
              >
                {filteredVehicles.map((v) => (
                  <VehicleFeedBox key={v.id} vehicle={v} viewMode={feedViewMode} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
