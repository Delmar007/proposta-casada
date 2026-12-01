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
} from 'lucide-react';
import { PublicVehicle } from '@/lib/domain/types';
import { BrandLogo } from './BrandLogo';
import { useActiveUser } from './ActiveUserProvider';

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
  no_dinheiro: 'No dinheiro',
  menor_valor: 'Aceita menor valor',
  maior_valor: 'Aceita maior valor',
  troca_na_orelha: 'Troca na orelha',
  imovel_na_troca: 'Aceita imóvel na troca',
  imovel_menor_valor: 'Imóvel menor valor',
  imovel_maior_valor: 'Imóvel maior valor',
  imovel_mesmo_preco: 'Imóvel mesmo preço',
  carro_mais_dinheiro: 'Carro + dinheiro',
};

function formatDealTypesLabel(dealTypes?: PublicVehicle['dealTypes']): string {
  if (!dealTypes || dealTypes.length === 0) {
    return 'Dinheiro ou Permuta';
  }
  return dealTypes.map((d) => DEAL_TYPE_LABELS[d] ?? d).join(' • ');
}

function renderHighlightFlags(highlights?: string[]) {
  if (!highlights || highlights.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {highlights.map((badge) => {
        const icon =
          badge === 'Garantia de fábrica' ? (
            <ShieldCheck className="h-3.5 w-3.5" />
          ) : badge === 'Único dono' ? (
            <UserCheck className="h-3.5 w-3.5" />
          ) : badge === 'Revisado na concessionária' ? (
            <Wrench className="h-3.5 w-3.5" />
          ) : badge === 'Nunca bateu' ? (
            <BadgeCheck className="h-3.5 w-3.5" />
          ) : badge === 'Vistoria cautelar' ? (
            <ClipboardCheck className="h-3.5 w-3.5" />
          ) : (
            <Gauge className="h-3.5 w-3.5" />
          );
        return (
          <div
            key={badge}
            title={badge}
            aria-label={badge}
            className="group relative inline-flex h-6 w-6 cursor-default items-center justify-center rounded-lg bg-emerald-600 text-white shadow-2xs transition hover:bg-emerald-700"
          >
            {icon}
            <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[10px] font-bold text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
              {badge}
            </span>
          </div>
        );
      })}
    </div>
  );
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
    } catch {
      setFeedback('Erro de conexão ao registrar proposta.');
      setSubmitting(false);
    }
  };

  return (
    <>
    {/* VERSÃO VERTICAL — Sempre visível no mobile; no desktop quando viewMode === 'vertical' */}
    <article
      className={`mx-auto flex w-full max-w-[380px] flex-col gap-3 rounded-[24px] border border-slate-200/90 bg-white p-3.5 shadow-sm transition hover:shadow-lg md:max-w-none ${
        viewMode === 'vertical' ? '' : 'md:hidden'
      }`}
    >
        {/* FOTO ARREDONDADA NO TOPO (com setas esquerda/direita) */}
        <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-2xl bg-slate-900">
          <img
            src={galleryImages[activeImageIdx] ?? vehicle.imageUrl}
            alt={`${vehicle.brand} ${specs.model} - Foto ${activeImageIdx + 1}`}
            onClick={() => setShowGalleryModal(true)}
            className="h-full w-full cursor-zoom-in object-cover object-center transition-all duration-300"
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

        {/* TÍTULO + PREÇO FIPE (estilo modelo) */}
        <div className="flex items-start justify-between gap-2 px-0.5">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-extrabold leading-tight text-slate-900">
              {vehicle.brand} {specs.model}
            </h3>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
              {specs.version} • {vehicle.manufactureYear}/{vehicle.modelYear}
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/vehicles/${vehicle.id}`)}
            className="shrink-0 text-right transition hover:opacity-80"
            title="Ver detalhes e tabela FIPE"
          >
            <span className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
              FIPE
            </span>
            <span className="text-[15px] font-black leading-none text-slate-900">
              {formatCompactBRL(vehicle.fipePrice)}
            </span>
          </button>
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

        {/* BANDEIRINHAS VERDES (apenas ícone branco; nome aparece ao passar o cursor) */}
        {renderHighlightFlags(vehicle.highlights)}

        {/* LOCALIZAÇÃO + ACEITO */}
        <div className="space-y-1 px-0.5">
          <div className="flex items-center gap-1 text-[11.5px] font-bold text-logo-purple">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {vehicle.city}, {vehicle.state}
            </span>
          </div>
          <p className="line-clamp-2 text-[11.5px] leading-snug text-slate-600">
            <strong className="text-slate-800">Aceito:</strong>{' '}
            {vehicle.desiredTradeIn || formatDealTypesLabel(vehicle.dealTypes)}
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
              <p className="text-center text-[14px] font-black uppercase tracking-wide text-logo-purple">
                FAÇA A SUA PROPOSTA
              </p>
              <div className="grid grid-cols-3 grid-rows-3 gap-1 rounded-xl bg-[#f3f4f6] p-1.5">
                {Array.from({ length: 9 }, (_, idx) => {
                  const item = proposals[idx];
                  const isWinner = idx === 0 && Boolean(item);
                  return (
                    <div
                      key={idx}
                      className={`flex h-6 items-center justify-center rounded-lg border px-1 text-center text-[10.5px] font-bold transition ${
                        isWinner
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                          : item
                          ? 'border-logo-green/60 bg-logo-green/25 text-slate-900'
                          : 'border-dashed border-slate-300/80 bg-white/80 text-slate-400'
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
                  placeholder="Valor da proposta R$"
                  aria-label="Valor da proposta R$"
                  className="h-9 w-full rounded-xl border border-slate-200 bg-[#f8f9fa] px-3 text-[13px] font-bold text-slate-900 placeholder:text-[12px] placeholder:font-medium placeholder:text-slate-400 focus:border-logo-purple focus:bg-white focus:outline-none"
                />

                <div className="flex items-center gap-2">
                  <div className="grid h-10 flex-1 grid-cols-2 overflow-hidden rounded-xl shadow-xs">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex items-center justify-center bg-logo-green px-2 text-center text-[10.5px] font-extrabold uppercase tracking-tight text-logo-purple-950 transition hover:bg-logo-green-hover disabled:opacity-50"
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
                      className="flex items-center justify-center bg-logo-purple px-2 text-center text-[10.5px] font-extrabold uppercase tracking-tight text-white transition hover:bg-logo-purple-light"
                    >
                      PROPOR PERMUTA
                    </Link>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleFavorite(vehicle.id)}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
                      fav
                        ? 'border-red-300 bg-red-50 text-red-600'
                        : 'border-slate-200 bg-white text-logo-purple hover:border-logo-purple/40 hover:bg-slate-50'
                    }`}
                    title={fav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                    aria-label={fav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                  >
                    <Heart className={`h-4 w-4 ${fav ? 'fill-red-600 text-red-600' : ''}`} />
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
      {/* PARTE 1 (ESQUERDA): Foto arredondada limpa com setas esquerda/direita (sem menu lateral) */}
      <div className="relative h-[222px] w-[252px] shrink-0 overflow-hidden rounded-2xl bg-slate-900">
        <img
          src={galleryImages[activeImageIdx] ?? vehicle.imageUrl}
          alt={`${vehicle.brand} ${specs.model} - Foto ${activeImageIdx + 1}`}
          onClick={() => setShowGalleryModal(true)}
          className="h-full w-full cursor-zoom-in object-cover object-center transition-all duration-300"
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

        {/* Bandeirinhas verdes (apenas ícone branco; nome aparece ao passar o cursor) */}
        {renderHighlightFlags(vehicle.highlights)}

        {/* Localização + Aceito */}
        <div className="space-y-0.5">
          <div className="flex items-center gap-1 text-[11.5px] font-bold text-logo-purple">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {vehicle.city}, {vehicle.state}
            </span>
          </div>
          <p className="line-clamp-2 text-[11.5px] leading-snug text-slate-600">
            <strong className="text-slate-800">Aceito:</strong>{' '}
            {vehicle.desiredTradeIn || formatDealTypesLabel(vehicle.dealTypes)}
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
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => router.push(`/vehicles/${vehicle.id}`)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-logo-purple px-2 py-1 text-[10px] font-black text-white shadow-2xs transition hover:bg-logo-purple-light"
                title="Referência Tabela FIPE"
              >
                <Flame className="h-3 w-3 text-logo-green" />
                <span>{formatCompactBRL(vehicle.fipePrice)}</span>
              </button>
              <p className="ml-auto text-center text-[11px] font-black uppercase leading-tight tracking-wide text-logo-purple">
                FAÇA A SUA
                <br />
                PROPOSTA
              </p>
            </div>
            <div className="grid flex-1 grid-cols-3 grid-rows-3 gap-1 rounded-2xl bg-[#f3f4f6] p-1.5">
              {Array.from({ length: 9 }, (_, idx) => {
                const item = proposals[idx];
                const isWinner = idx === 0 && Boolean(item);
                return (
                  <div
                    key={idx}
                    className={`flex min-h-[30px] items-center justify-center rounded-lg border px-1 text-center text-[10px] font-bold transition md:min-h-0 ${
                      isWinner
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                        : item
                        ? 'border-logo-green/60 bg-logo-green/25 text-slate-900'
                        : 'border-dashed border-slate-300/80 bg-white/80 text-slate-400'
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
                placeholder="Valor da proposta R$"
                aria-label="Valor da proposta R$"
                className="h-9 w-full rounded-xl border border-slate-200 bg-[#f8f9fa] px-3 text-[13px] font-bold text-slate-900 placeholder:text-[12px] placeholder:font-medium placeholder:text-slate-400 focus:border-logo-purple focus:bg-white focus:outline-none"
              />

              <div className="flex items-center gap-1.5">
                <div className="grid h-10 flex-1 grid-cols-2 overflow-hidden rounded-xl shadow-xs">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center justify-center bg-logo-green px-1 text-center text-[10px] font-extrabold uppercase leading-tight tracking-tight text-logo-purple-950 transition hover:bg-logo-green-hover disabled:opacity-50"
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
                    className="flex items-center justify-center bg-logo-purple px-1 text-center text-[10px] font-extrabold uppercase leading-tight tracking-tight text-white transition hover:bg-logo-purple-light"
                  >
                    PROPOR PERMUTA
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={() => toggleFavorite(vehicle.id)}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
                    fav
                      ? 'border-red-300 bg-red-50 text-red-600'
                      : 'border-slate-200 bg-white text-logo-purple hover:border-logo-purple/40 hover:bg-slate-50'
                  }`}
                  title={fav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                  aria-label={fav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                >
                  <Heart className={`h-4 w-4 ${fav ? 'fill-red-600 text-red-600' : ''}`} />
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
            <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
              <img
                src={galleryImages[activeImageIdx] ?? vehicle.imageUrl}
                alt={`Foto ${activeImageIdx + 1}`}
                style={{ transform: `rotate(${imageRotation}deg)` }}
                className={`block transition-transform duration-300 ${
                  imageRotation % 180 !== 0
                    ? 'max-h-[65vw] max-w-[65vh] object-contain md:max-h-[540px] md:max-w-[540px]'
                    : 'h-auto max-h-[78vh] w-full object-cover'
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
                  : 'Acessórios & Informações do Veículo'}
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
    </>
  );
}
