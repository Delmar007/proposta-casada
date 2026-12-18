'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  MapPin,
  Heart,
  Lock,
  Repeat,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  ZoomIn,
  ArrowLeft,
  RotateCw,
  Gauge,
  Fuel,
  Cog,
  Compass,
  Flame,
  ShieldCheck,
  UserCheck,
  Wrench,
  BadgeCheck,
  ClipboardCheck,
  CheckCircle2,
  X,
} from 'lucide-react';
import { PublicVehicle } from '@/lib/domain/types';
import { BrandLogo } from './BrandLogo';
import { DealTypeIcon, DEAL_TYPE_COLOR_CLASSES } from './DealTypeBadge';
import { useActiveUser } from './ActiveUserProvider';
import {
  BRAZIL_STATES,
  CAMPO_GRANDE_NEIGHBORHOODS,
  UNLOCKED_PROFILE_CITIES_BY_UF,
  UNLOCKED_PROFILE_UFS,
  getCitiesByUF,
} from '@/lib/geo/brazil-locations';

interface VehicleFeedBoxProps {
  vehicle: PublicVehicle;
  viewMode?: 'horizontal' | 'vertical';
}

const DEFAULT_EXTRA_GALLERY = [
  'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=1000&q=80',
];

function extractVehicleSpecs(vehicle: PublicVehicle) {
  const model = vehicle.model;
  // Versão curta (ex.: Altis, Touring, Highline)
  const version = vehicle.version.split(' ')[0] || vehicle.version;
  const fuel = vehicle.fuel;

  // Motorização (ex.: 1.6, 1.5, 1.4)
  const engineStr = vehicle.engine ?? '';
  const displacementMatch = engineStr.match(/\b(\d\.\d)\b/);
  const displacement = displacementMatch ? displacementMatch[1] : '1.6';

  // Potência (ex.: 122 cv, 173 cv, 150 cv)
  const powerMatch = engineStr.match(/(\d{2,3}\s*cv)/i);
  const power = powerMatch ? powerMatch[1].toLowerCase() : '122 cv';

  // Tração (ex.: 4x2, 4x4)
  const tractionStr = vehicle.traction ?? '4x2';
  const tractionMatch = tractionStr.match(/\b(4x2|4x4|AWD)\b/i);
  const traction = tractionMatch ? tractionMatch[1] : tractionStr.split(' ')[0] || '4x2';

  return {
    model,
    version,
    fuel,
    displacement,
    power,
    traction,
  };
}

const DEAL_TYPE_LABELS: Record<string, string> = {
  no_dinheiro: 'no dinheiro',
  menor_valor: 'carro de menor valor + R$',
  maior_valor: 'carro de maior valor e intero com R$',
  troca_na_orelha: 'troca na orelha',
  imovel_na_troca: 'imóvel na troca',
  imovel_menor_valor: 'imóvel de menor valor',
  imovel_maior_valor: 'imóvel de maior valor',
  imovel_mesmo_preco: 'imóvel do mesmo preço',
  carro_mais_dinheiro: 'carro + dinheiro',
};

function formatDealTypesLabel(dealTypes?: PublicVehicle['dealTypes']): string {
  if (!dealTypes || dealTypes.length === 0) {
    return '';
  }
  return dealTypes.map((d) => DEAL_TYPE_LABELS[d] ?? d).join(' • ');
}

function renderAceitoSummary(vehicle: PublicVehicle) {
  const dealTypes = vehicle.dealTypes ?? [];
  const prefText = vehicle.desiredTradeIn?.trim() || '';

  if (dealTypes.length > 0 || prefText) {
    return (
      <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <strong className="text-slate-800">Aceito:</strong>
        {dealTypes.map((d, idx) => (
          <span
            key={d}
            className={`inline-flex items-center gap-1 font-semibold ${
              DEAL_TYPE_COLOR_CLASSES[d] ?? 'text-slate-700'
            }`}
          >
            <DealTypeIcon type={d} />
            <span>{DEAL_TYPE_LABELS[d] ?? d}</span>
            {idx < dealTypes.length - 1 && <span className="text-slate-400">•</span>}
          </span>
        ))}
        {prefText && (
          <span>
            <strong className="text-logo-purple">• Dou preferência para:</strong> {prefText}
          </span>
        )}
      </span>
    );
  }
  return (
    <>
      <strong className="text-slate-800">Aceito:</strong> Dinheiro ou Permuta
    </>
  );
}

function HighlightFlags({ highlights }: { highlights?: string[] }) {
  const [activeBadge, setActiveBadge] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handledByTouchRef = useRef(false);

  useEffect(() => {
    if (!activeBadge) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setActiveBadge(null);
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, [activeBadge]);

  if (!highlights || highlights.length === 0) return null;

  const iconClass = 'h-6 w-6 md:h-[21px] md:w-[21px]';

  return (
    <div ref={containerRef} className="flex flex-wrap items-center gap-2">
      {highlights.map((badge, idx) => {
        const isActive = activeBadge === badge;
        const icon =
          badge === 'Garantia de fábrica' ? (
            <ShieldCheck className={iconClass} />
          ) : badge === 'Único dono' ? (
            <UserCheck className={iconClass} />
          ) : badge === 'Revisado na concessionária' ? (
            <Wrench className={iconClass} />
          ) : badge === 'Nunca bateu' ? (
            <BadgeCheck className={iconClass} />
          ) : badge === 'Vistoria cautelar' ? (
            <ClipboardCheck className={iconClass} />
          ) : (
            <Gauge className={iconClass} />
          );

        const tooltipAlignClass =
          idx === 0
            ? 'left-0 md:left-1/2 md:-translate-x-1/2'
            : idx === highlights.length - 1 && highlights.length >= 4
              ? 'right-0 md:left-1/2 md:right-auto md:-translate-x-1/2'
              : 'left-1/2 -translate-x-1/2';

        return (
          <button
            key={badge}
            type="button"
            title={badge}
            aria-label={badge}
            aria-pressed={isActive}
            onPointerDown={(e) => {
              if (e.pointerType !== 'mouse') {
                handledByTouchRef.current = true;
                setActiveBadge((prev) => (prev === badge ? null : badge));
              }
            }}
            onClick={() => {
              if (handledByTouchRef.current) {
                handledByTouchRef.current = false;
                return;
              }
              setActiveBadge((prev) => (prev === badge ? null : badge));
            }}
            className={`group relative inline-flex h-10 w-10 touch-manipulation select-none items-center justify-center rounded-xl bg-logo-green text-logo-purple-950 shadow-2xs transition hover:bg-logo-green-hover focus:outline-none md:h-9 md:w-9 ${
              isActive ? 'bg-logo-green-hover ring-2 ring-logo-purple/40' : ''
            }`}
          >
            {icon}
            <span
              className={`pointer-events-none absolute bottom-full z-30 mb-1.5 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-xs font-bold text-white shadow-md transition-opacity md:px-2 md:text-[10px] ${tooltipAlignClass} ${
                isActive
                  ? 'opacity-100'
                  : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
              }`}
            >
              {badge}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function formatPostDateTime(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy}   hs ${hh}:${min}`;
}

export function VehicleFeedBox({ vehicle, viewMode = 'horizontal' }: VehicleFeedBoxProps) {
  const router = useRouter();
  const { userId, isAuthenticated, openAuthModal, isFavorite, toggleFavorite } = useActiveUser();

  // Galeria de imagens para a foto principal + carrossel horizontal de miniaturas
  const galleryImages =
    vehicle.images && vehicle.images.length > 1
      ? vehicle.images
      : [vehicle.imageUrl, ...DEFAULT_EXTRA_GALLERY];

  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [showGalleryModal, setShowGalleryModal] = useState<boolean>(false);
  const [showModalInfoTab, setShowModalInfoTab] = useState<boolean>(false);
  const [imageRotation, setImageRotation] = useState<number>(0);
  const thumbsContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showGalleryModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGalleryModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGalleryModal]);

  // Estado da área de propostas (Parte 3): grade 4x3 inicia vazia, maior proposta sempre na 1ª linha, 1ª coluna
  const [proposals, setProposals] = useState<Array<{ id: string; amount: number }>>([]);
  const [proposalAmount, setProposalAmount] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string>('');

  // Etapa 2 (WhatsApp por código + Endereço/CEP) e Etapa 3 (aviso ao atingir valor mínimo aceitável)
  const [showStage2Modal, setShowStage2Modal] = useState(false);
  const [showStage2SuccessModal, setShowStage2SuccessModal] = useState(false);
  const [showStage3RequiredModal, setShowStage3RequiredModal] = useState(false);
  const [pendingProposalValue, setPendingProposalValue] = useState<number | null>(null);
  const [stage2Whatsapp, setStage2Whatsapp] = useState('');
  const [stage2SentCode, setStage2SentCode] = useState('');
  const [stage2CodeInput, setStage2CodeInput] = useState('');
  const [stage2WhatsappVerified, setStage2WhatsappVerified] = useState(false);
  const [stage2CodeMsg, setStage2CodeMsg] = useState('');
  const [stage2Cep, setStage2Cep] = useState('');
  const [stage2Street, setStage2Street] = useState('');
  const [stage2Number, setStage2Number] = useState('');
  const [stage2Neighborhood, setStage2Neighborhood] = useState('');
  const [stage2Uf, setStage2Uf] = useState('MS');
  const [stage2City, setStage2City] = useState('Campo Grande');
  const [stage2LoadingCep, setStage2LoadingCep] = useState(false);
  const [stage2Error, setStage2Error] = useState('');
  const [stage2Saving, setStage2Saving] = useState(false);

  const specs = extractVehicleSpecs(vehicle);

  const formatBRL = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const formatCompactBRL = (v: number) =>
    v.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: 0,
    });

  const fav = isFavorite(vehicle.id);
  const isLocked = vehicle.status === 'negotiation_locked';
  const isProperty =
    vehicle.listingType === 'property' ||
    ['Residências', 'Comerciais', 'Rurais'].includes(vehicle.category ?? '');

  // Movimenta o carrossel de miniaturas (vertical no desktop, horizontal no mobile) e alterna a imagem ativa
  const handleCarouselStep = (direction: -1 | 1) => {
    const nextIdx = (activeImageIdx + direction + galleryImages.length) % galleryImages.length;
    setActiveImageIdx(nextIdx);
    if (thumbsContainerRef.current) {
      const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
      thumbsContainerRef.current.scrollBy({
        top: isDesktop ? direction * 52 : 0,
        left: isDesktop ? 0 : direction * 88,
        behavior: 'smooth',
      });
    }
  };

  const handleSelectThumb = (idx: number) => {
    setActiveImageIdx(idx);
    if (thumbsContainerRef.current) {
      const thumbEl = thumbsContainerRef.current.children[idx] as HTMLElement | undefined;
      thumbEl?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const parseProposalReais = (raw: string): number => {
    const clean = raw.replace(/,00$/, '').replace(/\D/g, '');
    return clean ? Number(clean) : 0;
  };

  const handleProposalInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '');
    if (!digits) {
      setProposalAmount('');
      return;
    }
    setProposalAmount(`R$ ${Number(digits).toLocaleString('pt-BR')}`);
  };

  const handleProposalInputBlur = () => {
    const val = parseProposalReais(proposalAmount);
    if (val > 0) {
      setProposalAmount(formatBRL(val));
    }
  };

  const handleProposalInputFocus = () => {
    const val = parseProposalReais(proposalAmount);
    if (val > 0) {
      setProposalAmount(`R$ ${val.toLocaleString('pt-BR')}`);
    }
  };

  const formatStage2Whatsapp = (raw: string): string => {
    const digits = raw.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 2) return digits;
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  };

  const formatStage2Cep = (raw: string): string => {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 5) return digits;
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  };

  const handleStage2CepChange = async (raw: string) => {
    const formatted = formatStage2Cep(raw);
    setStage2Cep(formatted);
    setStage2Error('');
    const digits = formatted.replace(/\D/g, '');
    if (digits.length !== 8) return;
    setStage2LoadingCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await res.json();
      if (data?.erro) {
        setStage2Error('CEP não encontrado. Preencha Rua, Nº e Bairro manualmente.');
        return;
      }
      if (data.logradouro) setStage2Street(String(data.logradouro));
      if (data.bairro) setStage2Neighborhood(String(data.bairro));
      if (data.uf && UNLOCKED_PROFILE_UFS.includes(data.uf)) setStage2Uf(data.uf);
      if (
        data.localidade &&
        (UNLOCKED_PROFILE_CITIES_BY_UF[data.uf || 'MS'] ?? []).includes(data.localidade)
      ) {
        setStage2City(data.localidade);
      }
    } catch {
      setStage2Error('Não foi possível consultar o CEP. Preencha manualmente.');
    } finally {
      setStage2LoadingCep(false);
    }
  };

  const handleStage2SendCode = async () => {
    const digits = stage2Whatsapp.replace(/\D/g, '');
    if (digits.length < 10) {
      setStage2CodeMsg('Informe um WhatsApp válido com DDD.');
      return;
    }
    setStage2CodeMsg('Enviando código pelo WhatsApp...');
    setStage2Error('');
    try {
      const res = await fetch('/api/whatsapp-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({ whatsapp: stage2Whatsapp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStage2CodeMsg(
          data.error ?? 'Não foi possível enviar o código via WhatsApp no momento.'
        );
        return;
      }
      setStage2SentCode('sent');
      setStage2CodeInput('');
      setStage2WhatsappVerified(false);
      setStage2CodeMsg(
        'Código de 6 dígitos enviado diretamente para o seu WhatsApp. Digite-o abaixo para confirmar.'
      );
    } catch {
      setStage2CodeMsg('Erro de conexão ao tentar enviar código pelo WhatsApp.');
    }
  };

  const handleStage2VerifyCode = async () => {
    if (!stage2SentCode) {
      setStage2CodeMsg('Clique em "Enviar código" primeiro.');
      return;
    }
    if (stage2CodeInput.trim().length < 6) {
      setStage2CodeMsg('Digite os 6 dígitos recebidos no seu WhatsApp.');
      return;
    }
    try {
      const res = await fetch('/api/whatsapp-otp', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({
          whatsapp: stage2Whatsapp,
          code: stage2CodeInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.verified) {
        setStage2CodeMsg(data.error ?? 'Código incorreto. Verifique seu WhatsApp.');
        return;
      }
      setStage2WhatsappVerified(true);
      setStage2CodeMsg('WhatsApp confirmado com sucesso!');
    } catch {
      setStage2CodeMsg('Erro ao validar código.');
    }
  };

  const submitCashProposal = async (numericAmount: number) => {
    setFeedback('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/negotiations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({
          modality: 'cash_only',
          vehicleId: vehicle.id,
          vehicle,
          cashAmount: numericAmount,
          messageText: `Proposta de ${formatBRL(numericAmount)} enviada pelo feed para ${vehicle.brand} ${specs.model}.`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? 'Erro ao salvar proposta.');
        setSubmitting(false);
        return;
      }

      setProposals((prev) =>
        [...prev, { id: data.negotiation?.id ?? String(Date.now()), amount: numericAmount }]
          .sort((a, b) => b.amount - a.amount)
          .slice(0, 12)
      );
      setProposalAmount('');
      setSubmitting(false);

      const stage3Done =
        typeof window !== 'undefined' &&
        window.localStorage.getItem('mp_profile_completed') === 'true';
      if (data.proposalAcceptedByMinPrice && !stage3Done) {
        setShowStage3RequiredModal(true);
      }
    } catch {
      setFeedback('Erro de conexão ao registrar proposta.');
      setSubmitting(false);
    }
  };

  const handleStage2SaveAndContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setStage2Error('');
    if (stage2Whatsapp.replace(/\D/g, '').length < 10 || !stage2WhatsappVerified) {
      setStage2Error('Confirme seu WhatsApp com o código recebido no aplicativo antes de continuar.');
      return;
    }
    if (!stage2Street.trim() || !stage2Number.trim() || !stage2Neighborhood.trim()) {
      setStage2Error('Preencha Rua, Nº e Bairro (ou consulte pelo CEP).');
      return;
    }
    setStage2Saving(true);
    try {
      const profileRes = await fetch(`/api/profile?userId=${encodeURIComponent(userId)}`, {
        headers: { 'x-user-id': userId },
      });
      const existing = profileRes.ok ? (await profileRes.json())?.profile : null;

      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({
          userId,
          fullName: existing?.fullName || undefined,
          email: existing?.email || undefined,
          whatsapp: stage2Whatsapp,
          whatsappVerified: true,
          cep: stage2Cep,
          street: stage2Street,
          streetNumber: stage2Number,
          neighborhood: stage2Neighborhood,
          state: stage2Uf,
          city: stage2City,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStage2Error(json.error ?? 'Erro ao salvar Etapa 2.');
        setStage2Saving(false);
        return;
      }
      window.localStorage.setItem('mp_stage2_completed', 'true');
      window.dispatchEvent(new Event('mp-profile-updated'));
      setShowStage2Modal(false);
      setShowStage2SuccessModal(true);
      setStage2Saving(false);

      if (pendingProposalValue) {
        const val = pendingProposalValue;
        setPendingProposalValue(null);
        await submitCashProposal(val);
      }
    } catch {
      setStage2Error('Erro de conexão ao salvar WhatsApp e Endereço.');
      setStage2Saving(false);
    }
  };

  const handleSaveProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setFeedback('Faça login com Google ou Facebook para salvar sua proposta.');
      openAuthModal();
      return;
    }
    const numericAmount = parseProposalReais(proposalAmount);
    if (!numericAmount || numericAmount < 1000) {
      setFeedback('Informe um valor válido (mínimo R$ 1.000).');
      return;
    }

    const stage2Done =
      typeof window !== 'undefined' &&
      (window.localStorage.getItem('mp_stage2_completed') === 'true' ||
        window.localStorage.getItem('mp_profile_completed') === 'true');

    if (!stage2Done) {
      setPendingProposalValue(numericAmount);
      setStage2Error('');
      setStage2CodeMsg('');
      setShowStage2Modal(true);
      try {
        const r = await fetch(`/api/profile?userId=${encodeURIComponent(userId)}`, {
          headers: { 'x-user-id': userId },
        });
        const d = await r.json();
        const p = d?.profile;
        if (p) {
          if (p.whatsapp) setStage2Whatsapp(p.whatsapp);
          if (p.whatsappVerified) setStage2WhatsappVerified(true);
          if (p.cep) setStage2Cep(p.cep);
          if (p.street) setStage2Street(p.street);
          if (p.streetNumber) setStage2Number(p.streetNumber);
          if (p.neighborhood) setStage2Neighborhood(p.neighborhood);
        }
      } catch {
        // segue com campos em branco
      }
      return;
    }

    await submitCashProposal(numericAmount);
  };

  return (
    <>
    {/* VERSÃO VERTICAL — Sempre visível no mobile; no desktop quando viewMode === 'vertical' */}
    <article
      className={`mx-auto flex w-full max-w-[380px] flex-col gap-3 rounded-[24px] border border-slate-200/90 bg-white p-3.5 shadow-sm transition hover:shadow-lg md:max-w-none ${
        viewMode === 'vertical' ? '' : 'md:hidden'
      }`}
    >
        {/* FOTO ARREDONDADA NO TOPO (altura natural sem espaço sobrando e sem cortar vertical/horizontal) */}
        <div className="relative flex w-full shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white">
          <img
            src={galleryImages[activeImageIdx] ?? vehicle.imageUrl}
            alt={`${vehicle.brand} ${specs.model} - Foto ${activeImageIdx + 1}`}
            onClick={() => setShowGalleryModal(true)}
            className="h-auto max-h-[340px] w-full cursor-zoom-in rounded-2xl object-contain object-top transition-all duration-300"
          />

          <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
            <BrandLogo brand={vehicle.brand} size={26} className="shadow-md" />
            {isLocked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-logo-purple px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                <Lock className="h-2.5 w-2.5" />
                Acordo
              </span>
            )}
          </div>

          {/* Setas esquerda/direita para passar fotos */}
          {galleryImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImageIdx(
                    (activeImageIdx - 1 + galleryImages.length) % galleryImages.length
                  );
                }}
                className="absolute left-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white shadow-md backdrop-blur-xs transition hover:bg-logo-purple"
                aria-label="Foto anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImageIdx((activeImageIdx + 1) % galleryImages.length);
                }}
                className="absolute right-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white shadow-md backdrop-blur-xs transition hover:bg-logo-purple"
                aria-label="Próxima foto"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}

          {vehicle.createdAt && (
            <span className="absolute bottom-2.5 left-2.5 rounded-lg bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
              {formatPostDateTime(vehicle.createdAt)}
            </span>
          )}
          <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
            <span className="rounded-lg bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
              {activeImageIdx + 1}/{galleryImages.length}
            </span>
            <button
              type="button"
              onClick={() => setShowGalleryModal(true)}
              className="flex items-center justify-center rounded-lg bg-black/55 p-1 text-white backdrop-blur-xs transition hover:bg-logo-purple"
              title="Ampliar imagens"
              aria-label="Ampliar imagens"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* TÍTULO */}
        <div className="min-w-0 px-0.5">
          <h3 className="truncate text-[15px] font-extrabold leading-tight text-slate-900">
            {vehicle.brand} {specs.model}
          </h3>
          <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
            {specs.version} • {vehicle.manufactureYear}/{vehicle.modelYear}
          </p>
        </div>

        {/* 4 CHIPS CINZAS ARREDONDADOS COM ÍCONES (KM, Combustível, Motor, Tração) */}
        <div className="grid grid-cols-4 gap-1.5">
          {[
            {
              icon: <Gauge className="h-4 w-4 text-slate-800" />,
              value: `${vehicle.mileage.toLocaleString('pt-BR')} km`,
            },
            {
              icon: <Fuel className="h-4 w-4 text-slate-800" />,
              value: specs.fuel,
            },
            {
              icon: <Cog className="h-4 w-4 text-slate-800" />,
              value: `${specs.displacement} ${specs.power}`,
            },
            {
              icon: <Compass className="h-4 w-4 text-slate-800" />,
              value: specs.traction,
            },
          ].map((chip, i) => (
            <div
              key={i}
              className="flex flex-col items-center justify-center gap-1 rounded-xl bg-[#f3f4f6] px-1 py-2 text-center"
            >
              {chip.icon}
              <span className="w-full truncate text-[10.5px] font-bold leading-tight text-slate-700">
                {chip.value}
              </span>
            </div>
          ))}
        </div>

        {/* BANDEIRINHAS VERDE LIMÃO (nome aparece ao tocar no mobile ou passar o cursor no desktop) */}
        <HighlightFlags highlights={vehicle.highlights} />

        {/* LOCALIZAÇÃO + ACEITO */}
        <div className="space-y-1 px-0.5">
          <div className="flex items-center gap-1 text-[11.5px] font-bold text-logo-purple">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {vehicle.city}, {vehicle.state}
            </span>
          </div>
          <p className="line-clamp-3 text-[11.5px] leading-snug text-slate-600">
            {renderAceitoSummary(vehicle)}
          </p>
        </div>

        {/* ÁREA DE PROPOSTAS (2x3) + BOTÃO PRINCIPAL + CORAÇÃO QUADRADO */}
        <div className="mt-auto space-y-2 pt-1">
          {isLocked ? (
            <div className="rounded-xl border border-uva-200 bg-uva-50 p-2.5 text-center text-[11px] font-bold text-uva-900">
              Veículo com Acordo Confirmado
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => router.push(`/vehicles/${vehicle.id}`)}
                  className="col-span-2 flex flex-col items-center justify-center rounded-lg bg-logo-purple px-2.5 py-2 text-center leading-tight text-white shadow-2xs transition hover:bg-logo-purple-light md:py-1.5"
                  title="Referência Tabela FIPE"
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wide text-logo-green">
                    <Flame className="h-3 w-3 shrink-0" />
                    PREÇO FIPE
                  </span>
                  <span className="whitespace-nowrap text-[14px] font-black text-white">
                    {formatBRL(vehicle.fipePrice)}
                  </span>
                </button>
                <p className="col-span-1 flex flex-col justify-center py-2 text-center text-[12px] font-black uppercase leading-tight tracking-wide text-logo-purple md:py-1.5">
                  <span>FAÇA A SUA</span>
                  <span>PROPOSTA</span>
                </p>
              </div>
              <div
                className={`grid grid-cols-3 grid-rows-3 gap-1 rounded-xl p-1.5 ${
                  isProperty ? 'bg-logo-purple' : 'bg-logo-green'
                }`}
              >
                {Array.from({ length: 9 }, (_, idx) => {
                  const item = proposals[idx];
                  const isWinner = idx === 0 && Boolean(item);
                  return (
                    <div
                      key={idx}
                      className={`flex h-[27px] items-center justify-center rounded-lg border px-1 text-center text-[10.5px] font-bold transition md:h-6 ${
                        isWinner
                          ? isProperty
                            ? 'border-logo-green bg-logo-green text-logo-purple-950'
                            : 'border-logo-purple bg-logo-purple text-white'
                          : item
                            ? 'border-white/70 bg-white text-slate-900'
                            : 'border-dashed border-white/50 bg-white/90 text-slate-400'
                      }`}
                    >
                      {item ? formatCompactBRL(item.amount) : ''}
                    </div>
                  );
                })}
              </div>

              {feedback && (
                <p className="truncate text-[10px] font-semibold text-red-600">{feedback}</p>
              )}

              <form onSubmit={handleSaveProposal} className="space-y-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={proposalAmount}
                  onChange={handleProposalInputChange}
                  onBlur={handleProposalInputBlur}
                  onFocus={handleProposalInputFocus}
                  placeholder="Insira Sua Proposta Aqui"
                  aria-label="Insira Sua Proposta Aqui"
                  className="h-10 w-full rounded-xl border-2 border-logo-green bg-[#f8f9fa] px-3 text-[16px] font-bold text-slate-900 placeholder:text-[17px] placeholder:font-medium placeholder:text-slate-400 focus:border-logo-green-hover focus:bg-white focus:outline-none focus:ring-2 focus:ring-logo-green/30 md:h-9 md:text-[13px] md:placeholder:text-[16px]"
                />

                <div className="relative w-full">
                  <div className="grid h-11 w-full grid-cols-2 overflow-hidden rounded-xl shadow-xs md:h-10">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex items-center justify-center bg-logo-green pl-2 pr-5 text-center text-[12px] font-extrabold uppercase leading-tight tracking-tight text-logo-purple-950 transition hover:bg-logo-green-hover disabled:opacity-50"
                    >
                      {submitting ? 'SALVANDO...' : 'SALVAR PROPOSTA'}
                    </button>
                    <Link
                      href={`/vehicles/${vehicle.id}?modality=trade_in_plus_cash`}
                      onClick={(e) => {
                        if (!isAuthenticated) {
                          e.preventDefault();
                          openAuthModal();
                        }
                      }}
                      className="flex items-center justify-center bg-logo-purple pl-5 pr-2 text-center text-[12px] font-extrabold uppercase leading-tight tracking-tight text-white transition hover:bg-logo-purple-light"
                    >
                      PROPOR PERMUTA
                    </Link>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleFavorite(vehicle.id)}
                    style={{
                      background: 'linear-gradient(90deg, #4d0174 50%, #92d40a 50%)',
                    }}
                    className="absolute left-1/2 top-1/2 z-10 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full p-[2.5px] shadow-md transition hover:scale-105"
                    title={fav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                    aria-label={fav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                  >
                    <span
                      className={`flex h-full w-full items-center justify-center rounded-full transition ${
                        fav ? 'bg-red-50 text-red-600' : 'bg-white text-logo-purple'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${fav ? 'fill-red-600 text-red-600' : ''}`} />
                    </span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </article>

    {/* VERSÃO HORIZONTAL — Apenas desktop (nas 3 colunas ao lado do filtro) */}
    {viewMode === 'horizontal' && (
    <article
      className="hidden w-full gap-3 rounded-[24px] border border-logo-purple/25 bg-white p-3 shadow-sm transition hover:shadow-lg md:flex md:flex-row md:items-stretch"
    >
      {/* PARTE 1 (ESQUERDA): Foto encostada no topo (fundo branco, sem cortes) + 6 bandeirinhas logo abaixo */}
      <div className="flex w-[280px] shrink-0 flex-col gap-2">
      <div className="relative h-[220px] w-full overflow-hidden rounded-2xl bg-white">
        <img
          src={galleryImages[activeImageIdx] ?? vehicle.imageUrl}
          alt={`${vehicle.brand} ${specs.model} - Foto ${activeImageIdx + 1}`}
          onClick={() => setShowGalleryModal(true)}
          className="h-full w-full cursor-zoom-in object-contain object-top transition-all duration-300"
        />

        <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
          <BrandLogo brand={vehicle.brand} size={28} className="shadow-md" />
          {isLocked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-logo-purple px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
              <Lock className="h-3 w-3" />
              Acordo Confirmado
            </span>
          )}
        </div>

        {/* Setas esquerda/direita para empurrar as fotos */}
        {galleryImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveImageIdx(
                  (activeImageIdx - 1 + galleryImages.length) % galleryImages.length
                );
              }}
              className="absolute left-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white shadow-md backdrop-blur-xs transition hover:bg-logo-purple"
              aria-label="Foto anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveImageIdx((activeImageIdx + 1) % galleryImages.length);
              }}
              className="absolute right-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white shadow-md backdrop-blur-xs transition hover:bg-logo-purple"
              aria-label="Próxima foto"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        {vehicle.createdAt && (
          <span className="absolute bottom-2.5 left-2.5 rounded-lg bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
            {formatPostDateTime(vehicle.createdAt)}
          </span>
        )}
        <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
          <span className="rounded-lg bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
            {activeImageIdx + 1}/{galleryImages.length}
          </span>
          <button
            type="button"
            onClick={() => setShowGalleryModal(true)}
            className="flex items-center justify-center rounded-lg bg-black/55 p-1 text-white backdrop-blur-xs transition hover:bg-logo-purple"
            title="Ampliar imagens"
            aria-label="Ampliar imagens"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bandeirinhas verde limão abaixo da foto (todas as 6 opções cabem em 1 linha) */}
      <HighlightFlags highlights={vehicle.highlights} />
      </div>

      {/* PARTE 2 (MEIO): Título + 4 chips cinzas (2 em cima, 2 em baixo) + localização e Aceito */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 py-0.5">
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-extrabold leading-tight text-slate-900">
            {vehicle.brand} {specs.model}
          </h3>
          <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
            {specs.version} • {vehicle.manufactureYear}/{vehicle.modelYear}
            {vehicle.subcategory ? ` • ${vehicle.subcategory}` : ''}
          </p>
        </div>

        {/* 4 Chips Cinzas Arredondados com Ícones (2 em cima, 2 em baixo) */}
        <div className="grid grid-cols-2 gap-1.5">
          {[
            {
              icon: <Gauge className="h-3.5 w-3.5 shrink-0 text-slate-800" />,
              value: `${vehicle.mileage.toLocaleString('pt-BR')} km`,
            },
            {
              icon: <Fuel className="h-3.5 w-3.5 shrink-0 text-slate-800" />,
              value: specs.fuel,
            },
            {
              icon: <Cog className="h-3.5 w-3.5 shrink-0 text-slate-800" />,
              value: `${specs.displacement} • ${specs.power}`,
            },
            {
              icon: <Compass className="h-3.5 w-3.5 shrink-0 text-slate-800" />,
              value: specs.traction,
            },
          ].map((chip, i) => (
            <div
              key={i}
              className="flex items-center gap-1.5 rounded-xl bg-[#f3f4f6] px-2 py-2"
            >
              {chip.icon}
              <span className="min-w-0 flex-1 truncate text-[11px] font-bold leading-tight text-slate-700">
                {chip.value}
              </span>
            </div>
          ))}
        </div>

        {/* Localização + Aceito */}
        <div className="space-y-0.5">
          <div className="flex items-center gap-1 text-[11.5px] font-bold text-logo-purple">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {vehicle.city}, {vehicle.state}
            </span>
          </div>
          <p className="line-clamp-3 text-[11.5px] leading-snug text-slate-600">
            {renderAceitoSummary(vehicle)}
          </p>
        </div>
      </div>

      {/* PARTE 3 (DIREITA): FIPE + FAÇA A SUA PROPOSTA (alinhado à direita) + Grade 3x3 + Input + Ações */}
      <div className="flex w-[224px] shrink-0 flex-col justify-between gap-1.5 border-l border-slate-100 pl-3">
        {isLocked ? (
          <div className="my-auto rounded-xl border border-uva-200 bg-uva-50 p-3 text-xs text-uva-900">
            <p className="font-bold">Veículo com Acordo Confirmado</p>
            <p className="mt-1 text-[11px]">
              Novas propostas estão bloqueadas enquanto o encontro seguro está em andamento.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 items-stretch gap-1.5">
              <button
                type="button"
                onClick={() => router.push(`/vehicles/${vehicle.id}`)}
                className="col-span-2 flex flex-col items-center justify-center rounded-lg bg-logo-purple px-1.5 py-1 text-center leading-tight text-white shadow-2xs transition hover:bg-logo-purple-light"
                title="Referência Tabela FIPE"
              >
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wide text-logo-green">
                  <Flame className="h-3 w-3 shrink-0" />
                  PREÇO FIPE
                </span>
                <span className="whitespace-nowrap text-[12px] font-black text-white">
                  {formatBRL(vehicle.fipePrice)}
                </span>
              </button>
              <p className="col-span-1 flex flex-col justify-center py-1 text-center text-[10.5px] font-black uppercase leading-tight tracking-wide text-logo-purple">
                <span>FAÇA A SUA</span>
                <span>PROPOSTA</span>
              </p>
            </div>
            <div
              className={`grid flex-1 grid-cols-3 grid-rows-3 gap-1 rounded-2xl p-1.5 ${
                isProperty ? 'bg-logo-purple' : 'bg-logo-green'
              }`}
            >
              {Array.from({ length: 9 }, (_, idx) => {
                const item = proposals[idx];
                const isWinner = idx === 0 && Boolean(item);
                return (
                  <div
                    key={idx}
                    className={`flex min-h-[30px] items-center justify-center rounded-lg border px-1 text-center text-[10px] font-bold transition md:min-h-0 ${
                      isWinner
                        ? isProperty
                          ? 'border-logo-green bg-logo-green text-logo-purple-950'
                          : 'border-logo-purple bg-logo-purple text-white'
                        : item
                          ? 'border-white/70 bg-white text-slate-900'
                          : 'border-dashed border-white/50 bg-white/90 text-slate-400'
                    }`}
                    title={
                      isWinner
                        ? 'Maior proposta (vencedora atual)'
                        : item
                        ? `Proposta #${idx + 1}`
                        : 'Aguardando proposta'
                    }
                  >
                    {item ? formatCompactBRL(item.amount) : ''}
                  </div>
                );
              })}
            </div>

            {feedback && (
              <p className="truncate text-[10px] font-semibold text-red-600">{feedback}</p>
            )}

            <form onSubmit={handleSaveProposal} className="space-y-1.5">
              <input
                type="text"
                inputMode="numeric"
                required
                value={proposalAmount}
                onChange={handleProposalInputChange}
                onBlur={handleProposalInputBlur}
                onFocus={handleProposalInputFocus}
                placeholder="Insira Sua Proposta Aqui"
                aria-label="Insira Sua Proposta Aqui"
                className="h-9 w-full rounded-xl border-2 border-logo-green bg-[#f8f9fa] px-3 text-[13px] font-bold text-slate-900 placeholder:text-[16px] placeholder:font-medium placeholder:text-slate-400 focus:border-logo-green-hover focus:bg-white focus:outline-none focus:ring-2 focus:ring-logo-green/30"
              />

              <div className="relative w-full">
                <div className="grid h-10 w-full grid-cols-2 overflow-hidden rounded-xl shadow-xs">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center justify-center bg-logo-green pl-1 pr-4 text-center text-[11px] font-extrabold uppercase leading-tight tracking-tight text-logo-purple-950 transition hover:bg-logo-green-hover disabled:opacity-50"
                  >
                    {submitting ? 'SALVANDO...' : 'SALVAR PROPOSTA'}
                  </button>
                  <Link
                    href={`/vehicles/${vehicle.id}?modality=trade_in_plus_cash`}
                    onClick={(e) => {
                      if (!isAuthenticated) {
                        e.preventDefault();
                        openAuthModal();
                      }
                    }}
                    className="flex items-center justify-center bg-logo-purple pl-4 pr-1 text-center text-[11px] font-extrabold uppercase leading-tight tracking-tight text-white transition hover:bg-logo-purple-light"
                  >
                    PROPOR PERMUTA
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={() => toggleFavorite(vehicle.id)}
                  style={{
                    background: 'linear-gradient(90deg, #4d0174 50%, #92d40a 50%)',
                  }}
                  className="absolute left-1/2 top-1/2 z-10 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full p-[2.5px] shadow-md transition hover:scale-105"
                  title={fav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                  aria-label={fav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                >
                  <span
                    className={`flex h-full w-full items-center justify-center rounded-full transition ${
                      fav ? 'bg-red-50 text-red-600' : 'bg-white text-logo-purple'
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${fav ? 'fill-red-600 text-red-600' : ''}`} />
                  </span>
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </article>
    )}

    {/* MODAL AMPLIADO DE IMAGENS — 1024 px, carrossel grande à direita, sem texto sobre as fotos, com botão Voltar */}
    {showGalleryModal && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs"
        onClick={() => setShowGalleryModal(false)}
        role="dialog"
        aria-modal="true"
        aria-label="Visualizador de imagens do veículo"
      >
        <div
          className="flex h-auto max-h-[92vh] w-full max-w-[1024px] flex-col overflow-hidden rounded-2xl bg-slate-950 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Barra superior apenas com botão Voltar */}
          <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-slate-900 px-4 py-2">
            <button
              type="button"
              onClick={() => {
                setShowGalleryModal(false);
                setImageRotation(0);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-logo-green px-4 py-1.5 text-xs font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </button>
          </div>

          {/* Conteúdo: Altura natural da foto horizontal (sem espaços em cima/embaixo) + Carrossel à direita */}
          <div className="flex min-h-0 flex-col landscape:flex-row md:flex-row">
            <div className="relative flex min-h-[55vh] flex-1 items-center justify-center overflow-hidden bg-black p-2">
              <img
                src={galleryImages[activeImageIdx] ?? vehicle.imageUrl}
                alt={`Foto ${activeImageIdx + 1}`}
                style={{ transform: `rotate(${imageRotation}deg)` }}
                className={`block object-contain transition-transform duration-300 ${
                  imageRotation % 180 !== 0
                    ? 'max-h-[65vw] max-w-[65vh] md:max-h-[540px] md:max-w-[540px]'
                    : 'h-auto max-h-[78vh] w-auto max-w-full'
                }`}
              />

              {/* Pequeno ícone no canto esquerdo inferior para girar a imagem */}
              <button
                type="button"
                onClick={() => setImageRotation((prev) => (prev + 90) % 360)}
                className="absolute bottom-3 left-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white shadow-md backdrop-blur-xs transition hover:bg-logo-green hover:text-logo-purple-950"
                title="Girar imagem"
                aria-label="Girar imagem"
              >
                <RotateCw className="h-4 w-4" />
              </button>
            </div>

            <div className="flex h-[96px] w-full shrink-0 flex-row items-center gap-2 border-t border-white/10 bg-slate-900 p-2 landscape:h-auto landscape:max-h-[78vh] landscape:w-[120px] landscape:flex-col landscape:border-t-0 landscape:border-l md:h-auto md:max-h-[78vh] md:w-[152px] md:flex-col md:border-t-0 md:border-l">
              <button
                type="button"
                onClick={() => {
                  setImageRotation(0);
                  setActiveImageIdx(
                    (activeImageIdx - 1 + galleryImages.length) % galleryImages.length
                  );
                }}
                className="flex h-full w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 landscape:h-8 landscape:w-full md:h-8 md:w-full"
                aria-label="Foto anterior"
              >
                <ChevronLeft className="h-5 w-5 landscape:hidden md:hidden" />
                <ChevronUp className="hidden h-5 w-5 landscape:block md:block" />
              </button>

              <div className="flex flex-1 flex-row gap-2 overflow-x-auto [scrollbar-width:none] landscape:w-full landscape:flex-col landscape:overflow-x-hidden landscape:overflow-y-auto md:w-full md:flex-col md:overflow-x-hidden md:overflow-y-auto [&::-webkit-scrollbar]:hidden">
                {galleryImages.map((imgUrl, idx) => {
                  const isSelected = idx === activeImageIdx;
                  return (
                    <button
                      key={`modal-thumb-${vehicle.id}-${idx}`}
                      type="button"
                      onClick={() => {
                        setImageRotation(0);
                        setActiveImageIdx(idx);
                      }}
                      className={`h-20 w-28 shrink-0 overflow-hidden rounded-lg border-2 transition landscape:h-20 landscape:w-full md:h-24 md:w-full ${
                        isSelected
                          ? 'border-logo-green ring-2 ring-logo-green/50'
                          : 'border-transparent opacity-65 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={`Miniatura ampliada ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setImageRotation(0);
                  setActiveImageIdx((activeImageIdx + 1) % galleryImages.length);
                }}
                className="flex h-full w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 landscape:h-8 landscape:w-full md:h-8 md:w-full"
                aria-label="Próxima foto"
              >
                <ChevronRight className="h-5 w-5 landscape:hidden md:hidden" />
                <ChevronDown className="hidden h-5 w-5 landscape:block md:block" />
              </button>
            </div>
          </div>

          {/* Aba inferior abaixo da caixa grande — Informações e Acessórios do veículo */}
          <div className="shrink-0 border-t border-white/10 bg-slate-900">
            <button
              type="button"
              onClick={() => setShowModalInfoTab((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-bold text-white transition hover:bg-slate-800/80"
            >
              <span>
                {vehicle.listingType === 'property'
                  ? 'Informações do Imóvel'
                  : 'Acessórios & Informações do Veículo'}{' '}
                <span className="font-extrabold text-logo-green">(Click Aqui)</span>
              </span>
              {showModalInfoTab ? (
                <ChevronUp className="h-4 w-4 text-logo-green" />
              ) : (
                <ChevronDown className="h-4 w-4 text-logo-green" />
              )}
            </button>

            {showModalInfoTab && (
              <div className="max-h-36 overflow-y-auto border-t border-white/10 bg-slate-950/80 px-4 py-3 text-xs text-slate-200">
                {vehicle.description && vehicle.description.includes('•') ? (
                  <div className="flex flex-wrap gap-1.5">
                    {vehicle.description.split('•').map((item, idx) => (
                      <span
                        key={idx}
                        className="rounded-md border border-logo-green/35 bg-logo-green/15 px-2 py-1 text-[11px] font-semibold text-logo-green-100"
                      >
                        {item.trim()}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="leading-relaxed text-slate-200">
                    {vehicle.description || 'Sem informações adicionais cadastradas.'}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    )}

    {/* ETAPA 2: Modal no centro da página para confirmar WhatsApp por código + CEP/Endereço */}
    {showStage2Modal && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        onClick={() => setShowStage2Modal(false)}
        role="dialog"
        aria-modal="true"
        aria-label="Etapa 2: Confirmar WhatsApp e Endereço"
      >
        <form
          onSubmit={handleStage2SaveAndContinue}
          onClick={(e) => e.stopPropagation()}
          className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border-2 border-logo-purple/30 bg-white p-5 shadow-2xl sm:p-6"
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <span className="rounded-full bg-logo-green/30 px-2.5 py-0.5 text-[11px] font-extrabold text-logo-purple-950">
                2º Passo do Cadastro
              </span>
              <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">
                Confirme seu WhatsApp e Endereço para fazer propostas
              </h3>
              <p className="text-xs text-slate-600">
                Para garantir propostas reais e seguras, confirme seu celular por código enviado no WhatsApp e informe seu endereço.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowStage2Modal(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Fechar"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-3 rounded-xl border border-logo-green/50 bg-logo-green/10 p-3.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-5">
                <label className="mb-1 block text-xs font-bold text-slate-800">
                  WhatsApp (com DDD)
                </label>
                <input
                  type="tel"
                  required
                  value={stage2Whatsapp}
                  onChange={(e) => {
                    setStage2Whatsapp(formatStage2Whatsapp(e.target.value));
                    setStage2WhatsappVerified(false);
                  }}
                  placeholder="(67) 99999-0000"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-logo-purple focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="button"
                  onClick={handleStage2SendCode}
                  className="w-full rounded-lg bg-logo-purple px-3 py-2.5 text-xs font-extrabold uppercase text-white transition hover:bg-logo-purple-light"
                >
                  {stage2SentCode ? 'Reenviar' : 'Enviar código'}
                </button>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-800">Código</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={stage2CodeInput}
                  onChange={(e) =>
                    setStage2CodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="000000"
                  disabled={stage2WhatsappVerified}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-center text-sm font-extrabold tracking-widest text-slate-900 disabled:bg-emerald-50 disabled:text-emerald-800"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleStage2VerifyCode}
                  disabled={stage2WhatsappVerified}
                  className={`w-full rounded-lg px-2 py-2.5 text-xs font-extrabold uppercase ${
                    stage2WhatsappVerified
                      ? 'bg-emerald-600 text-white'
                      : 'bg-logo-green text-logo-purple-950 hover:bg-logo-green-hover'
                  }`}
                >
                  {stage2WhatsappVerified ? 'OK ✓' : 'Validar'}
                </button>
              </div>
            </div>

            {stage2CodeMsg && (
              <p
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                  stage2WhatsappVerified
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-white text-logo-purple'
                }`}
              >
                {stage2CodeMsg}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 md:grid-cols-12">
            <div className="col-span-1 md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-800">
                CEP {stage2LoadingCep ? '(...)' : ''}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={stage2Cep}
                onChange={(e) => handleStage2CepChange(e.target.value)}
                placeholder="79000-000"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:outline-none"
              />
            </div>

            <div className="col-span-2 md:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-slate-800">Rua</label>
              <input
                type="text"
                required
                value={stage2Street}
                onChange={(e) => setStage2Street(e.target.value)}
                placeholder="Nome da rua"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-logo-purple focus:outline-none"
              />
            </div>

            <div className="col-span-1 md:col-span-1">
              <label className="mb-1 block text-xs font-semibold text-slate-800">Nº</label>
              <input
                type="text"
                required
                value={stage2Number}
                onChange={(e) => setStage2Number(e.target.value)}
                placeholder="Nº"
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-medium text-slate-900 focus:border-logo-purple focus:outline-none"
              />
            </div>

            <div className="col-span-2 md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-800">Bairro</label>
              <select
                required
                value={stage2Neighborhood}
                onChange={(e) => setStage2Neighborhood(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:outline-none"
              >
                <option value="">Bairro</option>
                {stage2Neighborhood &&
                  !CAMPO_GRANDE_NEIGHBORHOODS.includes(stage2Neighborhood) && (
                    <option value={stage2Neighborhood}>{stage2Neighborhood}</option>
                  )}
                {CAMPO_GRANDE_NEIGHBORHOODS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-1 md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-800">UF</label>
              <select
                value={stage2Uf}
                onChange={(e) => {
                  const nextUf = e.target.value;
                  if (!UNLOCKED_PROFILE_UFS.includes(nextUf)) return;
                  setStage2Uf(nextUf);
                  setStage2City((UNLOCKED_PROFILE_CITIES_BY_UF[nextUf] ?? [])[0] ?? '');
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-bold text-slate-900"
              >
                {BRAZIL_STATES.map((st) => {
                  const unlocked = UNLOCKED_PROFILE_UFS.includes(st.uf);
                  return (
                    <option key={st.uf} value={st.uf} disabled={!unlocked}>
                      {st.uf}
                      {!unlocked ? ' (em breve)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="col-span-1 md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-800">Cidade</label>
              <select
                value={stage2City}
                onChange={(e) => {
                  const nextCity = e.target.value;
                  if (!(UNLOCKED_PROFILE_CITIES_BY_UF[stage2Uf] ?? []).includes(nextCity)) return;
                  setStage2City(nextCity);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-bold text-slate-900"
              >
                {getCitiesByUF(stage2Uf).map((cityName) => {
                  const unlocked = (UNLOCKED_PROFILE_CITIES_BY_UF[stage2Uf] ?? []).includes(
                    cityName
                  );
                  return (
                    <option key={cityName} value={cityName} disabled={!unlocked}>
                      {cityName}
                      {!unlocked ? ' (em breve)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {stage2Error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
              {stage2Error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowStage2Modal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={stage2Saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-logo-green px-5 py-2.5 text-xs font-extrabold uppercase text-logo-purple-950 transition hover:bg-logo-green-hover disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {stage2Saving ? 'Confirmando...' : 'Confirmar e Enviar Proposta'}
            </button>
          </div>
        </form>
      </div>
    )}

    {/* Caixa pequena de confirmação após concluir Etapa 2 */}
    {showStage2SuccessModal && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        onClick={() => setShowStage2SuccessModal(false)}
        role="dialog"
        aria-modal="true"
      >
        <div
          className="w-full max-w-sm rounded-2xl border-2 border-logo-green bg-white p-6 text-center shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-logo-green/25">
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            Você está apto a fazer propostas!
          </h3>
          <p className="mt-1.5 text-xs font-medium text-slate-600">
            Sua proposta foi registrada e seu cadastro de propostas está liberado.
          </p>
          <button
            type="button"
            onClick={() => setShowStage2SuccessModal(false)}
            className="mt-4 w-full rounded-xl bg-logo-green px-4 py-2.5 text-xs font-extrabold uppercase text-logo-purple-950 hover:bg-logo-green-hover"
          >
            Continuar
          </button>
        </div>
      </div>
    )}

    {/* Aviso Etapa 3 quando a proposta atinge ou supera o valor mínimo aceitável */}
    {showStage3RequiredModal && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        onClick={() => setShowStage3RequiredModal(false)}
        role="dialog"
        aria-modal="true"
      >
        <div
          className="w-full max-w-md rounded-2xl border-2 border-logo-purple bg-white p-6 text-center shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-logo-green/30 text-logo-purple">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            Sua proposta foi aceita!
          </h3>
          <p className="mt-2 text-sm font-semibold text-slate-700">
            Conclua o 3º passo do seu cadastro para iniciarmos a sua compra.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Na Etapa 3 você fará a importação do PDF da CNH Digital com reconhecimento facial, foto da placa, número da placa e código RENAVAM.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setShowStage3RequiredModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Depois
            </button>
            <button
              type="button"
              onClick={() => {
                setShowStage3RequiredModal(false);
                router.push('/perfil#etapa-3');
              }}
              className="rounded-xl bg-logo-purple px-5 py-2.5 text-xs font-extrabold uppercase text-white transition hover:bg-logo-purple-light"
            >
              Concluir 3º Passo Agora
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
