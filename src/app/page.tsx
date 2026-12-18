'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { DealTypeIcon, DEAL_TYPE_COLOR_CLASSES } from '@/components/DealTypeBadge';
import {
  BANNERS_UPDATED_EVENT,
  BannerItem,
  fetchPersistedBanners,
  getMatchingFeedBanners,
} from '@/lib/banners/banner-store';
import { mergeWithClientVehicles } from '@/lib/vehicles/vehicle-client-store';
import {
  CATEGORY_SUBCATEGORIES,
  PRODUCT_CATEGORIES,
  getBrandsForCategory,
} from '@/lib/domain/categories';

export default function MarketplaceHomePage() {
  const [vehicles, setVehicles] = useState<PublicVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [allBanners, setAllBanners] = useState<BannerItem[]>([]);
  const [customBanners, setCustomBanners] = useState<BannerItem[]>([]);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [feedBannerIndex, setFeedBannerIndex] = useState(0);
  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState(true);

  // Filtros laterais (coluna 1 de 4) — abre sempre em Carros
  const [sidebarMode, setSidebarMode] = useState<'vehicle' | 'property'>('vehicle');
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [brandMenuOpen, setBrandMenuOpen] = useState(false);
  const [vehicleDealFilter, setVehicleDealFilter] = useState('');
  const [dealMenuOpen, setDealMenuOpen] = useState(false);
  const [minFipe, setMinFipe] = useState('');
  const [maxFipe, setMaxFipe] = useState('');
  const [minYear, setMinYear] = useState('');
  const [maxYear, setMaxYear] = useState('');
  const [maxKm, setMaxKm] = useState('');
  const [fuelFilter, setFuelFilter] = useState('');
  const [transmissionFilter, setTransmissionFilter] = useState('');
  const [tractionFilter, setTractionFilter] = useState('');

  // Filtros específicos de Imóveis
  const [propertyCategoryFilter, setPropertyCategoryFilter] = useState('');
  const [propertyDealFilter, setPropertyDealFilter] = useState('');
  const [minAreaM2, setMinAreaM2] = useState('');
  const [minBathrooms, setMinBathrooms] = useState('');
  const [minLivingRooms, setMinLivingRooms] = useState('');
  const [minKitchens, setMinKitchens] = useState('');
  const [minBedrooms, setMinBedrooms] = useState('');
  const [minSuites, setMinSuites] = useState('');
  const [minParking, setMinParking] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [sidebarCategoryMenuOpen, setSidebarCategoryMenuOpen] = useState(false);
  const sidebarCategoryRef = useRef<HTMLDivElement | null>(null);
  const brandListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!sidebarCategoryMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (sidebarCategoryRef.current && !sidebarCategoryRef.current.contains(e.target as Node)) {
        setSidebarCategoryMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [sidebarCategoryMenuOpen]);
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
    setSelectedBrands([]);
    if (brandListRef.current) {
      brandListRef.current.scrollTop = 0;
    }
  }, [activeCategory, activeSubcategory]);

  useEffect(() => {
    if (brandMenuOpen && brandListRef.current) {
      brandListRef.current.scrollTop = 0;
    }
  }, [brandMenuOpen]);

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
      setAllBanners(all);
      const topActive = all.filter(
        (b) => b.active && b.imageUrl && (b.placement ?? 'top') === 'top'
      );
      setCustomBanners(topActive);
      setBannerIndex((prev) => (topActive.length > 0 ? prev % topActive.length : 0));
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

  const feedBanners = useMemo(
    () =>
      getMatchingFeedBanners(allBanners, {
        sidebarMode,
        activeCategory,
        activeSubcategory,
      }),
    [allBanners, sidebarMode, activeCategory, activeSubcategory]
  );

  useEffect(() => {
    setFeedBannerIndex(0);
  }, [sidebarMode, activeCategory, activeSubcategory, feedBanners.length]);

  useEffect(() => {
    if (feedBanners.length <= 1) return;
    const current = feedBanners[feedBannerIndex] ?? feedBanners[0];
    const ms = Math.max(1, current.durationSeconds || 5) * 1000;
    const timer = window.setTimeout(() => {
      setFeedBannerIndex((prev) => (prev + 1) % feedBanners.length);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [feedBanners, feedBannerIndex]);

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

  const formatCurrencyDigits = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    return Number(digits).toLocaleString('pt-BR');
  };

  const parseCurrencyDigits = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    return digits ? Number(digits) : 0;
  };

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
        const extractCount = (pattern: RegExp) => {
          const m = normalizeText(v.description ?? '').match(pattern);
          return m ? Number(m[1]) : 0;
        };
        if (minBathrooms && (v.bathrooms ?? extractCount(/(\d+)\s*banheir/)) < Number(minBathrooms))
          return false;
        if (
          minLivingRooms &&
          (v.livingRooms ?? extractCount(/(\d+)\s*sala/)) < Number(minLivingRooms)
        )
          return false;
        if (minKitchens && (v.kitchens ?? extractCount(/(\d+)\s*cozinh/)) < Number(minKitchens))
          return false;
        if (minBedrooms && (v.bedrooms ?? extractCount(/(\d+)\s*quart/)) < Number(minBedrooms))
          return false;
        if (minSuites && (v.suites ?? extractCount(/(\d+)\s*suit/)) < Number(minSuites))
          return false;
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
        const maxKmVal = parseCurrencyDigits(maxKm);
        if (maxKmVal && v.mileage > maxKmVal) return false;
        if (fuelFilter && !normalizeText(v.fuel).includes(normalizeText(fuelFilter))) return false;
        if (
          transmissionFilter &&
          !normalizeText(v.transmission).includes(normalizeText(transmissionFilter))
        ) {
          return false;
        }
        if (
          tractionFilter &&
          !normalizeText(v.traction ?? '4x2').includes(normalizeText(tractionFilter))
        ) {
          return false;
        }
      }

      const minFipeVal = parseCurrencyDigits(minFipe);
      const maxFipeVal = parseCurrencyDigits(maxFipe);
      if (minFipeVal && v.fipePrice < minFipeVal) return false;
      if (maxFipeVal && v.fipePrice > maxFipeVal) return false;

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
    minBathrooms,
    minLivingRooms,
    minKitchens,
    minBedrooms,
    minSuites,
    minParking,
    minFipe,
    maxFipe,
    minYear,
    maxYear,
    maxKm,
    fuelFilter,
    transmissionFilter,
    tractionFilter,
  ]);

  // Conta quantos veículos de cada marca estão disponíveis na categoria/subcategoria ativa
  const { brandCountMap, availableBrands } = useMemo(() => {
    const counts = new Map<string, number>();
    const canonicalByNorm = new Map<string, string>();

    const categoryBrands = getBrandsForCategory(activeCategory, activeSubcategory);

    for (const b of categoryBrands) {
      const key = normalizeText(b);
      canonicalByNorm.set(key, b);
      counts.set(b, 0);
    }

    for (const v of vehicles) {
      const itemCat = v.category || (v.listingType === 'property' ? 'Residências' : 'Carros');
      const isProp =
        v.listingType === 'property' || ['Residências', 'Comerciais', 'Rurais'].includes(itemCat);
      if (isProp || !v.brand) continue;

      if (activeCategory && normalizeText(itemCat) !== normalizeText(activeCategory)) {
        continue;
      }

      if (activeSubcategory) {
        const normActiveSub = normalizeText(activeSubcategory);
        if (v.subcategory && normalizeText(v.subcategory) === normActiveSub) {
          // correspondência exata
        } else {
          const subTokens = normActiveSub.split(/[\/\s]+/).filter((t) => t.length >= 2);
          const haystack = normalizeText(
            [v.subcategory ?? '', v.brand, v.model, v.version, v.description, itemCat].join(' ')
          );
          const matchesSub =
            haystack.includes(normActiveSub) || subTokens.some((tok) => haystack.includes(tok));
          if (!matchesSub) continue;
        }
      }

      const key = normalizeText(v.brand);
      const display = canonicalByNorm.get(key) ?? v.brand.trim();
      canonicalByNorm.set(key, display);
      counts.set(display, (counts.get(display) ?? 0) + 1);
    }

    const sorted = Array.from(counts.keys()).sort((a, b) => a.localeCompare(b, 'pt-BR'));

    return { brandCountMap: counts, availableBrands: sorted };
  }, [vehicles, activeCategory, activeSubcategory]);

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
      minBathrooms ||
      minLivingRooms ||
      minKitchens ||
      minBedrooms ||
      minSuites ||
      minParking ||
      minFipe ||
      maxFipe ||
      minYear ||
      maxYear ||
      maxKm ||
      fuelFilter ||
      transmissionFilter ||
      tractionFilter
  );

  const clearSidebarFilters = () => {
    setSelectedBrands([]);
    setBrandMenuOpen(false);
    setVehicleDealFilter('');
    setPropertyCategoryFilter('');
    setPropertyDealFilter('');
    setMinAreaM2('');
    setMinBathrooms('');
    setMinLivingRooms('');
    setMinKitchens('');
    setMinBedrooms('');
    setMinSuites('');
    setMinParking('');
    setMinFipe('');
    setMaxFipe('');
    setMinYear('');
    setMaxYear('');
    setMaxKm('');
    setFuelFilter('');
    setTransmissionFilter('');
    setTractionFilter('');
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
          <div
            className={`mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white px-4 py-2.5 shadow-2xs ${
              sidebarMode === 'property' ? 'border-logo-purple/20' : 'border-logo-green/50'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1 font-bold ${
                  sidebarMode === 'property' ? 'text-logo-purple' : 'text-logo-green-hover'
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                Filtro ativo:
              </span>
              {(activeUf || activeCity) && (
                <span className="rounded-full bg-logo-green-50 px-2.5 py-0.5 font-bold text-slate-900">
                  {[activeUf, activeCity].filter(Boolean).join(', ')}
                </span>
              )}
              {activeListingType && (
                <span
                  className={`rounded-full px-2.5 py-0.5 font-bold ${
                    activeListingType === 'property'
                      ? 'bg-uva-50 text-uva-700'
                      : 'bg-logo-green/25 text-logo-green-hover'
                  }`}
                >
                  {activeListingType === 'vehicle' ? 'Carro' : 'Imóvel'}
                  {activeDealType ? ` → ${activeDealType.replace(/_/g, ' ')}` : ''}
                </span>
              )}
              {activeCategory && (
                <span
                  className={`rounded-full px-2.5 py-0.5 font-bold ${
                    sidebarMode === 'property'
                      ? 'bg-logo-purple-50 text-logo-purple'
                      : 'bg-logo-green/25 text-logo-green-hover'
                  }`}
                >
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
              className={`mx-auto inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold transition sm:mx-0 sm:px-2.5 sm:py-1 ${
                sidebarMode === 'property'
                  ? 'bg-logo-purple text-white hover:bg-logo-purple-light'
                  : 'bg-logo-green text-logo-purple-950 hover:bg-logo-green-hover'
              }`}
            >
              <X className="h-3.5 w-3.5" />
              Limpar filtro
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4 md:items-start">
          {/* COLUNA 1 (ESQUERDA): Categorias (antes de escolher) + Marca + Filtros */}
          <aside className="space-y-3 md:col-span-1">
            <div className="space-y-3 md:sticky md:top-[76px]">
              {/* Botão Categorias ao lado esquerdo do banner (no primeiro momento, antes de escolher categoria) */}
              {!activeCategory && (
                <div ref={sidebarCategoryRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setSidebarCategoryMenuOpen((v) => !v)}
                    className={`flex w-full items-center justify-between gap-2 rounded-2xl border-2 bg-white px-3.5 py-2.5 text-left shadow-sm transition ${
                      sidebarMode === 'property'
                        ? 'border-logo-purple text-logo-purple hover:bg-uva-50/40'
                        : 'border-logo-green text-logo-purple-950 hover:bg-logo-green-50/60'
                    }`}
                    aria-expanded={sidebarCategoryMenuOpen}
                  >
                    <span className="text-sm font-extrabold">Categorias</span>
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-lg ${
                        sidebarMode === 'property'
                          ? 'bg-uva-50 text-logo-purple'
                          : 'bg-logo-green/25 text-logo-purple-950'
                      }`}
                    >
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${
                          sidebarCategoryMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>

                  {sidebarCategoryMenuOpen && (
                    <div className="absolute left-0 right-0 top-full z-40 mt-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                      <ul className="max-h-[65vh] space-y-0.5 overflow-y-auto">
                        {PRODUCT_CATEGORIES.filter((category) => {
                          const isPropertyCategory = [
                            'Residências',
                            'Comerciais',
                            'Rurais',
                          ].includes(category);
                          return sidebarMode === 'property'
                            ? isPropertyCategory
                            : !isPropertyCategory;
                        }).map((category) => (
                          <li key={category}>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCategory(category);
                                setActiveSubcategory(null);
                                setSidebarCategoryMenuOpen(false);
                              }}
                              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-700 transition ${
                                sidebarMode === 'property'
                                  ? 'hover:bg-uva-50 hover:text-logo-purple'
                                  : 'hover:bg-logo-green-50 hover:text-logo-purple-950'
                              }`}
                            >
                              <span>{category}</span>
                              <span className="text-[11px] font-bold text-slate-400">
                                {CATEGORY_SUBCATEGORIES[category]?.length ?? 0}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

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
                    <span className="truncate text-sm font-extrabold text-slate-900">
                      Filtrar por Marca
                      {activeSubcategory
                        ? ` • ${activeSubcategory}`
                        : activeCategory
                          ? ` • ${activeCategory}`
                          : ''}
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

                {/* Lista vertical de marcas com logo (abre ao clicar na seta, sempre no topo na letra A) */}
                {brandMenuOpen && (
                <div ref={brandListRef} className="mt-2.5 max-h-64 space-y-1.5 overflow-y-auto pr-0.5">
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
                        <BrandLogo brand={brand} size={30} />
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
                  onClick={() => {
                    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
                      setDesktopFiltersOpen((v) => !v);
                    } else {
                      setMobileFiltersOpen((v) => !v);
                    }
                  }}
                  className="flex w-full items-center justify-between gap-2 text-left"
                >
                  <span
                    className={`inline-flex items-center gap-1.5 text-sm font-extrabold ${
                      sidebarMode === 'property' ? 'text-logo-purple' : 'text-logo-green-hover'
                    }`}
                  >
                    <Filter className="h-4 w-4" />
                    {sidebarMode === 'property' ? 'Filtros de Imóvel' : 'Filtros de Carro'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="text-[11px] font-bold text-slate-500 md:hidden">
                      {mobileFiltersOpen ? 'Ocultar' : 'Abrir'}
                    </span>
                    <span className="hidden h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-logo-purple transition hover:bg-uva-50 md:inline-flex">
                      {desktopFiltersOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </span>
                </button>

                <div
                  className={`space-y-3 ${mobileFiltersOpen ? 'mt-3 block' : 'hidden'} ${
                    desktopFiltersOpen ? 'md:mt-3 md:block' : 'md:hidden'
                  }`}
                >
                  {sidebarMode === 'property' ? (
                    <>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Categoria do Imóvel
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={propertyCategoryFilter}
                            onChange={(e) => setPropertyCategoryFilter(e.target.value)}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todas</option>
                            <option value="Residências">Residências</option>
                            <option value="Comerciais">Comerciais</option>
                            <option value="Rurais">Rurais</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-purple px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-logo-purple-light"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Tipo de Negócio
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={propertyDealFilter}
                            onChange={(e) => setPropertyDealFilter(e.target.value)}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todos</option>
                            <option value="no_dinheiro">No dinheiro</option>
                            <option value="imovel_menor_valor">Imóvel de menor valor</option>
                            <option value="imovel_maior_valor">Imóvel de maior valor</option>
                            <option value="imovel_mesmo_preco">Imóvel do mesmo preço</option>
                            <option value="carro_mais_dinheiro">Carro + dinheiro</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-purple px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-logo-purple-light"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Valor do Imóvel (R$)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={minFipe}
                              onChange={(e) => setMinFipe(formatCurrencyDigits(e.target.value))}
                              placeholder="Mín."
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                            />
                            <input
                              type="text"
                              inputMode="numeric"
                              value={maxFipe}
                              onChange={(e) => setMaxFipe(formatCurrencyDigits(e.target.value))}
                              placeholder="Máx."
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-purple px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-logo-purple-light"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Área mínima (m²)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={minAreaM2}
                            onChange={(e) => setMinAreaM2(e.target.value)}
                            placeholder="Ex.: 100"
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-purple px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-logo-purple-light"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Banheiros
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={minBathrooms}
                            onChange={(e) => setMinBathrooms(e.target.value)}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todos</option>
                            <option value="1">1+</option>
                            <option value="2">2+</option>
                            <option value="3">3+</option>
                            <option value="4">4+</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-purple px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-logo-purple-light"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Salas
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={minLivingRooms}
                            onChange={(e) => setMinLivingRooms(e.target.value)}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todas</option>
                            <option value="1">1+</option>
                            <option value="2">2+</option>
                            <option value="3">3+</option>
                            <option value="4">4+</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-purple px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-logo-purple-light"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Cozinhas
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={minKitchens}
                            onChange={(e) => setMinKitchens(e.target.value)}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todas</option>
                            <option value="1">1+</option>
                            <option value="2">2+</option>
                            <option value="3">3+</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-purple px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-logo-purple-light"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Quartos
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={minBedrooms}
                            onChange={(e) => setMinBedrooms(e.target.value)}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todos</option>
                            <option value="1">1+</option>
                            <option value="2">2+</option>
                            <option value="3">3+</option>
                            <option value="4">4+</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-purple px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-logo-purple-light"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Suítes
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={minSuites}
                            onChange={(e) => setMinSuites(e.target.value)}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todas</option>
                            <option value="1">1+</option>
                            <option value="2">2+</option>
                            <option value="3">3+</option>
                            <option value="4">4+</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-purple px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-logo-purple-light"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Vagas
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={minParking}
                            onChange={(e) => setMinParking(e.target.value)}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todas</option>
                            <option value="1">1+</option>
                            <option value="2">2+</option>
                            <option value="3">3+</option>
                            <option value="4">4+</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-purple px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-logo-purple-light"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="relative">
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Tipo de Negócio
                        </label>
                        {(() => {
                          const dealOpts = [
                            { value: '', label: 'Todos' },
                            { value: 'no_dinheiro', label: 'No dinheiro' },
                            { value: 'menor_valor', label: 'Aceito carro de menor valor + R$' },
                            { value: 'maior_valor', label: 'Aceito carro de maior valor e intero com R$' },
                            { value: 'troca_na_orelha', label: 'Aceita troca na orelha' },
                            { value: 'imovel_na_troca', label: 'Aceita imóvel na troca' },
                          ];
                          const currentOpt =
                            dealOpts.find((o) => o.value === vehicleDealFilter) ?? dealOpts[0];
                          return (
                            <>
                              <button
                                type="button"
                                onClick={() => setDealMenuOpen((v) => !v)}
                                className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs font-semibold text-slate-900 hover:bg-white focus:border-logo-purple focus:outline-none"
                              >
                                <span className="flex min-w-0 items-center gap-1.5 truncate">
                                  {currentOpt.value && <DealTypeIcon type={currentOpt.value} />}
                                  <span
                                    className={`truncate ${
                                      currentOpt.value
                                        ? DEAL_TYPE_COLOR_CLASSES[currentOpt.value] ?? ''
                                        : ''
                                    }`}
                                  >
                                    {currentOpt.label}
                                  </span>
                                </span>
                                <ChevronDown
                                  className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform ${
                                    dealMenuOpen ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>

                              {dealMenuOpen && (
                                <div className="absolute left-0 right-0 top-full z-30 mt-1 space-y-0.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                                  {dealOpts.map((opt) => {
                                    const selected = vehicleDealFilter === opt.value;
                                    return (
                                      <button
                                        key={opt.value || 'all'}
                                        type="button"
                                        onClick={() => {
                                          setVehicleDealFilter(opt.value);
                                          setDealMenuOpen(false);
                                        }}
                                        className={`flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-semibold transition ${
                                          selected
                                            ? 'bg-uva-50 text-logo-purple'
                                            : 'text-slate-800 hover:bg-slate-50'
                                        }`}
                                      >
                                        {opt.value && <DealTypeIcon type={opt.value} />}
                                        <span
                                          className={
                                            opt.value && !selected
                                              ? DEAL_TYPE_COLOR_CLASSES[opt.value]
                                              : undefined
                                          }
                                        >
                                          {opt.label}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Preço
                        </label>
                        <div className="flex items-center gap-1.5">
                          <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={minFipe}
                              onChange={(e) => setMinFipe(formatCurrencyDigits(e.target.value))}
                              placeholder="Mín."
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                            />
                            <input
                              type="text"
                              inputMode="numeric"
                              value={maxFipe}
                              onChange={(e) => setMaxFipe(formatCurrencyDigits(e.target.value))}
                              placeholder="Máx."
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-green px-2.5 py-1.5 text-[11px] font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Ano
                        </label>
                        <div className="flex items-center gap-1.5">
                          <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5">
                            <input
                              type="number"
                              min={1950}
                              max={2030}
                              value={minYear}
                              onChange={(e) => setMinYear(e.target.value)}
                              placeholder="De"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                            />
                            <input
                              type="number"
                              min={1950}
                              max={2030}
                              value={maxYear}
                              onChange={(e) => setMaxYear(e.target.value)}
                              placeholder="Até"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-green px-2.5 py-1.5 text-[11px] font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          KM máxima
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={maxKm}
                            onChange={(e) => setMaxKm(formatCurrencyDigits(e.target.value))}
                            placeholder="Ex.: 80.000"
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-green px-2.5 py-1.5 text-[11px] font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Combustível
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={fuelFilter}
                            onChange={(e) => setFuelFilter(e.target.value)}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todos</option>
                            <option value="Flex">Flex</option>
                            <option value="Gasolina">Gasolina</option>
                            <option value="Diesel">Diesel</option>
                            <option value="Híbrido">Híbrido</option>
                            <option value="Elétrico">Elétrico</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-green px-2.5 py-1.5 text-[11px] font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Câmbio
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={transmissionFilter}
                            onChange={(e) => setTransmissionFilter(e.target.value)}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todos</option>
                            <option value="Automático">Automático</option>
                            <option value="Manual">Manual</option>
                            <option value="CVT">CVT</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-green px-2.5 py-1.5 text-[11px] font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover"
                          >
                            Filtrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Tipo de Tração
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={tractionFilter}
                            onChange={(e) => setTractionFilter(e.target.value)}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                          >
                            <option value="">Todos</option>
                            <option value="4x2">4x2</option>
                            <option value="4x4">4x4</option>
                            <option value="AWD">AWD</option>
                            <option value="4WD">4WD</option>
                            <option value="6x2">6x2</option>
                            <option value="6x4">6x4</option>
                            <option value="6x6">6x6</option>
                            <option value="8x2">8x2</option>
                            <option value="8x4">8x4</option>
                            <option value="Dianteira (FWD)">Dianteira (FWD)</option>
                            <option value="Traseira (RWD)">Traseira (RWD)</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(false)}
                            className="shrink-0 rounded-lg bg-logo-green px-2.5 py-1.5 text-[11px] font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover"
                          >
                            Filtrar
                          </button>
                        </div>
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
                      className={`w-full rounded-xl py-2 text-xs font-extrabold transition ${
                        sidebarMode === 'property'
                          ? 'bg-logo-purple text-white hover:bg-logo-purple-light'
                          : 'bg-logo-green text-logo-purple-950 hover:bg-logo-green-hover'
                      }`}
                    >
                      Limpar filtros
                    </button>
                  )}
                </div>
              </div>
            </div>
          </aside>

          {/* COLUNAS 2, 3 E 4 (DIREITA): Banner Segmentado Rotativo (764x180) + Feed abaixo */}
          <div className="space-y-4 md:col-span-3">
            {/* BANNER SEGMENTADO POR CATEGORIA / SUBCATEGORIA (sempre visível acima do feed) */}
            {feedBanners.length > 0 ? (
              (() => {
                const currentFeedBanner = feedBanners[feedBannerIndex] ?? feedBanners[0];
                const animClass =
                  currentFeedBanner.transition === 'top-to-bottom'
                    ? 'animate-banner-top-to-bottom'
                    : currentFeedBanner.transition === 'fade'
                      ? 'animate-banner-fade'
                      : 'animate-banner-side-to-side';

                const media = (
                  <div className="relative aspect-[764/180] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-xs">
                    <img
                      key={`${currentFeedBanner.id}-${feedBannerIndex}`}
                      src={currentFeedBanner.imageUrl}
                      alt={currentFeedBanner.title}
                      className={`h-full w-full object-cover ${animClass}`}
                    />
                    {feedBanners.length > 1 && (
                      <div className="absolute bottom-2 right-2.5 flex items-center gap-1.5 rounded-full bg-black/45 px-2 py-1 backdrop-blur-xs">
                        {feedBanners.map((b, i) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              setFeedBannerIndex(i);
                            }}
                            aria-label={`Ver banner ${i + 1}`}
                            className={`h-1.5 rounded-full transition-all ${
                              i === feedBannerIndex ? 'w-4 bg-logo-green' : 'w-1.5 bg-white/60'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );

                return currentFeedBanner.linkUrl ? (
                  currentFeedBanner.linkUrl.startsWith('http') ? (
                    <a
                      href={currentFeedBanner.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      {media}
                    </a>
                  ) : (
                    <Link href={currentFeedBanner.linkUrl} className="block">
                      {media}
                    </Link>
                  )
                ) : (
                  media
                );
              })()
            ) : (
              <div
                className={`relative flex aspect-[764/180] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border px-6 py-4 text-center shadow-xs ${
                  sidebarMode === 'property'
                    ? 'border-logo-purple/30 bg-gradient-to-r from-logo-purple-950 via-logo-purple to-logo-purple-light text-white'
                    : 'border-logo-green/50 bg-gradient-to-r from-logo-purple-950 via-logo-purple to-logo-green-hover text-white'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-logo-green">
                  <Sparkles className="h-3 w-3" />
                  {activeCategory && activeSubcategory
                    ? `${activeCategory} → ${activeSubcategory}`
                    : activeCategory
                      ? activeCategory
                      : sidebarMode === 'property'
                        ? 'Página Principal • Imóveis'
                        : 'Página Principal • Carros'}
                </span>
                <p className="mt-1.5 text-sm font-black tracking-tight sm:text-lg">
                  Espaço de Banner Segmentado (764 × 180 px)
                </p>
                <p className="mt-0.5 text-[11px] text-white/80">
                  Cadastre banners rotativos para este segmento no Painel Administrativo → Banners.
                </p>
              </div>
            )}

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
