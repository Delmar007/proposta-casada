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
    <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-2xl bg-slate-900 md:h-[220px] md:w-[300px] md:aspect-auto">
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
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white backdrop-blur-xs transition hover:bg-logo-purple"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIdx((p) => (p + 1) % total)}
            aria-label="Próxima foto"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white backdrop-blur-xs transition hover:bg-logo-purple"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <span className="absolute right-2.5 bottom-2.5 rounded-lg bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white">
            {(idx % total) + 1}/{total}
          </span>
        </>
      )}
    </div>
  );
}

export default function MeusAnunciosPage() {
  const { userId, isAuthenticated } = useActiveUser();
  const [listings, setListings] = useState<StoredVehicleItem[]>([]);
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
                {/* CARD HORIZONTAL NO DESKTOP / VERTICAL NO MOBILE */}
                <div className="flex flex-col gap-4 md:flex-row md:items-stretch">
                  <ListingPhotoCarousel photos={photos} alt={`${v.brand} ${v.model}`} />

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="truncate text-lg font-extrabold text-slate-900">
                            {v.brand} {v.model}
                          </h2>
                          <p className="truncate text-xs font-medium text-slate-500">
                            {v.version}
                            {v.category ? ` • ${v.category}` : ''}
                            {v.subcategory ? ` / ${v.subcategory}` : ''}
                          </p>
                        </div>

                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                            modStatus === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : modStatus === 'paused'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-purple-100 text-logo-purple'
                          }`}
                        >
                          {modStatus === 'approved' ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Publicado
                            </>
                          ) : modStatus === 'paused' ? (
                            <>
                              <PauseCircle className="h-3.5 w-3.5" />
                              Pausado
                            </>
                          ) : (
                            <>
                              <Clock className="h-3.5 w-3.5" />
                              Aguardando aprovação
                            </>
                          )}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                        <div className="rounded-xl bg-slate-50 px-2.5 py-1.5">
                          <span className="block text-[10px] font-bold uppercase text-slate-400">
                            Ano
                          </span>
                          <strong className="text-slate-800">
                            {v.manufactureYear}/{v.modelYear}
                          </strong>
                        </div>
                        <div className="rounded-xl bg-slate-50 px-2.5 py-1.5">
                          <span className="block text-[10px] font-bold uppercase text-slate-400">
                            KM / Horas
                          </span>
                          <strong className="text-slate-800">
                            {v.mileage.toLocaleString('pt-BR')} km
                          </strong>
                        </div>
                        <div className="rounded-xl bg-slate-50 px-2.5 py-1.5">
                          <span className="block text-[10px] font-bold uppercase text-slate-400">
                            Combustível / Câmbio
                          </span>
                          <strong className="truncate text-slate-800">
                            {v.fuel} • {v.transmission}
                          </strong>
                        </div>
                        <div className="rounded-xl bg-slate-50 px-2.5 py-1.5">
                          <span className="block text-[10px] font-bold uppercase text-slate-400">
                            FIPE / Pedido
                          </span>
                          <strong className="text-logo-purple">
                            {formatBRL(v.askingPrice ?? v.fipePrice)}
                          </strong>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-bold text-logo-purple">
                          <MapPin className="h-3.5 w-3.5" />
                          {v.city}/{v.state}
                        </span>
                        {v.engine && <span>Motor: {v.engine}</span>}
                        {v.traction && <span>Tração: {v.traction}</span>}
                        <span>FIPE: {formatBRL(v.fipePrice)}</span>
                        {v.minConfidentialPrice ? (
                          <span>Mín. aceito: {formatBRL(v.minConfidentialPrice)}</span>
                        ) : null}
                      </div>

                      {v.highlights && v.highlights.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {v.highlights.map((h) => (
                            <span
                              key={h}
                              className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white"
                            >
                              {h}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Botões de ação: Editar dados e fotos, Pausar/Reativar, Excluir */}
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingId(null) : startEditing(v))}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-logo-purple px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-logo-purple-light"
                      >
                        {isEditing ? (
                          <>
                            <X className="h-3.5 w-3.5" />
                            Fechar edição
                          </>
                        ) : (
                          <>
                            <Pencil className="h-3.5 w-3.5" />
                            Editar dados e fotos
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={busyId === v.id}
                        onClick={() => void handleTogglePause(v)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition disabled:opacity-50 ${
                          isPaused
                            ? 'bg-logo-green text-logo-purple-950 hover:bg-logo-green-hover'
                            : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                        }`}
                      >
                        {isPaused ? (
                          <>
                            <PlayCircle className="h-3.5 w-3.5" />
                            Reativar anúncio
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
                        className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-red-700 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Excluir
                      </button>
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
