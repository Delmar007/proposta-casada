'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  Send,
  CheckCircle2,
  MapPin,
  Calendar,
  AlertTriangle,
  Clock,
  Repeat,
  Lock,
  FileText,
  Printer,
  XCircle,
  RefreshCw,
} from 'lucide-react';
import { useActiveUser } from '@/components/ActiveUserProvider';
import { AuthGate } from '@/components/AuthGate';
import {
  BUYER_PRESET_PHRASES,
  NegotiationMessage,
  PublicVehicle,
  SafeMeetingAppointment,
  SafeMeetingLocation,
  SELLER_PRESET_PHRASES,
  TradeInImage,
  TradeInOffer,
  TradeInVehicle,
} from '@/lib/domain/types';

function formatCleanStatus(raw?: string): string {
  const map: Record<string, string> = {
    open: 'Em andamento',
    counteroffer: 'Contraproposta',
    accepted_pending_confirmation: 'Aguardando confirmação',
    ACORDO_CONFIRMADO: 'Acordo confirmado',
    completed: 'Concluída',
    cancelled: 'Cancelada',
    rejected: 'Recusada',
    aguardando_moderacao: 'Em moderação',
    aprovada: 'Aprovada',
    rejeitada: 'Recusada',
    encaminhada: 'Encaminhada',
  };
  return (raw && map[raw]) || raw || 'Em andamento';
}

interface NegotiationDetailPayload {
  negotiation: {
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
    buyerConfirmed: boolean;
    sellerConfirmed: boolean;
    viewerRole: 'buyer' | 'seller' | 'admin';
  };
  vehicle: PublicVehicle;
  tradeInVehicle: TradeInVehicle | null;
  offer: TradeInOffer | null;
  images: TradeInImage[];
  messages: NegotiationMessage[];
  appointments: SafeMeetingAppointment[];
}

export default function NegotiationDetailPage() {
  const params = useParams<{ id: string }>();
  const { userId, refreshNotifications, isAuthenticated } = useActiveUser();

  const [data, setData] = useState<NegotiationDetailPayload | null>(null);
  const [locations, setLocations] = useState<SafeMeetingLocation[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  // Chat bottom composer (Contraproposta em Reais para fechamento)
  const [counterClosingValue, setCounterClosingValue] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);

  // Etapa 5: Comprador refaz proposta (melhorar dinheiro ou trocar veículo)
  const [reviseMode, setReviseMode] = useState<'cash' | 'vehicle'>('cash');
  const [revisedCash, setRevisedCash] = useState('');
  const [revisedBrand, setRevisedBrand] = useState('');
  const [revisedModel, setRevisedModel] = useState('');
  const [revisedVersion, setRevisedVersion] = useState('');
  const [revisedYear, setRevisedYear] = useState('');
  const [revisedMileage, setRevisedMileage] = useState('');
  const [revisedDeclaredValue, setRevisedDeclaredValue] = useState('');

  const parseReaisValue = (raw: string): number => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return 0;
    return Number(digits) / 100;
  };

  const handleCounterValueChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) {
      setCounterClosingValue('');
      return;
    }
    const numeric = Number(digits) / 100;
    setCounterClosingValue(
      numeric.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
    );
  };

  // Seller separate evaluation
  const [evalTradeInValue, setEvalTradeInValue] = useState('');
  const [evalCondition, setEvalCondition] = useState('');
  const [evalPhotos, setEvalPhotos] = useState('');
  const [evalCash, setEvalCash] = useState('');
  const [evalTotal, setEvalTotal] = useState('');

  // Safe meeting scheduler
  const [selectedLocationId, setSelectedLocationId] = useState('loc-1');
  const [meetingDate, setMeetingDate] = useState('2026-11-25T14:00');
  const [meetingType, setMeetingType] = useState<
    'vistoria_veiculo' | 'conferencia_documental' | 'vistoria_e_conferencia'
  >('vistoria_e_conferencia');
  const [vehicleInspection, setVehicleInspection] = useState(true);
  const [documentCheck, setDocumentCheck] = useState(true);
  const [authorizeContact, setAuthorizeContact] = useState(false);

  const loadData = useCallback(async () => {
    setError('');
    try {
      const isAdminView =
        typeof window !== 'undefined' &&
        window.location.search.includes('admin=1') &&
        window.sessionStorage.getItem('mp_admin_unlocked') === 'true';
      const effectiveUserId = isAdminView ? 'admin-1' : userId;

      const [negRes, locRes] = await Promise.all([
        fetch(`/api/negotiations/${params.id}`, {
          headers: { 'x-user-id': effectiveUserId },
        }),
        fetch(`/api/negotiations/${params.id}/meetings`),
      ]);
      const negJson = await negRes.json();
      if (!negRes.ok) {
        setError(negJson.error ?? 'Acesso negado.');
        setData(null);
      } else {
        setData(negJson);
        if (negJson.offer?.sellerEvaluation) {
          const ev = negJson.offer.sellerEvaluation;
          setEvalTradeInValue(ev.tradeInValueAssessment ?? '');
          setEvalCondition(ev.conditionAssessment ?? '');
          setEvalPhotos(ev.photosAssessment ?? '');
          setEvalCash(ev.cashAssessment ?? '');
          setEvalTotal(ev.totalAssessment ?? '');
        }
      }
      if (locRes.ok) {
        const locJson = await locRes.json();
        setLocations(locJson.locations ?? []);
      }
    } catch {
      setError('Erro ao carregar negociação.');
    } finally {
      setLoading(false);
    }
  }, [params.id, userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const formatBRL = (v?: number) =>
    v !== undefined
      ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
      : '-';

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const closingAmount = parseReaisValue(counterClosingValue);
    if (closingAmount <= 0) return;
    setSending(true);
    setFeedback('');

    try {
      const formattedAmount = formatBRL(closingAmount);
      const res = await fetch(`/api/negotiations/${params.id}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({
          messageText: `Contraproposta para fechamento no valor de ${formattedAmount}.`,
          messageType: 'counteroffer',
          proposedCashComplement: closingAmount,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? 'Erro ao enviar contraproposta.');
      } else {
        setCounterClosingValue('');
        setFeedback(`Contraproposta de ${formattedAmount} enviada com status AGUARDANDO MODERAÇÃO.`);
        await loadData();
        await refreshNotifications();
      }
    } finally {
      setSending(false);
    }
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/negotiations/${params.id}/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
      body: JSON.stringify({
        tradeInValueAssessment: evalTradeInValue,
        conditionAssessment: evalCondition,
        photosAssessment: evalPhotos,
        cashAssessment: evalCash,
        totalAssessment: evalTotal,
      }),
    });
    if (res.ok) {
      setFeedback('Avaliação da permuta registrada com sucesso.');
      await loadData();
    }
  };

  const handleSendPresetPhrase = async (phrase: string) => {
    setSending(true);
    setFeedback('');
    try {
      const res = await fetch(`/api/negotiations/${params.id}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({
          messageText: phrase,
          messageType: 'message',
        }),
      });
      if (res.ok) {
        setFeedback('Mensagem protegida enviada.');
        await loadData();
      }
    } finally {
      setSending(false);
    }
  };

  const handleCloseDeal = async () => {
    const ok = window.confirm(
      'Deseja FECHAR NEGÓCIO nestas condições e gerar automaticamente o Contrato de Compra e Venda / Permuta?'
    );
    if (!ok) return;
    setDecisionBusy(true);
    setFeedback('');
    try {
      const res = await fetch(`/api/negotiations/${params.id}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({ decision: 'close_deal' }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? 'Erro ao fechar negócio.');
      } else {
        setFeedback('Negócio fechado! O Contrato de Compra e Venda foi gerado abaixo.');
        await loadData();
        await refreshNotifications();
      }
    } finally {
      setDecisionBusy(false);
    }
  };

  const handleRequestNewProposal = async () => {
    setDecisionBusy(true);
    setFeedback('');
    try {
      const res = await fetch(`/api/negotiations/${params.id}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({
          decision: 'request_new_proposal',
          reason: rejectReason.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? 'Erro ao solicitar nova proposta.');
      } else {
        setShowRejectBox(false);
        setRejectReason('');
        setFeedback(
          'Aviso enviado ao comprador! Ele já recebeu a opção para refazer a proposta (trocando de veículo ou melhorando o valor em dinheiro).'
        );
        await loadData();
        await refreshNotifications();
      }
    } finally {
      setDecisionBusy(false);
    }
  };

  const handleReviseProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    setDecisionBusy(true);
    setFeedback('');
    try {
      const cashNum = parseReaisValue(revisedCash);
      const declaredNum = parseReaisValue(revisedDeclaredValue);
      const body: Record<string, unknown> = {
        decision: 'revise_proposal',
        newCashComplement: cashNum,
      };
      if (reviseMode === 'vehicle') {
        body.newTradeIn = {
          brand: revisedBrand,
          model: revisedModel,
          version: revisedVersion,
          manufactureYear: Number(revisedYear) || new Date().getFullYear(),
          mileage: Number(revisedMileage.replace(/\D/g, '')) || 0,
          declaredValue: declaredNum,
        };
      }
      const res = await fetch(`/api/negotiations/${params.id}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? 'Erro ao enviar nova proposta.');
      } else {
        setFeedback('Nova proposta enviada ao anunciante! Aguarde a decisão dele.');
        await loadData();
        await refreshNotifications();
      }
    } finally {
      setDecisionBusy(false);
    }
  };

  const handleConfirmAgreement = async () => {
    const res = await fetch(`/api/negotiations/${params.id}/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
      body: JSON.stringify({
        authorizeContactDisclosure: authorizeContact,
      }),
    });
    if (res.ok) {
      setFeedback('Confirmação registrada!');
      await loadData();
      await refreshNotifications();
    }
  };

  const handleScheduleMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/negotiations/${params.id}/meetings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
      body: JSON.stringify({
        locationId: selectedLocationId,
        scheduledAt: meetingDate,
        meetingType,
        vehicleInspection,
        documentCheck,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setFeedback('Encontro seguro agendado com sucesso!');
      await loadData();
    } else {
      setFeedback(json.error ?? 'Erro ao agendar encontro.');
    }
  };

  if (!isAuthenticated) {
    return (
      <AuthGate
        title="Faça login para acessar esta Negociação"
        description="Visitantes podem navegar livremente pelo site. Para enviar mensagens, avaliar trocas ou agendar encontros, entre com Google ou Facebook."
      >
        <></>
      </AuthGate>
    );
  }

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Carregando sala protegida...</div>;
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-8 text-center">
        <Lock className="mx-auto h-8 w-8 text-red-500" />
        <p className="mt-2 text-sm font-bold text-red-700">{error || 'Negociação indisponível.'}</p>
      </div>
    );
  }

  const { negotiation, vehicle, tradeInVehicle, offer, images, messages, appointments } = data;
  const isConfirmed = negotiation.status === 'ACORDO_CONFIRMADO';
  const isAwaitingRevision = negotiation.status === 'counteroffer';
  const canSellerDecide =
    (negotiation.viewerRole === 'seller' || negotiation.viewerRole === 'admin') && !isConfirmed;
  const canBuyerRevise =
    (negotiation.viewerRole === 'buyer' || negotiation.viewerRole === 'admin') &&
    isAwaitingRevision &&
    !isConfirmed;

  return (
    <div className="space-y-6">
      {/* Aviso de Anonimato Absoluto */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-logo-purple/25 bg-uva-50 px-4 py-3 text-xs text-logo-purple">
        <span className="flex items-center gap-2 font-bold">
          <ShieldCheck className="h-4 w-4 shrink-0 text-logo-purple" />
          Ambiente 100% Anônimo: nenhuma das partes pode ver nome real, telefone, CPF ou WhatsApp
          até decidirem fechar negócio.
        </span>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-logo-purple shadow-2xs">
          {negotiation.buyerAlias} ↔ {negotiation.sellerAlias}
        </span>
      </div>

      {/* Linha de Etapas da Negociação (1º a 5º) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {[
            {
              num: '1º',
              label: 'Anúncio do Veículo',
              active: false,
              colorCls: 'border-sky-300 bg-sky-100 text-sky-900',
              activeCls: 'border-sky-600 bg-sky-600 text-white shadow-xs ring-2 ring-sky-300',
            },
            {
              num: '2º',
              label: 'Proposta Permuta + R$',
              active: !isConfirmed && !isAwaitingRevision,
              colorCls: 'border-purple-300 bg-purple-100 text-purple-900',
              activeCls: 'border-purple-700 bg-purple-700 text-white shadow-xs ring-2 ring-purple-300',
            },
            {
              num: '3º',
              label: 'Fechar Negócio + Contrato',
              active: isConfirmed,
              colorCls: 'border-emerald-300 bg-emerald-100 text-emerald-900',
              activeCls: 'border-emerald-600 bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-300',
            },
            {
              num: '4º',
              label: 'Solicitar Nova Proposta',
              active: isAwaitingRevision,
              colorCls: 'border-rose-300 bg-rose-100 text-rose-900',
              activeCls: 'border-rose-600 bg-rose-600 text-white shadow-xs ring-2 ring-rose-300',
            },
            {
              num: '5º',
              label: 'Refazer (Veículo ou R$)',
              active: canBuyerRevise,
              colorCls: 'border-amber-300 bg-amber-100 text-amber-900',
              activeCls: 'border-amber-500 bg-amber-500 text-white shadow-xs ring-2 ring-amber-300',
            },
          ].map((step) => (
            <div
              key={step.num}
              className={`rounded-xl border px-2.5 py-2 text-center transition ${
                step.active ? step.activeCls : step.colorCls
              }`}
            >
              <span className="block text-[10px] font-black uppercase">{step.num} Etapa</span>
              <span className="mt-0.5 block text-[11px] font-bold leading-tight">
                {step.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ETAPA 3 / 4 — DECISÃO DO ANUNCIANTE (Fechar Negócio ou Não Aceitar e Pedir Nova Proposta) */}
      {canSellerDecide && (
        <div className="rounded-2xl border-2 border-logo-green bg-white p-5 shadow-xs">
          <h2 className="text-sm font-extrabold text-slate-900">
            Decisão do Anunciante sobre esta Proposta
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Se concordar com o veículo da permuta e a volta em dinheiro, clique em{' '}
            <strong>Fechar Negócio</strong> para gerar o Contrato automaticamente. Caso contrário,
            solicite uma nova proposta ao comprador.
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={decisionBusy}
              onClick={handleCloseDeal}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-logo-green px-5 py-3 text-sm font-black uppercase text-logo-purple-950 shadow-xs transition hover:bg-logo-green-hover disabled:opacity-50"
            >
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              3º Fechar Negócio (Gerar Contrato)
            </button>

            <button
              type="button"
              disabled={decisionBusy}
              onClick={() => setShowRejectBox((v) => !v)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-red-300 bg-red-50 px-5 py-3 text-xs font-extrabold text-red-700 transition hover:bg-red-100 disabled:opacity-50 sm:text-sm"
            >
              <XCircle className="h-5 w-5 shrink-0" />
              4º Não aceito esta proposta, faça uma nova proposta
            </button>
          </div>

          {showRejectBox && (
            <div className="mt-3 space-y-2 rounded-xl border border-red-200 bg-red-50/50 p-3">
              <label className="block text-xs font-bold text-slate-800">
                Orientação opcional para o comprador (sem dados pessoais):
              </label>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Ex: Preciso de uma volta maior em dinheiro ou outro modelo de carro..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-logo-purple focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRejectBox(false)}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={decisionBusy}
                  onClick={handleRequestNewProposal}
                  className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-extrabold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  Confirmar e Pedir Nova Proposta
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ETAPA 5 — COMPRADOR RECEBE AVISO E REFAZ A PROPOSTA (TROCAR VEÍCULO OU MELHORAR DINHEIRO) */}
      {canBuyerRevise && (
        <form
          onSubmit={handleReviseProposal}
          className="space-y-4 rounded-2xl border-2 border-logo-purple bg-white p-5 shadow-xs"
        >
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
              <RefreshCw className="h-3 w-3" />
              5º Etapa — Refazer Proposta
            </span>
            <h2 className="mt-1.5 text-base font-extrabold text-slate-900">
              O anunciante não aceitou a proposta anterior. Envie uma nova proposta!
            </h2>
            <p className="text-xs text-slate-500">
              Você pode melhorar o valor em dinheiro ou oferecer outro veículo na permuta até
              entrarem em acordo.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setReviseMode('cash')}
              className={`rounded-xl border px-3 py-2.5 text-xs font-extrabold transition ${
                reviseMode === 'cash'
                  ? 'border-logo-green bg-logo-green text-logo-purple-950'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Melhorar valor em dinheiro
            </button>
            <button
              type="button"
              onClick={() => setReviseMode('vehicle')}
              className={`rounded-xl border px-3 py-2.5 text-xs font-extrabold transition ${
                reviseMode === 'vehicle'
                  ? 'border-logo-purple bg-logo-purple text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Trocar veículo da permuta
            </button>
          </div>

          {reviseMode === 'vehicle' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                value={revisedBrand}
                onChange={(e) => setRevisedBrand(e.target.value)}
                placeholder="Marca (ex: Honda)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900"
              />
              <input
                type="text"
                required
                value={revisedModel}
                onChange={(e) => setRevisedModel(e.target.value)}
                placeholder="Modelo (ex: Civic)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900"
              />
              <input
                type="text"
                value={revisedVersion}
                onChange={(e) => setRevisedVersion(e.target.value)}
                placeholder="Versão (ex: LXR 2.0)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900"
              />
              <input
                type="number"
                required
                value={revisedYear}
                onChange={(e) => setRevisedYear(e.target.value)}
                placeholder="Ano (ex: 2018)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900"
              />
              <input
                type="text"
                inputMode="numeric"
                required
                value={revisedMileage}
                onChange={(e) => {
                  const d = e.target.value.replace(/\D/g, '');
                  setRevisedMileage(d ? Number(d).toLocaleString('pt-BR') : '');
                }}
                placeholder="KM (ex: 65.000)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900"
              />
              <input
                type="text"
                inputMode="numeric"
                required
                value={revisedDeclaredValue}
                onChange={(e) => {
                  const d = e.target.value.replace(/\D/g, '');
                  setRevisedDeclaredValue(
                    d
                      ? (Number(d) / 100).toLocaleString('pt-BR', {
                          style: 'currency',
                          currency: 'BRL',
                        })
                      : ''
                  );
                }}
                placeholder="Valor do novo veículo (R$)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900"
              />
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              inputMode="numeric"
              required
              value={revisedCash}
              onChange={(e) => {
                const d = e.target.value.replace(/\D/g, '');
                setRevisedCash(
                  d
                    ? (Number(d) / 100).toLocaleString('pt-BR', {
                        style: 'currency',
                        currency: 'BRL',
                      })
                    : ''
                );
              }}
              placeholder="Nova volta em dinheiro (ex.: R$ 25.000,00)"
              className="h-11 flex-1 rounded-xl border-2 border-logo-green bg-slate-50 px-3 text-sm font-extrabold text-slate-900 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={decisionBusy}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-logo-purple px-5 text-xs font-extrabold uppercase text-white transition hover:bg-logo-purple-light disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Enviar Nova Proposta
            </button>
          </div>
          {reviseMode === 'vehicle' && (
            <p className="text-[11px] text-slate-500">
              Quer enviar novas fotos do outro veículo?{' '}
              <Link
                href={`/vehicles/${vehicle.id}?modality=trade_in_plus_cash`}
                className="font-bold text-logo-purple underline"
              >
                Clique aqui para cadastrar um novo veículo completo com fotos
              </Link>
              .
            </p>
          )}
        </form>
      )}

      {/* CONTRATO AUTOMÁTICO DE COMPRA E VENDA / PERMUTA (gerado ao clicar em 3º Fechar Negócio) */}
      {isConfirmed && (
        <section className="rounded-2xl border-2 border-logo-purple bg-white p-6 shadow-md print:border-0 print:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-logo-purple" />
              <div>
                <h2 className="text-base font-black uppercase text-logo-purple">
                  Contrato de Compra e Venda / Permuta — {negotiation.code}
                </h2>
                <p className="text-xs text-slate-500">
                  Gerado automaticamente pela PropostaCasada após confirmação do acordo
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-logo-purple px-4 py-2 text-xs font-extrabold text-white transition hover:bg-logo-purple-light print:hidden"
            >
              <Printer className="h-4 w-4" />
              Imprimir / Salvar PDF
            </button>
          </div>

          <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-700">
            <p>
              <strong>1. PARTES (IDENTIDADE PROTEGIDA):</strong> VENDEDOR{' '}
              <strong>{negotiation.sellerAlias}</strong> e COMPRADOR{' '}
              <strong>{negotiation.buyerAlias}</strong>, intermediados pela plataforma{' '}
              <strong>PropostaCasada</strong>. Os dados civis completos (CPF, RG e endereço) serão
              preenchidos e conferidos no ato da vistoria presencial e assinatura com mediação.
            </p>
            <p>
              <strong>2. VEÍCULO ANUNCIADO (OBJETO PRINCIPAL):</strong>{' '}
              <strong>
                {vehicle.brand} {vehicle.model} {vehicle.version}
              </strong>
              , ano {vehicle.manufactureYear}/{vehicle.modelYear},{' '}
              {vehicle.mileage.toLocaleString('pt-BR')} km, {vehicle.fuel}, câmbio{' '}
              {vehicle.transmission}, referência FIPE {formatBRL(vehicle.fipePrice)}, localizado em{' '}
              {vehicle.city}/{vehicle.state}.
            </p>
            {tradeInVehicle && (
              <p>
                <strong>3. VEÍCULO DADO EM PERMUTA:</strong>{' '}
                <strong>
                  {tradeInVehicle.brand} {tradeInVehicle.model} {tradeInVehicle.version}
                </strong>
                , ano {tradeInVehicle.manufactureYear}/{tradeInVehicle.modelYear},{' '}
                {tradeInVehicle.mileage.toLocaleString('pt-BR')} km, {tradeInVehicle.fuel}, câmbio{' '}
                {tradeInVehicle.transmission}, valor acordado na troca de{' '}
                <strong>{formatBRL(negotiation.agreedTradeInValue ?? tradeInVehicle.declaredValue)}</strong>.
              </p>
            )}
            <p>
              <strong>{tradeInVehicle ? '4' : '3'}. CONDIÇÕES FINANCEIRAS:</strong> Complemento em
              dinheiro no valor de{' '}
              <strong>{formatBRL(negotiation.agreedCashComplement ?? offer?.cashComplement ?? 0)}</strong>,
              totalizando a operação em{' '}
              <strong>{formatBRL(negotiation.agreedTotalValue ?? offer?.totalOfferValue ?? 0)}</strong>.
            </p>
            <p>
              <strong>{tradeInVehicle ? '5' : '4'}. VISTORIA E TRANSFERÊNCIA:</strong> A conclusão
              definitiva e o pagamento da diferença ficam condicionados à vistoria presencial em
              local seguro e conferência documental (CRLV-e, ATPV-e e ausência de débitos/restrições)
              conforme agendamento abaixo.
            </p>
          </div>
        </section>
      )}

      {/* Cabeçalho da Negociação */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {vehicle.imageUrl && (
              <img
                src={vehicle.imageUrl}
                alt={`${vehicle.brand} ${vehicle.model}`}
                className="h-[20px] w-[20px] shrink-0 rounded-full border border-slate-200 object-cover"
              />
            )}
            <span className="rounded-lg bg-uva-700 px-2.5 py-1 text-xs font-bold text-white">
              {negotiation.code}
            </span>
            <h1 className="text-lg font-bold text-slate-900">
              {vehicle.brand} {vehicle.model} {vehicle.modelYear} — FIPE {formatBRL(vehicle.fipePrice)}
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Identificadores exclusivos desta negociação:{' '}
            <strong className="text-slate-800">{negotiation.buyerAlias}</strong> ↔{' '}
            <strong className="text-slate-800">{negotiation.sellerAlias}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              isConfirmed
                ? 'bg-purple-100 text-purple-800'
                : 'bg-purple-50 text-purple-700'
            }`}
          >
            Status: {negotiation.status}
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* LADO PRINCIPAL (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          {/* Resumo da Proposta & Permuta */}
          {offer && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Repeat className="h-4 w-4 text-slate-700" />
                  Resumo Financeiro da Proposta
                </h2>
                <span className="text-xs font-medium text-slate-500">
                  {negotiation.modality === 'trade_in_plus_cash'
                    ? 'Permuta + Complemento'
                    : 'Somente Dinheiro'}
                </span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {tradeInVehicle && (
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] text-slate-500">Preço para negócio (Permuta)</p>
                    <p className="text-base font-bold text-slate-900">
                      {formatBRL(tradeInVehicle.declaredValue)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {tradeInVehicle.brand} {tradeInVehicle.model} {tradeInVehicle.modelYear}
                    </p>
                  </div>
                )}
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] text-slate-500">Complemento em dinheiro</p>
                  <p className="text-base font-bold text-slate-900">
                    {formatBRL(offer.cashComplement)}
                  </p>
                </div>
                <div className="rounded-xl bg-uva-700 p-3 text-white">
                  <p className="text-[11px] text-slate-300">Preço para negócio (Total)</p>
                  <p className="text-base font-bold">{formatBRL(offer.totalOfferValue)}</p>
                </div>
              </div>

              {images.length > 0 && (
                <div className="mt-5">
                  <p className="mb-2 text-xs font-semibold text-slate-700">
                    Fotografias do veículo oferecido (EXIF removido • {images.length} fotos)
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {images.map((img) => (
                      <div
                        key={img.id}
                        className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                      >
                        <img
                          src={img.previewDataUrl}
                          alt={img.slotLabel}
                          className="h-24 w-full object-cover"
                        />
                        <div className="flex items-center justify-between px-2 py-1 text-[10px] text-slate-600">
                          <span>{img.slotLabel}</span>
                          <span className="font-semibold">{img.moderationStatus}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Histórico de Mensagens Moderadas */}
          <div className="rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Histórico de Mensagens e Contrapropostas
              </h2>
            </div>

            <div className="max-h-[420px] space-y-3 overflow-y-auto p-5">
              {messages.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Nenhuma mensagem liberada ainda. Mensagens enviadas aguardam aprovação da
                  moderação antes de chegarem ao destinatário.
                </p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {m.senderAlias}
                        </span>
                        {m.messageType === 'counteroffer' && (
                          <span className="rounded bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800">
                            Contraproposta
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 border border-slate-200">
                        <Clock className="h-3 w-3" />
                        {m.moderationStatus}
                      </span>
                    </div>

                    {m.proposedTotalValue !== undefined && (
                      <p className="mt-1.5 text-xs font-semibold text-slate-800">
                        Valor proposto: {formatBRL(m.proposedTotalValue)}
                        {m.proposedTradeInValue !== undefined &&
                          ` (Permuta ${formatBRL(m.proposedTradeInValue)} + Dinheiro ${formatBRL(
                            m.proposedCashComplement ?? 0
                          )})`}
                      </p>
                    )}

                    <p className="mt-2 text-sm text-slate-800">{m.messageText}</p>
                    {m.moderationReason && m.moderationStatus === 'rejeitada' && (
                      <p className="mt-2 text-xs font-medium text-red-600">
                        Motivo da rejeição: {m.moderationReason}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* ÁREA INFERIOR: Contraproposta em Reais para fechamento */}
            <form
              onSubmit={handleSendMessage}
              className="border-t border-slate-200 bg-white p-5"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                  Contraproposta — Valor para fechamento (R$)
                </label>
                {offer?.totalOfferValue ? (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    Proposta atual: {formatBRL(offer.totalOfferValue)}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={counterClosingValue}
                  onChange={(e) => handleCounterValueChange(e.target.value)}
                  placeholder="R$ 0,00 (ex.: R$ 95.000,00)"
                  className="h-12 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 text-base font-extrabold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-uva-700 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || parseReaisValue(counterClosingValue) <= 0}
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-uva-700 px-5 text-xs font-extrabold text-white transition hover:bg-uva-600 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  Enviar contraproposta
                </button>
              </div>

              {feedback && (
                <p className="mt-2.5 text-xs font-semibold text-purple-700">{feedback}</p>
              )}

              <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                Informe o valor em reais que você aceita para fechar o negócio. Para sua segurança,
                a contraproposta passa por nossa moderação e seus dados pessoais permanecem
                protegidos.
              </p>
            </form>
          </div>
        </div>

        {/* PAINEL LATERAL (4 cols): Avaliação Separada, Fechamento e Encontro Seguro */}
        <div className="space-y-6 lg:col-span-4">
          {/* Avaliação separada pelo vendedor */}
          {negotiation.viewerRole === 'seller' && tradeInVehicle && (
            <form
              onSubmit={handleSaveEvaluation}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h3 className="text-sm font-bold text-slate-900">
                Avaliação Separada da Permuta
              </h3>
              <input
                placeholder="Avaliação do valor atribuído ao veículo"
                value={evalTradeInValue}
                onChange={(e) => setEvalTradeInValue(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                placeholder="Avaliação do estado de conservação"
                value={evalCondition}
                onChange={(e) => setEvalCondition(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                placeholder="Avaliação das fotografias"
                value={evalPhotos}
                onChange={(e) => setEvalPhotos(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                placeholder="Avaliação da quantia em dinheiro"
                value={evalCash}
                onChange={(e) => setEvalCash(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                placeholder="Avaliação do valor total"
                value={evalTotal}
                onChange={(e) => setEvalTotal(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-uva-700 py-2 text-xs font-semibold text-white"
              >
                Salvar avaliação
              </button>
            </form>
          )}

          {/* Fechamento da Negociação */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <CheckCircle2 className="h-4 w-4 text-purple-600" />
              Fechamento da Negociação
            </h3>
            <div className="space-y-1 text-xs text-slate-600">
              <p>
                Confirmação do comprador:{' '}
                <strong>{negotiation.buyerConfirmed ? 'Confirmado' : 'Pendente'}</strong>
              </p>
              <p>
                Confirmação do vendedor:{' '}
                <strong>{negotiation.sellerConfirmed ? 'Confirmado' : 'Pendente'}</strong>
              </p>
            </div>

            {!isConfirmed && (
              <>
                <label className="flex items-start gap-2 text-[11px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={authorizeContact}
                    onChange={(e) => setAuthorizeContact(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  Autorizo expressamente o compartilhamento dos meus dados de contato na etapa de
                  fechamento, conforme necessidade da transação.
                </label>
                <button
                  type="button"
                  onClick={handleConfirmAgreement}
                  className="w-full rounded-xl bg-purple-600 py-2.5 text-xs font-bold text-white hover:bg-purple-700"
                >
                  Confirmar Acordo Final
                </button>
              </>
            )}

            <p className="text-[11px] text-slate-500">
              A aceitação comercial não representa aprovação mecânica, documental ou transferência
              de propriedade.
            </p>
          </div>

          {/* Módulo de Encontro Seguro */}
          {isConfirmed && (
            <div className="space-y-4 rounded-2xl border border-purple-200 bg-white p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <MapPin className="h-4 w-4 text-purple-600" />
                Agendar Encontro Seguro
              </h3>

              <form onSubmit={handleScheduleMeeting} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Local credenciado (sem endereços residenciais)
                  </label>
                  <select
                    value={selectedLocationId}
                    onChange={(e) => setSelectedLocationId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} — {loc.city}/{loc.state}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Data e horário
                  </label>
                  <input
                    type="datetime-local"
                    value={meetingDate}
                    onChange={(e) => setMeetingDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tipo de encontro
                  </label>
                  <select
                    value={meetingType}
                    onChange={(e) =>
                      setMeetingType(
                        e.target.value as
                          | 'vistoria_veiculo'
                          | 'conferencia_documental'
                          | 'vistoria_e_conferencia'
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <option value="vistoria_e_conferencia">
                      Vistoria do veículo + Conferência documental
                    </option>
                    <option value="vistoria_veiculo">Somente vistoria do veículo</option>
                    <option value="conferencia_documental">
                      Somente conferência documental
                    </option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5 text-xs text-slate-700">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={vehicleInspection}
                      onChange={(e) => setVehicleInspection(e.target.checked)}
                    />
                    Incluir vistoria presencial do veículo
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={documentCheck}
                      onChange={(e) => setDocumentCheck(e.target.checked)}
                    />
                    Incluir conferência documental
                  </label>
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-uva-700 py-2.5 text-xs font-semibold text-white"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  Agendar Encontro Seguro
                </button>
              </form>

              {appointments.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <p className="text-xs font-bold text-slate-800">Encontros Agendados</p>
                  {appointments.map((apt) => (
                    <div
                      key={apt.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs"
                    >
                      <p className="font-semibold text-slate-900">{apt.locationName}</p>
                      <p className="text-slate-600">{apt.locationAddress}</p>
                      <p className="mt-1 text-slate-500">
                        Data: {new Date(apt.scheduledAt).toLocaleString('pt-BR')} • Status:{' '}
                        <strong>{apt.status}</strong>
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-start gap-2 rounded-xl border border-purple-200 bg-purple-50 p-3 text-[11px] text-purple-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Recomendações: realize vistoria independente, confira documentação completa e
                  formalize a compra e venda. O local parceiro oferece suporte operacional, mas não
                  garante segurança absoluta.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
