'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  PlusCircle,
  Car,
  Building2,
  ShieldCheck,
  Check,
  Sparkles,
  Clock,
  UserCheck,
  Wrench,
  BadgeCheck,
  Gauge,
  ClipboardCheck,
} from 'lucide-react';
import { DealTypeOption, VEHICLE_HIGHLIGHT_BADGES } from '@/lib/domain/types';
import type { FipeBrandOption, FipeModelOption, FipeYearOption } from '@/lib/fipe/fipe-service';
import { useActiveUser } from '@/components/ActiveUserProvider';
import { AuthGate } from '@/components/AuthGate';
import { TradeInPhotoUploader, UploadedPhotoItem } from '@/components/TradeInPhotoUploader';
import { BRAZIL_STATES, getCitiesByUF } from '@/lib/geo/brazil-locations';
import { CATEGORY_SUBCATEGORIES } from '@/lib/domain/categories';
import { saveVehicleToClientStore } from '@/lib/vehicles/vehicle-client-store';
import { detectPIIAndContactLeaks } from '@/lib/privacy/pii-detector';

const VEHICLE_CATEGORIES = [
  'Carros',
  'Motos',
  'Caminhões',
  'Rebocáveis',
  'Ônibus',
  'Vans',
  'Triciclos/Quadriciclos/UTVs',
  'Náutica',
  'Tratores',
] as const;

const PROPERTY_CATEGORIES = ['Residências', 'Comerciais', 'Rurais'] as const;

const ALL_CATEGORIES = [...VEHICLE_CATEGORIES, ...PROPERTY_CATEGORIES];

const PROPERTY_SUBTYPES: Record<string, string[]> = {
  Residências: [
    'Casa',
    'Casa Condomínio',
    'Apartamento',
    'Cobertura',
    'Sobrado',
    'Sobrado Condomínio',
    'Kitnet / Studio',
    'Terreno Residencial',
    'Terreno Condomínio',
    'Terreno Comercial',
  ],
  Comerciais: [
    'Sala Comercial',
    'Loja / Ponto Comercial',
    'Galpão / Depósito',
    'Prédio Comercial',
    'Hotel / Pousada',
    'Terreno Comercial',
  ],
  Rurais: ['Fazenda', 'Sítio', 'Chácara', 'Haras', 'Área Rural / Gleba'],
};

const VEHICLE_DEAL_TYPE_OPTIONS: Array<{ value: DealTypeOption; label: string }> = [
  { value: 'no_dinheiro', label: 'No dinheiro' },
  { value: 'menor_valor', label: 'Aceito carro de menor valor + R$' },
  { value: 'maior_valor', label: 'Aceito carro de maior valor e intero com R$' },
  { value: 'troca_na_orelha', label: 'Aceita troca na orelha' },
  { value: 'imovel_na_troca', label: 'Aceita imóvel na troca' },
];

const PROPERTY_DEAL_TYPE_OPTIONS: Array<{ value: DealTypeOption; label: string }> = [
  { value: 'no_dinheiro', label: 'No dinheiro' },
  { value: 'imovel_menor_valor', label: 'Aceita imóvel de menor valor' },
  { value: 'imovel_maior_valor', label: 'Aceita imóvel de maior valor' },
  { value: 'imovel_mesmo_preco', label: 'Aceita imóvel no mesmo preço' },
  { value: 'carro_mais_dinheiro', label: 'Aceita carro + parte em dinheiro' },
];

const VEHICLE_ACCESSORIES: string[] = [
  'Ar-condicionado',
  'Ar-condicionado digital',
  'Ar-condicionado dual zone',
  'Direção hidráulica',
  'Direção elétrica',
  'Vidros elétricos dianteiros',
  'Vidros elétricos nas 4 portas',
  'Travas elétricas',
  'Retrovisores elétricos',
  'Retrovisores rebatíveis',
  'Alarme',
  'Chave presencial (Keyless)',
  'Partida por botão (Start/Stop)',
  'Partida remota',
  'Central multimídia',
  'Apple CarPlay / Android Auto',
  'Bluetooth',
  'Entrada USB',
  'GPS integrado',
  'Carregador por indução',
  'Painel digital',
  'Head-Up Display',
  'Volante multifuncional',
  'Volante com regulagem de altura',
  'Volante em couro',
  'Paddle Shift (borboletas)',
  'Piloto automático',
  'Piloto automático adaptativo (ACC)',
  'Computador de bordo',
  'Bancos em couro',
  'Bancos com ajuste elétrico',
  'Bancos com aquecimento',
  'Bancos com ventilação',
  'Banco com ajuste de altura',
  'Encosto de braço central',
  'Teto solar',
  'Teto panorâmico',
  'Rodas de liga leve',
  'Faróis de LED',
  'Faróis de neblina',
  'DRL (Luz diurna em LED)',
  'Farol automático',
  'Sensor de chuva',
  'Sensor de estacionamento dianteiro',
  'Sensor de estacionamento traseiro',
  'Câmera de ré',
  'Câmera 360°',
  'Park Assist',
  'Freios ABS',
  'Airbags frontais',
  'Airbags laterais e de cortina',
  'Controle de tração e estabilidade',
  'Assistente de partida em rampa',
  'Alerta de ponto cego',
  'Frenagem autônoma de emergência',
  'Assistente de permanência em faixa',
  'ISOFIX',
  'Engate para reboque',
  'Rack de teto / Bagageiro',
  'Capota marítima / Protetor de caçamba',
];

export default function AnunciarPage() {
  const router = useRouter();
  const { userId, isAuthenticated, activeUf, activeCity } = useActiveUser();

  const [category, setCategory] = useState<string>('Carros');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('');
  const [openSubcategoryMenu, setOpenSubcategoryMenu] = useState<boolean>(false);
  const [dealTypes, setDealTypes] = useState<DealTypeOption[]>(['no_dinheiro']);
  const [photos, setPhotos] = useState<UploadedPhotoItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [profileCompleted, setProfileCompleted] = useState<boolean | null>(null);

  useEffect(() => {
    const syncProfile = () => {
      if (window.localStorage.getItem('mp_profile_completed') === 'true') {
        setProfileCompleted(true);
        return;
      }
      if (!isAuthenticated || !userId) {
        setProfileCompleted(false);
        return;
      }
      fetch(`/api/profile?userId=${encodeURIComponent(userId)}`, {
        headers: { 'x-user-id': userId },
        cache: 'no-store',
      })
        .then((r) => r.json())
        .then((d) => {
          const p = d?.profile;
          const hasWhatsapp =
            typeof p?.whatsapp === 'string' && p.whatsapp.replace(/\D/g, '').length >= 10;
          const isDone = Boolean(hasWhatsapp && (p?.faceVerified || p?.cpf || p?.fullName));
          if (isDone) {
            window.localStorage.setItem('mp_profile_completed', 'true');
            window.dispatchEvent(new Event('mp-profile-updated'));
          }
          setProfileCompleted(isDone);
        })
        .catch(() => setProfileCompleted(false));
    };
    syncProfile();
    window.addEventListener('mp-profile-updated', syncProfile);
    window.addEventListener('storage', syncProfile);
    return () => {
      window.removeEventListener('mp-profile-updated', syncProfile);
      window.removeEventListener('storage', syncProfile);
    };
  }, [isAuthenticated, userId]);
  const [error, setError] = useState('');
  const [submittedPending, setSubmittedPending] = useState(false);

  // Campos comuns
  const [city, setCity] = useState('');
  const [stateUF, setStateUF] = useState('');
  const [fipePrice, setFipePrice] = useState('');
  const [askingPrice, setAskingPrice] = useState('');
  const [minConfidentialPrice, setMinConfidentialPrice] = useState('');
  const [description, setDescription] = useState('');
  const [sellerNotes, setSellerNotes] = useState('');
  const [selectedAccessories, setSelectedAccessories] = useState<string[]>([]);
  const [selectedHighlights, setSelectedHighlights] = useState<string[]>([]);

  const toggleHighlight = (badge: string) => {
    setSelectedHighlights((prev) =>
      prev.includes(badge) ? prev.filter((b) => b !== badge) : [...prev, badge]
    );
  };

  const toggleAccessory = (item: string) => {
    setSelectedAccessories((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  };

  // Campos de Veículos Móveis + API FIPE
  const [fipeBrands, setFipeBrands] = useState<FipeBrandOption[]>([]);
  const [fipeModels, setFipeModels] = useState<FipeModelOption[]>([]);
  const [fipeYearOptions, setFipeYearOptions] = useState<FipeYearOption[]>([]);
  const [selectedFipeBrandCode, setSelectedFipeBrandCode] = useState('');
  const [selectedFipeBrandName, setSelectedFipeBrandName] = useState('');
  const [selectedFipeModelCode, setSelectedFipeModelCode] = useState('');
  const [selectedFipeYearCode, setSelectedFipeYearCode] = useState('');
  const [loadingFipe, setLoadingFipe] = useState(false);
  const [loadingYears, setLoadingYears] = useState(false);
  const [loadingFipePrice, setLoadingFipePrice] = useState(false);
  const [fipeOfficialMeta, setFipeOfficialMeta] = useState<{
    fipeCode?: string;
    referenceMonth?: string;
  } | null>(null);

  // Veículo desejado para a troca (API FIPE)
  const [desiredBrands, setDesiredBrands] = useState<FipeBrandOption[]>([]);
  const [desiredBrandCode, setDesiredBrandCode] = useState('');
  const [desiredBrandName, setDesiredBrandName] = useState('');
  const [desiredModels, setDesiredModels] = useState<FipeModelOption[]>([]);
  const [desiredModelCode, setDesiredModelCode] = useState('');
  const [desiredModelName, setDesiredModelName] = useState('');
  const [desiredYears, setDesiredYears] = useState<number[]>([]);
  const [desiredYearStart, setDesiredYearStart] = useState('');
  const [desiredYearEnd, setDesiredYearEnd] = useState('');
  const [loadingDesiredModels, setLoadingDesiredModels] = useState(false);
  const [loadingDesiredYears, setLoadingDesiredYears] = useState(false);

  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [version, setVersion] = useState('');
  const [manufactureYear, setManufactureYear] = useState('');
  const [modelYear, setModelYear] = useState('');
  const [mileage, setMileage] = useState('');
  const [fuel, setFuel] = useState('');
  const [transmission, setTransmission] = useState('Automático');
  const [engine, setEngine] = useState('');
  const [traction, setTraction] = useState('4x2');
  const [color, setColor] = useState('');

  const formatBRL = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const parseReaisValue = (raw: string): number => {
    const clean = raw.replace(/,00$/, '').replace(/\D/g, '');
    return clean ? Number(clean) : 0;
  };

  const handleReaisChange = (raw: string, setter: (v: string) => void) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) {
      setter('');
      return;
    }
    setter(`R$ ${Number(digits).toLocaleString('pt-BR')}`);
  };

  const handleReaisBlur = (raw: string, setter: (v: string) => void) => {
    const val = parseReaisValue(raw);
    if (val > 0) setter(formatBRL(val));
  };

  const handleReaisFocus = (raw: string, setter: (v: string) => void) => {
    const val = parseReaisValue(raw);
    if (val > 0) setter(`R$ ${val.toLocaleString('pt-BR')}`);
  };

  const fipeVehicleType: 'cars' | 'motorcycles' | 'trucks' =
    category === 'Motos'
      ? 'motorcycles'
      : category === 'Caminhões' || category === 'Ônibus'
        ? 'trucks'
        : 'cars';

  useEffect(() => {
    setSelectedFipeBrandCode('');
    setSelectedFipeBrandName('');
    setSelectedFipeModelCode('');
    setSelectedFipeYearCode('');
    setFipeModels([]);
    setFipeYearOptions([]);
    setFipeOfficialMeta(null);
    setFipePrice('');
    setBrand('');
    setModel('');
    setVersion('');
    setManufactureYear('');
    fetch(`/api/fipe?vehicleType=${encodeURIComponent(fipeVehicleType)}`)
      .then((r) => r.json())
      .then((d) => setFipeBrands(d.brands ?? []))
      .catch(() => {});
  }, [fipeVehicleType]);

  useEffect(() => {
    fetch('/api/fipe?vehicleType=cars')
      .then((r) => r.json())
      .then((d) => setDesiredBrands(d.brands ?? []))
      .catch(() => {});
  }, []);

  const handleDesiredBrandChange = async (brandCode: string) => {
    setDesiredBrandCode(brandCode);
    setDesiredModelCode('');
    setDesiredModelName('');
    setDesiredModels([]);
    setDesiredYears([]);
    setDesiredYearStart('');
    setDesiredYearEnd('');
    if (!brandCode) {
      setDesiredBrandName('');
      return;
    }
    const foundBrand = desiredBrands.find((b) => b.code === brandCode);
    const cleanName = (foundBrand?.name ?? '').trim();
    setDesiredBrandName(cleanName);
    setLoadingDesiredModels(true);
    try {
      const res = await fetch(
        `/api/fipe?vehicleType=cars&brand=${encodeURIComponent(cleanName)}&brandCode=${encodeURIComponent(brandCode)}`
      );
      const data = await res.json();
      setDesiredModels(data.models ?? []);
    } finally {
      setLoadingDesiredModels(false);
    }
  };

  const handleDesiredModelChange = async (modelCode: string) => {
    setDesiredModelCode(modelCode);
    setDesiredYears([]);
    setDesiredYearStart('');
    setDesiredYearEnd('');
    const found = desiredModels.find((m) => m.code === modelCode);
    if (!found) {
      setDesiredModelName('');
      return;
    }
    setDesiredModelName(found.name);
    setLoadingDesiredYears(true);
    try {
      const res = await fetch(
        `/api/fipe?vehicleType=cars&brand=${encodeURIComponent(desiredBrandName)}&brandCode=${encodeURIComponent(desiredBrandCode)}&modelCode=${encodeURIComponent(modelCode)}`
      );
      const data = await res.json();
      const yrs: number[] = Array.isArray(data.years)
        ? data.years
        : Array.isArray(data.yearOptions)
          ? Array.from(new Set(data.yearOptions.map((y: FipeYearOption) => y.year)))
          : [];
      const sortedAsc = [...yrs].sort((a, b) => a - b);
      setDesiredYears(sortedAsc);
      if (sortedAsc.length > 0) {
        setDesiredYearStart(String(sortedAsc[0]));
        setDesiredYearEnd(String(sortedAsc[sortedAsc.length - 1]));
      }
    } finally {
      setLoadingDesiredYears(false);
    }
  };

  const showDesiredTradeInBox =
    !(PROPERTY_CATEGORIES as readonly string[]).includes(category) &&
    dealTypes.some(
      (d) => d === 'menor_valor' || d === 'maior_valor' || d === 'troca_na_orelha'
    );

  const desiredTradeInSummary = (() => {
    if (!desiredBrandName) return '';
    const base = desiredModelName
      ? `${desiredBrandName}, ${desiredModelName}`
      : desiredBrandName;
    if (desiredYearStart && desiredYearEnd) {
      return desiredYearStart === desiredYearEnd
        ? `${base} (${desiredYearStart})`
        : `${base} de ${desiredYearStart} a ${desiredYearEnd}`;
    }
    if (desiredYearStart) return `${base} a partir de ${desiredYearStart}`;
    if (desiredYearEnd) return `${base} até ${desiredYearEnd}`;
    return base;
  })();

  const handleFipeBrandChange = async (brandCode: string) => {
    setSelectedFipeBrandCode(brandCode);
    setSelectedFipeModelCode('');
    setSelectedFipeYearCode('');
    setFipeYearOptions([]);
    setFipeOfficialMeta(null);
    setManufactureYear('');
    if (!brandCode) {
      setSelectedFipeBrandName('');
      setFipeModels([]);
      return;
    }
    const foundBrand = fipeBrands.find((b) => b.code === brandCode);
    const cleanBrandName = (foundBrand?.name ?? '')
      .replace(/\s*\(Caminhões\/Ônibus\)/i, '')
      .trim();
    setSelectedFipeBrandName(cleanBrandName);
    setBrand(cleanBrandName);
    setLoadingFipe(true);
    try {
      const res = await fetch(
        `/api/fipe?vehicleType=${encodeURIComponent(fipeVehicleType)}&brand=${encodeURIComponent(cleanBrandName)}&brandCode=${encodeURIComponent(brandCode)}`
      );
      const data = await res.json();
      setFipeModels(data.models ?? []);
    } finally {
      setLoadingFipe(false);
    }
  };

  const handleFipeModelChange = async (modelCode: string) => {
    setSelectedFipeModelCode(modelCode);
    setSelectedFipeYearCode('');
    setFipeOfficialMeta(null);
    const found = fipeModels.find((m) => m.code === modelCode);
    if (!found) {
      setFipeYearOptions([]);
      window.sessionStorage.removeItem('mp_anunciar_model_selected');
      window.dispatchEvent(new Event('mp-profile-updated'));
      return;
    }
    window.sessionStorage.setItem('mp_anunciar_model_selected', 'true');
    window.dispatchEvent(new Event('mp-profile-updated'));
    setModel(found.baseModel);
    setVersion(found.version);
    setEngine(found.engine);
    setFuel(found.fuel);
    setTraction(found.traction);
    if (found.fipePrice > 0) {
      setFipePrice(formatBRL(found.fipePrice));
    } else {
      setFipePrice('');
    }

    setLoadingYears(true);
    try {
      const res = await fetch(
        `/api/fipe?vehicleType=${encodeURIComponent(fipeVehicleType)}&brand=${encodeURIComponent(selectedFipeBrandName)}&brandCode=${encodeURIComponent(selectedFipeBrandCode)}&modelCode=${encodeURIComponent(modelCode)}`
      );
      const data = await res.json();
      const opts: FipeYearOption[] = Array.isArray(data.yearOptions) ? data.yearOptions : [];
      setFipeYearOptions(opts);
      if (opts.length > 0) {
        const first = opts[0];
        setSelectedFipeYearCode(first.code);
        setManufactureYear(String(first.year));
        setModelYear(String(first.year));
        setLoadingFipePrice(true);
        try {
          const priceRes = await fetch(
            `/api/fipe?vehicleType=${encodeURIComponent(fipeVehicleType)}&brand=${encodeURIComponent(selectedFipeBrandName)}&brandCode=${encodeURIComponent(selectedFipeBrandCode)}&modelCode=${encodeURIComponent(modelCode)}&yearCode=${encodeURIComponent(first.code)}`
          );
          const priceJson = await priceRes.json();
          if (priceJson?.priceInfo?.price) {
            setFipePrice(formatBRL(priceJson.priceInfo.price));
            if (priceJson.priceInfo.fuel) {
              setFuel(priceJson.priceInfo.fuel);
            }
            setFipeOfficialMeta({
              fipeCode: priceJson.priceInfo.fipeCode,
              referenceMonth: priceJson.priceInfo.referenceMonth,
            });
          }
        } finally {
          setLoadingFipePrice(false);
        }
      }
    } finally {
      setLoadingYears(false);
    }
  };

  const handleFipeYearChange = async (yearCode: string) => {
    setSelectedFipeYearCode(yearCode);
    const opt = fipeYearOptions.find((y) => y.code === yearCode);
    if (!opt) return;
    setManufactureYear(String(opt.year));
    setModelYear(String(opt.year));
    setLoadingFipePrice(true);
    try {
      const priceRes = await fetch(
        `/api/fipe?vehicleType=${encodeURIComponent(fipeVehicleType)}&brand=${encodeURIComponent(selectedFipeBrandName)}&brandCode=${encodeURIComponent(selectedFipeBrandCode)}&modelCode=${encodeURIComponent(selectedFipeModelCode)}&yearCode=${encodeURIComponent(yearCode)}`
      );
      const priceJson = await priceRes.json();
      if (priceJson?.priceInfo?.price) {
        setFipePrice(formatBRL(priceJson.priceInfo.price));
        if (priceJson.priceInfo.fuel) {
          setFuel(priceJson.priceInfo.fuel);
        }
        setFipeOfficialMeta({
          fipeCode: priceJson.priceInfo.fipeCode,
          referenceMonth: priceJson.priceInfo.referenceMonth,
        });
      }
    } catch {
      // mantém valor atual
    } finally {
      setLoadingFipePrice(false);
    }
  };

  // Campos de Imóveis
  const [propertyType, setPropertyType] = useState('Casa');
  const [propertyTitle, setPropertyTitle] = useState('');
  const [totalAreaM2, setTotalAreaM2] = useState('');
  const [builtAreaM2, setBuiltAreaM2] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [parkingSpaces, setParkingSpaces] = useState('');
  const [condoFee, setCondoFee] = useState('');
  const [iptu, setIptu] = useState('');

  const isProperty = (PROPERTY_CATEGORIES as readonly string[]).includes(category);

  const handleCategoryChange = (nextCat: string) => {
    const wasProp = (PROPERTY_CATEGORIES as readonly string[]).includes(category);
    const nextIsProp = (PROPERTY_CATEGORIES as readonly string[]).includes(nextCat);
    setCategory(nextCat);
    setSelectedSubcategory('');
    setOpenSubcategoryMenu((prev) => (category === nextCat ? !prev : true));
    if (wasProp !== nextIsProp) {
      setDealTypes(['no_dinheiro']);
    }
    if (nextIsProp) {
      const firstSub = PROPERTY_SUBTYPES[nextCat]?.[0] ?? 'Imóvel';
      setPropertyType(firstSub);
    }
  };

  const toggleDealType = (val: DealTypeOption) => {
    setDealTypes((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (dealTypes.length === 0) {
      setError('Selecione pelo menos um tipo de negócio.');
      return;
    }
    const piiNotes = detectPIIAndContactLeaks(sellerNotes);
    if (piiNotes.isSuspicious) {
      setError(
        `O texto em "Fale sobre o veículo" contém dados proibidos (${piiNotes.flags
          .map((f) => f.description)
          .slice(0, 2)
          .join('; ')}). Remova telefone, WhatsApp, endereço ou links para publicar.`
      );
      return;
    }

    setSubmitting(true);

    try {
      const payload = isProperty
        ? {
            listingType: 'property',
            category,
            subcategory: selectedSubcategory || propertyType || undefined,
            dealTypes,
            brand: propertyType,
            model: propertyTitle || propertyType,
            version: `${totalAreaM2 || 0} m² • ${category}`,
            manufactureYear: new Date().getFullYear(),
            modelYear: new Date().getFullYear(),
            mileage: Number(totalAreaM2) || 0,
            fuel: category,
            transmission: `${bedrooms || 0} qts`,
            color: `${parkingSpaces || 0} vagas`,
            city: activeCity || city || 'Campo Grande',
            state: activeUf || stateUF || 'MS',
            fipePrice: parseReaisValue(fipePrice) || parseReaisValue(askingPrice),
            askingPrice: parseReaisValue(askingPrice) || parseReaisValue(fipePrice),
            minConfidentialPrice: parseReaisValue(minConfidentialPrice) || undefined,
            description,
            images: photos.map((p) => p.dataUrl),
            propertyType,
            totalAreaM2: Number(totalAreaM2) || undefined,
            builtAreaM2: Number(builtAreaM2) || undefined,
            bedrooms: Number(bedrooms) || undefined,
            bathrooms: Number(bathrooms) || undefined,
            parkingSpaces: Number(parkingSpaces) || undefined,
            condoFee: Number(condoFee) || undefined,
            iptu: Number(iptu) || undefined,
          }
        : {
            listingType: 'vehicle',
            category,
            subcategory: selectedSubcategory || undefined,
            highlights: selectedHighlights.length > 0 ? selectedHighlights : undefined,
            dealTypes,
            desiredTradeIn:
              showDesiredTradeInBox && desiredTradeInSummary
                ? desiredTradeInSummary
                : undefined,
            brand,
            model,
            version,
            engine,
            traction,
            sellerNotes: sellerNotes.trim().slice(0, 600) || undefined,
            textReviewed: false,
            manufactureYear: Number(manufactureYear),
            modelYear: Number(manufactureYear) || new Date().getFullYear(),
            mileage: Number(mileage.replace(/\D/g, '')) || 0,
            fuel,
            transmission,
            color: 'Não informada',
            city: activeCity || city || 'Campo Grande',
            state: activeUf || stateUF || 'MS',
            fipePrice: parseReaisValue(fipePrice) || parseReaisValue(askingPrice),
            askingPrice: parseReaisValue(askingPrice) || parseReaisValue(fipePrice),
            minConfidentialPrice: parseReaisValue(minConfidentialPrice) || undefined,
            description:
              selectedAccessories.length > 0
                ? selectedAccessories.join(' • ')
                : 'Veículo sem acessórios marcados',
            images: photos.map((p) => p.dataUrl),
          };

      const res = await fetch('/api/vehicles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? 'Não foi possível cadastrar o anúncio.');
        setSubmitting(false);
        return;
      }

      if (json.vehicle) {
        await saveVehicleToClientStore({
          ...json.vehicle,
          sellerId: userId,
          moderationStatus: 'pending',
        });
      }

      window.localStorage.setItem('mp_first_listing_done', 'true');
      window.dispatchEvent(new Event('mp-profile-updated'));
      setSubmitting(false);
      setSubmittedPending(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('Erro de conexão ao salvar anúncio.');
      setSubmitting(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <AuthGate
        title="Faça login para cadastrar um anúncio"
        description="Visitantes podem navegar livremente pelo site. Para publicar veículos ou imóveis, entre com Google ou Facebook."
      >
        <></>
      </AuthGate>
    );
  }

  if (profileCompleted === false) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
        <div className="w-full max-w-sm rounded-2xl border-2 border-logo-green bg-white p-6 text-center shadow-2xl">
          <h1 className="text-base font-extrabold text-slate-900">
            Conclua seu cadastro para liberar o +anuncio.
          </h1>
          <p className="mt-1.5 text-xs text-slate-500">
            Finalize todos os dados obrigatórios e a validação no seu perfil para começar a anunciar.
          </p>
          <div className="mt-5 flex items-center justify-center gap-2">
            <Link
              href="/"
              className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
            >
              Voltar
            </Link>
            <Link
              href="/perfil"
              className="rounded-xl bg-logo-green px-4 py-2 text-xs font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover"
            >
              Concluir Cadastro
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (submittedPending) {
    return (
      <div className="mx-auto w-full max-w-[720px] space-y-6 py-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <Clock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
            Anúncio enviado para aprovação!
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Seu anúncio foi recebido e está na fila de conferência da moderação. Assim que as fotos
            e os dados forem aprovados, ele será publicado automaticamente na página inicial.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-xl bg-uva-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-uva-800"
            >
              Voltar para a página inicial
            </Link>
            <button
              type="button"
              onClick={() => setSubmittedPending(false)}
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Cadastrar outro anúncio
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1024px] space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-uva-700 sm:text-[15px]"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar ao feed
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-uva-700 text-white">
            {isProperty ? <Building2 className="h-5 w-5" /> : <Car className="h-5 w-5" />}
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
            Cadastro de Bem
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* 1- Categorias + Menu vertical de subcategorias abaixo */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-sm font-extrabold uppercase tracking-wider text-slate-700 sm:text-[15px]">
                1- Categorias
              </label>
              <button
                type="button"
                onClick={() => setOpenSubcategoryMenu((v) => !v)}
                className="rounded-full bg-logo-purple-50 px-3 py-1 text-xs font-bold text-logo-purple hover:bg-logo-purple-100"
              >
                {selectedSubcategory
                  ? `Subcategoria: ${category} → ${selectedSubcategory}`
                  : `Subcategoria de ${category}: Selecione`}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-6">
              {ALL_CATEGORIES.map((cat) => {
                const selected = category === cat;
                const isPropCat = (PROPERTY_CATEGORIES as readonly string[]).includes(cat);
                const isLongLabel = cat === 'Triciclos/Quadriciclos/UTVs';
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryChange(cat)}
                    className={`rounded-xl border py-2 font-bold transition ${
                      isLongLabel
                        ? 'px-1 text-[10px] leading-tight'
                        : 'px-2 text-xs sm:text-[13px]'
                    } ${
                      isPropCat
                        ? selected
                          ? 'border-logo-purple-950 bg-logo-purple text-white ring-2 ring-logo-green shadow-sm'
                          : 'border-logo-purple bg-logo-purple/90 text-white hover:bg-logo-purple-light'
                        : selected
                        ? 'border-logo-green-hover bg-logo-green text-logo-purple-950 ring-2 ring-logo-purple shadow-sm'
                        : 'border-logo-green-hover/60 bg-logo-green/85 text-logo-purple-950 hover:bg-logo-green'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Menu Vertical de Subcategorias embaixo de Categorias */}
            {openSubcategoryMenu && CATEGORY_SUBCATEGORIES[category] && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-md">
                <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-sm font-extrabold uppercase tracking-wider sm:text-[15px] text-logo-purple">
                    Subcategorias de {category}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenSubcategoryMenu(false)}
                    className="text-xs font-semibold text-slate-500 hover:text-logo-purple"
                  >
                    Fechar
                  </button>
                </div>
                <ul className="grid max-h-80 grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-3">
                  {CATEGORY_SUBCATEGORIES[category].map((sub) => {
                    const isSubSelected = selectedSubcategory === sub;
                    return (
                      <li key={sub}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSubcategory(sub);
                            if (isProperty) {
                              setPropertyType(sub);
                            }
                            setOpenSubcategoryMenu(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[15px] font-semibold transition ${
                            isSubSelected
                              ? 'bg-logo-purple-50 text-logo-purple'
                              : 'text-slate-700 hover:bg-slate-50 hover:text-logo-purple'
                          }`}
                        >
                          <span>{sub}</span>
                          {isSubSelected && <Check className="h-4 w-4 text-logo-purple" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* 2. Tipo de Negócio */}
          <div className="space-y-2">
            <label className="block text-sm font-extrabold uppercase tracking-wider sm:text-[15px] text-slate-700">
              2. Tipo de Negócio Aceito
            </label>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {(isProperty ? PROPERTY_DEAL_TYPE_OPTIONS : VEHICLE_DEAL_TYPE_OPTIONS).map((opt) => {
                const active = dealTypes.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleDealType(opt.value)}
                    className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm font-bold sm:text-[15px] transition ${
                      active
                        ? 'border-uva-700 bg-uva-50 text-uva-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        active
                          ? 'border-uva-700 bg-uva-700 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                    </span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Caixa condicional: Veículo que quero para a troca (API FIPE) — oculta quando for só No dinheiro */}
            {showDesiredTradeInBox && (
              <div className="mt-3 space-y-3 rounded-2xl border border-logo-green-hover bg-logo-green/20 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-logo-purple sm:text-[15px]">
                    <Sparkles className="h-4 w-4 text-logo-purple" />
                    Veículo que quero para a troca:
                  </span>
                  {desiredTradeInSummary && (
                    <span className="rounded-full bg-logo-purple px-3 py-1 text-xs font-bold text-white">
                      Aceito: {desiredTradeInSummary}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                      Marca (FIPE)
                    </label>
                    <select
                      value={desiredBrandCode}
                      onChange={(e) => handleDesiredBrandChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-semibold text-slate-900 sm:text-[15px]"
                    >
                      <option value="">Selecione a marca...</option>
                      {desiredBrands.map((b) => (
                        <option key={b.code} value={b.code}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                      Versão (FIPE)
                    </label>
                    <select
                      value={desiredModelCode}
                      onChange={(e) => handleDesiredModelChange(e.target.value)}
                      disabled={!desiredBrandCode || loadingDesiredModels}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-semibold text-slate-900 sm:text-[15px] disabled:opacity-50"
                    >
                      <option value="">
                        {loadingDesiredModels
                          ? 'Consultando FIPE...'
                          : 'Selecione a versão...'}
                      </option>
                      {desiredModels.map((m) => (
                        <option key={m.code} value={m.code}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                      Ano início {loadingDesiredYears ? '(...)' : ''}
                    </label>
                    <select
                      value={desiredYearStart}
                      onChange={(e) => {
                        setDesiredYearStart(e.target.value);
                        if (
                          desiredYearEnd &&
                          Number(e.target.value) > Number(desiredYearEnd)
                        ) {
                          setDesiredYearEnd(e.target.value);
                        }
                      }}
                      disabled={!desiredModelCode || loadingDesiredYears}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-semibold text-slate-900 sm:text-[15px] disabled:opacity-50"
                    >
                      <option value="">Ano início...</option>
                      {desiredYears.map((y) => (
                        <option key={`start-${y}`} value={String(y)}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                      Ano fim {loadingDesiredYears ? '(...)' : ''}
                    </label>
                    <select
                      value={desiredYearEnd}
                      onChange={(e) => setDesiredYearEnd(e.target.value)}
                      disabled={!desiredModelCode || loadingDesiredYears}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-semibold text-slate-900 sm:text-[15px] disabled:opacity-50"
                    >
                      <option value="">Ano fim...</option>
                      {desiredYears
                        .filter((y) => !desiredYearStart || y >= Number(desiredYearStart))
                        .map((y) => (
                          <option key={`end-${y}`} value={String(y)}>
                            {y}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 3. Dados Específicos (Veículo Móvel vs Imóvel) */}
          <div className="space-y-4 rounded-2xl border border-logo-purple/25 bg-logo-purple/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-uva-800 sm:text-[15px]">
                3. {isProperty ? 'Dados do Imóvel' : 'Dados do Veículo'}
              </h2>
              <span className="inline-flex items-center rounded-full bg-white/90 px-3 py-1 text-xs font-extrabold text-logo-purple shadow-2xs ring-1 ring-logo-purple/20">
                {category}
                {selectedSubcategory ? ` / ${selectedSubcategory}` : ''}
              </span>
            </div>

            {isProperty ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Tipo do Imóvel
                  </label>
                  <select
                    value={propertyType}
                    onChange={(e) => setPropertyType(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px] font-semibold"
                  >
                    {(PROPERTY_SUBTYPES[category] ?? ['Imóvel']).map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Título / Referência do Imóvel
                  </label>
                  <input
                    required
                    value={propertyTitle}
                    onChange={(e) => setPropertyTitle(e.target.value)}
                    placeholder="Ex: Casa Condomínio Alphaville 3 suítes"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Área Total (m²)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={totalAreaM2}
                    onChange={(e) => setTotalAreaM2(e.target.value)}
                    placeholder="Ex: 250"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Área Construída (m²)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={builtAreaM2}
                    onChange={(e) => setBuiltAreaM2(e.target.value)}
                    placeholder="Ex: 180"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Quartos / Salas
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={bedrooms}
                    onChange={(e) => setBedrooms(e.target.value)}
                    placeholder="Ex: 3"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Banheiros
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={bathrooms}
                    onChange={(e) => setBathrooms(e.target.value)}
                    placeholder="Ex: 2"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Vagas de Garagem
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={parkingSpaces}
                    onChange={(e) => setParkingSpaces(e.target.value)}
                    placeholder="Ex: 2"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Condomínio (R$/mês)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={condoFee}
                    onChange={(e) => setCondoFee(e.target.value)}
                    placeholder="Opcional"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    IPTU (R$/ano)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={iptu}
                    onChange={(e) => setIptu(e.target.value)}
                    placeholder="Opcional"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Avaliação de Referência (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={fipePrice}
                    onChange={(e) => handleReaisChange(e.target.value, setFipePrice)}
                    onBlur={() => handleReaisBlur(fipePrice, setFipePrice)}
                    onFocus={() => handleReaisFocus(fipePrice, setFipePrice)}
                    placeholder="R$ 500.000,00"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px] font-bold"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Consulta automática API Tabela FIPE: Marca -> Modelo/Versão/Motor/Combustível -> Anos da versão */}
                <div className="space-y-3 rounded-xl border border-logo-green-hover bg-logo-green p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-logo-purple" />
                      <span className="text-sm font-extrabold uppercase tracking-wider sm:text-[15px] text-logo-purple">
                        API Tabela FIPE
                      </span>
                    </div>
                    {fipePrice && (
                      <span className="rounded-full bg-uva-700 px-3 py-1 text-xs font-bold text-white">
                        Tabela FIPE: {fipePrice}
                        {fipeOfficialMeta?.fipeCode ? ` (Cód. ${fipeOfficialMeta.fipeCode})` : ''}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
                    <div>
                      <select
                        aria-label="Selecione a marca"
                        value={selectedFipeBrandCode}
                        onChange={(e) => handleFipeBrandChange(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-semibold text-slate-900 sm:text-[15px]"
                      >
                        <option value="">Selecione a marca...</option>
                        {fipeBrands.map((b) => (
                          <option key={b.code} value={b.code}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <select
                        aria-label="Selecione modelo, versão, motor e combustível"
                        value={selectedFipeModelCode}
                        onChange={(e) => handleFipeModelChange(e.target.value)}
                        disabled={!selectedFipeBrandCode || loadingFipe}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-semibold text-slate-900 sm:text-[15px] disabled:opacity-50"
                      >
                        <option value="">
                          {loadingFipe
                            ? 'Consultando API FIPE...'
                            : 'Selecione modelo, versão, motor e combustível...'}
                        </option>
                        {fipeModels.map((m) => (
                          <option key={m.code} value={m.code}>
                            {m.baseModel} {m.version} • {m.engine} • {m.fuel}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">Marca</label>
                  <input
                    required
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Ex: Toyota"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">Modelo</label>
                  <input
                    required
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="Ex: Corolla"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">Versão</label>
                  <input
                    required
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder="Ex: XEi 2.0 Flex"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Ano Fabricação {loadingYears ? '(carregando...)' : ''}
                  </label>
                  {fipeYearOptions.length > 0 ? (
                    <select
                      required
                      value={selectedFipeYearCode}
                      onChange={(e) => handleFipeYearChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px] font-semibold"
                    >
                      <option value="">Selecione o ano da versão...</option>
                      {fipeYearOptions.map((y) => (
                        <option key={y.code} value={y.code}>
                          {y.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="number"
                      required
                      value={manufactureYear}
                      onChange={(e) => setManufactureYear(e.target.value)}
                      placeholder="Ex: 2022"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                    />
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    KM / Horas
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={mileage}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '');
                      setMileage(digits ? Number(digits).toLocaleString('pt-BR') : '');
                    }}
                    placeholder="Ex: 35.000"
                    className="w-full rounded-lg border border-logo-green/60 bg-logo-green/20 px-3 py-2.5 text-base sm:text-[15px] font-semibold text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Combustível
                  </label>
                  <input
                    required
                    value={fuel}
                    onChange={(e) => setFuel(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">Câmbio</label>
                  <select
                    required
                    value={transmission}
                    onChange={(e) => setTransmission(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px] font-medium text-slate-900"
                  >
                    {[
                      'Automático',
                      'Manual',
                      'CVT',
                      'Automatizado',
                      'Dupla Embreagem (DCT / DSG)',
                      'Semi-automático',
                      'Elétrico (Direto)',
                    ].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Motor / Potência
                  </label>
                  <input
                    value={engine}
                    onChange={(e) => setEngine(e.target.value)}
                    placeholder="Ex: 2.0 177 cv"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">Tração</label>
                  <select
                    value={traction}
                    onChange={(e) => setTraction(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px] font-medium text-slate-900"
                  >
                    {[
                      '4x2',
                      '4x4',
                      '6x2',
                      '6x4',
                      '6x6',
                      '8x2',
                      '8x4',
                      'AWD',
                      '4WD',
                      'Dianteira (FWD)',
                      'Traseira (RWD)',
                      ...(traction &&
                      ![
                        '4x2',
                        '4x4',
                        '6x2',
                        '6x4',
                        '6x6',
                        '8x2',
                        '8x4',
                        'AWD',
                        '4WD',
                        'Dianteira (FWD)',
                        'Traseira (RWD)',
                      ].includes(traction)
                        ? [traction]
                        : []),
                    ].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 4 caixas na mesma linha: Preço FIPE, Valor Pedido, Valor mínimo aceito e Aviso WhatsApp */}
              <div className="grid grid-cols-1 gap-3 border-t border-logo-purple/15 pt-3 md:grid-cols-4 md:items-start">
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Preço FIPE (R$) {loadingFipePrice ? '(consultando...)' : ''}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={fipePrice}
                    onChange={(e) => handleReaisChange(e.target.value, setFipePrice)}
                    onBlur={() => handleReaisBlur(fipePrice, setFipePrice)}
                    onFocus={() => handleReaisFocus(fipePrice, setFipePrice)}
                    placeholder="R$ 278.000,00"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px] font-bold"
                  />
                  {fipeOfficialMeta?.fipeCode && (
                    <p className="mt-1 text-xs font-semibold text-logo-purple">
                      FIPE Oficial • Cód. {fipeOfficialMeta.fipeCode}
                      {fipeOfficialMeta.referenceMonth
                        ? ` • ${fipeOfficialMeta.referenceMonth}`
                        : ''}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Valor Pedido R$
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={askingPrice}
                    onChange={(e) => handleReaisChange(e.target.value, setAskingPrice)}
                    onBlur={() => handleReaisBlur(askingPrice, setAskingPrice)}
                    onFocus={() => handleReaisFocus(askingPrice, setAskingPrice)}
                    placeholder="R$ 0,00"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px] font-bold"
                  />
                  <span className="mt-0.5 block text-xs text-slate-600">
                    Confidencial — não aparece no anúncio
                  </span>
                </div>

                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Valor mínimo aceito (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={minConfidentialPrice}
                    onChange={(e) => handleReaisChange(e.target.value, setMinConfidentialPrice)}
                    onBlur={() => handleReaisBlur(minConfidentialPrice, setMinConfidentialPrice)}
                    onFocus={() => handleReaisFocus(minConfidentialPrice, setMinConfidentialPrice)}
                    placeholder="R$ 0,00 (confidencial)"
                    className="w-full rounded-lg border border-logo-green/60 bg-logo-green/20 px-3 py-2.5 text-base sm:text-[15px] font-bold text-slate-900"
                  />
                  <span className="mt-0.5 block text-xs text-slate-600">
                    Confidencial — não aparece no anúncio
                  </span>
                </div>

                <div className="md:pt-7">
                  <div className="flex min-h-[46px] items-center rounded-xl border border-logo-green/60 bg-logo-green-50 px-3 py-2 text-[15px] font-semibold leading-snug text-logo-purple-950">
                    Proposta igual ou maior que esse valor será enviada no seu WhatsApp.
                  </div>
                </div>
              </div>
              </div>
            )}

            {isProperty && (
              <div className="grid grid-cols-1 gap-3 border-t border-logo-purple/15 pt-3 md:grid-cols-3 md:items-start">
                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Valor Pedido R$
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={askingPrice}
                    onChange={(e) => handleReaisChange(e.target.value, setAskingPrice)}
                    onBlur={() => handleReaisBlur(askingPrice, setAskingPrice)}
                    onFocus={() => handleReaisFocus(askingPrice, setAskingPrice)}
                    placeholder="R$ 0,00"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base sm:text-[15px] font-bold"
                  />
                  <span className="mt-0.5 block text-xs text-slate-600">
                    Confidencial — não aparece no anúncio
                  </span>
                </div>

                <div>
                  <label className="mb-1.5 block text-[15px] font-semibold text-slate-800">
                    Valor mínimo aceito (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={minConfidentialPrice}
                    onChange={(e) => handleReaisChange(e.target.value, setMinConfidentialPrice)}
                    onBlur={() => handleReaisBlur(minConfidentialPrice, setMinConfidentialPrice)}
                    onFocus={() => handleReaisFocus(minConfidentialPrice, setMinConfidentialPrice)}
                    placeholder="R$ 0,00 (confidencial)"
                    className="w-full rounded-lg border border-logo-green/60 bg-logo-green/20 px-3 py-2.5 text-base sm:text-[15px] font-bold text-slate-900"
                  />
                  <span className="mt-0.5 block text-xs text-slate-600">
                    Confidencial — não aparece no anúncio
                  </span>
                </div>

                <div className="md:pt-7">
                  <div className="flex min-h-[46px] items-center rounded-xl border border-logo-green/60 bg-logo-green-50 px-3 py-2 text-[15px] font-semibold leading-snug text-logo-purple-950">
                    Proposta igual ou maior que esse valor será enviada no seu WhatsApp.
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 5. Fotografias & Informações */}
          <TradeInPhotoUploader
            photos={photos}
            onChange={setPhotos}
            maxPhotos={isProperty ? 18 : 12}
            title={isProperty ? 'Fotografias do Imóvel' : 'Fotografias do Veículo'}
            hint={
              isProperty
                ? 'Importe até 18 fotos (fachada, sala, cozinha, quartos, banheiros, área externa, garagem e detalhes).'
                : ''
            }
          />

          {isProperty ? (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="block text-[15px] font-semibold text-slate-800">
                  Informações do imóvel (até 200 caracteres no card)
                </label>
                <span className="text-xs text-slate-500">{description.length}/200</span>
              </div>
              <textarea
                required
                rows={3}
                maxLength={200}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Documentação 100% regularizada, piscina, área gourmet..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base sm:text-[15px] focus:border-uva-700 focus:outline-none"
              />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Fale sobre o veículo (escrita livre — até 600 caracteres, revisada pela moderação) */}
              <div className="space-y-1.5 rounded-2xl border border-logo-purple/25 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-[15px] font-extrabold text-slate-900">
                    Fale sobre o veículo
                  </label>
                  <span className="text-xs font-bold text-slate-500">
                    {sellerNotes.length}/600 caracteres
                  </span>
                </div>
                <textarea
                  rows={4}
                  maxLength={600}
                  value={sellerNotes}
                  onChange={(e) => setSellerNotes(e.target.value)}
                  placeholder="Conte detalhes importantes sobre o estado do veículo, revisões, pneus, histórico... (Proibido informar telefone, WhatsApp, endereço ou redes sociais)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-logo-purple focus:bg-white focus:outline-none sm:text-[15px]"
                />
                {sellerNotes.trim() && detectPIIAndContactLeaks(sellerNotes).isSuspicious && (
                  <p className="mt-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700">
                    Bloqueado pelo revisor: remova telefone, celular, WhatsApp, endereço, CEP ou e-mail do texto para poder anunciar.
                  </p>
                )}
                <p className="text-[11px] font-medium text-slate-500">
                  Este texto passa pela revisão da nossa moderação antes de ser liberado. Não inclua
                  telefone, WhatsApp ou links de contato.
                </p>
              </div>

              {/* Selos / Bandeirinhas de Destaque do Veículo */}
              <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[15px] font-bold text-slate-800">
                    Selos do Veículo ({selectedHighlights.length}/6 marcados)
                  </span>
                  <span className="text-xs font-medium text-emerald-800">
                    Aparecem como ícones verdes no card do anúncio
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                  {VEHICLE_HIGHLIGHT_BADGES.map((badge) => {
                    const checked = selectedHighlights.includes(badge);
                    const icon =
                      badge === 'Garantia de fábrica' ? (
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                      ) : badge === 'Único dono' ? (
                        <UserCheck className="h-4 w-4 shrink-0" />
                      ) : badge === 'Revisado na concessionária' ? (
                        <Wrench className="h-4 w-4 shrink-0" />
                      ) : badge === 'Nunca bateu' ? (
                        <BadgeCheck className="h-4 w-4 shrink-0" />
                      ) : badge === 'Vistoria cautelar' ? (
                        <ClipboardCheck className="h-4 w-4 shrink-0" />
                      ) : (
                        <Gauge className="h-4 w-4 shrink-0" />
                      );
                    return (
                      <button
                        key={badge}
                        type="button"
                        onClick={() => toggleHighlight(badge)}
                        className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2.5 py-3 text-center text-xs font-extrabold transition ${
                          checked
                            ? 'border-emerald-700 bg-emerald-600 text-white shadow-xs'
                            : 'border-emerald-200 bg-white text-emerald-900 hover:border-emerald-500 hover:bg-emerald-50'
                        }`}
                      >
                        {icon}
                        <span className="leading-tight">{badge}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

            <div className="space-y-3 rounded-2xl border border-logo-purple/25 bg-logo-purple/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[15px] font-bold text-slate-800">
                  Acessórios do Veículo ({selectedAccessories.length}/60 selecionados)
                </span>
                {selectedAccessories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedAccessories([])}
                    className="text-xs font-semibold text-logo-purple hover:underline"
                  >
                    Limpar marcações
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                {VEHICLE_ACCESSORIES.map((acc) => {
                  const checked = selectedAccessories.includes(acc);
                  return (
                    <label
                      key={acc}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-base sm:text-[15px] transition sm:text-[15px] ${
                        checked
                          ? 'border-logo-purple bg-uva-50 font-bold text-logo-purple'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAccessory(acc)}
                        className="h-3.5 w-3.5 shrink-0 accent-logo-purple"
                      />
                      <span className="leading-tight">{acc}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end border-t border-slate-100 pt-4 md:pointer-events-none md:sticky md:bottom-4 md:z-30 md:border-t-0 md:pt-0">
            <button
              type="submit"
              disabled={submitting}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-xl bg-logo-green px-6 py-3.5 text-[15px] font-extrabold text-logo-purple-950 shadow-xs transition hover:bg-logo-green-hover disabled:opacity-50 sm:text-base md:shadow-xl md:ring-2 md:ring-white/90"
            >
              <PlusCircle className="h-4 w-4" />
              {submitting ? 'Publicando anúncio...' : 'Publicar Anúncio'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
