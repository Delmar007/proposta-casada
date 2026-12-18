'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Image as ImageIcon,
  Lock,
  ArrowRight,
  Upload,
  Trash2,
  ArrowUp,
  ArrowDown,
  Clock,
  Move,
  Eye,
  EyeOff,
  RotateCcw,
  ZoomIn,
  MessageCircle,
  PauseCircle,
  RefreshCw,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowLeftRight,
  Banknote,
  Send,
  FileText,
  Printer,
  ShieldCheck,
  ShieldAlert,
  ScanSearch,
  Loader2,
} from 'lucide-react';
import {
  WORKFLOW_STAGE_LABELS,
  type Negotiation,
  type NegotiationAdminStage,
  type NegotiationMessage,
  type NegotiationWorkflowStage,
  type ProposalColorTier,
  type TradeInOffer,
  type TradeInVehicle,
  type VehicleRecord,
} from '@/lib/domain/types';
import {
  BANNER_TRANSITION_LABELS,
  BannerItem,
  BannerListingScope,
  BannerPlacement,
  BannerTransitionType,
  fetchPersistedBanners,
  getBannerTargetLabel,
  readBannerFileAsDataUrl,
  renderPositionedBannerToDataUrl,
  savePersistedBanners,
} from '@/lib/banners/banner-store';
import { CATEGORY_SUBCATEGORIES, PRODUCT_CATEGORIES } from '@/lib/domain/categories';
import {
  mergeWithClientVehicles,
  updateClientVehicleData,
  updateClientVehicleModeration,
} from '@/lib/vehicles/vehicle-client-store';
import { verifyAndMaskVehiclePhotos } from '@/lib/privacy/plate-masker';
import { detectPIIAndContactLeaks } from '@/lib/privacy/pii-detector';

function buildDirectWhatsAppUrl(rawPhone?: string, text?: string): string {
  const digits = (rawPhone ?? '').replace(/\D/g, '');
  if (digits.length < 10) return '#';
  const intl = digits.startsWith('55') ? digits : `55${digits}`;
  const encoded = encodeURIComponent(text ?? '');
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  return isMobile
    ? `https://wa.me/${intl}?text=${encoded}`
    : `https://web.whatsapp.com/send?phone=${intl}&text=${encoded}`;
}

type AdminTab =
  | 'aprovacao'
  | 'propostas'
  | 'banners'
  | 'central-negociacoes'
  | 'reservado-2'
  | 'reservado-3';

const ADMIN_BUTTONS: { id: AdminTab; label: string }[] = [
  { id: 'aprovacao', label: 'Aprovar Novo\nAnúncio' },
  { id: 'propostas', label: 'Propostas' },
  { id: 'banners', label: 'Banners' },
  { id: 'central-negociacoes', label: 'Central de\nNegociações' },
  { id: 'reservado-2', label: 'Reservado' },
  { id: 'reservado-3', label: 'Reservado' },
];

interface AdminVehicleItem extends VehicleRecord {
  sellerName?: string;
  sellerWhatsapp?: string;
  sellerEmail?: string;
}

interface AdminProposalParty {
  id: string;
  fullName: string;
  whatsapp: string;
  phone: string;
  email: string;
}

interface AdminProposalItem {
  negotiation: Negotiation;
  vehicle: VehicleRecord | null;
  seller: AdminProposalParty | null;
  buyer: AdminProposalParty | null;
  offer: TradeInOffer | null;
  tradeInVehicle: TradeInVehicle | null;
  tradeInImages: string[];
  messages?: NegotiationMessage[];
}

function MiniCarouselPhoto({
  photos,
  alt,
  onZoom,
}: {
  photos: string[];
  alt: string;
  onZoom: (url: string) => void;
}) {
  const [idx, setIdx] = useState(0);
  const safePhotos = photos.filter(Boolean);
  const total = safePhotos.length;
  const currentUrl = total > 0 ? safePhotos[idx % total] : '';

  if (total === 0) {
    return (
      <div className="flex h-[126px] w-[126px] shrink-0 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-400">
        <ImageIcon className="mb-1 h-4 w-4 text-slate-300" />
        Sem foto
      </div>
    );
  }

  return (
    <div className="group relative h-[126px] w-[126px] shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
      <button
        type="button"
        onClick={() => onZoom(currentUrl)}
        className="h-full w-full"
        title="Clique para ampliar"
      >
        <img src={currentUrl} alt={alt} className="h-full w-full object-cover" />
      </button>
      {total > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIdx((prev) => (prev - 1 + total) % total);
            }}
            aria-label="Foto anterior"
            className="absolute left-1 top-1/2 -translate-y-1/2 rounded-full bg-black/65 p-1 text-white transition hover:bg-logo-purple"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIdx((prev) => (prev + 1) % total);
            }}
            aria-label="Próxima foto"
            className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full bg-black/65 p-1 text-white transition hover:bg-logo-purple"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <span className="pointer-events-none absolute bottom-1 right-1 rounded bg-black/65 px-1.5 py-0.5 text-[9px] font-bold text-white">
            {(idx % total) + 1}/{total}
          </span>
        </>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  const [unlocked, setUnlocked] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('aprovacao');

  // Aprovação de anúncios state
  const [adminVehicles, setAdminVehicles] = useState<AdminVehicleItem[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'permutas' | 'approved' | 'paused'
  >('all');
  const [busyVehicleId, setBusyVehicleId] = useState<string | null>(null);
  const [zoomedPhotoUrl, setZoomedPhotoUrl] = useState<string | null>(null);
  const [reviewingTextVehicle, setReviewingTextVehicle] = useState<AdminVehicleItem | null>(null);
  const [draftReviewText, setDraftReviewText] = useState('');
  const [savingTextReview, setSavingTextReview] = useState(false);
  const [plateChecks, setPlateChecks] = useState<
    Record<
      string,
      {
        status: 'idle' | 'checking' | 'clean' | 'masked' | 'error';
        platesFound: number;
        photosWithPlates: number[];
        progress?: string;
        error?: string;
      }
    >
  >({});
  const [checkingAllPending, setCheckingAllPending] = useState(false);

  // Propostas state
  const [adminProposals, setAdminProposals] = useState<AdminProposalItem[]>([]);
  const [loadingProposals, setLoadingProposals] = useState(false);
  const [proposalFilter, setProposalFilter] = useState<'all' | 'trade_in_plus_cash' | 'cash_only'>(
    'all'
  );
  const [openCommNegId, setOpenCommNegId] = useState<string | null>(null);
  const [commTarget, setCommTarget] = useState<'both' | 'seller' | 'buyer'>('both');
  const [commText, setCommText] = useState('');
  const [sendingComm, setSendingComm] = useState(false);
  const [commFeedback, setCommFeedback] = useState('');
  const [busyProposalId, setBusyProposalId] = useState<string | null>(null);
  const [contractProposal, setContractProposal] = useState<AdminProposalItem | null>(null);

  const handleUpdateProposalStage = async (
    negotiationId: string,
    adminStage: NegotiationAdminStage
  ) => {
    setBusyProposalId(negotiationId);
    try {
      const res = await fetch('/api/admin/proposals', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ negotiationId, adminStage }),
      });
      if (res.ok) {
        await loadAdminProposals();
      }
    } finally {
      setBusyProposalId(null);
    }
  };

  const handleDeleteProposal = async (negotiationId: string, code: string) => {
    const ok = window.confirm(`Tem certeza que deseja excluir a proposta ${code}?`);
    if (!ok) return;
    setBusyProposalId(negotiationId);
    try {
      const res = await fetch('/api/admin/proposals', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ negotiationId }),
      });
      if (res.ok) {
        if (openCommNegId === negotiationId) setOpenCommNegId(null);
        await loadAdminProposals();
      }
    } finally {
      setBusyProposalId(null);
    }
  };

  const handleSendAdminMessage = async (negotiationId: string) => {
    if (!commText.trim()) return;
    setSendingComm(true);
    setCommFeedback('');
    try {
      const res = await fetch('/api/admin/proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          negotiationId,
          target: commTarget,
          text: commText.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCommFeedback(json.error ?? 'Erro ao enviar mensagem.');
      } else {
        setCommText('');
        setCommFeedback('Mensagem enviada para a negociação.');
        await loadAdminProposals();
      }
    } finally {
      setSendingComm(false);
    }
  };

  const loadAdminProposals = async () => {
    setLoadingProposals(true);
    try {
      const res = await fetch('/api/admin/proposals', { cache: 'no-store' });
      const data = await res.json();
      setAdminProposals(Array.isArray(data.proposals) ? data.proposals : []);
    } finally {
      setLoadingProposals(false);
    }
  };

  const loadAdminVehicles = async () => {
    setLoadingVehicles(true);
    try {
      const res = await fetch('/api/admin/vehicles', { cache: 'no-store' });
      const data = await res.json();
      const serverList: AdminVehicleItem[] = Array.isArray(data.vehicles) ? data.vehicles : [];
      const merged = await mergeWithClientVehicles<AdminVehicleItem>(serverList);
      const order = { pending: 0, paused: 1, approved: 2 } as const;
      merged.sort((a, b) => {
        const sa = order[a.moderationStatus ?? 'approved'];
        const sb = order[b.moderationStatus ?? 'approved'];
        if (sa !== sb) return sa - sb;
        return b.createdAt.localeCompare(a.createdAt);
      });
      setAdminVehicles(merged);
    } finally {
      setLoadingVehicles(false);
    }
  };

  const handleSaveReviewedText = async () => {
    if (!reviewingTextVehicle) return;
    setSavingTextReview(true);
    try {
      const updatedVehicle: AdminVehicleItem = {
        ...reviewingTextVehicle,
        sellerNotes: draftReviewText.trim().slice(0, 600),
        textReviewed: true,
      };
      setAdminVehicles((prev) =>
        prev.map((item) => (item.id === updatedVehicle.id ? updatedVehicle : item))
      );
      await updateClientVehicleData(updatedVehicle.id, updatedVehicle);
      await fetch('/api/admin/vehicles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicleId: updatedVehicle.id,
          action: 'update_images',
          vehicle: updatedVehicle,
        }),
      }).catch(() => {});
      setReviewingTextVehicle(null);
      setDraftReviewText('');
    } finally {
      setSavingTextReview(false);
    }
  };

  const handleModerateVehicle = async (
    vehicleId: string,
    action: 'approve' | 'pause' | 'delete'
  ) => {
    if (action === 'delete') {
      const ok = window.confirm('Tem certeza que deseja deletar este anúncio permanentemente?');
      if (!ok) return;
    }
    setBusyVehicleId(vehicleId);
    try {
      const targetVehicle = adminVehicles.find((v) => v.id === vehicleId);
      await updateClientVehicleModeration(vehicleId, action, targetVehicle);
      await fetch('/api/admin/vehicles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vehicleId, action, vehicle: targetVehicle }),
      }).catch(() => {});
      await loadAdminVehicles();

      if (action === 'approve' && targetVehicle) {
        const sellerName = targetVehicle.sellerName?.trim() || 'Anunciante';
        const vehicleDesc = `${targetVehicle.brand} ${targetVehicle.model} ano ${targetVehicle.modelYear}${
          targetVehicle.version ? `, ${targetVehicle.version}` : ''
        }`;
        const welcomeMessage = `Seja Bem Vindo(a) ${sellerName} ao Portal de vendas Proposta Casada, seu anúncio foi publicado agora (${vehicleDesc}), fique atento às propostas, tenha um bom dia e boa sorte!`;
        const waHref = buildDirectWhatsAppUrl(targetVehicle.sellerWhatsapp, welcomeMessage);
        if (waHref !== '#') {
          window.open(waHref, 'proposta-casada-whatsapp', 'noopener,noreferrer');
        }
      }
    } finally {
      setBusyVehicleId(null);
    }
  };

  const handleVerifyVehiclePlates = async (v: AdminVehicleItem) => {
    const photos =
      v.images && v.images.length > 0 ? v.images : v.imageUrl ? [v.imageUrl] : [];

    if (photos.length === 0) {
      setPlateChecks((prev) => ({
        ...prev,
        [v.id]: { status: 'clean', platesFound: 0, photosWithPlates: [] },
      }));
      return;
    }

    setPlateChecks((prev) => ({
      ...prev,
      [v.id]: {
        status: 'checking',
        platesFound: 0,
        photosWithPlates: [],
        progress: `0/${photos.length}`,
      },
    }));

    try {
      const result = await verifyAndMaskVehiclePhotos(photos, (current, total) => {
        setPlateChecks((prev) => ({
          ...prev,
          [v.id]: {
            status: 'checking',
            platesFound: prev[v.id]?.platesFound ?? 0,
            photosWithPlates: prev[v.id]?.photosWithPlates ?? [],
            progress: `${current}/${total}`,
          },
        }));
      });

      if (result.platesFoundCount > 0) {
        const updatedVehicle: AdminVehicleItem = {
          ...v,
          images: result.maskedPhotos,
          imageUrl: result.maskedPhotos[0] || v.imageUrl,
        };

        setAdminVehicles((prev) =>
          prev.map((item) => (item.id === v.id ? updatedVehicle : item))
        );

        await updateClientVehicleData(v.id, updatedVehicle);
        await fetch('/api/admin/vehicles', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vehicleId: v.id,
            action: 'update_images',
            vehicle: updatedVehicle,
          }),
        }).catch(() => {});

        setPlateChecks((prev) => ({
          ...prev,
          [v.id]: {
            status: 'masked',
            platesFound: result.platesFoundCount,
            photosWithPlates: result.photosWithPlates,
          },
        }));
      } else {
        setPlateChecks((prev) => ({
          ...prev,
          [v.id]: {
            status: 'clean',
            platesFound: 0,
            photosWithPlates: [],
          },
        }));
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao verificar placas nas fotos.';
      setPlateChecks((prev) => ({
        ...prev,
        [v.id]: {
          status: 'error',
          platesFound: 0,
          photosWithPlates: [],
          error: message,
        },
      }));
    }
  };

  const handleVerifyTradeInPlates = async (item: AdminProposalItem) => {
    const negId = item.negotiation.id;
    const photos = item.tradeInImages.filter(Boolean);

    if (photos.length === 0) {
      setPlateChecks((prev) => ({
        ...prev,
        [negId]: { status: 'clean', platesFound: 0, photosWithPlates: [] },
      }));
      return;
    }

    setPlateChecks((prev) => ({
      ...prev,
      [negId]: {
        status: 'checking',
        platesFound: 0,
        photosWithPlates: [],
        progress: `0/${photos.length}`,
      },
    }));

    try {
      const result = await verifyAndMaskVehiclePhotos(photos, (current, total) => {
        setPlateChecks((prev) => ({
          ...prev,
          [negId]: {
            status: 'checking',
            platesFound: prev[negId]?.platesFound ?? 0,
            photosWithPlates: prev[negId]?.photosWithPlates ?? [],
            progress: `${current}/${total}`,
          },
        }));
      });

      if (result.platesFoundCount > 0) {
        setAdminProposals((prev) =>
          prev.map((p) =>
            p.negotiation.id === negId ? { ...p, tradeInImages: result.maskedPhotos } : p
          )
        );
        await fetch('/api/admin/proposals', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            negotiationId: negId,
            action: 'update_trade_in_images',
            maskedPhotos: result.maskedPhotos,
          }),
        }).catch(() => {});

        setPlateChecks((prev) => ({
          ...prev,
          [negId]: {
            status: 'masked',
            platesFound: result.platesFoundCount,
            photosWithPlates: result.photosWithPlates,
          },
        }));
      } else {
        setPlateChecks((prev) => ({
          ...prev,
          [negId]: { status: 'clean', platesFound: 0, photosWithPlates: [] },
        }));
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao verificar placas nas fotos da permuta.';
      setPlateChecks((prev) => ({
        ...prev,
        [negId]: { status: 'error', platesFound: 0, photosWithPlates: [], error: message },
      }));
    }
  };

  const handleForwardTradeInProposal = async (item: AdminProposalItem) => {
    const negId = item.negotiation.id;
    const plateCheck = plateChecks[negId];
    const isChecked = plateCheck?.status === 'clean' || plateCheck?.status === 'masked';

    if (!isChecked) {
      const ok = window.confirm(
        'As placas deste veículo da permuta ainda não foram verificadas pela API. Deseja encaminhar a proposta para o anunciante mesmo assim?'
      );
      if (!ok) return;
    }

    setBusyProposalId(negId);
    try {
      const res = await fetch('/api/admin/proposals', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          negotiationId: negId,
          action: 'forward_trade_in',
          maskedPhotos: item.tradeInImages,
        }),
      });
      if (res.ok) {
        await loadAdminProposals();
        const sellerDigits = (item.seller?.whatsapp || item.seller?.phone || '').replace(/\D/g, '');
        if (sellerDigits) {
          const origin =
            typeof window !== 'undefined' && window.location.origin.startsWith('http')
              ? window.location.origin
              : 'https://www.propostacasada.com.br';
          const link = `${origin}/negociacoes/${negId}`;
          const announcedLabel = item.vehicle
            ? `${item.vehicle.brand} ${item.vehicle.model}`
            : 'seu anúncio';
          const tradeInLabel = item.tradeInVehicle
            ? `${item.tradeInVehicle.brand} ${item.tradeInVehicle.model} (${item.tradeInVehicle.manufactureYear})`
            : 'veículo na permuta';
          const cashStr =
            item.offer && item.offer.cashComplement > 0
              ? ` + volta de ${formatBRL(item.offer.cashComplement)}`
              : '';
          const msg = `Olá ${item.seller?.fullName || ''}! Você recebeu uma proposta de permuta para ${announcedLabel}: ${tradeInLabel}${cashStr}. Nossa moderação já revisou os dados e as fotos (com placas protegidas). Acesse o site para visualizar a proposta e responder com segurança: ${link}`;
          window.open(
            buildDirectWhatsAppUrl(sellerDigits, msg),
            'proposta-casada-whatsapp',
            'noopener,noreferrer'
          );
        }
      }
    } finally {
      setBusyProposalId(null);
    }
  };

  const handleVerifyAllPending = async () => {
    const pendingVehicles = adminVehicles.filter((v) => {
      const isProperty =
        v.listingType === 'property' ||
        ['Residências', 'Comerciais', 'Rurais'].includes(v.category ?? '');
      return v.moderationStatus === 'pending' && !isProperty;
    });
    if (pendingVehicles.length === 0) return;

    setCheckingAllPending(true);
    try {
      for (const v of pendingVehicles) {
        await handleVerifyVehiclePlates(v);
      }
    } finally {
      setCheckingAllPending(false);
    }
  };

  const formatBRL = (v?: number) =>
    typeof v === 'number' && !Number.isNaN(v)
      ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
      : '—';

  // Banners state
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newPlacement, setNewPlacement] = useState<BannerPlacement>('feed');
  const [newListingType, setNewListingType] = useState<BannerListingScope>('vehicle');
  const [newBannerCategory, setNewBannerCategory] = useState('');
  const [newBannerSubcategory, setNewBannerSubcategory] = useState('');
  const [bannerListFilter, setBannerListFilter] = useState<
    'all' | 'top' | 'feed-vehicle' | 'feed-property'
  >('all');
  const [newTransition, setNewTransition] = useState<BannerTransitionType>('side-to-side');
  const [newDuration, setNewDuration] = useState<number>(5);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [imgNaturalSize, setImgNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [savingBanner, setSavingBanner] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewFrameRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  useEffect(() => {
    if (window.sessionStorage.getItem('mp_admin_unlocked') === 'true') {
      setUnlocked(true);
    }
    void fetchPersistedBanners().then((loaded) => setBanners(loaded));
  }, []);

  // Central de Negociações state
  const [centralLoading, setCentralLoading] = useState(false);
  const [centralData, setCentralData] = useState<{
    indicators: Record<string, number>;
    rows: Array<{
      id: string;
      code: string;
      vehicleId: string;
      vehiclePhoto: string;
      vehicleTitle: string;
      vehicleSubtitle?: string;
      dealTypes?: string[];
      desiredTradeIn?: string;
      publicPrice: number;
      askingPrice: number;
      minConfidentialPrice?: number;
      tradeInValue?: number;
      cashComplement?: number;
      latestProposalAmount: number;
      colorTier: ProposalColorTier;
      buyerAlias: string;
      sellerAlias: string;
      updatedAt: string;
      workflowStage: NegotiationWorkflowStage;
      awaitingParty: string;
      modality?: 'cash_only' | 'trade_in_plus_cash';
    }>;
    whatsappNotifications: Array<{
      id: string;
      negotiationId: string;
      recipientPhone: string;
      colorTier: ProposalColorTier;
      messageBody: string;
      status: string;
      errorMessage?: string;
      retryCount: number;
      createdAt: string;
    }>;
    contactLeakAttempts: Array<{
      id: string;
      negotiationId: string;
      senderRole: string;
      rawContent: string;
      detectedFlags: string[];
      createdAt: string;
    }>;
  } | null>(null);
  const [centralSearch, setCentralSearch] = useState('');
  const [centralTierFilter, setCentralTierFilter] = useState<'all' | ProposalColorTier>('all');
  const [centralStageFilter, setCentralStageFilter] = useState<'all' | NegotiationWorkflowStage>('all');
  const [selectedCentralRowId, setSelectedCentralRowId] = useState<string | null>(null);
  const [selectedProposalByVehicle, setSelectedProposalByVehicle] = useState<Record<string, string>>({});
  const [advancingStage, setAdvancingStage] = useState(false);

  const handleAdvanceCentralStage = async (
    negotiationId: string,
    toStage: NegotiationWorkflowStage
  ) => {
    setAdvancingStage(true);
    try {
      const res = await fetch('/api/admin/central', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': 'admin-1',
        },
        body: JSON.stringify({
          action: 'advance_stage',
          negotiationId,
          toStage,
        }),
      });
      if (res.ok) {
        await loadCentralData();
      }
    } finally {
      setAdvancingStage(false);
    }
  };

  const loadCentralData = async () => {
    setCentralLoading(true);
    try {
      const res = await fetch('/api/admin/central', {
        headers: { 'x-user-id': 'admin-1' },
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setCentralData(data);
      }
    } finally {
      setCentralLoading(false);
    }
  };

  useEffect(() => {
    if (unlocked && activeTab === 'aprovacao') {
      loadAdminVehicles();
      loadAdminProposals();
    }
    if (unlocked && activeTab === 'propostas') {
      loadAdminProposals();
    }
    if (unlocked && activeTab === 'banners') {
      void fetchPersistedBanners().then((loaded) => setBanners(loaded));
    }
    if (unlocked && activeTab === 'central-negociacoes') {
      void loadCentralData();
    }
  }, [unlocked, activeTab]);

  const persistBanners = async (next: BannerItem[]) => {
    setBanners(next);
    return await savePersistedBanners(next);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readBannerFileAsDataUrl(file);
      setNewImageUrl(dataUrl);
      setImgNaturalSize(null);
      setPanX(0);
      setPanY(0);
      setZoom(1);
      if (!newTitle.trim()) {
        setNewTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      setBannerMsg(null);
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : 'Erro ao importar imagem.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newImageUrl.trim()) {
      setBannerMsg('Importe uma imagem ou informe a URL do banner.');
      return;
    }
    setSavingBanner(true);
    setBannerMsg('Processando e salvando banner...');
    try {
      const targetW = 764;
      const targetH = 180;
      const finalImageUrl = await renderPositionedBannerToDataUrl(
        newImageUrl.trim(),
        panX,
        panY,
        zoom,
        targetW,
        targetH
      );
      const item: BannerItem = {
        id: `banner-${Date.now()}`,
        title: newTitle.trim() || `Banner ${banners.length + 1}`,
        imageUrl: finalImageUrl,
        linkUrl: newLinkUrl.trim() || undefined,
        transition: newTransition,
        durationSeconds: Math.max(1, Math.min(120, Number(newDuration) || 5)),
        active: true,
        createdAt: new Date().toISOString(),
        placement: newPlacement,
        listingType: newPlacement === 'feed' ? newListingType : undefined,
        category: newPlacement === 'feed' && newBannerCategory ? newBannerCategory : undefined,
        subcategory:
          newPlacement === 'feed' && newBannerCategory && newBannerSubcategory
            ? newBannerSubcategory
            : undefined,
      };
      // Garante que estamos somando com a lista mais recente do servidor
      const latestServer = await fetchPersistedBanners();
      const baseList = latestServer.length > banners.length ? latestServer : banners;
      const result = await persistBanners([...baseList, item]);
      if (!result.ok) {
        setBannerMsg(
          result.error
            ? `Banner salvo localmente, mas houve falha ao gravar no servidor: ${result.error}`
            : 'Não foi possível confirmar o salvamento no servidor.'
        );
        return;
      }

      setNewTitle('');
      setNewLinkUrl('');
      setNewImageUrl('');
      setImgNaturalSize(null);
      setPanX(0);
      setPanY(0);
      setZoom(1);
      setNewDuration(5);
      setNewTransition('side-to-side');
      setBannerMsg(
        `Banner salvo em "${getBannerTargetLabel(item)}" (${targetW} × ${targetH}) com sucesso!`
      );
    } catch {
      setBannerMsg('Não foi possível salvar o banner.');
    } finally {
      setSavingBanner(false);
    }
  };

  const handleFramePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!newImageUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startPanX: panX,
      startPanY: panY,
    };
  };

  const handleFramePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    const frame = previewFrameRef.current;
    if (!drag || !frame || !imgNaturalSize) return;

    const rect = frame.getBoundingClientRect();
    const baseScale = Math.max(rect.width / imgNaturalSize.w, rect.height / imgNaturalSize.h);
    const scale = baseScale * zoom;
    const drawW = imgNaturalSize.w * scale;
    const drawH = imgNaturalSize.h * scale;
    const maxOffsetX = Math.abs(drawW - rect.width) / 2;
    const maxOffsetY = Math.abs(drawH - rect.height) / 2;

    const dx = e.clientX - drag.clientX;
    const dy = e.clientY - drag.clientY;

    const nextPanX =
      maxOffsetX > 1 ? Math.max(-1, Math.min(1, drag.startPanX + dx / maxOffsetX)) : 0;
    const nextPanY =
      maxOffsetY > 1 ? Math.max(-1, Math.min(1, drag.startPanY + dy / maxOffsetY)) : 0;

    setPanX(nextPanX);
    setPanY(nextPanY);
  };

  const handleFramePointerUp = () => {
    dragStartRef.current = null;
  };

  const updateBannerField = <K extends keyof BannerItem>(
    id: string,
    field: K,
    value: BannerItem[K]
  ) => {
    void persistBanners(banners.map((b) => (b.id === id ? { ...b, [field]: value } : b)));
  };

  const moveBanner = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= banners.length) return;
    const copy = [...banners];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    void persistBanners(copy);
  };

  const removeBanner = (id: string) => {
    void persistBanners(banners.filter((b) => b.id !== id));
  };

  if (!unlocked) {
    return (
      <div className="mx-auto mt-8 max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-logo-purple">
          <Lock className="h-5 w-5" />
          <h1 className="text-base font-extrabold">Acesso Administrativo</h1>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Informe a senha de administrador para continuar.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (password === 'admin123') {
              window.sessionStorage.setItem('mp_admin_unlocked', 'true');
              setUnlocked(true);
              setError('');
            } else {
              setError('Senha incorreta.');
            }
          }}
          className="mt-4 space-y-3"
        >
          <input
            type="password"
            autoFocus
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError('');
            }}
            placeholder="Digite a senha"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-logo-purple focus:bg-white focus:outline-none"
          />
          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
          <button
            type="submit"
            className="w-full rounded-xl bg-logo-purple px-4 py-2.5 text-xs font-bold text-white transition hover:bg-logo-purple-light"
          >
            Entrar
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1024px] space-y-5">
      {/* Barra Verde com 6 Botões no lugar do Banner e Feed */}
      <section className="w-full rounded-2xl bg-logo-green p-3 shadow-sm">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
          {ADMIN_BUTTONS.map((btn) => {
            const isActive = activeTab === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setActiveTab(btn.id)}
                className={`flex items-center justify-center whitespace-pre-line rounded-xl px-3 py-2 text-center text-sm font-extrabold leading-tight transition ${
                  isActive
                    ? 'bg-logo-purple text-white shadow-xs'
                    : 'bg-white/85 text-logo-purple hover:bg-white'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Conteúdo da Aba Selecionada */}
      {activeTab === 'aprovacao' && (
        <div className="space-y-4">
          {/* Cabeçalho da fila de aprovação */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <CheckCircle2 className="h-5 w-5 text-logo-purple" />
                  Monitoramento e Aprovação de Anúncios
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Confira as 12 fotos e todos os dados cadastrais antes de liberar o anúncio na página inicial.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={checkingAllPending}
                  onClick={handleVerifyAllPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-logo-green px-3 py-2 text-xs font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover disabled:opacity-50"
                  title="Verifica fotos dos anúncios pendentes e cobre automaticamente placas aparentes"
                >
                  {checkingAllPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ScanSearch className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {checkingAllPending ? 'Verificando Placas...' : 'Verificar Placas (Pendentes)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={loadAdminVehicles}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingVehicles ? 'animate-spin' : ''}`} />
                  Atualizar
                </button>
                <Link
                  href="/admin/negociacoes"
                  className="inline-flex items-center gap-2 rounded-xl bg-logo-purple px-3.5 py-2 text-xs font-bold text-white transition hover:bg-logo-purple-light"
                >
                  <span>Central de Negociações</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Filtros de status */}
            <div className="mt-3 flex flex-wrap gap-2">
              {(() => {
                const tradeInProposalsCount = adminProposals.filter(
                  (p) => p.negotiation.modality === 'trade_in_plus_cash' && p.tradeInVehicle
                ).length;
                const pendingTradeInsCount = adminProposals.filter(
                  (p) =>
                    p.negotiation.modality === 'trade_in_plus_cash' &&
                    p.tradeInVehicle &&
                    !p.negotiation.adminStage
                ).length;
                return [
                  {
                    id: 'all' as const,
                    label: `Todos (${adminVehicles.length + tradeInProposalsCount})`,
                  },
                  {
                    id: 'pending' as const,
                    label: `Pendentes (${
                      adminVehicles.filter((v) => v.moderationStatus === 'pending').length +
                      pendingTradeInsCount
                    })`,
                  },
                  {
                    id: 'permutas' as const,
                    label: `Veículos de Permuta (${tradeInProposalsCount})`,
                  },
                  {
                    id: 'approved' as const,
                    label: `Aprovados (${adminVehicles.filter((v) => (v.moderationStatus ?? 'approved') === 'approved').length})`,
                  },
                  {
                    id: 'paused' as const,
                    label: `Pausados (${adminVehicles.filter((v) => v.moderationStatus === 'paused').length})`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      statusFilter === f.id
                        ? 'bg-logo-purple text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ));
              })()}
            </div>
          </section>

          {/* Caixas de 1024 x 268 px: Anúncios + Veículos da Permuta (mesmo formato) */}
          {loadingVehicles && adminVehicles.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Carregando anúncios para monitoramento...
            </div>
          ) : (
            (() => {
              const visibleTradeIns = adminProposals.filter((p) => {
                if (p.negotiation.modality !== 'trade_in_plus_cash' || !p.tradeInVehicle) {
                  return false;
                }
                if (statusFilter === 'all' || statusFilter === 'permutas') return true;
                if (statusFilter === 'pending') return !p.negotiation.adminStage;
                return false;
              });

              const visible =
                statusFilter === 'permutas'
                  ? []
                  : adminVehicles.filter((v) =>
                      statusFilter === 'all'
                        ? true
                        : (v.moderationStatus ?? 'approved') === statusFilter
                    );

              if (visible.length === 0 && visibleTradeIns.length === 0) {
                return (
                  <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs font-semibold text-slate-500">
                    Nenhum anúncio ou veículo de permuta nesta fila no momento.
                  </div>
                );
              }
              return (
                <div className="space-y-4">
                  {/* VEÍCULOS DA PERMUTA (mesmo formato do anúncio, com selo "Veículo da Permuta" no canto superior direito) */}
                  {visibleTradeIns.map((item) => {
                    const neg = item.negotiation;
                    const tiv = item.tradeInVehicle!;
                    const photos = item.tradeInImages.filter(Boolean);
                    const plateCheck = plateChecks[neg.id] ?? {
                      status: 'idle' as const,
                      platesFound: 0,
                      photosWithPlates: [],
                    };
                    const isForwarded = Boolean(neg.adminStage);

                    return (
                      <article
                        key={`permuta-${neg.id}`}
                        className="flex w-full max-w-[1024px] flex-col overflow-hidden rounded-2xl border-2 border-logo-purple/40 bg-white shadow-xs md:h-[268px] md:flex-row"
                      >
                        {/* METADE ESQUERDA (512 x 268): até 12 fotos 4x3 do Veículo da Permuta */}
                        <div className="grid h-[220px] w-full shrink-0 grid-cols-4 grid-rows-3 gap-1 bg-slate-900 p-1.5 md:h-full md:w-1/2">
                          {Array.from({ length: 12 }, (_, idx) => {
                            const url = photos[idx];
                            const hadPlateMasked = plateCheck.photosWithPlates.includes(idx);
                            return url ? (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setZoomedPhotoUrl(url)}
                                className="group relative h-full w-full overflow-hidden rounded border border-white/15 bg-black"
                                title={`Ampliar foto ${idx + 1} do veículo da permuta`}
                              >
                                <img
                                  src={url}
                                  alt={`Permuta Foto ${idx + 1} - ${tiv.brand} ${tiv.model}`}
                                  className="h-full w-full object-cover transition group-hover:scale-105"
                                />
                                {hadPlateMasked && (
                                  <span className="absolute left-0.5 top-0.5 rounded bg-logo-green px-1 py-0.5 text-[8px] font-black uppercase text-logo-purple-950 shadow-xs">
                                    Placa coberta
                                  </span>
                                )}
                                <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[9px] font-bold text-white">
                                  {idx + 1}
                                </span>
                              </button>
                            ) : (
                              <div
                                key={idx}
                                className="flex h-full w-full items-center justify-center rounded border border-dashed border-white/15 bg-slate-800/60 text-[9px] font-semibold text-slate-500"
                              >
                                {idx + 1}
                              </div>
                            );
                          })}
                        </div>

                        {/* METADE DIREITA (512 x 268): Veículo da Permuta + Placa + Encaminhar Proposta */}
                        <div className="flex min-w-0 flex-1 flex-col justify-between p-3 md:h-full md:w-1/2">
                          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <h3 className="truncate text-sm font-extrabold text-slate-900">
                                {tiv.brand} {tiv.model} {tiv.version}
                              </h3>
                              <div className="flex shrink-0 items-center gap-1">
                                <span className="rounded-full bg-logo-purple px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-logo-green">
                                  Veículo da Permuta
                                </span>
                                {isForwarded && (
                                  <span className="rounded-full bg-logo-green px-2 py-0.5 text-[10px] font-extrabold uppercase text-logo-purple-950">
                                    Encaminhada
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Status da Verificação e Cobertura de Placa */}
                            <div
                              className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[10.5px] font-bold ${
                                plateCheck.status === 'checking'
                                  ? 'bg-uva-50 text-logo-purple'
                                  : plateCheck.status === 'masked'
                                    ? 'bg-logo-green/25 text-logo-purple-950'
                                    : plateCheck.status === 'clean'
                                      ? 'bg-emerald-50 text-emerald-800'
                                      : plateCheck.status === 'error'
                                        ? 'bg-red-50 text-red-700'
                                        : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-1.5 truncate">
                                {plateCheck.status === 'checking' ? (
                                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                                ) : plateCheck.status === 'masked' ||
                                  plateCheck.status === 'clean' ? (
                                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                                )}
                                <span className="truncate">
                                  {plateCheck.status === 'checking'
                                    ? `Verificando e cobrindo placas (${plateCheck.progress ?? '...'})`
                                    : plateCheck.status === 'masked'
                                      ? `${plateCheck.platesFound} placa(s) coberta(s) • Apto p/ encaminhar`
                                      : plateCheck.status === 'clean'
                                        ? 'Nenhuma placa aparente • Apto p/ encaminhar'
                                        : plateCheck.status === 'error'
                                          ? `Erro: ${plateCheck.error}`
                                          : 'Revise dados e cubra placas antes de encaminhar'}
                                </span>
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-slate-700 sm:grid-cols-3">
                              <span>
                                <strong>Ano:</strong> {tiv.manufactureYear}
                              </span>
                              <span>
                                <strong>KM:</strong> {tiv.mileage.toLocaleString('pt-BR')} km
                              </span>
                              <span>
                                <strong>Comb.:</strong> {tiv.fuel}
                              </span>
                              <span>
                                <strong>Câmbio:</strong> {tiv.transmission}
                              </span>
                              <span className="col-span-2 truncate">
                                <strong>Local:</strong> {tiv.city}/{tiv.state}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-50 p-1.5 text-[11px]">
                              <div>
                                <span className="block text-[9px] font-bold uppercase text-slate-500">
                                  Veículo da Permuta
                                </span>
                                <strong className="text-slate-900">
                                  {formatBRL(tiv.declaredValue)}
                                </strong>
                              </div>
                              <div>
                                <span className="block text-[9px] font-bold uppercase text-slate-500">
                                  + Volta em Dinheiro
                                </span>
                                <strong className="text-emerald-700">
                                  {formatBRL(item.offer?.cashComplement ?? 0)}
                                </strong>
                              </div>
                            </div>

                            <div className="space-y-0.5 text-[11px] text-slate-600">
                              <p className="truncate text-logo-purple">
                                <strong>Para o anúncio:</strong>{' '}
                                {item.vehicle
                                  ? `${item.vehicle.brand} ${item.vehicle.model} (${item.vehicle.manufactureYear})`
                                  : neg.code}
                              </p>
                              <p className="truncate">
                                <strong>Anunciante (recebe):</strong>{' '}
                                {item.seller?.fullName || neg.sellerId}{' '}
                                {item.seller?.whatsapp ? `• ${item.seller.whatsapp}` : ''}
                              </p>
                              <p className="truncate">
                                <strong>Proponente (envia):</strong>{' '}
                                {item.buyer?.fullName || neg.buyerId}{' '}
                                {item.buyer?.whatsapp ? `• ${item.buyer.whatsapp}` : ''}
                              </p>
                            </div>
                          </div>

                          {/* Botões: Cobrir Placa, Encaminhar Proposta (Site + Aviso WhatsApp), Ver Sala, Deletar */}
                          <div className="mt-2 grid shrink-0 grid-cols-2 gap-1.5 border-t border-slate-100 pt-2 sm:grid-cols-4">
                            <button
                              type="button"
                              disabled={
                                plateCheck.status === 'checking' || busyProposalId === neg.id
                              }
                              onClick={() => handleVerifyTradeInPlates(item)}
                              className="inline-flex items-center justify-center gap-1 rounded-lg bg-logo-purple px-2 py-1.5 text-[10.5px] font-extrabold text-white transition hover:bg-logo-purple-light disabled:opacity-50"
                              title="Verificar e cobrir placas nas fotos do veículo da permuta"
                            >
                              {plateCheck.status === 'checking' ? (
                                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                              ) : (
                                <ScanSearch className="h-3.5 w-3.5 shrink-0" />
                              )}
                              <span className="truncate">
                                {plateCheck.status === 'checking' ? 'Checando...' : 'Cobrir Placa'}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={busyProposalId === neg.id}
                              onClick={() => handleForwardTradeInProposal(item)}
                              className="col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-logo-green px-2 py-1.5 text-[11px] font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover disabled:opacity-50"
                              title="Libera no ambiente de negociação do site e abre o WhatsApp do anunciante com aviso + link"
                            >
                              <Send className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">
                                {isForwarded
                                  ? 'Reenviar Aviso WhatsApp'
                                  : 'Encaminhar Proposta'}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={busyProposalId === neg.id}
                              onClick={() => handleDeleteProposal(neg.id, neg.code)}
                              className="inline-flex items-center justify-center gap-1 rounded-lg bg-red-600 px-2 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-red-700 disabled:opacity-45"
                            >
                              <Trash2 className="h-3.5 w-3.5 shrink-0" />
                              <span>Deletar</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}

                  {visible.map((v) => {
                    const photos =
                      v.images && v.images.length > 0
                        ? v.images
                        : v.imageUrl
                          ? [v.imageUrl]
                          : [];
                    const modStatus = v.moderationStatus ?? 'approved';
                    const isProperty =
                      v.listingType === 'property' ||
                      ['Residências', 'Comerciais', 'Rurais'].includes(v.category ?? '');
                    const plateCheck = plateChecks[v.id] ?? {
                      status: 'idle' as const,
                      platesFound: 0,
                      photosWithPlates: [],
                    };
                    const isReadyToApprove =
                      isProperty ||
                      modStatus === 'approved' ||
                      plateCheck.status === 'clean' ||
                      plateCheck.status === 'masked';
                    const phoneDigits = (v.sellerWhatsapp ?? '').replace(/\D/g, '');
                    const waUrl = phoneDigits
                      ? buildDirectWhatsAppUrl(
                          phoneDigits,
                          `Olá ${v.sellerName || ''}, aqui é a moderação da Proposta Casada sobre o seu anúncio ${v.brand} ${v.model} (${v.manufactureYear}).`
                        )
                      : null;

                    return (
                      <article
                        key={v.id}
                        className="flex w-full max-w-[1024px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:h-[268px] md:flex-row"
                      >
                        {/* METADE ESQUERDA (512 x 268): 12 fotos aparentes em 4 colunas x 3 linhas */}
                        <div className="grid h-[220px] w-full shrink-0 grid-cols-4 grid-rows-3 gap-1 bg-slate-900 p-1.5 md:h-full md:w-1/2">
                          {Array.from({ length: 12 }, (_, idx) => {
                            const url = photos[idx];
                            const hadPlateMasked = plateCheck.photosWithPlates.includes(idx);
                            return url ? (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setZoomedPhotoUrl(url)}
                                className="group relative h-full w-full overflow-hidden rounded border border-white/15 bg-black"
                                title={`Ampliar foto ${idx + 1}`}
                              >
                                <img
                                  src={url}
                                  alt={`Foto ${idx + 1} - ${v.brand} ${v.model}`}
                                  className="h-full w-full object-cover transition group-hover:scale-105"
                                />
                                {hadPlateMasked && (
                                  <span className="absolute left-0.5 top-0.5 rounded bg-logo-green px-1 py-0.5 text-[8px] font-black uppercase text-logo-purple-950 shadow-xs">
                                    Placa coberta
                                  </span>
                                )}
                                <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[9px] font-bold text-white">
                                  {idx + 1}
                                </span>
                              </button>
                            ) : (
                              <div
                                key={idx}
                                className="flex h-full w-full items-center justify-center rounded border border-dashed border-white/15 bg-slate-800/60 text-[9px] font-semibold text-slate-500"
                              >
                                {idx + 1}
                              </div>
                            );
                          })}
                        </div>

                        {/* METADE DIREITA (512 x 268): Todas as informações do cadastro + Status Placa + Botões de ação */}
                        <div className="flex min-w-0 flex-1 flex-col justify-between p-3 md:h-full md:w-1/2">
                          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <h3 className="truncate text-sm font-extrabold text-slate-900">
                                {v.brand} {v.model} {v.version}
                              </h3>
                              <span
                                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                  modStatus === 'pending'
                                    ? 'bg-amber-100 text-amber-800'
                                    : modStatus === 'paused'
                                      ? 'bg-slate-200 text-slate-700'
                                      : 'bg-logo-green text-logo-purple-950'
                                }`}
                              >
                                {modStatus === 'pending'
                                  ? 'Aguardando Aprovação'
                                  : modStatus === 'paused'
                                    ? 'Pausado'
                                    : 'Aprovado no Feed'}
                              </span>
                            </div>

                            {/* Status da Verificação e Cobertura de Placa */}
                            {!isProperty && (
                              <div
                                className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[10.5px] font-bold ${
                                  plateCheck.status === 'checking'
                                    ? 'bg-uva-50 text-logo-purple'
                                    : plateCheck.status === 'masked'
                                      ? 'bg-logo-green/25 text-logo-purple-950'
                                      : plateCheck.status === 'clean'
                                        ? 'bg-emerald-50 text-emerald-800'
                                        : plateCheck.status === 'error'
                                          ? 'bg-red-50 text-red-700'
                                          : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-1.5 truncate">
                                  {plateCheck.status === 'checking' ? (
                                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                                  ) : plateCheck.status === 'masked' ||
                                    plateCheck.status === 'clean' ? (
                                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                                  ) : (
                                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                                  )}
                                  <span className="truncate">
                                    {plateCheck.status === 'checking'
                                      ? `Verificando e cobrindo placas (${plateCheck.progress ?? '...'})`
                                      : plateCheck.status === 'masked'
                                        ? `${plateCheck.platesFound} placa(s) aparente(s) coberta(s) • Apto p/ liberar`
                                        : plateCheck.status === 'clean'
                                          ? 'Nenhuma placa aparente • Apto p/ liberar'
                                          : plateCheck.status === 'error'
                                            ? `Erro: ${plateCheck.error}`
                                            : 'Verifique placas nas fotos para liberar no site'}
                                  </span>
                                </span>
                              </div>
                            )}

                            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-slate-700 sm:grid-cols-3">
                              <span>
                                <strong>Cat:</strong> {v.category || 'Carros'}
                              </span>
                              <span>
                                <strong>Ano:</strong> {v.manufactureYear}
                              </span>
                              <span>
                                <strong>KM:</strong> {v.mileage.toLocaleString('pt-BR')} km
                              </span>
                              <span>
                                <strong>Motor:</strong> {v.engine || '—'}
                              </span>
                              <span>
                                <strong>Câmbio:</strong> {v.transmission}
                              </span>
                              <span>
                                <strong>Tração:</strong> {v.traction || '—'}
                              </span>
                              <span>
                                <strong>Comb.:</strong> {v.fuel}
                              </span>
                              <span className="col-span-2 truncate">
                                <strong>Local:</strong> {v.city}/{v.state}
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-50 p-1.5 text-[11px]">
                              <div>
                                <span className="block text-[9px] font-bold uppercase text-slate-500">
                                  FIPE
                                </span>
                                <strong className="text-slate-900">{formatBRL(v.fipePrice)}</strong>
                              </div>
                              <div>
                                <span className="block text-[9px] font-bold uppercase text-slate-500">
                                  Pedido
                                </span>
                                <strong className="text-logo-purple">
                                  {formatBRL(v.askingPrice)}
                                </strong>
                              </div>
                              <div>
                                <span className="block text-[9px] font-bold uppercase text-slate-500">
                                  Mín. Aceito
                                </span>
                                <strong className="text-emerald-700">
                                  {formatBRL(v.minConfidentialPrice)}
                                </strong>
                              </div>
                            </div>

                            <div className="space-y-0.5 text-[11px] text-slate-600">
                              <p className="truncate">
                                <strong>Anunciante:</strong> {v.sellerName || v.sellerId}{' '}
                                {v.sellerWhatsapp ? `• ${v.sellerWhatsapp}` : '• Sem WhatsApp no perfil'}
                              </p>
                              {v.desiredTradeIn && (
                                <p className="truncate text-logo-purple">
                                  <strong>Aceito na troca:</strong> {v.desiredTradeIn}
                                </p>
                              )}
                              {v.description && (
                                <p className="line-clamp-2 text-[10px] text-slate-500">
                                  <strong>Acessórios/Info:</strong> {v.description}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Botões: Verificar Placas, WhatsApp, Aprovar, Pausar, Deletar */}
                          <div className="mt-2 grid shrink-0 grid-cols-2 gap-1.5 border-t border-slate-100 pt-2 sm:grid-cols-5">
                            {!isProperty ? (
                              <button
                                type="button"
                                disabled={plateCheck.status === 'checking' || busyVehicleId === v.id}
                                onClick={() => handleVerifyVehiclePlates(v)}
                                className="inline-flex items-center justify-center gap-1 rounded-lg bg-logo-purple px-2 py-1.5 text-[10.5px] font-extrabold text-white transition hover:bg-logo-purple-light disabled:opacity-50"
                                title="Verificar placas nas fotos e cobrir automaticamente com tarja preta"
                              >
                                {plateCheck.status === 'checking' ? (
                                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                                ) : (
                                  <ScanSearch className="h-3.5 w-3.5 shrink-0" />
                                )}
                                <span className="truncate">
                                  {plateCheck.status === 'checking'
                                    ? 'Checando...'
                                    : plateCheck.status === 'clean' ||
                                        plateCheck.status === 'masked'
                                      ? 'Reverificar'
                                      : 'Cobrir Placa'}
                                </span>
                              </button>
                            ) : (
                              <span className="inline-flex items-center justify-center rounded-lg bg-slate-100 px-2 py-1.5 text-[10px] font-bold text-slate-500">
                                Imóvel
                              </span>
                            )}

                            {waUrl ? (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-emerald-700"
                                title="Conversar no WhatsApp com o anunciante"
                              >
                                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                                <span>WhatsApp</span>
                              </a>
                            ) : (
                              <button
                                type="button"
                                disabled
                                className="inline-flex cursor-not-allowed items-center justify-center gap-1 rounded-lg bg-slate-200 px-2 py-1.5 text-[11px] font-bold text-slate-500"
                                title="Anunciante ainda não cadastrou WhatsApp no perfil"
                              >
                                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                                <span>Sem Zap</span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={busyVehicleId === v.id || modStatus === 'approved'}
                              onClick={() => {
                                if (!isReadyToApprove) {
                                  const ok = window.confirm(
                                    'As placas deste veículo ainda não foram verificadas automaticamente pela API. Deseja aprovar manualmente para o site mesmo assim?'
                                  );
                                  if (!ok) return;
                                }
                                handleModerateVehicle(v.id, 'approve');
                              }}
                              title={
                                !isReadyToApprove
                                  ? 'Placas não verificadas automaticamente — clique para aprovar manualmente'
                                  : 'Aprovar e liberar anúncio no site'
                              }
                              className="inline-flex items-center justify-center gap-1 rounded-lg bg-logo-green px-2 py-1.5 text-[11px] font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                              <span>Aprovar</span>
                            </button>

                            <button
                              type="button"
                              disabled={busyVehicleId === v.id || modStatus === 'paused'}
                              onClick={() => handleModerateVehicle(v.id, 'pause')}
                              className="inline-flex items-center justify-center gap-1 rounded-lg bg-amber-100 px-2 py-1.5 text-[11px] font-extrabold text-amber-900 transition hover:bg-amber-200 disabled:opacity-45"
                            >
                              <PauseCircle className="h-3.5 w-3.5 shrink-0" />
                              <span>Pausar</span>
                            </button>

                            <div className="flex flex-col gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewingTextVehicle(v);
                                  setDraftReviewText(v.sellerNotes ?? '');
                                }}
                                className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10px] font-extrabold transition ${
                                  v.textReviewed
                                    ? 'bg-logo-green text-logo-purple-950 hover:bg-logo-green-hover'
                                    : v.sellerNotes &&
                                        detectPIIAndContactLeaks(v.sellerNotes).isSuspicious
                                      ? 'bg-red-100 text-red-800 ring-1 ring-red-400 hover:bg-red-200'
                                      : 'bg-uva-100 text-logo-purple hover:bg-uva-200'
                                }`}
                                title={
                                  v.textReviewed
                                    ? 'Texto revisado (clique para ver ou editar novamente)'
                                    : 'Abrir caixa de 600 caracteres para ler e revisar o texto do anunciante'
                                }
                              >
                                <FileText className="h-3 w-3 shrink-0" />
                                <span className="truncate">
                                  {v.textReviewed ? 'Texto revisado' : 'Revisar texto'}
                                </span>
                              </button>

                              <button
                                type="button"
                                disabled={busyVehicleId === v.id}
                                onClick={() => handleModerateVehicle(v.id, 'delete')}
                                className="inline-flex items-center justify-center gap-1 rounded-lg bg-red-600 px-2 py-1 text-[10.5px] font-extrabold text-white transition hover:bg-red-700 disabled:opacity-45"
                              >
                                <Trash2 className="h-3 w-3 shrink-0" />
                                <span>Deletar</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              );
            })()
          )}
        </div>
      )}

      {activeTab === 'propostas' && (
        <div className="space-y-4">
          {/* Cabeçalho de Propostas */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <ArrowLeftRight className="h-5 w-5 text-logo-purple" />
                  Propostas Enviadas aos Anunciantes
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Acompanhe todas as propostas de troca e à vista, com contato direto no WhatsApp do anunciante e de quem propôs.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={loadAdminProposals}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingProposals ? 'animate-spin' : ''}`} />
                  Atualizar
                </button>
                <Link
                  href="/admin/negociacoes"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-logo-purple px-3 py-2 text-xs font-bold text-white transition hover:bg-logo-purple-light"
                >
                  Moderação de Mensagens
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', label: `Todas (${adminProposals.length})` },
                  {
                    id: 'trade_in_plus_cash',
                    label: `Permuta (${
                      adminProposals.filter((p) => p.negotiation.modality === 'trade_in_plus_cash')
                        .length
                    })`,
                  },
                  {
                    id: 'cash_only',
                    label: `No Dinheiro (${
                      adminProposals.filter((p) => p.negotiation.modality === 'cash_only').length
                    })`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setProposalFilter(f.id)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    proposalFilter === f.id
                      ? 'bg-logo-purple text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </section>

          {/* Lista de Caixas 1024 x 150 divididas em 3 partes iguais */}
          {loadingProposals && adminProposals.length === 0 ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Carregando propostas...
            </section>
          ) : (
            (() => {
              const filtered = adminProposals.filter((p) =>
                proposalFilter === 'all' ? true : p.negotiation.modality === proposalFilter
              );
              if (filtered.length === 0) {
                return (
                  <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                    Nenhuma proposta encontrada nesta categoria.
                  </section>
                );
              }

              const statusLabels: Record<string, { label: string; cls: string }> = {
                open: { label: 'Aberta', cls: 'bg-sky-100 text-sky-800' },
                counteroffer: { label: 'Contraproposta', cls: 'bg-amber-100 text-amber-800' },
                accepted_pending_confirmation: {
                  label: 'Aguard. Confirmação',
                  cls: 'bg-purple-100 text-purple-800',
                },
                ACORDO_CONFIRMADO: {
                  label: 'Acordo Confirmado',
                  cls: 'bg-emerald-100 text-emerald-800',
                },
                completed: { label: 'Concluída', cls: 'bg-emerald-100 text-emerald-800' },
                cancelled: { label: 'Cancelada', cls: 'bg-slate-200 text-slate-700' },
                rejected: { label: 'Recusada', cls: 'bg-red-100 text-red-700' },
              };

              const buildWhatsAppLink = (rawPhone?: string, text?: string) => {
                const url = buildDirectWhatsAppUrl(rawPhone, text);
                return url === '#' ? '' : url;
              };

              return (
                <div className="space-y-3">
                  {filtered.map((item) => {
                    const { negotiation, vehicle, seller, buyer, offer, tradeInVehicle, tradeInImages } =
                      item;
                    const advertisedPhotos = vehicle
                      ? (vehicle.images && vehicle.images.length > 0
                          ? vehicle.images
                          : vehicle.imageUrl
                            ? [vehicle.imageUrl]
                            : []
                        )
                      : [];
                    const isTradeIn = negotiation.modality === 'trade_in_plus_cash';
                    const statusBadge = statusLabels[negotiation.status] ?? {
                      label: negotiation.status,
                      cls: 'bg-slate-100 text-slate-700',
                    };

                    const sellerWa = buildWhatsAppLink(
                      seller?.whatsapp || seller?.phone,
                      `Olá${seller?.fullName ? ` ${seller.fullName}` : ''}, falo da moderação Proposta Casada sobre a proposta ${negotiation.code} no seu anúncio ${vehicle ? `${vehicle.brand} ${vehicle.model}` : ''}.`
                    );
                    const buyerWa = buildWhatsAppLink(
                      buyer?.whatsapp || buyer?.phone,
                      `Olá${buyer?.fullName ? ` ${buyer.fullName}` : ''}, falo da moderação Proposta Casada sobre a sua proposta ${negotiation.code}${vehicle ? ` para o anúncio ${vehicle.brand} ${vehicle.model}` : ''}.`
                    );

                    const totalValue =
                      negotiation.agreedTotalValue ?? offer?.totalOfferValue ?? 0;
                    const cashComplement =
                      negotiation.agreedCashComplement ?? offer?.cashComplement ?? 0;
                    const tradeInValue =
                      negotiation.agreedTradeInValue ?? tradeInVehicle?.declaredValue ?? 0;

                    const proposalMessages = item.messages ?? [];
                    const isCommOpen = openCommNegId === negotiation.id;

                    return (
                      <div
                        key={negotiation.id}
                        className="w-full max-w-[1024px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
                      >
                      <article
                        className="grid w-full grid-cols-1 md:h-[150px] md:grid-cols-3"
                      >
                        {/* PARTE 1 — ESQUERDA: Anunciante + Carro Anunciado */}
                        <div className="flex h-full items-center gap-2.5 border-b border-slate-200 p-2.5 md:border-b-0 md:border-r">
                          <MiniCarouselPhoto
                            photos={advertisedPhotos}
                            alt={
                              vehicle
                                ? `${vehicle.brand} ${vehicle.model}`
                                : 'Veículo anunciado'
                            }
                            onZoom={setZoomedPhotoUrl}
                          />
                          <div className="flex h-full min-w-0 flex-1 flex-col justify-between py-0.5">
                            <div className="min-w-0">
                              <span className="inline-block rounded bg-logo-purple/10 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-logo-purple">
                                Anunciante
                              </span>
                              <h3 className="mt-0.5 truncate text-xs font-extrabold text-slate-900">
                                {vehicle
                                  ? `${vehicle.brand} ${vehicle.model}`
                                  : 'Anúncio removido'}
                              </h3>
                              {vehicle && (
                                <>
                                  <p className="truncate text-[10px] text-slate-600">
                                    {vehicle.version}
                                  </p>
                                  <p className="truncate text-[10px] font-semibold text-slate-700">
                                    {vehicle.manufactureYear}/{vehicle.modelYear} •{' '}
                                    {vehicle.mileage.toLocaleString('pt-BR')} km
                                  </p>
                                  <p className="truncate text-[10px] font-bold text-logo-purple">
                                    FIPE: {formatBRL(vehicle.fipePrice)}
                                  </p>
                                </>
                              )}
                            </div>
                            <div className="pt-1">
                              {sellerWa ? (
                                <a
                                  href={sellerWa}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-extrabold text-white transition hover:bg-emerald-700"
                                  title={`WhatsApp do Anunciante (${seller?.fullName ?? ''})`}
                                >
                                  <MessageCircle className="h-3 w-3 shrink-0" />
                                  <span className="truncate">WhatsApp Anunciante</span>
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex w-full cursor-not-allowed items-center justify-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-400"
                                >
                                  <MessageCircle className="h-3 w-3 shrink-0" />
                                  <span>Sem WhatsApp</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* PARTE 2 — MEIO: Informações de Negociação */}
                        <div className="flex h-full flex-col justify-between border-b border-slate-200 bg-slate-50/70 px-2.5 py-2 md:border-b-0 md:border-r">
                          {/* Topo: NGC 0001 + Barra de Estágios (3 botões em 2 linhas) */}
                          <div className="flex items-center gap-1.5">
                            <span className="shrink-0 rounded-md bg-logo-purple px-1.5 py-1 text-[10px] font-black tracking-wide text-white">
                              {negotiation.code}
                            </span>
                            <div className="grid flex-1 grid-cols-3 gap-1">
                              {(
                                [
                                  { id: 'enviada_ao_cliente', label: 'Enviada ao\ncliente' },
                                  { id: 'quer_ver_o_carro', label: 'Quer ver\no carro' },
                                  { id: 'negocio_fechado', label: 'Negócio\nfechado' },
                                ] as const
                              ).map((st) => {
                                const activeStage =
                                  (negotiation.adminStage ?? 'enviada_ao_cliente') === st.id;
                                return (
                                  <button
                                    key={st.id}
                                    type="button"
                                    disabled={busyProposalId === negotiation.id}
                                    onClick={() =>
                                      void handleUpdateProposalStage(negotiation.id, st.id)
                                    }
                                    className={`whitespace-pre-line rounded-md px-1 py-0.5 text-center text-[8.5px] font-extrabold leading-[1.05] transition ${
                                      activeStage
                                        ? st.id === 'negocio_fechado'
                                          ? 'bg-emerald-600 text-white shadow-2xs'
                                          : 'bg-logo-green text-logo-purple-950 shadow-2xs'
                                        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                                    }`}
                                  >
                                    {st.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="my-auto space-y-0.5 text-[11px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-600">
                                Preço carro anúncio:
                              </span>
                              <span className="font-extrabold text-slate-900">
                                {vehicle ? formatBRL(vehicle.fipePrice) : '—'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-600">
                                Preço permuta:
                              </span>
                              <span className="font-extrabold text-logo-purple">
                                {isTradeIn ? formatBRL(tradeInValue) : '—'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 pt-0.5">
                              <span className="font-bold text-emerald-800">
                                Diferença em dinheiro:
                              </span>
                              <span className="font-black text-emerald-700">
                                {formatBRL(isTradeIn ? cashComplement : cashComplement || totalValue)}
                              </span>
                            </div>
                          </div>

                          {/* Rodapé: Data + Horário, Comunicação, Excluir e Contrato */}
                          <div className="flex items-center justify-between gap-1 border-t border-slate-200/80 pt-1 text-[9.5px]">
                            <span className="shrink-0 font-semibold text-slate-600">
                              {new Date(negotiation.createdAt).toLocaleDateString('pt-BR')}{' '}
                              {new Date(negotiation.createdAt).toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenCommNegId(isCommOpen ? null : negotiation.id);
                                  setCommFeedback('');
                                }}
                                title="Comunicação do site com as partes"
                                className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-extrabold transition ${
                                  isCommOpen
                                    ? 'bg-logo-purple text-white'
                                    : 'bg-logo-purple/10 text-logo-purple hover:bg-logo-purple/20'
                                }`}
                              >
                                <MessageCircle className="h-2.5 w-2.5" />
                                <span>{proposalMessages.length}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyProposalId === negotiation.id}
                                onClick={() =>
                                  void handleDeleteProposal(negotiation.id, negotiation.code)
                                }
                                className="inline-flex items-center gap-0.5 rounded bg-red-600 px-1.5 py-0.5 font-extrabold text-white transition hover:bg-red-700 disabled:opacity-50"
                              >
                                <Trash2 className="h-2.5 w-2.5" />
                                <span>Excluir</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setContractProposal(item)}
                                className="inline-flex items-center gap-0.5 rounded bg-logo-purple px-1.5 py-0.5 font-extrabold text-white transition hover:bg-logo-purple-light"
                              >
                                <FileText className="h-2.5 w-2.5" />
                                <span>Contrato</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* PARTE 3 — DIREITA: Proponente + Carro de Troca */}
                        <div className="flex h-full items-center gap-2.5 p-2.5">
                          {tradeInVehicle ? (
                            <MiniCarouselPhoto
                              photos={tradeInImages}
                              alt={`${tradeInVehicle.brand} ${tradeInVehicle.model}`}
                              onZoom={setZoomedPhotoUrl}
                            />
                          ) : (
                            <div className="flex h-[126px] w-[126px] shrink-0 flex-col items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-center">
                              <Banknote className="h-6 w-6 text-emerald-600" />
                              <span className="mt-1 text-[10px] font-extrabold text-emerald-800">
                                Oferta no Dinheiro
                              </span>
                            </div>
                          )}

                          <div className="flex h-full min-w-0 flex-1 flex-col justify-between py-0.5">
                            <div className="min-w-0">
                              <span className="inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-emerald-800">
                                Proponente
                              </span>
                              {tradeInVehicle ? (
                                <>
                                  <h3 className="mt-0.5 truncate text-xs font-extrabold text-slate-900">
                                    {tradeInVehicle.brand} {tradeInVehicle.model}
                                  </h3>
                                  <p className="truncate text-[10px] text-slate-600">
                                    {tradeInVehicle.version}
                                  </p>
                                  <p className="truncate text-[10px] font-semibold text-slate-700">
                                    {tradeInVehicle.manufactureYear}/{tradeInVehicle.modelYear} •{' '}
                                    {tradeInVehicle.mileage.toLocaleString('pt-BR')} km
                                  </p>
                                  <p className="truncate text-[10px] font-bold text-emerald-700">
                                    Declarado: {formatBRL(tradeInVehicle.declaredValue)}
                                  </p>
                                </>
                              ) : (
                                <>
                                  <h3 className="mt-0.5 truncate text-xs font-extrabold text-slate-900">
                                    {buyer?.fullName ?? 'Comprador'}
                                  </h3>
                                  <p className="truncate text-[10px] text-slate-600">
                                    Sem veículo na troca
                                  </p>
                                  <p className="truncate text-[10px] font-bold text-emerald-700">
                                    Oferta: {formatBRL(totalValue)}
                                  </p>
                                </>
                              )}
                            </div>

                            <div className="pt-1">
                              {buyerWa ? (
                                <a
                                  href={buyerWa}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-extrabold text-white transition hover:bg-emerald-700"
                                  title={`WhatsApp do Proponente (${buyer?.fullName ?? ''})`}
                                >
                                  <MessageCircle className="h-3 w-3 shrink-0" />
                                  <span className="truncate">WhatsApp Proponente</span>
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex w-full cursor-not-allowed items-center justify-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-400"
                                >
                                  <MessageCircle className="h-3 w-3 shrink-0" />
                                  <span>Sem WhatsApp</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </article>

                      {/* Caixa de comunicação entre o site e as partes */}
                      {isCommOpen && (
                        <div className="border-t border-slate-200 bg-slate-50 p-3.5">
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <h4 className="text-xs font-extrabold text-logo-purple">
                              Comunicação do Site — {negotiation.code}
                            </h4>
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <span className="font-semibold text-slate-600">Enviar para:</span>
                              {(
                                [
                                  { id: 'both', label: 'Ambas as partes' },
                                  { id: 'seller', label: 'Anunciante' },
                                  { id: 'buyer', label: 'Proponente' },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setCommTarget(opt.id)}
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                                    commTarget === opt.id
                                      ? 'bg-logo-purple text-white'
                                      : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="mb-2.5 max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2.5">
                            {proposalMessages.length === 0 ? (
                              <p className="text-center text-[11px] text-slate-400">
                                Nenhuma mensagem registrada nesta negociação ainda.
                              </p>
                            ) : (
                              proposalMessages.map((m) => (
                                <div
                                  key={m.id}
                                  className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-extrabold text-logo-purple">
                                      {m.senderAlias}
                                    </span>
                                    <span className="text-[10px] text-slate-400">
                                      {new Date(m.createdAt).toLocaleString('pt-BR')}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-slate-700">{m.messageText}</p>
                                </div>
                              ))
                            )}
                          </div>

                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              type="text"
                              value={commText}
                              onChange={(e) => setCommText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  void handleSendAdminMessage(negotiation.id);
                                }
                              }}
                              placeholder={`Escreva uma mensagem do site sobre ${negotiation.code}...`}
                              className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-logo-purple focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={sendingComm || !commText.trim()}
                              onClick={() => void handleSendAdminMessage(negotiation.id)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-logo-purple px-4 py-2 text-xs font-extrabold text-white transition hover:bg-logo-purple-light disabled:opacity-50"
                            >
                              <Send className="h-3.5 w-3.5" />
                              {sendingComm ? 'Enviando...' : 'Enviar'}
                            </button>
                          </div>
                          {commFeedback && (
                            <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">
                              {commFeedback}
                            </p>
                          )}
                        </div>
                      )}
                      </div>
                    );
                  })}
                </div>
              );
            })()
          )}
        </div>
      )}

      {activeTab === 'banners' && (
        <div className="space-y-5">
          {/* Dispositivo para Importar Banner */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <ImageIcon className="h-5 w-5 text-logo-purple" />
              Importar Banner (764 × 180 px • {newPlacement === 'feed' ? 'Feed Segmentado' : 'Topo Principal'})
            </h2>

            <form onSubmit={handleAddBanner} className="mt-4 space-y-4">
              {/* Local e Segmentação do Banner */}
              <div className="rounded-xl border border-logo-purple/20 bg-uva-50/40 p-3.5 space-y-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-logo-purple">
                  Local e Segmentação do Banner
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-700">
                      Local de Exibição
                    </label>
                    <select
                      value={newPlacement}
                      onChange={(e) => {
                        const val = e.target.value as BannerPlacement;
                        setNewPlacement(val);
                        if (val === 'top') {
                          setNewBannerCategory('');
                          setNewBannerSubcategory('');
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-logo-purple focus:outline-none"
                    >
                      <option value="feed">Feed Segmentado (764 × 180)</option>
                      <option value="top">Topo Principal (764 × 180)</option>
                    </select>
                  </div>

                  {newPlacement === 'feed' && (
                    <>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Seção Principal
                        </label>
                        <select
                          value={newListingType}
                          onChange={(e) => {
                            const val = e.target.value as BannerListingScope;
                            setNewListingType(val);
                            setNewBannerCategory('');
                            setNewBannerSubcategory('');
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:outline-none"
                        >
                          <option value="vehicle">Carros / Veículos (Página Principal)</option>
                          <option value="property">Imóveis (Página Principal)</option>
                          <option value="all">Geral (Todas as Páginas)</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Categoria (opcional)
                        </label>
                        <select
                          value={newBannerCategory}
                          disabled={newListingType === 'all'}
                          onChange={(e) => {
                            setNewBannerCategory(e.target.value);
                            setNewBannerSubcategory('');
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:outline-none disabled:opacity-50"
                        >
                          <option value="">
                            {newListingType === 'property'
                              ? 'Página Principal de Imóveis'
                              : newListingType === 'vehicle'
                                ? 'Página Principal de Carros'
                                : 'Todas'}
                          </option>
                          {PRODUCT_CATEGORIES.filter((cat) => {
                            const isProp = ['Residências', 'Comerciais', 'Rurais'].includes(cat);
                            return newListingType === 'property' ? isProp : !isProp;
                          }).map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                          Subcategoria (opcional)
                        </label>
                        <select
                          value={newBannerSubcategory}
                          disabled={!newBannerCategory}
                          onChange={(e) => setNewBannerSubcategory(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:outline-none disabled:opacity-50"
                        >
                          <option value="">Todas da categoria</option>
                          {(newBannerCategory ? CATEGORY_SUBCATEGORIES[newBannerCategory] ?? [] : []).map(
                            (sub) => (
                              <option key={sub} value={sub}>
                                {sub}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                    </>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Título do Banner
                  </label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Ex: Campanha Troca Segura"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-logo-purple focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Link ao clicar (opcional)
                  </label>
                  <input
                    type="text"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="Ex: /anunciar ou https://..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-logo-purple focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Move className="h-3.5 w-3.5 text-logo-purple" />
                    Tipo de Movimento
                  </label>
                  <select
                    value={newTransition}
                    onChange={(e) => setNewTransition(e.target.value as BannerTransitionType)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                  >
                    <option value="top-to-bottom">De cima para baixo</option>
                    <option value="side-to-side">De um lado para o outro</option>
                    <option value="fade">Suave (Fade)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Clock className="h-3.5 w-3.5 text-logo-purple" />
                    Temporizador (segundos)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={newDuration}
                    onChange={(e) => setNewDuration(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImportFile}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl border border-logo-purple bg-uva-50 px-4 py-2 text-xs font-bold text-logo-purple transition hover:bg-uva-100"
                >
                  <Upload className="h-4 w-4" />
                  Importar imagem do computador
                </button>

                <span className="text-[11px] text-slate-400">ou</span>

                <input
                  type="text"
                  value={newImageUrl.startsWith('data:') ? '' : newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="Cole a URL da imagem..."
                  className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-logo-purple focus:bg-white focus:outline-none"
                />
              </div>

              {newImageUrl && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-logo-purple">
                      Grade 764 × 180 px — Arraste a imagem para posicionar
                    </span>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                        <ZoomIn className="h-3.5 w-3.5 text-logo-purple" />
                        <span>Zoom ({Math.round(zoom * 100)}%)</span>
                        <input
                          type="range"
                          min={0.3}
                          max={2.5}
                          step={0.02}
                          value={zoom}
                          onChange={(e) => setZoom(Number(e.target.value))}
                          className="w-28 accent-logo-purple"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setPanX(0);
                          setPanY(0);
                          setZoom(1);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Centralizar
                      </button>
                    </div>
                  </div>

                  {/* Grade interativa proporcional padrão 764 x 180 px */}
                  <div
                    ref={previewFrameRef}
                    onPointerDown={handleFramePointerDown}
                    onPointerMove={handleFramePointerMove}
                    onPointerUp={handleFramePointerUp}
                    onPointerCancel={handleFramePointerUp}
                    className="relative aspect-[764/180] w-full max-w-[764px] cursor-grab touch-none select-none overflow-hidden rounded-2xl border-2 border-dashed border-logo-purple/60 bg-white active:cursor-grabbing"
                  >
                    {(() => {
                      const frameW = previewFrameRef.current?.clientWidth || 764;
                      const frameH = previewFrameRef.current?.clientHeight || 180;
                      const natW = imgNaturalSize?.w || 764;
                      const natH = imgNaturalSize?.h || 180;
                      const baseScale = Math.max(frameW / natW, frameH / natH);
                      const scale = baseScale * zoom;
                      const drawW = natW * scale;
                      const drawH = natH * scale;
                      const maxOffsetX = Math.abs(drawW - frameW) / 2;
                      const maxOffsetY = Math.abs(drawH - frameH) / 2;
                      const tx = panX * maxOffsetX;
                      const ty = panY * maxOffsetY;

                      return (
                        <img
                          src={newImageUrl}
                          alt="Pré-visualização do banner na grade 764 x 180"
                          draggable={false}
                          onLoad={(e) => {
                            setImgNaturalSize({
                              w: e.currentTarget.naturalWidth || 764,
                              h: e.currentTarget.naturalHeight || 180,
                            });
                          }}
                          style={{
                            width: `${drawW}px`,
                            height: `${drawH}px`,
                            maxWidth: 'none',
                            transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px))`,
                          }}
                          className="pointer-events-none absolute left-1/2 top-1/2 object-cover"
                        />
                      );
                    })()}

                    {/* Linhas de grade 764 x 180 */}
                    <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                      <div className="border-r border-b border-white/25" />
                      <div className="border-r border-b border-white/25" />
                      <div className="border-b border-white/25" />
                      <div className="border-r border-b border-white/25" />
                      <div className="border-r border-b border-white/25" />
                      <div className="border-b border-white/25" />
                      <div className="border-r border-white/25" />
                      <div className="border-r border-white/25" />
                      <div />
                    </div>

                    <span className="pointer-events-none absolute bottom-2 right-2 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white">
                      764 × 180 px
                    </span>
                  </div>
                </div>
              )}

              {bannerMsg && (
                <p className="text-xs font-semibold text-logo-purple">{bannerMsg}</p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingBanner}
                  className="inline-flex items-center gap-2 rounded-xl bg-logo-purple px-5 py-2.5 text-xs font-bold text-white transition hover:bg-logo-purple-light disabled:opacity-50"
                >
                  {savingBanner ? 'Salvando...' : 'Salvar Banner'}
                </button>
              </div>
            </form>
          </section>

          {/* Lista de Banners Cadastrados com Edição de Movimento e Temporizador */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Banners Cadastrados ({banners.length})
              </h3>
              <span className="text-[11px] text-slate-500">
                Quando houver banners ativos, eles giram automaticamente no topo da página inicial.
              </span>
            </div>

            {banners.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                Nenhum banner importado ainda. O site está exibindo o banner padrão.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {/* Filtro rápido por local de hospedagem */}
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: `Todos (${banners.length})` },
                      {
                        id: 'feed-vehicle',
                        label: `Feed Carros/Veículos (${
                          banners.filter(
                            (b) => b.placement === 'feed' && b.listingType !== 'property'
                          ).length
                        })`,
                      },
                      {
                        id: 'feed-property',
                        label: `Feed Imóveis (${
                          banners.filter(
                            (b) => b.placement === 'feed' && b.listingType === 'property'
                          ).length
                        })`,
                      },
                      {
                        id: 'top',
                        label: `Topo Principal (${
                          banners.filter((b) => (b.placement ?? 'top') === 'top').length
                        })`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setBannerListFilter(tab.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                        bannerListFilter === tab.id
                          ? 'bg-logo-purple text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {banners
                  .map((b, originalIdx) => ({ b, idx: originalIdx }))
                  .filter(({ b }) => {
                    if (bannerListFilter === 'all') return true;
                    if (bannerListFilter === 'top') return (b.placement ?? 'top') === 'top';
                    if (bannerListFilter === 'feed-vehicle')
                      return b.placement === 'feed' && b.listingType !== 'property';
                    if (bannerListFilter === 'feed-property')
                      return b.placement === 'feed' && b.listingType === 'property';
                    return true;
                  })
                  .map(({ b, idx }) => (
                  <div
                    key={b.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center"
                  >
                    <div className="flex h-11 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-900 sm:h-[42px] sm:w-[172px]">
                      <img
                        src={b.imageUrl}
                        alt={b.title}
                        className="h-full w-full object-contain"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <p className="truncate text-xs font-extrabold text-slate-900">
                            {idx + 1}. {b.title}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                              (b.placement ?? 'top') === 'top'
                                ? 'bg-slate-200 text-slate-700'
                                : b.listingType === 'property'
                                  ? 'bg-uva-100 text-logo-purple'
                                  : 'bg-logo-green/35 text-logo-purple-950'
                            }`}
                          >
                            {getBannerTargetLabel(b)}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            b.active
                              ? 'bg-logo-green-100 text-logo-purple-950'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {b.active ? 'Ativo' : 'Pausado'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                          <span>Movimento:</span>
                          <select
                            value={b.transition}
                            onChange={(e) =>
                              updateBannerField(
                                b.id,
                                'transition',
                                e.target.value as BannerTransitionType
                              )
                            }
                            className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900"
                          >
                            {Object.entries(BANNER_TRANSITION_LABELS).map(([k, label]) => (
                              <option key={k} value={k}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                          <span>Tempo (s):</span>
                          <input
                            type="number"
                            min={1}
                            max={120}
                            value={b.durationSeconds}
                            onChange={(e) =>
                              updateBannerField(
                                b.id,
                                'durationSeconds',
                                Math.max(1, Math.min(120, Number(e.target.value) || 5))
                              )
                            }
                            className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveBanner(idx, -1)}
                        disabled={idx === 0}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        title="Mover para cima"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBanner(idx, 1)}
                        disabled={idx === banners.length - 1}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        title="Mover para baixo"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBannerField(b.id, 'active', !b.active)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                        title={b.active ? 'Pausar banner' : 'Ativar banner'}
                      >
                        {b.active ? (
                          <Eye className="h-3.5 w-3.5 text-logo-purple" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeBanner(b.id)}
                        className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                        title="Excluir banner"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'central-negociacoes' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Central de Negociações Monitoradas
                </h2>
                <p className="text-xs text-slate-500">
                  Acompanhamento de propostas, classificação por cor (Vermelho / Amarelo / Verde), estágios e notificações WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadCentralData()}
                className="rounded-xl bg-logo-purple px-4 py-2 text-xs font-extrabold text-white hover:bg-logo-purple-light"
              >
                {centralLoading ? 'Atualizando...' : 'Atualizar Central'}
              </button>
            </div>

            {centralData && (
              <>
                {/* 10 Indicadores em uma única linha horizontal no desktop */}
                <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-5 lg:grid-cols-10">
                  {[
                    { label: 'Negociações Ativas', value: centralData.indicators.negociacoesAtivas ?? 0, tone: 'bg-slate-50 text-slate-900' },
                    { label: 'Total Propostas', value: centralData.indicators.totalPropostasRecebidas ?? 0, tone: 'bg-slate-50 text-slate-900' },
                    { label: 'Aguard. Vendedor', value: centralData.indicators.aguardandoVendedor ?? 0, tone: 'bg-slate-50 text-slate-900' },
                    { label: 'Aguard. Comprador', value: centralData.indicators.aguardandoComprador ?? 0, tone: 'bg-slate-50 text-slate-900' },
                    { label: 'Abaixo Mínimo', value: centralData.indicators.ofertasAbaixoMinimo ?? 0, tone: 'bg-red-50 text-red-700 border-red-200' },
                    { label: 'Atingiu Mínimo', value: centralData.indicators.atingiramMinimo ?? 0, tone: 'bg-amber-50 text-amber-800 border-amber-200' },
                    { label: 'Atingiu Pedido', value: centralData.indicators.atingiramPedido ?? 0, tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
                    { label: 'Fechamento', value: centralData.indicators.emFaseFechamento ?? 0, tone: 'bg-slate-50 text-slate-900' },
                    { label: 'Concluídas', value: centralData.indicators.concluidas ?? 0, tone: 'bg-emerald-50 text-emerald-800' },
                    { label: 'Cancel./Recus.', value: centralData.indicators.canceladas ?? 0, tone: 'bg-slate-50 text-slate-600' },
                  ].map((ind) => (
                    <div
                      key={ind.label}
                      className={`flex flex-col justify-between rounded-xl border border-slate-200 p-2 text-center ${ind.tone}`}
                    >
                      <p className="text-[10px] font-bold leading-tight opacity-85">{ind.label}</p>
                      <p className="mt-1 text-base font-black">{ind.value}</p>
                    </div>
                  ))}
                </div>

                {/* Filtros */}
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    value={centralSearch}
                    onChange={(e) => setCentralSearch(e.target.value)}
                    placeholder="Buscar por código, veículo, comprador ou vendedor..."
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                  />
                  <select
                    value={centralTierFilter}
                    onChange={(e) => setCentralTierFilter(e.target.value as 'all' | ProposalColorTier)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value="all">Todas as classificações</option>
                    <option value="red">Vermelho (abaixo do mínimo)</option>
                    <option value="yellow">Amarelo (mínimo atingido)</option>
                    <option value="green">Verde (preço pedido atingido)</option>
                  </select>
                  <select
                    value={centralStageFilter}
                    onChange={(e) => setCentralStageFilter(e.target.value as 'all' | NegotiationWorkflowStage)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value="all">Todos os estágios</option>
                    {Object.entries(WORKFLOW_STAGE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Cards-Banner de 1024 x 250 px por veículo (4 colunas) */}
                <div className="mt-5 space-y-4">
                  {(() => {
                    const filteredRows = centralData.rows.filter((r) => {
                      if (centralTierFilter !== 'all' && r.colorTier !== centralTierFilter) return false;
                      if (centralStageFilter !== 'all' && r.workflowStage !== centralStageFilter) return false;
                      if (centralSearch.trim()) {
                        const q = centralSearch.toLowerCase();
                        return (
                          r.code.toLowerCase().includes(q) ||
                          r.vehicleTitle.toLowerCase().includes(q) ||
                          r.buyerAlias.toLowerCase().includes(q) ||
                          r.sellerAlias.toLowerCase().includes(q)
                        );
                      }
                      return true;
                    });

                    const groupedByVehicle = new Map<string, typeof filteredRows>();
                    for (const row of filteredRows) {
                      const list = groupedByVehicle.get(row.vehicleId) ?? [];
                      list.push(row);
                      groupedByVehicle.set(row.vehicleId, list);
                    }

                    if (groupedByVehicle.size === 0) {
                      return (
                        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                          Nenhuma negociação encontrada para os filtros selecionados.
                        </div>
                      );
                    }

                    return Array.from(groupedByVehicle.entries()).map(([vehicleId, list]) => {
                      // Maiores propostas em cima, menores descendo
                      const sortedProposals = [...list].sort(
                        (a, b) => b.latestProposalAmount - a.latestProposalAmount
                      );
                      const first = sortedProposals[0];
                      const activeProposalId =
                        selectedProposalByVehicle[vehicleId] ?? first.id;
                      const activeProposal =
                        sortedProposals.find((p) => p.id === activeProposalId) ?? first;

                      return (
                        <div
                          key={vehicleId}
                          className="mx-auto grid w-full max-w-[1024px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs sm:h-[250px] sm:grid-cols-4"
                        >
                          {/* Coluna 1 (Esquerda): Foto horizontal + dados do veículo embaixo */}
                          <div className="flex flex-col border-b border-slate-100 bg-slate-50/70 p-2.5 sm:border-r sm:border-b-0">
                            <div className="h-[96px] w-full shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
                              {first.vehiclePhoto ? (
                                <img
                                  src={first.vehiclePhoto}
                                  alt={first.vehicleTitle}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[11px] text-slate-400">
                                  Sem foto
                                </div>
                              )}
                            </div>
                            <div className="mt-2 min-w-0 space-y-0.5 text-[11px] leading-snug">
                              <p className="truncate text-xs font-extrabold text-slate-900">
                                {first.vehicleTitle}
                              </p>
                              <p className="truncate font-bold text-logo-purple">
                                FIPE: {formatBRL(first.publicPrice)}
                              </p>
                              <p className="truncate text-slate-600">
                                <strong className="text-slate-800">Aceita:</strong>{' '}
                                {first.dealTypes && first.dealTypes.length > 0
                                  ? first.dealTypes.join(', ').replace(/_/g, ' ')
                                  : 'Dinheiro ou permuta'}
                              </p>
                              <p className="truncate text-slate-600">
                                <strong className="text-slate-800">Troca por:</strong>{' '}
                                {first.desiredTradeIn || 'A combinar'}
                              </p>
                            </div>
                          </div>

                          {/* Colunas 2 e 3 (Meio): Caixa com pequenos cards das propostas (maior -> menor) */}
                          <div className="flex flex-col border-b border-slate-100 p-3 sm:col-span-2 sm:border-r sm:border-b-0">
                            <div className="mb-2 flex items-center justify-between">
                              <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700">
                                Propostas Recebidas (Maior → Menor)
                              </span>
                              <span className="text-[10px] font-semibold text-slate-400">
                                Clique para ver na 4ª coluna
                              </span>
                            </div>
                            <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
                              {sortedProposals.map((prop) => {
                                const isSelected = prop.id === activeProposal.id;
                                return (
                                  <button
                                    key={prop.id}
                                    type="button"
                                    onClick={() =>
                                      setSelectedProposalByVehicle((prev) => ({
                                        ...prev,
                                        [vehicleId]: prop.id,
                                      }))
                                    }
                                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition ${
                                      isSelected
                                        ? 'border-logo-purple bg-uva-50/70 ring-1 ring-logo-purple/30'
                                        : 'border-slate-200 bg-slate-50/60 hover:border-logo-purple/40'
                                    }`}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-[10px] font-extrabold text-logo-purple">
                                          {prop.code}
                                        </span>
                                        {(() => {
                                          const stageBadge =
                                            prop.workflowStage === 'ANUNCIO_PUBLICADO'
                                              ? {
                                                  label: '1º Etapa — Anúncio do Veículo',
                                                  cls: 'bg-sky-100 text-sky-800 border-sky-300',
                                                }
                                              : prop.workflowStage === 'NEGOCIO_ACEITO' ||
                                                  prop.workflowStage === 'CONCLUIDO'
                                                ? {
                                                    label: '3º Etapa — Fechar Negócio + Contrato',
                                                    cls: 'bg-emerald-100 text-emerald-800 border-emerald-300',
                                                  }
                                                : prop.workflowStage === 'RECUSADO' ||
                                                    prop.workflowStage === 'CONTRAPROPOSTA'
                                                  ? {
                                                      label: '4º Etapa — Solicitar Nova Proposta',
                                                      cls: 'bg-rose-100 text-rose-800 border-rose-300',
                                                    }
                                                  : prop.workflowStage === 'EM_AVALIACAO'
                                                    ? {
                                                        label: '5º Etapa — Refazer (Veículo ou R$)',
                                                        cls: 'bg-amber-100 text-amber-800 border-amber-300',
                                                      }
                                                    : {
                                                        label: '2º Etapa — Proposta Permuta + R$',
                                                        cls: 'bg-purple-100 text-purple-800 border-purple-300',
                                                      };
                                          return (
                                            <span
                                              className={`truncate rounded-md border px-1.5 py-0.5 text-[9.5px] font-extrabold ${stageBadge.cls}`}
                                            >
                                              {stageBadge.label}
                                            </span>
                                          );
                                        })()}
                                      </div>
                                      <p className="text-xs font-black text-slate-900">
                                        {formatBRL(prop.latestProposalAmount)}{' '}
                                        <span className="text-[10px] font-semibold text-slate-500">
                                          ({prop.modality === 'trade_in_plus_cash'
                                            ? 'Troca + R$'
                                            : 'Dinheiro'})
                                        </span>
                                      </p>
                                    </div>
                                    <span
                                      className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                                        prop.colorTier === 'green'
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : prop.colorTier === 'yellow'
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-red-100 text-red-700'
                                      }`}
                                    >
                                      {prop.colorTier === 'green'
                                        ? 'Verde'
                                        : prop.colorTier === 'yellow'
                                          ? 'Amarelo'
                                          : 'Vermelho'}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Coluna 4 (Direita): Visor detalhado da proposta selecionada */}
                          <div className="flex flex-col justify-between bg-slate-50/50 p-3">
                            <div className="space-y-1 text-[11px]">
                              <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                                <span className="font-bold text-slate-500">Preço FIPE:</span>
                                <span className="font-extrabold text-slate-900">
                                  {formatBRL(activeProposal.publicPrice)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                                <span className="font-bold text-slate-500">Preço Pedido:</span>
                                <span className="font-extrabold text-slate-900">
                                  {formatBRL(activeProposal.askingPrice)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                                <span className="font-bold text-slate-500">Preço Mínimo:</span>
                                <span className="font-extrabold text-red-700">
                                  {formatBRL(activeProposal.minConfidentialPrice)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                                <span className="font-bold text-slate-500">Carro Permuta:</span>
                                <span className="font-extrabold text-logo-purple">
                                  {activeProposal.tradeInValue
                                    ? formatBRL(activeProposal.tradeInValue)
                                    : '—'}
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-500">Diferença em R$:</span>
                                <span className="font-extrabold text-emerald-700">
                                  {formatBRL(activeProposal.cashComplement ?? activeProposal.latestProposalAmount)}
                                </span>
                              </div>
                            </div>

                            <div className="mt-1.5 space-y-1">
                              <div className="grid grid-cols-2 gap-1">
                                {[1, 2, 3, 4].map((n) => (
                                  <button
                                    key={n}
                                    type="button"
                                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                                  >
                                    Reservado
                                  </button>
                                ))}
                              </div>
                              <button
                                type="button"
                                disabled={advancingStage}
                                onClick={() =>
                                  void handleAdvanceCentralStage(
                                    activeProposal.id,
                                    'EM_AVALIACAO'
                                  )
                                }
                                className="w-full rounded-xl bg-logo-green px-3 py-1.5 text-[11px] font-extrabold uppercase text-logo-purple-950 transition hover:bg-logo-green-hover disabled:opacity-50"
                              >
                                Enviar proposta ao vendedor
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>

                {/* Painel de Monitoramento Interno (dentro do Admin, sem sair para tela de cliente) */}
                {(() => {
                  const selectedRow = centralData.rows.find((r) => r.id === selectedCentralRowId);
                  if (!selectedRow) return null;
                  return (
                    <div className="mt-5 rounded-2xl border-2 border-logo-purple/30 bg-uva-50/40 p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-logo-purple/15 pb-3">
                        <div>
                          <span className="rounded-full bg-logo-purple px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                            Monitoramento Admin • {selectedRow.code}
                          </span>
                          <h3 className="mt-1.5 text-base font-extrabold text-slate-900">
                            {selectedRow.vehicleTitle}
                          </h3>
                          <p className="text-xs font-semibold text-slate-600">
                            {selectedRow.buyerAlias} ↔ {selectedRow.sellerAlias}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedCentralRowId(null)}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Fechar monitoramento
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                        <div className="rounded-xl border border-slate-200 bg-white p-3">
                          <p className="text-[11px] font-bold text-slate-500">Valor Público (FIPE)</p>
                          <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                            {formatBRL(selectedRow.publicPrice)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-3">
                          <p className="text-[11px] font-bold text-slate-500">Última Proposta</p>
                          <p className="mt-0.5 text-sm font-extrabold text-logo-purple">
                            {formatBRL(selectedRow.latestProposalAmount)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-3">
                          <p className="text-[11px] font-bold text-slate-500">Classificação</p>
                          <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                            {selectedRow.colorTier === 'green'
                              ? 'Verde (Pedido atingido)'
                              : selectedRow.colorTier === 'yellow'
                                ? 'Amarelo (Mínimo atingido)'
                                : 'Vermelho (Abaixo do mínimo)'}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-3">
                          <p className="text-[11px] font-bold text-slate-500">Estágio Atual</p>
                          <select
                            disabled={advancingStage}
                            value={selectedRow.workflowStage}
                            onChange={(e) =>
                              void handleAdvanceCentralStage(
                                selectedRow.id,
                                e.target.value as NegotiationWorkflowStage
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-900"
                          >
                            {Object.entries(WORKFLOW_STAGE_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </section>
        </div>
      )}

      {activeTab.startsWith('reservado') && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          <h2 className="text-sm font-extrabold text-slate-800">Reservado</h2>
          <p className="mt-1 text-xs text-slate-500">
            Espaço reservado para futuras ferramentas administrativas.
          </p>
        </section>
      )}

      {/* Modal de Contrato da Negociação */}
      {contractProposal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setContractProposal(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="rounded bg-logo-purple px-2 py-0.5 text-xs font-black text-white">
                  {contractProposal.negotiation.code}
                </span>
                <h3 className="mt-1 text-base font-extrabold text-slate-900">
                  Minuta de Contrato — Compra, Venda e Permuta
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-logo-purple px-3 py-1.5 text-xs font-bold text-white hover:bg-logo-purple-light"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Imprimir / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setContractProposal(null)}
                  className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Fechar contrato"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-700">
              <p>
                <strong>Data e horário da proposta:</strong>{' '}
                {new Date(contractProposal.negotiation.createdAt).toLocaleDateString('pt-BR')} às{' '}
                {new Date(contractProposal.negotiation.createdAt).toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="font-extrabold text-logo-purple">ANUNCIANTE (VENDEDOR)</p>
                  <p className="mt-1 font-bold text-slate-900">
                    {contractProposal.seller?.fullName ?? 'Não informado'}
                  </p>
                  <p>WhatsApp: {contractProposal.seller?.whatsapp || contractProposal.seller?.phone || '—'}</p>
                  <p>E-mail: {contractProposal.seller?.email || '—'}</p>
                  <p className="mt-2 font-bold text-slate-900">Veículo Anunciado:</p>
                  <p>
                    {contractProposal.vehicle
                      ? `${contractProposal.vehicle.brand} ${contractProposal.vehicle.model} ${contractProposal.vehicle.version} (${contractProposal.vehicle.manufactureYear}/${contractProposal.vehicle.modelYear}) — ${contractProposal.vehicle.mileage.toLocaleString('pt-BR')} km`
                      : '—'}
                  </p>
                  <p className="font-bold text-slate-900">
                    FIPE: {contractProposal.vehicle ? formatBRL(contractProposal.vehicle.fipePrice) : '—'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="font-extrabold text-emerald-700">PROPONENTE (COMPRADOR)</p>
                  <p className="mt-1 font-bold text-slate-900">
                    {contractProposal.buyer?.fullName ?? 'Não informado'}
                  </p>
                  <p>WhatsApp: {contractProposal.buyer?.whatsapp || contractProposal.buyer?.phone || '—'}</p>
                  <p>E-mail: {contractProposal.buyer?.email || '—'}</p>
                  <p className="mt-2 font-bold text-slate-900">Veículo na Permuta:</p>
                  <p>
                    {contractProposal.tradeInVehicle
                      ? `${contractProposal.tradeInVehicle.brand} ${contractProposal.tradeInVehicle.model} ${contractProposal.tradeInVehicle.version} (${contractProposal.tradeInVehicle.manufactureYear}/${contractProposal.tradeInVehicle.modelYear}) — ${contractProposal.tradeInVehicle.mileage.toLocaleString('pt-BR')} km`
                      : 'Sem veículo na troca (somente em dinheiro)'}
                  </p>
                  {contractProposal.tradeInVehicle && (
                    <p className="font-bold text-emerald-800">
                      Valor da Permuta: {formatBRL(contractProposal.tradeInVehicle.declaredValue)}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="font-extrabold text-emerald-900">CONDIÇÕES FINANCEIRAS DA PROPOSTA</p>
                <p className="mt-1">
                  <strong>Diferença / Complemento em dinheiro:</strong>{' '}
                  {formatBRL(
                    contractProposal.negotiation.agreedCashComplement ??
                      contractProposal.offer?.cashComplement ??
                      0
                  )}
                </p>
                <p>
                  <strong>Valor total da negociação:</strong>{' '}
                  {formatBRL(
                    contractProposal.negotiation.agreedTotalValue ??
                      contractProposal.offer?.totalOfferValue ??
                      0
                  )}
                </p>
              </div>

              <p className="text-[11px] text-slate-500">
                As partes declaram que a vistoria presencial dos veículos e a conferência documental
                deverão ser realizadas antes da transferência definitiva junto ao DETRAN e quitação
                dos valores acordados.
              </p>

              <div className="mt-6 grid grid-cols-2 gap-6 pt-6 text-center text-[11px]">
                <div className="border-t border-slate-400 pt-1.5 font-semibold">
                  Assinatura do Anunciante
                </div>
                <div className="border-t border-slate-400 pt-1.5 font-semibold">
                  Assinatura do Proponente
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Revisar e Editar Texto Livre (600 caracteres) do Anunciante */}
      {reviewingTextVehicle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setReviewingTextVehicle(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Revisar texto do anúncio"
        >
          <div
            className="w-full max-w-lg rounded-2xl border-2 border-logo-purple bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-logo-purple">
                  Revisar texto — Fale sobre o veículo
                </h3>
                <p className="text-xs text-slate-500">
                  {reviewingTextVehicle.brand} {reviewingTextVehicle.model} (
                  {reviewingTextVehicle.manufactureYear})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewingTextVehicle(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(() => {
              const pii = detectPIIAndContactLeaks(draftReviewText);
              return (
                <div className="mt-3 space-y-3">
                  {pii.isSuspicious && (
                    <div className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-bold text-red-800">
                      Atenção: possível telefone, WhatsApp ou contato detectado no texto (
                      {pii.flags.map((f) => f.match).join(', ')}). Apague antes de aprovar!
                    </div>
                  )}

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700">
                        Texto do anunciante (edite para remover contatos, se necessário)
                      </label>
                      <span className="text-[11px] font-bold text-slate-500">
                        {draftReviewText.length}/600
                      </span>
                    </div>
                    <textarea
                      rows={6}
                      maxLength={600}
                      value={draftReviewText}
                      onChange={(e) => setDraftReviewText(e.target.value)}
                      placeholder="Nenhum texto livre informado pelo anunciante."
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-logo-purple focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setReviewingTextVehicle(null)}
                      className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={savingTextReview}
                      onClick={handleSaveReviewedText}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-logo-green px-5 py-2 text-xs font-extrabold text-logo-purple-950 transition hover:bg-logo-green-hover disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {savingTextReview ? 'Salvando...' : 'Revisado'}
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Modal compartilhado de inspeção ampliada de foto */}
      {zoomedPhotoUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setZoomedPhotoUrl(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-black shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedPhotoUrl(null)}
              className="absolute right-3 top-3 rounded-full bg-black/70 p-2 text-white hover:bg-logo-purple"
              aria-label="Fechar foto"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={zoomedPhotoUrl}
              alt="Inspeção ampliada da foto"
              className="max-h-[88vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
