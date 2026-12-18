'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Car,
  ChevronLeft,
  ChevronRight,
  Pencil,
  PauseCircle,
  PlayCircle,
  Trash2,
  Save,
  X,
  PlusCircle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  UserCheck,
  Wrench,
  BadgeCheck,
  Gauge,
  ClipboardCheck,
  MapPin,
} from 'lucide-react';
import { useActiveUser } from '@/components/ActiveUserProvider';
import { AuthGate } from '@/components/AuthGate';
import { TradeInPhotoUploader, UploadedPhotoItem } from '@/components/TradeInPhotoUploader';
import { VEHICLE_HIGHLIGHT_BADGES } from '@/lib/domain/types';
import {
  StoredVehicleItem,
  mergeWithClientVehicles,
  updateClientVehicleData,
  updateClientVehicleModeration,
} from '@/lib/vehicles/vehicle-client-store';

function ListingPhotoCarousel({
  photos,
  alt,
}: {
  photos: string[];
  alt: string;
}) {
  const [idx, setIdx] = useState(0);
  const safe = photos.filter(Boolean);
  const total = safe.length;
  const current = total > 0 ? safe[idx % total] : '';

  return (
    <div className="relative h-[145px] w-full shrink-0 overflow-hidden rounded-xl bg-slate-900">
      {current ? (
        <img src={current} alt={alt} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-slate-400">
          Sem foto
        </div>
      )}

      {total > 1 && (
        <>
          <button
            type="button"
            onClick={() => setIdx((p) => (p - 1 + total) % total)}
            aria-label="Foto anterior"
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1 text-white backdrop-blur-xs transition hover:bg-logo-purple"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIdx((p) => (p + 1) % total)}
            aria-label="Próxima foto"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1 text-white backdrop-blur-xs transition hover:bg-logo-purple"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <span className="absolute right-2 bottom-2 rounded-lg bg-black/60 px-1.5 py-0.5 text-[10px] font-bold text-white">
            {(idx % total) + 1}/{total}
          </span>
        </>
      )}
    </div>
  );
}

interface SellerNegotiationSummary {
  id: string;
  code: string;
  vehicleId: string;
  buyerAlias: string;
  sellerAlias: string;
  modality: 'cash_only' | 'trade_in_plus_cash';
  status: string;
  agreedTotalValue?: number;
  agreedTradeInValue?: number;
  agreedCashComplement?: number;
  tradeInVehicle?: {
    brand: string;
    model: string;
    version: string;
    manufactureYear: number;
    modelYear: number;
    mileage: number;
    fuel: string;
    transmission: string;
    color: string;
    city: string;
    state: string;
    declaredValue: number;
  } | null;
  tradeInImages?: string[];
  updatedAt: string;
}

function getNegotiationStageBadge(status: string): { label: string; cls: string } {
  if (status === 'ACORDO_CONFIRMADO' || status === 'completed') {
    return {
      label: '3º Etapa — Fechar Negócio',
      cls: 'border-emerald-300 bg-emerald-100 text-emerald-900',
    };
  }
  if (status === 'counteroffer' || status === 'rejected') {
    return {
      label: '4º Etapa — Nova Proposta',
      cls: 'border-rose-300 bg-rose-100 text-rose-900',
    };
  }
  return {
    label: '2º Etapa — Proposta',
    cls: 'border-purple-300 bg-purple-100 text-purple-900',
  };
}

export default function MeusAnunciosPage() {
  const { userId, isAuthenticated } = useActiveUser();
  const [listings, setListings] = useState<StoredVehicleItem[]>([]);
  const [negotiations, setNegotiations] = useState<SellerNegotiationSummary[]>([]);
  const [selectedNegByVehicle, setSelectedNegByVehicle] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  // Estado de edição completa
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBrand, setEditBrand] = useState('');
  const [editModel, setEditModel] = useState('');
  const [editVersion, setEditVersion] = useState('');
  const [editManufactureYear, setEditManufactureYear] = useState('');
  const [editModelYear, setEditModelYear] = useState('');
  const [editMileage, setEditMileage] = useState('');
  const [editEngine, setEditEngine] = useState('');
  const [editFuel, setEditFuel] = useState('');
  const [editTransmission, setEditTransmission] = useState('');
  const [editTraction, setEditTraction] = useState('');
  const [editColor, setEditColor] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editState, setEditState] = useState('');
  const [editFipePrice, setEditFipePrice] = useState('');
  const [editAskingPrice, setEditAskingPrice] = useState('');
  const [editMinPrice, setEditMinPrice] = useState('');
  const [editDesiredTradeIn, setEditDesiredTradeIn] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editHighlights, setEditHighlights] = useState<string[]>([]);
  const [editPhotos, setEditPhotos] = useState<UploadedPhotoItem[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadMyListings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/vehicles', { cache: 'no-store' });
      const data = await res.json();
      const serverList: StoredVehicleItem[] = Array.isArray(data.vehicles) ? data.vehicles : [];
      const merged = await mergeWithClientVehicles<StoredVehicleItem>(serverList);
      const mine = merged
        .filter((v) => v.sellerId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      setListings(mine);

      try {
        const negRes = await fetch('/api/negotiations', {
          headers: { 'x-user-id': userId },
          cache: 'no-store',
        });
        if (negRes.ok) {
          const negData = await negRes.json();
          setNegotiations(Array.isArray(negData.negotiations) ? negData.negotiations : []);
        }
      } catch {
        // segue apenas com anúncios
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (isAuthenticated) {
      void loadMyListings();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, loadMyListings]);

  const formatBRL = (v?: number) =>
    typeof v === 'number' && !Number.isNaN(v)
      ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
      : '—';

  const parseReaisInput = (raw: string): number => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return 0;
    return Number(digits) / 100;
  };

  const formatReaisInput = (raw: string): string => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    return (Number(digits) / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  };

  const numberToReaisInput = (val?: number): string =>
    typeof val === 'number' && !Number.isNaN(val) && val > 0 ? formatBRL(val) : '';

  const startEditing = (v: StoredVehicleItem) => {
    setFeedback('');
    setEditingId(v.id);
    setEditBrand(v.brand ?? '');
    setEditModel(v.model ?? '');
    setEditVersion(v.version ?? '');
    setEditManufactureYear(String(v.manufactureYear ?? ''));
    setEditModelYear(String(v.modelYear ?? ''));
    setEditMileage(
      typeof v.mileage === 'number' && !Number.isNaN(v.mileage)
        ? v.mileage.toLocaleString('pt-BR')
        : ''
    );
    setEditEngine(v.engine ?? '');
    setEditFuel(v.fuel ?? '');
    setEditTransmission(v.transmission ?? '');
    setEditTraction(v.traction ?? '');
    setEditColor(v.color ?? '');
    setEditCity(v.city ?? '');
    setEditState(v.state ?? '');
    setEditFipePrice(numberToReaisInput(v.fipePrice));
    setEditAskingPrice(numberToReaisInput(v.askingPrice ?? v.fipePrice));
    setEditMinPrice(numberToReaisInput(v.minConfidentialPrice));
    setEditDesiredTradeIn(v.desiredTradeIn ?? '');
    setEditDescription(v.description ?? '');
    setEditHighlights(Array.isArray(v.highlights) ? v.highlights : []);

    const imgs =
      v.images && v.images.length > 0 ? v.images : v.imageUrl ? [v.imageUrl] : [];
    setEditPhotos(
      imgs.map((url, idx) => ({
        id: `${v.id}-img-${idx}`,
        dataUrl: url,
        slotLabel: `Foto ${idx + 1}`,
        fileName: `foto-${idx + 1}.jpg`,
      }))
    );
  };

  const toggleEditHighlight = (badge: string) => {
    setEditHighlights((prev) =>
      prev.includes(badge) ? prev.filter((b) => b !== badge) : [...prev, badge]
    );
  };

  const handleSaveEdit = async (e: React.FormEvent, original: StoredVehicleItem) => {
    e.preventDefault();
    setSavingEdit(true);
    setFeedback('');

    const nextImages =
      editPhotos.length > 0
        ? editPhotos.map((p) => p.dataUrl)
        : original.images && original.images.length > 0
          ? original.images
          : [original.imageUrl];

    const patch: Partial<StoredVehicleItem> = {
      brand: editBrand.trim() || original.brand,
      model: editModel.trim() || original.model,
      version: editVersion.trim() || original.version,
      manufactureYear: Number(editManufactureYear) || original.manufactureYear,
      modelYear: Number(editModelYear) || original.modelYear,
      mileage: Number(editMileage.replace(/\D/g, '')) || 0,
      engine: editEngine.trim() || undefined,
      fuel: editFuel.trim() || original.fuel,
      transmission: editTransmission.trim() || original.transmission,
      traction: editTraction.trim() || undefined,
      color: editColor.trim() || original.color,
      city: editCity.trim() || original.city,
      state: editState.trim().toUpperCase() || original.state,
      fipePrice: parseReaisInput(editFipePrice) || original.fipePrice,
      askingPrice: parseReaisInput(editAskingPrice) || original.askingPrice,
      minConfidentialPrice: parseReaisInput(editMinPrice) || original.minConfidentialPrice,
      desiredTradeIn: editDesiredTradeIn.trim() || undefined,
      description: editDescription.trim(),
      highlights: editHighlights,
      images: nextImages,
      imageUrl: nextImages[0] ?? original.imageUrl,
    };

    const updatedRecord: StoredVehicleItem = {
      ...original,
      ...patch,
    };

    try {
      await updateClientVehicleData(original.id, updatedRecord);
      await fetch(`/api/vehicles/${original.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({ patch, vehicle: original }),
      }).catch(() => {});

      setEditingId(null);
      setFeedback('Alterações e fotos do anúncio salvas com sucesso!');
      await loadMyListings();
    } finally {
      setSavingEdit(false);
    }
  };

  const handleTogglePause = async (v: StoredVehicleItem) => {
    const isPaused = v.moderationStatus === 'paused';
    const action = isPaused ? 'approve' : 'pause';
    setBusyId(v.id);
    setFeedback('');
    try {
      await updateClientVehicleModeration(v.id, action, v);
      await fetch(`/api/vehicles/${v.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({
          patch: { moderationStatus: isPaused ? 'approved' : 'paused' },
          vehicle: v,
        }),
      }).catch(() => {});
      setFeedback(isPaused ? 'Anúncio reativado!' : 'Anúncio pausado.');
      await loadMyListings();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (v: StoredVehicleItem) => {
    const ok = window.confirm(
      `Tem certeza que deseja excluir o anúncio "${v.brand} ${v.model}" permanentemente?`
    );
    if (!ok) return;
    setBusyId(v.id);
    setFeedback('');
    try {
      await updateClientVehicleModeration(v.id, 'delete', v);
      await fetch(`/api/vehicles/${v.id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({ vehicle: v }),
      }).catch(() => {});
      if (editingId === v.id) setEditingId(null);
      setFeedback('Anúncio excluído.');
      await loadMyListings();
    } finally {
      setBusyId(null);
    }
  };

  const handleSellerProposalAction = async (
    negotiationId: string,
    action: 'accept' | 'reject_car' | 'reject_cash' | 'improve_cash' | 'improve_car'
  ) => {
    setBusyId(negotiationId);
    setFeedback('');
    try {
      const isAccept = action === 'accept';
      const reasonMap: Record<string, string> = {
        reject_car: 'Não aceito o carro da permuta.',
        reject_cash: 'Não aceito o valor em dinheiro.',
        improve_cash: 'Melhore a proposta em dinheiro.',
        improve_car: 'Melhore o carro da proposta.',
      };
      const res = await fetch(`/api/negotiations/${negotiationId}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify(
          isAccept
            ? { decision: 'close_deal' }
            : { decision: 'request_new_proposal', reason: reasonMap[action] }
        ),
      });
      if (res.ok) {
        setFeedback(
          isAccept
            ? 'Proposta aceita! Negociação avançada para fechamento.'
            : `Solicitação enviada ao comprador: ${reasonMap[action]}`
        );
        await loadMyListings();
      }
    } finally {
      setBusyId(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <AuthGate
        title="Faça login para ver Meus Anúncios"
        description="Entre com Google ou Facebook para conferir, editar dados, trocar fotos, pausar ou excluir seus anúncios."
      >
        <></>
      </AuthGate>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1024px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-logo-purple"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao feed
        </Link>

        <Link
          href="/anunciar"
          className="inline-flex items-center gap-1.5 rounded-xl bg-logo-green px-4 py-2 text-xs font-extrabold text-logo-purple-950 shadow-xs transition hover:bg-logo-green-hover"
        >
          <PlusCircle className="h-4 w-4" />
          Novo Anúncio
        </Link>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-logo-purple text-white">
            <Car className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Meus Anúncios</h1>
            <p className="text-xs text-slate-500">
              Confira seus anúncios publicados ou em aprovação, troque fotos, edite qualquer dado,
              pause ou exclua quando precisar.
            </p>
          </div>
        </div>
        {feedback && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800">
            {feedback}
          </div>
        )}
      </section>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Carregando seus anúncios...
        </div>
      ) : listings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <Car className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-extrabold text-slate-800">
            Você ainda não cadastrou nenhum anúncio
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Clique em <strong>Novo Anúncio</strong> para publicar seu veículo ou imóvel.
          </p>
          <Link
            href="/anunciar"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-logo-purple px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-logo-purple-light"
          >
            <PlusCircle className="h-4 w-4" />
            Cadastrar agora
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {listings.map((v) => {
            const photos =
              v.images && v.images.length > 0 ? v.images : v.imageUrl ? [v.imageUrl] : [];
            const modStatus = v.moderationStatus ?? 'approved';
            const isEditing = editingId === v.id;
            const isPaused = modStatus === 'paused';

            return (
              <article
                key={v.id}
                className="overflow-hidden rounded-[24px] border border-slate-200/90 bg-white p-4 shadow-sm"
              >
                {/* CARD 1024px DIVIDIDO EM 2 COLUNAS: Esquerda (foto + bandeirinhas + dados + preços) | Direita (em branco) */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-[270px_1fr] md:items-stretch">
                  {/* LADO ESQUERDO */}
                  <div className="flex min-w-0 flex-col gap-2">
                    <div className="border-b border-slate-200 pb-1">
                      <span className="text-[11px] font-extrabold uppercase text-logo-purple">
                        Veículo anunciado
                      </span>
                    </div>
                    <ListingPhotoCarousel photos={photos} alt={`${v.brand} ${v.model}`} />

                    {/* Bandeirinhas (ícones na horizontal, entre a imagem e Marca/Modelo) */}
                    {v.highlights && v.highlights.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {v.highlights.map((h) => {
                          const icon =
                            h === 'Garantia de fábrica' ? (
                              <ShieldCheck className="h-3.5 w-3.5" />
                            ) : h === 'Único dono' ? (
                              <UserCheck className="h-3.5 w-3.5" />
                            ) : h === 'Revisado na concessionária' ? (
                              <Wrench className="h-3.5 w-3.5" />
                            ) : h === 'Nunca bateu' ? (
                              <BadgeCheck className="h-3.5 w-3.5" />
                            ) : h === 'Vistoria cautelar' ? (
                              <ClipboardCheck className="h-3.5 w-3.5" />
                            ) : (
                              <Gauge className="h-3.5 w-3.5" />
                            );
                          return (
                            <span
                              key={h}
                              title={h}
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-logo-green text-logo-purple-950 shadow-2xs"
                            >
                              {icon}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Marca e Modelo + Status (sem duplicidade abaixo) */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-extrabold leading-tight text-slate-900">
                          {v.brand} {v.model}
                        </h2>
                        <p className="truncate text-[11px] font-medium text-slate-500">
                          {v.version}
                          {v.category ? ` • ${v.category}` : ''}
                        </p>
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          modStatus === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : modStatus === 'paused'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-purple-100 text-logo-purple'
                        }`}
                      >
                        {modStatus === 'approved' ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            Publicado
                          </>
                        ) : modStatus === 'paused' ? (
                          <>
                            <PauseCircle className="h-3 w-3" />
                            Pausado
                          </>
                        ) : (
                          <>
                            <Clock className="h-3 w-3" />
                            Aprovação
                          </>
                        )}
                      </span>
                    </div>

                    {/* Coluna dupla compacta com apenas as respostas abaixo da foto */}
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 rounded-xl border border-slate-100 bg-slate-50/80 px-2.5 py-2 text-[11px] font-bold text-slate-800">
                      <span className="truncate">
                        {v.manufactureYear}/{v.modelYear}
                      </span>
                      <span className="truncate">{v.transmission}</span>
                      <span className="truncate">{v.mileage.toLocaleString('pt-BR')} km</span>
                      <span className="truncate">
                        FIPE{' '}
                        {v.fipePrice.toLocaleString('pt-BR', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                      <span className="truncate">{v.fuel}</span>
                      <span className="truncate">{v.traction || `${v.city}/${v.state}`}</span>
                    </div>

                    {/* Preço Mínimo e Preço Pedido abaixo da coluna dupla */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-100/90 px-2.5 py-1.5">
                        <span className="text-[11px] font-extrabold text-amber-900">
                          Preço Mínimo:
                        </span>
                        <strong className="text-xs font-black text-amber-950">
                          {v.minConfidentialPrice ? formatBRL(v.minConfidentialPrice) : '—'}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2 rounded-lg bg-logo-purple/15 px-2.5 py-1.5">
                        <span className="text-[11px] font-extrabold text-logo-purple">
                          Preço Pedido:
                        </span>
                        <strong className="text-xs font-black text-logo-purple">
                          {formatBRL(v.askingPrice ?? v.fipePrice)}
                        </strong>
                      </div>
                    </div>

                    {/* Botões de ação */}
                    <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingId(null) : startEditing(v))}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-logo-purple px-2.5 py-1.5 text-[11px] font-extrabold text-white shadow-xs transition hover:bg-logo-purple-light"
                      >
                        {isEditing ? (
                          <>
                            <X className="h-3.5 w-3.5" />
                            Fechar
                          </>
                        ) : (
                          <>
                            <Pencil className="h-3.5 w-3.5" />
                            Editar
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={busyId === v.id}
                        onClick={() => void handleTogglePause(v)}
                        className={`inline-flex items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition disabled:opacity-50 ${
                          isPaused
                            ? 'bg-logo-green text-logo-purple-950 hover:bg-logo-green-hover'
                            : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                        }`}
                      >
                        {isPaused ? (
                          <>
                            <PlayCircle className="h-3.5 w-3.5" />
                            Reativar
                          </>
                        ) : (
                          <>
                            <PauseCircle className="h-3.5 w-3.5" />
                            Pausar
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={busyId === v.id}
                        onClick={() => void handleDelete(v)}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-red-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-red-700 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Excluir
                      </button>
                    </div>
                  </div>

                  {/* LADO DIREITO: dividido em 2 colunas (Esquerda: lista de propostas + detalhes | Direita: reservado) */}
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:h-[420px]">
                    {/* Coluna da esquerda do lado direito: 50% cima (lista com scroll) + 50% baixo (detalhes ao clicar) */}
                    <div className="flex h-full min-h-[320px] flex-col gap-2">
                      {/* Caixa superior (50% da altura, 100% largura, barra de rolagem vertical) */}
                      <div className="flex h-1/2 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5">
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="text-[11px] font-extrabold uppercase text-logo-purple">
                            Propostas Recebidas
                          </span>
                          <span className="text-[10px] font-bold text-slate-400">
                            {negotiations.filter((n) => n.vehicleId === v.id).length}
                          </span>
                        </div>
                        <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
                          {(() => {
                            const vehNegs = negotiations
                              .filter((n) => n.vehicleId === v.id)
                              .sort(
                                (a, b) => (b.agreedTotalValue ?? 0) - (a.agreedTotalValue ?? 0)
                              );
                            if (vehNegs.length === 0) {
                              return (
                                <p className="py-6 text-center text-[11px] text-slate-400">
                                  Nenhuma proposta recebida ainda.
                                </p>
                              );
                            }
                            return vehNegs.map((n) => {
                              const badge = getNegotiationStageBadge(n.status);
                              const isSelected = selectedNegByVehicle[v.id] === n.id;
                              return (
                                <button
                                  key={n.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedNegByVehicle((prev) => ({
                                      ...prev,
                                      [v.id]: n.id,
                                    }))
                                  }
                                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                                    isSelected
                                      ? 'border-logo-purple bg-uva-50 ring-1 ring-logo-purple/30'
                                      : 'border-slate-200 bg-white hover:border-logo-purple/40'
                                  }`}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[11px] font-extrabold text-logo-purple">
                                        {n.code}
                                      </span>
                                      <span
                                        className={`truncate rounded border px-1.5 py-0.5 text-[9px] font-extrabold ${badge.cls}`}
                                      >
                                        {badge.label}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-xs font-black text-slate-900">
                                      {n.agreedTotalValue ? formatBRL(n.agreedTotalValue) : 'A avaliar'}
                                    </p>
                                  </div>
                                </button>
                              );
                            });
                          })()}
                        </div>
                      </div>

                      {/* Caixa inferior (50% da altura, 100% largura): exibe detalhes do NGC clicado */}
                      <div className="flex h-1/2 flex-col justify-between overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3">
                        {(() => {
                          const vehNegs = negotiations.filter((n) => n.vehicleId === v.id);
                          const selected = vehNegs.find(
                            (n) => n.id === selectedNegByVehicle[v.id]
                          );
                          if (!selected) {
                            return (
                              <div className="flex h-full items-center justify-center text-center text-[11px] text-slate-400">
                                Clique em um card acima para abrir os detalhes da negociação aqui.
                              </div>
                            );
                          }
                          const badge = getNegotiationStageBadge(selected.status);
                          return (
                            <div className="space-y-2 text-xs">
                              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                                <span className="font-extrabold text-logo-purple">
                                  {selected.code}
                                </span>
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[9.5px] font-extrabold ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                              </div>
                              <div className="space-y-1 text-[11px]">
                                <p className="flex justify-between">
                                  <span className="text-slate-500">Interessado:</span>
                                  <strong className="text-slate-800">{selected.buyerAlias}</strong>
                                </p>
                                <p className="flex justify-between">
                                  <span className="text-slate-500">Modalidade:</span>
                                  <strong className="text-slate-800">
                                    {selected.modality === 'trade_in_plus_cash'
                                      ? 'Permuta + Dinheiro'
                                      : 'Somente Dinheiro'}
                                  </strong>
                                </p>
                                <p className="flex justify-between">
                                  <span className="text-slate-500">Valor da proposta:</span>
                                  <strong className="text-logo-purple">
                                    {selected.agreedTotalValue
                                      ? formatBRL(selected.agreedTotalValue)
                                      : '—'}
                                  </strong>
                                </p>
                              </div>
                              <Link
                                href={`/negociacoes/${selected.id}`}
                                className="block w-full rounded-xl bg-logo-purple py-1.5 text-center text-[11px] font-extrabold text-white transition hover:bg-logo-purple-light"
                              >
                                Abrir Negociação Completa
                              </Link>
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Coluna da direita: Veículo da permuta (espelho do anúncio + somatória + 5 botões) */}
                    <div className="flex h-full flex-col justify-between overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
                      {(() => {
                        const vehNegs = negotiations.filter((n) => n.vehicleId === v.id);
                        const selected =
                          vehNegs.find((n) => n.id === selectedNegByVehicle[v.id]) ?? vehNegs[0];
                        const tv = selected?.tradeInVehicle;
                        const tvPhotos = selected?.tradeInImages ?? [];
                        const tradeInPrice =
                          selected?.agreedTradeInValue ?? tv?.declaredValue ?? 0;
                        const cashDiff =
                          selected?.agreedCashComplement ??
                          (selected?.modality === 'cash_only'
                            ? selected?.agreedTotalValue ?? 0
                            : 0);
                        const totalSum = tradeInPrice + cashDiff;

                        return (
                          <div className="flex h-full flex-col gap-2">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                              <span className="text-[11px] font-extrabold uppercase text-logo-purple">
                                Veículo da permuta
                              </span>
                              {selected && (
                                <span className="text-[10px] font-extrabold text-slate-500">
                                  {selected.code}
                                </span>
                              )}
                            </div>

                            {!selected ? (
                              <div className="flex flex-1 items-center justify-center text-center text-[11px] text-slate-400">
                                Nenhuma proposta selecionada para exibir permuta.
                              </div>
                            ) : (
                              <>
                                <ListingPhotoCarousel
                                  photos={tvPhotos}
                                  alt={tv ? `${tv.brand} ${tv.model}` : 'Proposta em dinheiro'}
                                />

                                {/* Bandeirinhas (ícones na horizontal) */}
                                {v.highlights && v.highlights.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1">
                                    {v.highlights.slice(0, 5).map((h) => (
                                      <span
                                        key={h}
                                        title={h}
                                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-logo-green text-logo-purple-950"
                                      >
                                        <ShieldCheck className="h-3 w-3" />
                                      </span>
                                    ))}
                                  </div>
                                )}

                                <div className="min-w-0">
                                  <h3 className="truncate text-xs font-extrabold text-slate-900">
                                    {tv
                                      ? `${tv.brand} ${tv.model}`
                                      : 'Proposta Somente Dinheiro'}
                                  </h3>
                                  {tv && (
                                    <p className="truncate text-[10px] font-medium text-slate-500">
                                      {tv.version}
                                    </p>
                                  )}
                                </div>

                                {tv && (
                                  <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-[10.5px] font-bold text-slate-800">
                                    <span className="truncate">
                                      {tv.manufactureYear}/{tv.modelYear}
                                    </span>
                                    <span className="truncate">{tv.transmission}</span>
                                    <span className="truncate">
                                      {tv.mileage.toLocaleString('pt-BR')} km
                                    </span>
                                    <span className="truncate">{tv.fuel}</span>
                                    <span className="col-span-2 truncate text-slate-500">
                                      {tv.city}/{tv.state}
                                    </span>
                                  </div>
                                )}

                                <div className="space-y-1 text-[11px]">
                                  <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-100/90 px-2 py-1">
                                    <span className="font-extrabold text-amber-900">
                                      Preço pedido (permuta):
                                    </span>
                                    <strong className="font-black text-amber-950">
                                      {formatBRL(tradeInPrice)}
                                    </strong>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 rounded-lg bg-logo-purple/15 px-2 py-1">
                                    <span className="font-extrabold text-logo-purple">
                                      Valor em dinheiro (diferença):
                                    </span>
                                    <strong className="font-black text-logo-purple">
                                      {formatBRL(cashDiff)}
                                    </strong>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-100 px-2 py-1">
                                    <span className="font-extrabold text-emerald-900">
                                      Somatória Total:
                                    </span>
                                    <strong className="text-xs font-black text-emerald-950">
                                      {formatBRL(totalSum)}
                                    </strong>
                                  </div>
                                </div>

                                <div className="mt-auto grid grid-cols-1 gap-1 pt-1">
                                  <button
                                    type="button"
                                    disabled={busyId === selected.id}
                                    onClick={() =>
                                      void handleSellerProposalAction(selected.id, 'accept')
                                    }
                                    className="w-full rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                                  >
                                    Aceito proposta
                                  </button>
                                  <div className="grid grid-cols-2 gap-1">
                                    <button
                                      type="button"
                                      disabled={busyId === selected.id}
                                      onClick={() =>
                                        void handleSellerProposalAction(selected.id, 'reject_car')
                                      }
                                      className="rounded-lg bg-rose-100 px-1.5 py-1 text-[9.5px] font-bold text-rose-900 hover:bg-rose-200 disabled:opacity-50"
                                    >
                                      Não aceito o carro da permuta
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === selected.id}
                                      onClick={() =>
                                        void handleSellerProposalAction(selected.id, 'reject_cash')
                                      }
                                      className="rounded-lg bg-rose-100 px-1.5 py-1 text-[9.5px] font-bold text-rose-900 hover:bg-rose-200 disabled:opacity-50"
                                    >
                                      Não aceito o valor em dinheiro
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === selected.id}
                                      onClick={() =>
                                        void handleSellerProposalAction(selected.id, 'improve_cash')
                                      }
                                      className="rounded-lg bg-amber-100 px-1.5 py-1 text-[9.5px] font-bold text-amber-900 hover:bg-amber-200 disabled:opacity-50"
                                    >
                                      Melhore a proposta em dinheiro
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === selected.id}
                                      onClick={() =>
                                        void handleSellerProposalAction(selected.id, 'improve_car')
                                      }
                                      className="rounded-lg bg-amber-100 px-1.5 py-1 text-[9.5px] font-bold text-amber-900 hover:bg-amber-200 disabled:opacity-50"
                                    >
                                      Melhore o carro da proposta
                                    </button>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {/* FORMULÁRIO COMPLETO DE EDIÇÃO DE DADOS E TROCA DE FOTOS */}
                {isEditing && (
                  <form
                    onSubmit={(e) => void handleSaveEdit(e, v)}
                    className="mt-5 space-y-4 border-t border-slate-200 pt-5"
                  >
                    <h3 className="text-sm font-extrabold uppercase tracking-wide text-logo-purple">
                      Editar informações e trocar fotos do anúncio
                    </h3>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Marca</label>
                        <input
                          required
                          value={editBrand}
                          onChange={(e) => setEditBrand(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Modelo</label>
                        <input
                          required
                          value={editModel}
                          onChange={(e) => setEditModel(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Versão</label>
                        <input
                          value={editVersion}
                          onChange={(e) => setEditVersion(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Ano Fabricação
                        </label>
                        <input
                          type="number"
                          value={editManufactureYear}
                          onChange={(e) => setEditManufactureYear(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Ano Modelo
                        </label>
                        <input
                          type="number"
                          value={editModelYear}
                          onChange={(e) => setEditModelYear(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          KM / Horas
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={editMileage}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '');
                            setEditMileage(digits ? Number(digits).toLocaleString('pt-BR') : '');
                          }}
                          placeholder="Ex: 35.000"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Motor</label>
                        <input
                          value={editEngine}
                          onChange={(e) => setEditEngine(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Combustível
                        </label>
                        <input
                          value={editFuel}
                          onChange={(e) => setEditFuel(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Câmbio</label>
                        <input
                          value={editTransmission}
                          onChange={(e) => setEditTransmission(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Tração</label>
                        <input
                          value={editTraction}
                          onChange={(e) => setEditTraction(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Cidade</label>
                        <input
                          value={editCity}
                          onChange={(e) => setEditCity(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">UF</label>
                        <input
                          maxLength={2}
                          value={editState}
                          onChange={(e) => setEditState(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold uppercase focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Preço FIPE (R$)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={editFipePrice}
                          onChange={(e) => setEditFipePrice(formatReaisInput(e.target.value))}
                          placeholder="R$ 0,00"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Valor Pedido (R$)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={editAskingPrice}
                          onChange={(e) => setEditAskingPrice(formatReaisInput(e.target.value))}
                          placeholder="R$ 0,00"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Valor Mínimo Aceito (R$)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={editMinPrice}
                          onChange={(e) => setEditMinPrice(formatReaisInput(e.target.value))}
                          placeholder="R$ 0,00"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Veículo desejado na troca (Aceito)
                      </label>
                      <input
                        value={editDesiredTradeIn}
                        onChange={(e) => setEditDesiredTradeIn(e.target.value)}
                        placeholder="Ex.: Honda Accord 2.0 16v de 2022 a 2024"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-logo-purple focus:bg-white focus:outline-none"
                      />
                    </div>

                    {/* Selos do Veículo */}
                    <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                      <span className="block text-xs font-extrabold text-emerald-900">
                        Selos do Veículo ({editHighlights.length}/6)
                      </span>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                        {VEHICLE_HIGHLIGHT_BADGES.map((badge) => {
                          const checked = editHighlights.includes(badge);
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
                              onClick={() => toggleEditHighlight(badge)}
                              className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center text-[11px] font-extrabold transition ${
                                checked
                                  ? 'border-emerald-700 bg-emerald-600 text-white shadow-xs'
                                  : 'border-emerald-200 bg-white text-emerald-900 hover:bg-emerald-50'
                              }`}
                            >
                              {icon}
                              <span className="leading-tight">{badge}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Descrição / Acessórios
                      </label>
                      <textarea
                        rows={3}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-logo-purple focus:bg-white focus:outline-none"
                      />
                    </div>

                    {/* Troca / Adição / Remoção de Fotos */}
                    <TradeInPhotoUploader
                      photos={editPhotos}
                      onChange={setEditPhotos}
                      maxPhotos={v.listingType === 'property' ? 18 : 12}
                      title="Fotos do Anúncio (remova, substitua ou adicione novas fotos)"
                      hint="A primeira foto da lista será usada como capa do anúncio."
                    />

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-logo-green px-5 py-2 text-xs font-extrabold text-logo-purple-950 shadow-xs transition hover:bg-logo-green-hover disabled:opacity-50"
                      >
                        <Save className="h-4 w-4" />
                        {savingEdit ? 'Salvando...' : 'Salvar alterações'}
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
