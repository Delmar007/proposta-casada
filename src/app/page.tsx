'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Heart,
  Sparkles,
  Lock,
  Repeat,
  Filter,
  X,
  ChevronDown,
  ChevronUp,
  Car,
  Home,
} from 'lucide-react';
import { PublicVehicle } from '@/lib/domain/types';
import { useActiveUser } from '@/components/ActiveUserProvider';
import { VehicleFeedBox } from '@/components/VehicleFeedBox';
import { BrandLogo } from '@/components/BrandLogo';
import {
  BANNERS_UPDATED_EVENT,
  BannerItem,
  fetchPersistedBanners,
} from '@/lib/banners/banner-store';
import { mergeWithClientVehicles } from '@/lib/vehicles/vehicle-client-store';

export default function MarketplaceHomePage() {
  const [vehicles, setVehicles] = useState<PublicVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [customBanners, setCustomBanners] = useState<BannerItem[]>([]);
  const [bannerIndex, setBannerIndex] = useState(0);

  // Filtros laterais (coluna 1 de 4) — abre sempre em Carros
  const [sidebarMode, setSidebarMode] = useState<'vehicle' | 'property'>('vehicle');
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [brandMenuOpen, setBrandMenuOpen] = useState(false);
  const [vehicleDealFilter, setVehicleDealFilter] = useState('');
  const [minFipe, setMinFipe] = useState('');
  const [maxFipe, setMaxFipe] = useState('');
  const [minYear, setMinYear] = useState('');
  const [maxYear, setMaxYear] = useState('');
  const [maxKm, setMaxKm] = useState('');
  const [fuelFilter, setFuelFilter] = useState('');
  const [transmissionFilter, setTransmissionFilter] = useState('');

  // Filtros específicos de Imóveis
  const [propertyCategoryFilter, setPropertyCategoryFilter] = useState('');
  const [propertyDealFilter, setPropertyDealFilter] = useState('');
  const [minAreaM2, setMinAreaM2] = useState('');
  const [minBedrooms, setMinBedrooms] = useState('');
  const [minParking, setMinParking] = useState('');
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
    setActiveCategory,
    setActiveSubcategory,
    setActiveListingType,
    clearAllFilters,
  } = useActiveUser();

  // Regra de sincronização entre Cabeçalho (Carro/Imóvel), Categorias e Filtros laterais
  useEffect(() => {
    if (activeListingType === 'property') {
      setSidebarMode('property');
    } else if (activeListingType === 'vehicle') {
      setSidebarMode('vehicle');
    }
  }, [activeListingType]);

  useEffect(() => {
    if (!activeCategory) return;
    if (['Residências', 'Comerciais', 'Rurais'].includes(activeCategory)) {
      setSidebarMode('property');
      setActiveListingType('property');
    } else {
      setSidebarMode('vehicle');
      setActiveListingType('vehicle');
    }
  }, [activeCategory, setActiveListingType]);

  useEffect(() => {
    fetch('/api/vehicles', { cache: 'no-store' })
      .then((r) => r.json())
      .then(async (d) => {
        const merged = await mergeWithClientVehicles<PublicVehicle>(d.vehicles ?? [], {
          onlyApproved: true,
        });
        setVehicles(merged);
      })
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

      if (sidebarMode === 'property' && itemListingType !== 'property') {
        return false;
      }

      if (sidebarMode === 'property') {
        if (
          propertyCategoryFilter &&
          normalizeText(itemCategory) !== normalizeText(propertyCategoryFilter)
        ) {
          return false;
        }
        if (
          propertyDealFilter &&
          !(v.dealTypes ?? []).includes(propertyDealFilter as never)
        ) {
          return false;
        }
        if (minAreaM2 && (v.totalAreaM2 ?? v.mileage ?? 0) < Number(minAreaM2)) return false;
        if (minBedrooms && (v.bedrooms ?? 0) < Number(minBedrooms)) return false;
        if (minParking && (v.parkingSpaces ?? 0) < Number(minParking)) return false;
      } else {
        if (
          vehicleDealFilter &&
          !(v.dealTypes ?? []).includes(vehicleDealFilter as never)
        ) {
          return false;
        }
        if (
          selectedBrands.length > 0 &&
          !selectedBrands.some((b) => normalizeText(b) === normalizeText(v.brand))
        ) {
          return false;
        }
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
      }

      if (minFipe && v.fipePrice < Number(minFipe)) return false;
      if (maxFipe && v.fipePrice > Number(maxFipe)) return false;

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
    sidebarMode,
    selectedBrands,
    vehicleDealFilter,
    propertyCategoryFilter,
    propertyDealFilter,
    minAreaM2,
    minBedrooms,
    minParking,
    minFipe,
    maxFipe,
    minYear,
    maxYear,
    maxKm,
    fuelFilter,
    transmissionFilter,
  ]);

  // Conta quantos veículos de cada marca estão disponíveis no site + todas as marcas principais
  const { brandCountMap, availableBrands } = useMemo(() => {
    const counts = new Map<string, number>();
    const canonicalByNorm = new Map<string, string>();

    const popular = [
      'Toyota',
      'Honda',
      'Volkswagen',
      'Chevrolet',
      'Fiat',
      'Jeep',
      'Hyundai',
      'Ford',
      'Renault',
      'Nissan',
      'Mitsubishi',
      'Peugeot',
      'Citroën',
      'Kia',
      'BMW',
      'Mercedes-Benz',
      'Audi',
      'Volvo',
      'BYD',
      'GWM',
      'CAOA Chery',
      'Ram',
      'Land Rover',
      'Porsche',
      'Yamaha',
      'Suzuki',
      'Kawasaki',
      'Scania',
      'Iveco',
      'DAF',
    ];

    for (const b of popular) {
      const key = normalizeText(b);
      canonicalByNorm.set(key, b);
      counts.set(b, 0);
    }

    for (const v of vehicles) {
      const itemCat = v.category || (v.listingType === 'property' ? 'Residências' : 'Carros');
      const isProp =
        v.listingType === 'property' || ['Residências', 'Comerciais', 'Rurais'].includes(itemCat);
      if (isProp || !v.brand) continue;

      const key = normalizeText(v.brand);
      const display = canonicalByNorm.get(key) ?? v.brand.trim();
      canonicalByNorm.set(key, display);
      counts.set(display, (counts.get(display) ?? 0) + 1);
    }

    const sorted = Array.from(counts.keys()).sort((a, b) => {
      const diff = (counts.get(b) ?? 0) - (counts.get(a) ?? 0);
      if (diff !== 0) return diff;
      return a.localeCompare(b, 'pt-BR');
    });

    return { brandCountMap: counts, availableBrands: sorted };
  }, [vehicles]);

  const toggleBrandFilter = (brand: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]
    );
  };

  const hasSidebarFilter = Boolean(
    selectedBrands.length > 0 ||
      vehicleDealFilter ||
      propertyCategoryFilter ||
      propertyDealFilter ||
      minAreaM2 ||
      minBedrooms ||
      minParking ||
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
    setBrandMenuOpen(false);
    setVehicleDealFilter('');
    setPropertyCategoryFilter('');
    setPropertyDealFilter('');
    setMinAreaM2('');
    setMinBedrooms('');
    setMinParking('');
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
          {/* COLUNA 1 (ESQUERDA): Botões Carro/Imóvel + Marca e Modelo + Filtros */}
          <aside className="space-y-3 md:col-span-1">
            <div className="space-y-3 md:sticky md:top-[76px]">
              {/* Botões Carro (verde quando ativo) e Imóvel (roxo quando ativo) acima de Marca e modelo */}
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-sm">
                <button
                  type="button"
                  onClick={() => {
                    setSidebarMode('vehicle');
                    setActiveListingType('vehicle');
                    if (
                      activeCategory &&
                      ['Residências', 'Comerciais', 'Rurais'].includes(activeCategory)
                    ) {
                      setActiveCategory(null);
                      setActiveSubcategory(null);
                    }
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                    sidebarMode === 'vehicle'
                      ? 'bg-logo-green text-logo-purple-950 shadow-xs'
                      : 'bg-transparent text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Car className="h-4 w-4" />
                  <span>Carro</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSidebarMode('property');
                    setActiveListingType('property');
                    if (
                      activeCategory &&
                      !['Residências', 'Comerciais', 'Rurais'].includes(activeCategory)
                    ) {
                      setActiveCategory(null);
                      setActiveSubcategory(null);
                    }
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                    sidebarMode === 'property'
                      ? 'bg-logo-purple text-white shadow-xs'
                      : 'bg-transparent text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Home className="h-4 w-4" />
                  <span>Imóvel</span>
                </button>
              </div>

              {/* Caixa Separador por Marcas com Logo (somente quando em Carro) */}
              {sidebarMode === 'vehicle' && (
              <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setBrandMenuOpen((v) => !v)}
                    className="flex flex-1 items-center justify-between gap-2 text-left"
                    aria-expanded={brandMenuOpen}
                  >
                    <span className="text-sm font-extrabold text-slate-900">
                      Marca
                      {selectedBrands.length > 0 ? ` (${selectedBrands.length})` : ''}
                    </span>
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-logo-purple transition hover:bg-uva-50">
                      {brandMenuOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </button>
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

                {/* Lista vertical de marcas com logo (abre ao clicar na seta, recolhe ao clicar novamente) */}
                {brandMenuOpen && (
                <div className="mt-2.5 max-h-64 space-y-1.5 overflow-y-auto pr-0.5">
                  {[
                    ...selectedBrands,
                    ...availableBrands.filter((b) => !selectedBrands.includes(b)),
                  ].map((brand) => {
                    const isSel = selectedBrands.includes(brand);
                    const count = brandCountMap.get(brand) ?? 0;
                    return (
                      <div
                        key={brand}
                        onClick={() => toggleBrandFilter(brand)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleBrandFilter(brand);
                          }
                        }}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border bg-white px-2.5 py-2 transition ${
                          isSel
                            ? 'border-logo-purple bg-uva-50/40 shadow-2xs'
                            : 'border-slate-200 hover:border-logo-purple/60 hover:bg-slate-50/70'
                        }`}
                      >
                        <BrandLogo brand={brand} size={28} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-extrabold leading-tight text-slate-900">
                            {brand}
                          </p>
                          <p
                            className={`truncate text-[10.5px] font-semibold ${
                              count > 0 ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {count} {count === 1 ? 'veículo disponível' : 'veículos disponíveis'}
                          </p>
                        </div>
                        {isSel ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleBrandFilter(brand);
                            }}
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white transition hover:bg-red-600"
                            title={`Remover ${brand}`}
                            aria-label={`Remover ${brand}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        ) : (
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                              count > 0
                                ? 'bg-logo-green/30 text-logo-purple-950'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {count}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                )}
              </div>
              )}

              {/* Caixa de Filtros Técnicos (Carro ou Imóvel) */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-sm">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((v) => !v)}
                  className="flex w-full items-center justify-between md:cursor-default"
                >
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-logo-purple">
                    <Filter className="h-4 w-4" />
                    {sidebarMode === 'property' ? 'Filtros de Imóvel' : 'Filtros de Carro'}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500 md:hidden">
                    {mobileFiltersOpen ? 'Ocultar' : 'Abrir'}
                  </span>
                </button>

                <div className={`${mobileFiltersOpen ? 'mt-3 block' : 'hidden'} space-y-3 md:mt-3 md:block`}>
                  {sidebarMode === 'property' ? (
                    <>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Categoria do Imóvel
                        </label>
                        <select
                          value={propertyCategoryFilter}
                          onChange={(e) => setPropertyCategoryFilter(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                        >
                          <option value="">Todas</option>
                          <option value="Residências">Residências</option>
                          <option value="Comerciais">Comerciais</option>
                          <option value="Rurais">Rurais</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Tipo de Negócio
                        </label>
                        <select
                          value={propertyDealFilter}
                          onChange={(e) => setPropertyDealFilter(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                        >
                          <option value="">Todos</option>
                          <option value="no_dinheiro">No dinheiro</option>
                          <option value="imovel_menor_valor">Imóvel de menor valor</option>
                          <option value="imovel_maior_valor">Imóvel de maior valor</option>
                          <option value="imovel_mesmo_preco">Imóvel do mesmo preço</option>
                          <option value="carro_mais_dinheiro">Carro + dinheiro</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Valor do Imóvel (R$)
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
                          Área mínima (m²)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={minAreaM2}
                          onChange={(e) => setMinAreaM2(e.target.value)}
                          placeholder="Ex.: 100"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-slate-700">
                            Quartos
                          </label>
                          <select
                            value={minBedrooms}
                            onChange={(e) => setMinBedrooms(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todos</option>
                            <option value="1">1+</option>
                            <option value="2">2+</option>
                            <option value="3">3+</option>
                            <option value="4">4+</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-slate-700">
                            Vagas
                          </label>
                          <select
                            value={minParking}
                            onChange={(e) => setMinParking(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todas</option>
                            <option value="1">1+</option>
                            <option value="2">2+</option>
                            <option value="3">3+</option>
                          </select>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Tipo de Negócio
                        </label>
                        <select
                          value={vehicleDealFilter}
                          onChange={(e) => setVehicleDealFilter(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                        >
                          <option value="">Todos</option>
                          <option value="no_dinheiro">No dinheiro</option>
                          <option value="menor_valor">Aceita carro de menor valor</option>
                          <option value="maior_valor">Aceita carro de maior valor</option>
                          <option value="troca_na_orelha">Aceita troca na orelha</option>
                          <option value="imovel_na_troca">Aceito imóvel na troca</option>
                        </select>
                      </div>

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
                    </>
                  )}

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
