import fs from 'fs';
import path from 'path';
import {
  AdminDashboardMetrics,
  MessageModerationStatus,
  ModerationAction,
  Negotiation,
  NegotiationMessage,
  NegotiationModerationLog,
  NegotiationNotification,
  PublicVehicle,
  SafeMeetingAppointment,
  SafeMeetingLocation,
  SellerTradeInEvaluation,
  TradeInImage,
  TradeInOffer,
  TradeInVehicle,
  UserProfile,
  VehicleRecord,
  PHOTO_SLOT_LABELS,
  ProposalColorTier,
  NegotiationWorkflowStage,
  ProposalHistoryEntry,
  NegotiationStageEvent,
  WhatsAppNotificationLog,
  ContactLeakAttempt,
} from './types';
import { detectPIIAndContactLeaks } from '@/lib/privacy/pii-detector';
import { processTradeInImageDataUrl } from '@/lib/privacy/image-processor';
import type { BannerItem } from '@/lib/banners/banner-store';
import {
  buildProposalNotificationMessage,
  formatBRLValue,
  isWithinQuietHours,
  sendWhatsAppBusinessNotification,
} from '@/lib/notifications/whatsapp-business';

export interface MarketplaceState {
  profiles: Record<string, UserProfile>;
  vehicles: Record<string, VehicleRecord>;
  negotiations: Record<string, Negotiation>;
  tradeInVehicles: Record<string, TradeInVehicle>;
  tradeInImages: Record<string, TradeInImage>;
  tradeInOffers: Record<string, TradeInOffer>;
  messages: Record<string, NegotiationMessage>;
  moderationLogs: NegotiationModerationLog[];
  safeMeetingLocations: Record<string, SafeMeetingLocation>;
  safeMeetingAppointments: Record<string, SafeMeetingAppointment>;
  notifications: NegotiationNotification[];
  proposalHistory?: ProposalHistoryEntry[];
  stageEvents?: NegotiationStageEvent[];
  whatsappNotifications?: WhatsAppNotificationLog[];
  contactLeakAttempts?: ContactLeakAttempt[];
  banners?: BannerItem[];
  negotiationCounter: number;
}

const DATA_FILE = process.env.VERCEL
  ? '/tmp/marketplace-state.json'
  : path.join(process.cwd(), '.data', 'marketplace-state.json');

function createSeedState(): MarketplaceState {
  const now = new Date().toISOString();

  const profiles: Record<string, UserProfile> = {
    'buyer-1': {
      id: 'buyer-1',
      fullName: 'João Pedro Almeida',
      cpf: '123.456.789-00',
      phone: '(11) 98765-4321',
      whatsapp: '(11) 98765-4321',
      email: 'joao.almeida@email.com',
      residentialAddress: 'Rua das Flores, 240, São Paulo - SP',
      socialMedia: '@joaoalmeida_sp',
      role: 'user',
      isBlocked: false,
    },
    'buyer-2': {
      id: 'buyer-2',
      fullName: 'Mariana Costa Ferreira',
      cpf: '234.567.890-11',
      phone: '(11) 97654-3210',
      whatsapp: '(11) 97654-3210',
      email: 'mariana.ferreira@email.com',
      residentialAddress: 'Av. Brasil, 1500, São Paulo - SP',
      socialMedia: '@maricosta',
      role: 'user',
      isBlocked: false,
    },
    'seller-1': {
      id: 'seller-1',
      fullName: 'Carlos Eduardo Mendes',
      cpf: '345.678.901-22',
      phone: '(11) 99123-4567',
      whatsapp: '(11) 99123-4567',
      email: 'carlos.mendes@email.com',
      residentialAddress: 'Rua Augusta, 900, São Paulo - SP',
      socialMedia: '@carlosmendes_auto',
      role: 'user',
      isBlocked: false,
    },
    'admin-1': {
      id: 'admin-1',
      fullName: 'Ana Paula Moderadora',
      cpf: '456.789.012-33',
      phone: '(11) 3000-1000',
      whatsapp: '(11) 3000-1000',
      email: 'ana.moderacao@melhorproposta.com.br',
      residentialAddress: 'Sede Corporativa',
      socialMedia: '',
      role: 'moderator',
      isBlocked: false,
    },
    'admin-2': {
      id: 'admin-2',
      fullName: 'Roberto Supervisor Sênior',
      cpf: '567.890.123-44',
      phone: '(11) 3000-2000',
      whatsapp: '(11) 3000-2000',
      email: 'roberto.supervisor@melhorproposta.com.br',
      residentialAddress: 'Sede Corporativa',
      socialMedia: '',
      role: 'senior_moderator',
      isBlocked: false,
    },
  };

  const vehicles: Record<string, VehicleRecord> = {
    'veh-1': {
      id: 'veh-1',
      sellerId: 'seller-1',
      brand: 'Toyota',
      model: 'Corolla',
      version: 'XEi',
      engine: '2.0 (177 cv)',
      traction: '4x2',
      manufactureYear: 2022,
      modelYear: 2022,
      mileage: 38500,
      fuel: 'Flex',
      transmission: 'Automático CVT',
      color: 'Prata',
      city: 'São Paulo',
      state: 'SP',
      fipePrice: 100000,
      fipeCode: '002111-3',
      askingPrice: 100000,
      minConfidentialPrice: 88000,
      description:
        'Único dono, revisões em concessionária, manual e chave reserva. Aceita negociação somente em dinheiro ou veículo na permuta + complemento.',
      imageUrl: 'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=1000&q=80',
      images: [
        'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=1000&q=80',
      ],
      status: 'active',
      moderationStatus: 'approved',
      createdAt: now,
    },
    'veh-2': {
      id: 'veh-2',
      sellerId: 'seller-1',
      highlights: ['Único dono', 'Revisado na concessionária', 'Nunca bateu', 'Vistoria cautelar'],
      brand: 'Honda',
      model: 'Civic',
      version: 'Touring',
      engine: '1.5 (173 cv)',
      traction: '4x2',
      manufactureYear: 2021,
      modelYear: 2021,
      mileage: 44000,
      fuel: 'Gasolina',
      transmission: 'Automático CVT',
      color: 'Branco Pérola',
      city: 'Campinas',
      state: 'SP',
      fipePrice: 125000,
      fipeCode: '014093-7',
      askingPrice: 124000,
      minConfidentialPrice: 112000,
      description:
        'Versão topo de linha com teto solar, Honda Sensing e histórico completo de manutenção.',
      imageUrl: 'https://images.unsplash.com/photo-1590362891991-f776e747a588?auto=format&fit=crop&w=1000&q=80',
      images: [
        'https://images.unsplash.com/photo-1590362891991-f776e747a588?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1606152421802-db97b9c7a11b?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1544829099-b9a0c07fad1a?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1502877338535-766e1452684a?auto=format&fit=crop&w=1000&q=80',
      ],
      status: 'active',
      moderationStatus: 'approved',
      createdAt: now,
    },
    'veh-3': {
      id: 'veh-3',
      sellerId: 'seller-1',
      highlights: ['Garantia de fábrica', 'Único dono', 'Baixo KM'],
      brand: 'Volkswagen',
      model: 'T-Cross',
      version: 'Highline',
      engine: '1.4 (150 cv)',
      traction: '4x2',
      manufactureYear: 2023,
      modelYear: 2023,
      mileage: 21000,
      fuel: 'Flex',
      transmission: 'Automático 6 marchas',
      color: 'Cinza Platinum',
      city: 'São Paulo',
      state: 'SP',
      fipePrice: 132000,
      fipeCode: '005508-5',
      askingPrice: 130000,
      minConfidentialPrice: 118000,
      description:
        'SUV completo com painel digital Active Info Display e garantia de fábrica vigente.',
      imageUrl: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=1000&q=80',
      images: [
        'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=1000&q=80',
      ],
      status: 'active',
      moderationStatus: 'approved',
      createdAt: now,
    },
  };

  const safeMeetingLocations: Record<string, SafeMeetingLocation> = {
    'loc-1': {
      id: 'loc-1',
      name: 'Auto Shopping Cristal — Unidade Zona Sul',
      address: 'Av. das Nações Unidas, 12901 — Brooklin',
      city: 'São Paulo',
      state: 'SP',
      locationType: 'Estabelecimento parceiro',
      active: true,
      approved: true,
    },
    'loc-2': {
      id: 'loc-2',
      name: 'Centro Automotivo Credenciado Paulista',
      address: 'Alameda Santos, 2100 — Cerqueira César',
      city: 'São Paulo',
      state: 'SP',
      locationType: 'Centro automotivo credenciado',
      active: true,
      approved: true,
    },
    'loc-3': {
      id: 'loc-3',
      name: 'Ponto Seguro Vila Olímpia (Monitorado 24h)',
      address: 'Rua das Olimpíadas, 360 — Vila Olímpia',
      city: 'São Paulo',
      state: 'SP',
      locationType: 'Local comercial monitorado',
      active: true,
      approved: true,
    },
  };

  return {
    profiles,
    vehicles,
    negotiations: {},
    tradeInVehicles: {},
    tradeInImages: {},
    tradeInOffers: {},
    messages: {},
    moderationLogs: [],
    safeMeetingLocations,
    safeMeetingAppointments: {},
    notifications: [],
    proposalHistory: [],
    stageEvents: [],
    whatsappNotifications: [],
    contactLeakAttempts: [],
    negotiationCounter: 0,
  };
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export class MarketplaceStore {
  private state: MarketplaceState;
  private persistToDisk: boolean;

  constructor(options?: { persistToDisk?: boolean }) {
    this.persistToDisk = options?.persistToDisk ?? process.env.NODE_ENV !== 'test';
    this.state = this.loadState();
  }

  private loadState(): MarketplaceState {
    if (this.persistToDisk && fs.existsSync(DATA_FILE)) {
      try {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(raw) as MarketplaceState;
      } catch {
        return createSeedState();
      }
    }
    return createSeedState();
  }

  private saveState(): void {
    if (!this.persistToDisk) return;
    try {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.state, null, 2), 'utf8');
    } catch {
      // Ignora erro de escrita em ambientes read-only
    }
  }

  public resetForTests(): void {
    this.state = createSeedState();
  }

  public getUsersSummary(): Array<{ id: string; fullName: string; role: UserProfile['role']; isBlocked: boolean }> {
    return Object.values(this.state.profiles).map((p) => ({
      id: p.id,
      fullName: p.fullName,
      role: p.role,
      isBlocked: p.isBlocked,
    }));
  }

  public getProfileForSelfOrAdmin(targetUserId: string, requesterId: string): UserProfile {
    const requester = this.state.profiles[requesterId];
    if (!requester) throw new Error('Usuário não autenticado.');
    const isAdmin = ['moderator', 'senior_moderator', 'admin'].includes(requester.role);
    if (targetUserId !== requesterId && !isAdmin) {
      throw new Error('Acesso negado: dados pessoais protegidos.');
    }
    const target = this.state.profiles[targetUserId];
    if (!target) throw new Error('Perfil não encontrado.');
    return target;
  }

  public isAdmin(userId: string): boolean {
    const u = this.state.profiles[userId];
    return Boolean(u && ['moderator', 'senior_moderator', 'admin'].includes(u.role));
  }

  /**
   * Retorna veículos públicos SEM nunca expor minConfidentialPrice nem PII do vendedor.
   */
  private toPublicVehicle(v: VehicleRecord): PublicVehicle {
    return {
      id: v.id,
      listingType: v.listingType,
      category: v.category,
      subcategory: v.subcategory,
      highlights: v.highlights,
      dealTypes: v.dealTypes,
      desiredTradeIn: v.desiredTradeIn,
      brand: v.brand,
      brandLogoUrl: v.brandLogoUrl,
      model: v.model,
      version: v.version,
      engine: v.engine,
      traction: v.traction,
      manufactureYear: v.manufactureYear,
      modelYear: v.modelYear,
      mileage: v.mileage,
      fuel: v.fuel,
      transmission: v.transmission,
      color: v.color,
      city: v.city,
      state: v.state,
      fipePrice: v.fipePrice,
      fipeCode: v.fipeCode,
      description: v.description,
      imageUrl: v.imageUrl,
      images: v.images,
      propertyType: v.propertyType,
      totalAreaM2: v.totalAreaM2,
      builtAreaM2: v.builtAreaM2,
      bedrooms: v.bedrooms,
      bathrooms: v.bathrooms,
      parkingSpaces: v.parkingSpaces,
      condoFee: v.condoFee,
      iptu: v.iptu,
      status: v.status,
      moderationStatus: v.moderationStatus ?? 'approved',
      createdAt: v.createdAt,
    };
  }

  public getPublicVehicles(): PublicVehicle[] {
    return Object.values(this.state.vehicles)
      .filter((v) => (v.moderationStatus ?? 'approved') === 'approved')
      .reverse()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((v) => this.toPublicVehicle(v));
  }

  public getAdminVehicles(): VehicleRecord[] {
    const orderRank = (s?: VehicleRecord['moderationStatus']) =>
      s === 'pending' ? 0 : s === 'paused' ? 1 : 2;
    return Object.values(this.state.vehicles)
      .map((v) => ({ ...v, moderationStatus: v.moderationStatus ?? 'approved' }))
      .sort((a, b) => {
        const rankDiff = orderRank(a.moderationStatus) - orderRank(b.moderationStatus);
        if (rankDiff !== 0) return rankDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }

  public moderateVehicleListing(
    vehicleId: string,
    action: 'approve' | 'pause' | 'delete'
  ): { deleted?: boolean; vehicle?: VehicleRecord } {
    const existing = this.state.vehicles[vehicleId];
    if (!existing) {
      throw new Error('Anúncio não encontrado.');
    }
    if (action === 'delete') {
      delete this.state.vehicles[vehicleId];
      this.saveState();
      return { deleted: true };
    }
    if (action === 'approve') {
      existing.moderationStatus = 'approved';
      if (existing.status === 'inactive') existing.status = 'active';
    } else if (action === 'pause') {
      existing.moderationStatus = 'paused';
      existing.status = 'inactive';
    }
    this.saveState();
    return { vehicle: existing };
  }

  public upsertVehicleFromClient(vehicle: VehicleRecord): void {
    if (!vehicle?.id) return;
    if (!this.state.vehicles[vehicle.id]) {
      this.state.vehicles[vehicle.id] = {
        ...vehicle,
        sellerId: vehicle.sellerId || 'seller-1',
        minConfidentialPrice: vehicle.minConfidentialPrice ?? vehicle.fipePrice ?? 0,
      };
      this.saveState();
    }
  }

  public updateVehicleListing(
    vehicleId: string,
    patch: Partial<VehicleRecord>
  ): VehicleRecord {
    const existing = this.state.vehicles[vehicleId];
    if (!existing) {
      throw new Error('Anúncio não encontrado.');
    }
    const nextImages =
      Array.isArray(patch.images) && patch.images.length > 0 ? patch.images : existing.images;
    const updated: VehicleRecord = {
      ...existing,
      ...patch,
      id: existing.id,
      sellerId: existing.sellerId,
      images: nextImages,
      imageUrl: nextImages && nextImages.length > 0 ? nextImages[0] : existing.imageUrl,
    };
    this.state.vehicles[vehicleId] = updated;
    this.saveState();
    return updated;
  }

  public getPublicVehicleById(vehicleId: string): PublicVehicle | null {
    const v = this.state.vehicles[vehicleId];
    return v ? this.toPublicVehicle(v) : null;
  }

  public createVehicleListing(input: {
    sellerId: string;
    listingType: 'vehicle' | 'property';
    category: string;
    subcategory?: string;
    highlights?: string[];
    dealTypes: PublicVehicle['dealTypes'];
    desiredTradeIn?: string;
    brand: string;
    model: string;
    version: string;
    engine?: string;
    traction?: string;
    manufactureYear: number;
    modelYear: number;
    mileage: number;
    fuel: string;
    transmission: string;
    color: string;
    city: string;
    state: string;
    fipePrice: number;
    askingPrice: number;
    minConfidentialPrice?: number;
    description: string;
    sellerNotes?: string;
    images?: string[];
    propertyType?: string;
    totalAreaM2?: number;
    builtAreaM2?: number;
    bedrooms?: number;
    bathrooms?: number;
    parkingSpaces?: number;
    condoFee?: number;
    iptu?: number;
  }): PublicVehicle {
    const id = uid('veh');
    const now = new Date().toISOString();
    const fallbackImg =
      input.listingType === 'property'
        ? 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80'
        : 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1000&q=80';

    const images = input.images && input.images.length > 0 ? input.images : [fallbackImg];

    const record: VehicleRecord = {
      id,
      sellerId: input.sellerId,
      listingType: input.listingType,
      category: input.category,
      subcategory: input.subcategory,
      highlights: input.highlights,
      dealTypes: input.dealTypes && input.dealTypes.length > 0 ? input.dealTypes : ['no_dinheiro'],
      desiredTradeIn: input.desiredTradeIn,
      brand: input.brand,
      model: input.model,
      version: input.version,
      engine: input.engine,
      traction: input.traction,
      manufactureYear: input.manufactureYear,
      modelYear: input.modelYear,
      mileage: input.mileage,
      fuel: input.fuel,
      transmission: input.transmission,
      color: input.color,
      city: input.city,
      state: input.state,
      fipePrice: input.fipePrice,
      askingPrice: input.askingPrice,
      minConfidentialPrice: input.minConfidentialPrice ?? Math.round(input.fipePrice * 0.85),
      description: input.description,
      sellerNotes: input.sellerNotes,
      textReviewed: false,
      imageUrl: images[0],
      images,
      propertyType: input.propertyType,
      totalAreaM2: input.totalAreaM2,
      builtAreaM2: input.builtAreaM2,
      bedrooms: input.bedrooms,
      bathrooms: input.bathrooms,
      parkingSpaces: input.parkingSpaces,
      condoFee: input.condoFee,
      iptu: input.iptu,
      status: 'active',
      moderationStatus: 'pending',
      createdAt: now,
    };

    this.state.vehicles[id] = record;
    this.saveState();
    return this.toPublicVehicle(record);
  }

  private assertCanPropose(vehicleId: string, buyerId: string): VehicleRecord {
    let buyer = this.state.profiles[buyerId];
    if (!buyer) {
      buyer = {
        id: buyerId,
        fullName: 'Usuário PropostaCasada',
        cpf: '',
        phone: '',
        whatsapp: '',
        email: '',
        residentialAddress: '',
        socialMedia: '',
        role: 'user',
        isBlocked: false,
      };
      this.state.profiles[buyerId] = buyer;
    }
    if (buyer.isBlocked) {
      throw new Error('Sua conta está bloqueada para novas negociações.');
    }

    const vehicle = this.state.vehicles[vehicleId];
    if (!vehicle) throw new Error('Veículo não encontrado.');

    const hasConfirmedAgreement = Object.values(this.state.negotiations).some(
      (n) => n.vehicleId === vehicleId && n.status === 'ACORDO_CONFIRMADO'
    );
    if (hasConfirmedAgreement || vehicle.status === 'negotiation_locked') {
      throw new Error('Este veículo já possui um ACORDO CONFIRMADO e novas propostas estão suspensas.');
    }
    return vehicle;
  }

  private nextAliases(): { code: string; buyerAlias: string; sellerAlias: string } {
    this.state.negotiationCounter += 1;
    const seq4 = String(this.state.negotiationCounter).padStart(4, '0');
    const seq3 = String(this.state.negotiationCounter).padStart(3, '0');
    return {
      code: `NGC ${seq4}`,
      buyerAlias: `Negociador ${seq3}`,
      sellerAlias: `Proprietário ${seq3}`,
    };
  }

  public createCashProposal(input: {
    vehicleId: string;
    buyerId: string;
    cashAmount: number;
    messageText: string;
  }): { negotiation: Negotiation; offer: TradeInOffer; message: NegotiationMessage } {
    const vehicle = this.assertCanPropose(input.vehicleId, input.buyerId);
    if (input.cashAmount <= 0) {
      throw new Error('O valor da proposta em dinheiro deve ser maior que zero.');
    }
    if (!input.messageText.trim()) {
      throw new Error('Escreva uma mensagem explicando sua proposta.');
    }

    const { code, buyerAlias, sellerAlias } = this.nextAliases();
    const now = new Date().toISOString();
    const negotiationId = uid('neg');

    const negotiation: Negotiation = {
      id: negotiationId,
      code,
      vehicleId: vehicle.id,
      buyerId: input.buyerId,
      sellerId: vehicle.sellerId,
      buyerAlias,
      sellerAlias,
      modality: 'cash_only',
      status: 'open',
      buyerConfirmed: false,
      sellerConfirmed: false,
      contactDisclosureAuthorizedBuyer: false,
      contactDisclosureAuthorizedSeller: false,
      createdAt: now,
      updatedAt: now,
    };

    const offer: TradeInOffer = {
      id: uid('off'),
      negotiationId,
      cashComplement: input.cashAmount,
      totalOfferValue: input.cashAmount,
      status: 'aguardando_moderacao',
    };

    const pii = detectPIIAndContactLeaks(input.messageText);
    const message: NegotiationMessage = {
      id: uid('msg'),
      negotiationId,
      senderId: input.buyerId,
      senderAlias: buyerAlias,
      senderRole: 'buyer',
      messageType: 'proposal',
      proposedCashComplement: input.cashAmount,
      proposedTotalValue: input.cashAmount,
      messageText: input.messageText.trim(),
      originalMessage: input.messageText.trim(),
      moderationStatus: 'aguardando_moderacao',
      piiFlags: pii.flags,
      escalatedToSenior: false,
      createdAt: now,
    };

    this.state.negotiations[negotiationId] = negotiation;
    this.state.tradeInOffers[offer.id] = offer;
    this.state.messages[message.id] = message;
    this.saveState();

    return { negotiation, offer, message };
  }

  public createTradeInProposal(input: {
    vehicleId: string;
    buyerId: string;
    tradeIn: {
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
    };
    cashComplement: number;
    messageText: string;
    photos: Array<{ dataUrl: string; slotLabel?: string }>;
  }): {
    negotiation: Negotiation;
    tradeInVehicle: TradeInVehicle;
    images: TradeInImage[];
    offer: TradeInOffer;
    message: NegotiationMessage;
  } {
    const vehicle = this.assertCanPropose(input.vehicleId, input.buyerId);

    if (input.tradeIn.declaredValue <= 0) {
      throw new Error('O valor atribuído ao veículo de permuta deve ser maior que zero.');
    }
    if (input.cashComplement < 0) {
      throw new Error('O complemento em dinheiro não pode ser negativo.');
    }
    if (input.photos.length > 6) {
      throw new Error('É permitido importar no máximo 6 fotografias.');
    }
    if (!input.messageText.trim()) {
      throw new Error('Descreva sua proposta antes de enviar para análise.');
    }

    const { code, buyerAlias, sellerAlias } = this.nextAliases();
    const now = new Date().toISOString();
    const negotiationId = uid('neg');
    const tradeInVehicleId = uid('tiv');

    const negotiation: Negotiation = {
      id: negotiationId,
      code,
      vehicleId: vehicle.id,
      buyerId: input.buyerId,
      sellerId: vehicle.sellerId,
      buyerAlias,
      sellerAlias,
      modality: 'trade_in_plus_cash',
      status: 'open',
      buyerConfirmed: false,
      sellerConfirmed: false,
      contactDisclosureAuthorizedBuyer: false,
      contactDisclosureAuthorizedSeller: false,
      createdAt: now,
      updatedAt: now,
    };

    const tradeInVehicle: TradeInVehicle = {
      id: tradeInVehicleId,
      negotiationId,
      ...input.tradeIn,
      createdAt: now,
    };

    const images: TradeInImage[] = input.photos.map((photo, index) => {
      const order = index + 1;
      const slotLabel = photo.slotLabel || PHOTO_SLOT_LABELS[index] || `Foto ${order}`;
      const processed = processTradeInImageDataUrl(photo.dataUrl, slotLabel);
      const imgId = uid('img');
      const img: TradeInImage = {
        id: imgId,
        tradeInVehicleId,
        storagePath: `sanitized/${negotiationId}/${order}.jpg`,
        originalStoragePath: `${input.buyerId}/originals/${negotiationId}/${order}.jpg`,
        displayOrder: order,
        slotLabel,
        moderationStatus: 'aguardando_moderacao',
        exifStripped: processed.exifStripped,
        privacyFlags: processed.privacyFlags,
        previewDataUrl: processed.sanitizedDataUrl,
        createdAt: now,
      };
      this.state.tradeInImages[imgId] = img;
      return img;
    });

    const totalOfferValue = input.tradeIn.declaredValue + input.cashComplement;

    const offer: TradeInOffer = {
      id: uid('off'),
      negotiationId,
      tradeInVehicleId,
      cashComplement: input.cashComplement,
      totalOfferValue,
      status: 'aguardando_moderacao',
    };

    const pii = detectPIIAndContactLeaks(input.messageText);
    const message: NegotiationMessage = {
      id: uid('msg'),
      negotiationId,
      senderId: input.buyerId,
      senderAlias: buyerAlias,
      senderRole: 'buyer',
      messageType: 'proposal',
      proposedTradeInValue: input.tradeIn.declaredValue,
      proposedCashComplement: input.cashComplement,
      proposedTotalValue: totalOfferValue,
      messageText: input.messageText.trim(),
      originalMessage: input.messageText.trim(),
      moderationStatus: 'aguardando_moderacao',
      piiFlags: pii.flags,
      escalatedToSenior: false,
      createdAt: now,
    };

    this.state.negotiations[negotiationId] = negotiation;
    this.state.tradeInVehicles[tradeInVehicleId] = tradeInVehicle;
    this.state.tradeInOffers[offer.id] = offer;
    this.state.messages[message.id] = message;
    this.saveState();

    return { negotiation, tradeInVehicle, images, offer, message };
  }

  public sendNegotiationMessage(input: {
    negotiationId: string;
    senderId: string;
    messageText: string;
    messageType?: 'message' | 'counteroffer';
    proposedTradeInValue?: number;
    proposedCashComplement?: number;
  }): NegotiationMessage {
    const sender = this.state.profiles[input.senderId];
    if (!sender) throw new Error('Remetente não encontrado.');
    if (sender.isBlocked) {
      throw new Error('Usuário bloqueado não pode enviar mensagens.');
    }

    const neg = this.state.negotiations[input.negotiationId];
    if (!neg) throw new Error('Negociação não encontrada.');
    if (input.senderId !== neg.buyerId && input.senderId !== neg.sellerId) {
      throw new Error('Acesso negado: você não participa desta negociação.');
    }
    if (!input.messageText.trim()) {
      throw new Error('A mensagem não pode estar vazia.');
    }

    const senderRole = input.senderId === neg.buyerId ? 'buyer' : 'seller';
    const senderAlias = senderRole === 'buyer' ? neg.buyerAlias : neg.sellerAlias;
    const pii = detectPIIAndContactLeaks(input.messageText);

    if (pii.flags.length > 0) {
      if (!this.state.contactLeakAttempts) this.state.contactLeakAttempts = [];
      this.state.contactLeakAttempts.push({
        id: uid('leak'),
        negotiationId: neg.id,
        senderId: input.senderId,
        senderRole,
        rawContent: input.messageText.trim(),
        detectedFlags: pii.flags.map((f) => String(f)),
        createdAt: new Date().toISOString(),
      });
    }

    const proposedTotalValue =
      input.proposedCashComplement !== undefined || input.proposedTradeInValue !== undefined
        ? (input.proposedTradeInValue ?? 0) + (input.proposedCashComplement ?? 0)
        : undefined;

    const message: NegotiationMessage = {
      id: uid('msg'),
      negotiationId: neg.id,
      senderId: input.senderId,
      senderAlias,
      senderRole,
      messageType: input.messageType ?? 'message',
      proposedTradeInValue: input.proposedTradeInValue,
      proposedCashComplement: input.proposedCashComplement,
      proposedTotalValue,
      messageText: input.messageText.trim(),
      originalMessage: input.messageText.trim(),
      moderationStatus: 'aguardando_moderacao',
      piiFlags: pii.flags,
      escalatedToSenior: false,
      createdAt: new Date().toISOString(),
    };

    if (message.messageType === 'counteroffer') {
      neg.status = 'counteroffer';
      neg.workflowStage = 'CONTRAPROPOSTA';
      neg.awaitingParty = senderRole === 'seller' ? 'buyer' : 'seller';
      neg.updatedAt = new Date().toISOString();

      if (proposedTotalValue !== undefined && proposedTotalValue > 0) {
        const veh = this.state.vehicles[neg.vehicleId];
        const tier = this.classifyProposalTier(proposedTotalValue, veh);
        neg.latestProposalAmount = proposedTotalValue;
        neg.latestColorTier = tier;
        if (!this.state.proposalHistory) this.state.proposalHistory = [];
        this.state.proposalHistory.push({
          id: uid('ph'),
          negotiationId: neg.id,
          actorId: input.senderId,
          actorRole: senderRole,
          entryType: senderRole === 'seller' ? 'counteroffer' : 'revised_offer',
          cashAmount: input.proposedCashComplement ?? 0,
          tradeInValue: input.proposedTradeInValue ?? 0,
          totalAmount: proposedTotalValue,
          colorTier: tier,
          askingPriceSnapshot: veh?.askingPrice,
          note: input.messageText.trim(),
          createdAt: new Date().toISOString(),
        });
      }
    }

    this.state.messages[message.id] = message;
    this.saveState();
    return message;
  }

  public moderateMessage(input: {
    messageId: string;
    adminId: string;
    action: ModerationAction;
    reason: string;
    editedText?: string;
  }): NegotiationMessage {
    if (!this.isAdmin(input.adminId)) {
      throw new Error('Acesso negado: apenas administradores autorizados podem moderar mensagens.');
    }
    const admin = this.state.profiles[input.adminId];
    const msg = this.state.messages[input.messageId];
    if (!msg) throw new Error('Mensagem não encontrada.');
    const neg = this.state.negotiations[msg.negotiationId];
    if (!neg) throw new Error('Negociação não encontrada.');

    const now = new Date().toISOString();
    const reason = input.reason.trim() || 'Revisão administrativa';
    const recipientId = msg.senderId === neg.buyerId ? neg.sellerId : neg.buyerId;
    const previousText = msg.messageText;

    if (input.action === 'approve' || input.action === 'edit_and_approve') {
      if (input.action === 'edit_and_approve' && input.editedText?.trim()) {
        msg.messageText = input.editedText.trim();
      }
      msg.moderationStatus = 'encaminhada';
      msg.moderatedBy = input.adminId;
      msg.moderationReason = reason;
      msg.approvedAt = now;

      // Aprova imagens associadas à permuta se pendentes
      Object.values(this.state.tradeInVehicles)
        .filter((tiv) => tiv.negotiationId === neg.id)
        .forEach((tiv) => {
          Object.values(this.state.tradeInImages)
            .filter((img) => img.tradeInVehicleId === tiv.id && img.moderationStatus === 'aguardando_moderacao')
            .forEach((img) => {
              img.moderationStatus = 'aprovada';
            });
        });

      Object.values(this.state.tradeInOffers)
        .filter((off) => off.negotiationId === neg.id && off.status === 'aguardando_moderacao')
        .forEach((off) => {
          off.status = 'encaminhada';
        });

      this.state.notifications.push(
        {
          id: uid('notif'),
          userId: msg.senderId,
          negotiationId: neg.id,
          eventType: 'message_approved',
          title: 'Mensagem aprovada pela moderação',
          body: `Sua mensagem na negociação ${neg.code} foi aprovada e encaminhada.`,
          read: false,
          createdAt: now,
        },
        {
          id: uid('notif'),
          userId: recipientId,
          negotiationId: neg.id,
          eventType: 'counteroffer_received',
          title: msg.messageType === 'counteroffer' ? 'Nova contraproposta recebida' : 'Nova mensagem recebida',
          body: `Você recebeu uma nova comunicação moderada na negociação ${neg.code}.`,
          read: false,
          createdAt: now,
        }
      );
    } else if (input.action === 'reject') {
      msg.moderationStatus = 'rejeitada';
      msg.moderatedBy = input.adminId;
      msg.moderationReason = reason;

      this.state.notifications.push({
        id: uid('notif'),
        userId: msg.senderId,
        negotiationId: neg.id,
        eventType: 'message_rejected',
        title: 'Mensagem rejeitada pela moderação',
        body: `Sua mensagem na negociação ${neg.code} foi rejeitada. Motivo: ${reason}`,
        read: false,
        createdAt: now,
      });
    } else if (input.action === 'request_correction') {
      msg.moderationStatus = 'rascunho';
      msg.correctionRequested = true;
      msg.moderatedBy = input.adminId;
      msg.moderationReason = reason;

      this.state.notifications.push({
        id: uid('notif'),
        userId: msg.senderId,
        negotiationId: neg.id,
        eventType: 'correction_requested',
        title: 'Correção solicitada pela moderação',
        body: `Ajuste sua mensagem na negociação ${neg.code}: ${reason}`,
        read: false,
        createdAt: now,
      });
    } else if (input.action === 'escalate_senior') {
      msg.moderationStatus = 'em_analise';
      msg.escalatedToSenior = true;
      msg.moderatedBy = input.adminId;
      msg.moderationReason = reason;
    } else if (input.action === 'block_user') {
      msg.moderationStatus = 'rejeitada';
      msg.moderatedBy = input.adminId;
      msg.moderationReason = reason;
      const targetUser = this.state.profiles[msg.senderId];
      if (targetUser) {
        targetUser.isBlocked = true;
        targetUser.blockedReason = reason;
        targetUser.blockedAt = now;
      }
    }

    this.state.moderationLogs.unshift({
      id: uid('log'),
      messageId: msg.id,
      negotiationId: neg.id,
      administratorId: input.adminId,
      administratorName: admin.fullName,
      action: input.action,
      reason,
      previousText,
      newText: msg.messageText,
      createdAt: now,
    });

    this.saveState();
    return msg;
  }

  public evaluateTradeInOffer(input: {
    negotiationId: string;
    sellerId: string;
    evaluation: SellerTradeInEvaluation;
  }): TradeInOffer {
    const neg = this.state.negotiations[input.negotiationId];
    if (!neg) throw new Error('Negociação não encontrada.');
    if (neg.sellerId !== input.sellerId) {
      throw new Error('Apenas o proprietário do veículo anunciado pode avaliar a permuta.');
    }

    const offer = Object.values(this.state.tradeInOffers).find(
      (o) => o.negotiationId === input.negotiationId
    );
    if (!offer) throw new Error('Proposta não encontrada.');

    offer.sellerEvaluation = {
      ...input.evaluation,
      evaluatedAt: new Date().toISOString(),
    };
    this.saveState();
    return offer;
  }

  public acceptOfferAndRequestConfirmation(input: {
    negotiationId: string;
    userId: string;
    agreedTotalValue: number;
    agreedTradeInValue?: number;
    agreedCashComplement?: number;
  }): Negotiation {
    const neg = this.state.negotiations[input.negotiationId];
    if (!neg) throw new Error('Negociação não encontrada.');
    if (input.userId !== neg.buyerId && input.userId !== neg.sellerId) {
      throw new Error('Usuário não autorizado nesta negociação.');
    }

    neg.agreedTotalValue = input.agreedTotalValue;
    neg.agreedTradeInValue = input.agreedTradeInValue;
    neg.agreedCashComplement = input.agreedCashComplement;
    neg.status = 'accepted_pending_confirmation';
    neg.updatedAt = new Date().toISOString();

    const otherUserId = input.userId === neg.buyerId ? neg.sellerId : neg.buyerId;
    this.state.notifications.push({
      id: uid('notif'),
      userId: otherUserId,
      negotiationId: neg.id,
      eventType: 'offer_accepted',
      title: 'Proposta aceita — confirmação necessária',
      body: `A negociação ${neg.code} aguarda a confirmação final de ambas as partes.`,
      read: false,
      createdAt: new Date().toISOString(),
    });

    this.saveState();
    return neg;
  }

  public confirmAgreement(input: {
    negotiationId: string;
    userId: string;
    authorizeContactDisclosure?: boolean;
  }): Negotiation {
    const neg = this.state.negotiations[input.negotiationId];
    if (!neg) throw new Error('Negociação não encontrada.');
    if (input.userId !== neg.buyerId && input.userId !== neg.sellerId) {
      throw new Error('Acesso negado: usuário não participa desta negociação.');
    }

    const now = new Date().toISOString();
    if (input.userId === neg.buyerId) {
      neg.buyerConfirmed = true;
      neg.buyerConfirmedAt = now;
      if (input.authorizeContactDisclosure) {
        neg.contactDisclosureAuthorizedBuyer = true;
      }
    } else {
      neg.sellerConfirmed = true;
      neg.sellerConfirmedAt = now;
      if (input.authorizeContactDisclosure) {
        neg.contactDisclosureAuthorizedSeller = true;
      }
    }

    if (neg.buyerConfirmed && neg.sellerConfirmed) {
      neg.status = 'ACORDO_CONFIRMADO';
      const vehicle = this.state.vehicles[neg.vehicleId];
      if (vehicle) {
        vehicle.status = 'negotiation_locked';
      }

      const offer = Object.values(this.state.tradeInOffers).find(
        (o) => o.negotiationId === neg.id
      );
      if (offer) {
        offer.status = 'aceita';
        if (neg.agreedTotalValue === undefined) {
          neg.agreedTotalValue = offer.totalOfferValue;
          neg.agreedCashComplement = offer.cashComplement;
          const tiv = offer.tradeInVehicleId
            ? this.state.tradeInVehicles[offer.tradeInVehicleId]
            : undefined;
          neg.agreedTradeInValue = tiv?.declaredValue;
        }
      }

      this.state.notifications.push(
        {
          id: uid('notif'),
          userId: neg.buyerId,
          negotiationId: neg.id,
          eventType: 'negotiation_concluded',
          title: 'ACORDO CONFIRMADO',
          body: `Negociação ${neg.code} confirmada por ambas as partes! O agendamento em local seguro foi liberado.`,
          read: false,
          createdAt: now,
        },
        {
          id: uid('notif'),
          userId: neg.sellerId,
          negotiationId: neg.id,
          eventType: 'negotiation_concluded',
          title: 'ACORDO CONFIRMADO',
          body: `Negociação ${neg.code} confirmada por ambas as partes! O agendamento em local seguro foi liberado.`,
          read: false,
          createdAt: now,
        }
      );
    }

    neg.updatedAt = now;
    this.saveState();
    return neg;
  }

  public getSafeMeetingLocations(): SafeMeetingLocation[] {
    return Object.values(this.state.safeMeetingLocations).filter(
      (loc) => loc.active && loc.approved
    );
  }

  public scheduleSafeMeeting(input: {
    negotiationId: string;
    userId: string;
    locationId: string;
    scheduledAt: string;
    meetingType: SafeMeetingAppointment['meetingType'];
    vehicleInspection: boolean;
    documentCheck: boolean;
  }): SafeMeetingAppointment {
    const neg = this.state.negotiations[input.negotiationId];
    if (!neg) throw new Error('Negociação não encontrada.');
    if (input.userId !== neg.buyerId && input.userId !== neg.sellerId && !this.isAdmin(input.userId)) {
      throw new Error('Acesso negado para agendar encontro nesta negociação.');
    }
    if (neg.status !== 'ACORDO_CONFIRMADO') {
      throw new Error('O encontro seguro só pode ser agendado após o status ACORDO CONFIRMADO.');
    }

    const location = this.state.safeMeetingLocations[input.locationId];
    if (!location || !location.active || !location.approved) {
      throw new Error('Selecione um local seguro previamente cadastrado e aprovado.');
    }

    const appointment: SafeMeetingAppointment = {
      id: uid('apt'),
      negotiationId: neg.id,
      locationId: location.id,
      locationName: location.name,
      locationAddress: `${location.address} — ${location.city}/${location.state}`,
      scheduledAt: input.scheduledAt,
      meetingType: input.meetingType,
      vehicleInspection: input.vehicleInspection,
      documentCheck: input.documentCheck,
      status: 'agendado',
      createdAt: new Date().toISOString(),
    };

    this.state.safeMeetingAppointments[appointment.id] = appointment;
    this.saveState();
    return appointment;
  }

  /**
   * Retorna os dados de uma negociação com estrito controle de acesso, anonimização e filtro de RLS.
   */
  public getNegotiationForUser(negotiationId: string, viewerId: string) {
    const neg = this.state.negotiations[negotiationId];
    if (!neg) throw new Error('Negociação não encontrada.');

    const isAdmin = this.isAdmin(viewerId);
    const isBuyer = neg.buyerId === viewerId;
    const isSeller = neg.sellerId === viewerId;

    if (!isAdmin && !isBuyer && !isSeller) {
      throw new Error('Acesso negado: você não tem permissão para visualizar esta negociação.');
    }

    const vehicle = this.getPublicVehicleById(neg.vehicleId)!;
    const tradeInVehicle = Object.values(this.state.tradeInVehicles).find(
      (t) => t.negotiationId === neg.id
    );
    const offer = Object.values(this.state.tradeInOffers).find(
      (o) => o.negotiationId === neg.id
    );

    const APPROVED_STATUSES: MessageModerationStatus[] = [
      'aprovada',
      'encaminhada',
      'visualizada',
      'respondida',
    ];

    // RLS: destinatário NUNCA pode consultar mensagens pendentes ou rejeitadas
    const visibleMessages = Object.values(this.state.messages)
      .filter((m) => m.negotiationId === neg.id)
      .filter((m) => isAdmin || m.senderId === viewerId || APPROVED_STATUSES.includes(m.moderationStatus))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((m) => ({
        ...m,
        // Nunca expor senderId real para a outra parte
        senderId: isAdmin || m.senderId === viewerId ? m.senderId : 'anonimo',
      }));

    // RLS: imagens de permuta só ficam visíveis ao destinatário após aprovação
    const visibleImages = tradeInVehicle
      ? Object.values(this.state.tradeInImages)
          .filter((img) => img.tradeInVehicleId === tradeInVehicle.id)
          .filter((img) => isAdmin || isBuyer || img.moderationStatus === 'aprovada')
          .sort((a, b) => a.displayOrder - b.displayOrder)
          .map((img) => ({
            ...img,
            // Arquivos originais ficam protegidos e acessíveis apenas ao dono e admin
            originalStoragePath: isAdmin || isBuyer ? img.originalStoragePath : '[PROTEGIDO]',
          }))
      : [];

    const appointments = Object.values(this.state.safeMeetingAppointments).filter(
      (a) => a.negotiationId === neg.id
    );

    // Anonimização estrita: nomes e contatos reais nunca são expostos entre comprador e vendedor
    const sanitizedNegotiation = {
      id: neg.id,
      code: neg.code,
      vehicleId: neg.vehicleId,
      buyerAlias: neg.buyerAlias,
      sellerAlias: neg.sellerAlias,
      modality: neg.modality,
      status: neg.status,
      agreedTotalValue: neg.agreedTotalValue,
      agreedTradeInValue: neg.agreedTradeInValue,
      agreedCashComplement: neg.agreedCashComplement,
      buyerConfirmed: neg.buyerConfirmed,
      sellerConfirmed: neg.sellerConfirmed,
      contactDisclosureAuthorizedBuyer: neg.contactDisclosureAuthorizedBuyer,
      contactDisclosureAuthorizedSeller: neg.contactDisclosureAuthorizedSeller,
      createdAt: neg.createdAt,
      updatedAt: neg.updatedAt,
      viewerRole: isAdmin ? 'admin' : isBuyer ? 'buyer' : 'seller',
    };

    return {
      negotiation: sanitizedNegotiation,
      vehicle,
      tradeInVehicle: tradeInVehicle ?? null,
      offer: offer ?? null,
      images: visibleImages,
      messages: visibleMessages,
      appointments,
    };
  }

  public listNegotiationsForUser(viewerId: string) {
    const isAdmin = this.isAdmin(viewerId);
    return Object.values(this.state.negotiations)
      .filter((n) => isAdmin || n.buyerId === viewerId || n.sellerId === viewerId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((n) => {
        const tradeInVeh =
          Object.values(this.state.tradeInVehicles).find((t) => t.negotiationId === n.id) ?? null;
        const offer =
          Object.values(this.state.tradeInOffers).find((o) => o.negotiationId === n.id) ?? null;
        const tradeInImages = tradeInVeh
          ? Object.values(this.state.tradeInImages)
              .filter((img) => img.tradeInVehicleId === tradeInVeh.id)
              .sort((a, b) => a.displayOrder - b.displayOrder)
              .map((img) => img.previewDataUrl)
          : [];

        return {
          id: n.id,
          code: n.code,
          vehicleId: n.vehicleId,
          vehicleTitle: this.state.vehicles[n.vehicleId]
            ? `${this.state.vehicles[n.vehicleId].brand} ${this.state.vehicles[n.vehicleId].model} ${this.state.vehicles[n.vehicleId].modelYear}`
            : 'Veículo',
          vehicleImageUrl: this.state.vehicles[n.vehicleId]?.imageUrl ?? '',
          buyerAlias: n.buyerAlias,
          sellerAlias: n.sellerAlias,
          modality: n.modality,
          status: n.status,
          agreedTotalValue: n.agreedTotalValue ?? offer?.totalOfferValue,
          agreedTradeInValue: n.agreedTradeInValue ?? tradeInVeh?.declaredValue ?? 0,
          agreedCashComplement: n.agreedCashComplement ?? offer?.cashComplement ?? 0,
          tradeInVehicle: tradeInVeh,
          tradeInImages,
          viewerRole: isAdmin ? 'admin' : n.buyerId === viewerId ? 'buyer' : 'seller',
          updatedAt: n.updatedAt,
        };
      });
  }

  public getNotificationsForUser(userId: string): NegotiationNotification[] {
    return this.state.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public getBanners(): BannerItem[] {
    return Array.isArray(this.state.banners) ? this.state.banners : [];
  }

  public saveBanners(banners: BannerItem[]): BannerItem[] {
    this.state.banners = Array.isArray(banners) ? banners : [];
    this.saveState();
    return this.state.banners;
  }

  public getAdminProposals() {
    return Object.values(this.state.negotiations)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((neg) => {
        const vehicle = this.state.vehicles[neg.vehicleId] ?? null;
        const seller = this.state.profiles[neg.sellerId];
        const buyer = this.state.profiles[neg.buyerId];
        const offer =
          Object.values(this.state.tradeInOffers).find((o) => o.negotiationId === neg.id) ?? null;
        const tradeInVehicle =
          Object.values(this.state.tradeInVehicles).find((t) => t.negotiationId === neg.id) ??
          null;
        const tradeInImages = tradeInVehicle
          ? Object.values(this.state.tradeInImages)
              .filter((i) => i.tradeInVehicleId === tradeInVehicle.id)
              .sort((a, b) => a.displayOrder - b.displayOrder)
              .map((i) => i.previewDataUrl)
          : [];

        const messages = Object.values(this.state.messages)
          .filter((m) => m.negotiationId === neg.id)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

        return {
          negotiation: neg,
          vehicle,
          seller: seller
            ? {
                id: seller.id,
                fullName: seller.fullName,
                whatsapp: seller.whatsapp,
                phone: seller.phone,
                email: seller.email,
              }
            : null,
          buyer: buyer
            ? {
                id: buyer.id,
                fullName: buyer.fullName,
                whatsapp: buyer.whatsapp,
                phone: buyer.phone,
                email: buyer.email,
              }
            : null,
          offer,
          tradeInVehicle,
          tradeInImages,
          messages,
        };
      });
  }

  public sendAdminSiteMessage(input: {
    negotiationId: string;
    target: 'both' | 'seller' | 'buyer';
    text: string;
  }): NegotiationMessage {
    const neg = this.state.negotiations[input.negotiationId];
    if (!neg) {
      throw new Error('Proposta / negociação não encontrada.');
    }
    const cleanText = input.text.trim();
    if (!cleanText) {
      throw new Error('Digite uma mensagem antes de enviar.');
    }

    const targetLabel =
      input.target === 'seller'
        ? 'Para Anunciante'
        : input.target === 'buyer'
          ? 'Para Proponente'
          : 'Para Ambas as Partes';

    const now = new Date().toISOString();
    const message: NegotiationMessage = {
      id: uid('msg'),
      negotiationId: neg.id,
      senderId: 'admin-1',
      senderAlias: `Equipe Proposta Casada (${targetLabel})`,
      senderRole: 'seller',
      messageType: 'message',
      messageText: cleanText,
      originalMessage: cleanText,
      moderationStatus: 'aprovada',
      moderatedBy: 'admin-1',
      piiFlags: [],
      escalatedToSenior: false,
      createdAt: now,
      approvedAt: now,
    };

    this.state.messages[message.id] = message;
    neg.updatedAt = now;

    const recipients: string[] = [];
    if (input.target === 'both' || input.target === 'seller') {
      recipients.push(neg.sellerId);
    }
    if (input.target === 'both' || input.target === 'buyer') {
      recipients.push(neg.buyerId);
    }

    for (const userId of recipients) {
      this.state.notifications.push({
        id: uid('notif'),
        userId,
        negotiationId: neg.id,
        eventType: 'message_approved',
        title: `Mensagem da Equipe Proposta Casada (${neg.code})`,
        body: cleanText.slice(0, 140),
        read: false,
        createdAt: now,
      });
    }

    this.saveState();
    return message;
  }

  public updateNegotiationAdminStage(
    negotiationId: string,
    adminStage: 'enviada_ao_cliente' | 'quer_ver_o_carro' | 'negocio_fechado'
  ): Negotiation {
    const neg = this.state.negotiations[negotiationId];
    if (!neg) throw new Error('Negociação não encontrada.');
    neg.adminStage = adminStage;
    neg.updatedAt = new Date().toISOString();
    this.saveState();
    return neg;
  }

  public updateAndForwardTradeIn(
    negotiationId: string,
    opts: { maskedPhotos?: string[]; forwardToSeller?: boolean }
  ): Negotiation {
    const neg = this.state.negotiations[negotiationId];
    if (!neg) throw new Error('Negociação não encontrada.');
    const now = new Date().toISOString();

    const tiv = Object.values(this.state.tradeInVehicles).find(
      (t) => t.negotiationId === negotiationId
    );
    if (tiv) {
      const imgs = Object.values(this.state.tradeInImages)
        .filter((img) => img.tradeInVehicleId === tiv.id)
        .sort((a, b) => a.displayOrder - b.displayOrder);

      imgs.forEach((img, idx) => {
        if (opts.maskedPhotos && typeof opts.maskedPhotos[idx] === 'string' && opts.maskedPhotos[idx]) {
          img.previewDataUrl = opts.maskedPhotos[idx];
        }
        if (opts.forwardToSeller) {
          img.moderationStatus = 'aprovada';
        }
      });
    }

    if (opts.forwardToSeller) {
      // Aprova mensagens iniciais pendentes de moderação para o anunciante visualizar no site
      Object.values(this.state.messages)
        .filter((m) => m.negotiationId === negotiationId && m.moderationStatus === 'aguardando_moderacao')
        .forEach((m) => {
          m.moderationStatus = 'aprovada';
        });

      neg.adminStage = 'enviada_ao_cliente';
      neg.updatedAt = now;

      this.state.notifications.unshift({
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: neg.sellerId,
        negotiationId: neg.id,
        eventType: 'message_approved',
        title: `Nova proposta de permuta liberada (${neg.code})`,
        body: 'Nossa moderação revisou os dados e fotos do veículo da permuta. Entre na negociação para visualizar e responder.',
        read: false,
        createdAt: now,
      });
    } else {
      neg.updatedAt = now;
    }

    this.saveState();
    return neg;
  }

  public handleNegotiationDecision(input: {
    negotiationId: string;
    actorId: string;
    decision: 'close_deal' | 'request_new_proposal' | 'revise_proposal';
    reason?: string;
    newCashComplement?: number;
    newTradeIn?: {
      brand: string;
      model: string;
      version?: string;
      manufactureYear: number;
      mileage: number;
      declaredValue: number;
    };
  }): Negotiation {
    const neg = this.state.negotiations[input.negotiationId];
    if (!neg) throw new Error('Negociação não encontrada.');

    const actor = this.state.profiles[input.actorId];
    const isAdmin = Boolean(
      actor && ['admin', 'moderator', 'senior_moderator'].includes(actor.role)
    );
    const isSeller = neg.sellerId === input.actorId;
    const isBuyer = neg.buyerId === input.actorId;

    if (!isAdmin && !isSeller && !isBuyer) {
      throw new Error('Acesso negado a esta negociação.');
    }

    const now = new Date().toISOString();
    const offer = Object.values(this.state.tradeInOffers).find(
      (o) => o.negotiationId === neg.id
    );
    const tiv = Object.values(this.state.tradeInVehicles).find(
      (t) => t.negotiationId === neg.id
    );

    if (input.decision === 'close_deal') {
      if (!isSeller && !isAdmin) {
        throw new Error('Somente o anunciante pode clicar em Fechar Negócio.');
      }
      neg.sellerConfirmed = true;
      neg.buyerConfirmed = true;
      neg.sellerConfirmedAt = now;
      neg.buyerConfirmedAt = now;
      neg.status = 'ACORDO_CONFIRMADO';
      neg.adminStage = 'negocio_fechado';
      neg.agreedTradeInValue = tiv?.declaredValue ?? 0;
      neg.agreedCashComplement = offer?.cashComplement ?? 0;
      neg.agreedTotalValue = offer?.totalOfferValue ?? 0;
      neg.updatedAt = now;

      const vehicle = this.state.vehicles[neg.vehicleId];
      if (vehicle) {
        vehicle.status = 'negotiation_locked';
      }

      const closeText =
        'FECHAR NEGÓCIO confirmado pelo anunciante! O Contrato de Compra e Venda / Permuta foi gerado automaticamente abaixo.';
      const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      this.state.messages[msgId] = {
        id: msgId,
        negotiationId: neg.id,
        senderId: input.actorId,
        senderAlias: neg.sellerAlias,
        senderRole: 'seller',
        messageType: 'message',
        messageText: closeText,
        originalMessage: closeText,
        proposedTotalValue: neg.agreedTotalValue,
        proposedTradeInValue: neg.agreedTradeInValue,
        proposedCashComplement: neg.agreedCashComplement,
        moderationStatus: 'aprovada',
        piiFlags: [],
        escalatedToSenior: false,
        createdAt: now,
        approvedAt: now,
      };

      this.state.notifications.unshift({
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: neg.buyerId,
        negotiationId: neg.id,
        eventType: 'offer_accepted',
        title: `Negócio fechado! (${neg.code})`,
        body: 'O anunciante aceitou sua proposta e o Contrato de Compra e Venda já está disponível na negociação.',
        read: false,
        createdAt: now,
      });

      this.saveState();
      return neg;
    }

    if (input.decision === 'request_new_proposal') {
      if (!isSeller && !isAdmin) {
        throw new Error('Somente o anunciante pode recusar e solicitar nova proposta.');
      }
      neg.status = 'counteroffer';
      neg.sellerConfirmed = false;
      neg.updatedAt = now;

      const rejectText = input.reason?.trim()
        ? `Não aceito esta proposta, faça uma nova proposta. Observação: ${input.reason.trim()}`
        : 'Não aceito esta proposta, faça uma nova proposta (trocando de veículo ou melhorando o valor em dinheiro).';
      const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      this.state.messages[msgId] = {
        id: msgId,
        negotiationId: neg.id,
        senderId: input.actorId,
        senderAlias: neg.sellerAlias,
        senderRole: 'seller',
        messageType: 'counteroffer',
        messageText: rejectText,
        originalMessage: rejectText,
        moderationStatus: 'aprovada',
        piiFlags: [],
        escalatedToSenior: false,
        createdAt: now,
        approvedAt: now,
      };

      this.state.notifications.unshift({
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: neg.buyerId,
        negotiationId: neg.id,
        eventType: 'counteroffer_received',
        title: `Nova proposta solicitada (${neg.code})`,
        body: 'O anunciante não aceitou a proposta atual e liberou a opção para você refazer (trocar de veículo ou melhorar o valor em dinheiro).',
        read: false,
        createdAt: now,
      });

      this.saveState();
      return neg;
    }

    // revise_proposal (etapa 5: comprador refaz proposta trocando de veículo ou melhorando o dinheiro)
    if (!isBuyer && !isAdmin) {
      throw new Error('Somente o comprador pode refazer a proposta.');
    }

    const summaryParts: string[] = [];

    if (input.newTradeIn && tiv) {
      tiv.brand = input.newTradeIn.brand.trim() || tiv.brand;
      tiv.model = input.newTradeIn.model.trim() || tiv.model;
      tiv.version = input.newTradeIn.version?.trim() || tiv.version;
      tiv.manufactureYear = Number(input.newTradeIn.manufactureYear) || tiv.manufactureYear;
      tiv.modelYear = tiv.manufactureYear;
      tiv.mileage = Number(input.newTradeIn.mileage) || tiv.mileage;
      tiv.declaredValue = Number(input.newTradeIn.declaredValue) || tiv.declaredValue;
      summaryParts.push(
        `Novo veículo na permuta: ${tiv.brand} ${tiv.model} (${tiv.manufactureYear}) — ${tiv.declaredValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`
      );
    }

    if (offer) {
      const nextCash =
        typeof input.newCashComplement === 'number' && !Number.isNaN(input.newCashComplement)
          ? Math.max(0, input.newCashComplement)
          : offer.cashComplement;
      offer.cashComplement = nextCash;
      offer.totalOfferValue = (tiv?.declaredValue ?? 0) + nextCash;
      summaryParts.push(
        `Volta em dinheiro atualizada: ${nextCash.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`
      );
    }

    neg.status = 'open';
    neg.updatedAt = now;

    const reviseText = `Nova proposta enviada! ${summaryParts.join(' • ')}`;
    const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.state.messages[msgId] = {
      id: msgId,
      negotiationId: neg.id,
      senderId: input.actorId,
      senderAlias: neg.buyerAlias,
      senderRole: 'buyer',
      messageType: 'counteroffer',
      messageText: reviseText,
      originalMessage: reviseText,
      proposedTotalValue: offer?.totalOfferValue,
      proposedTradeInValue: tiv?.declaredValue,
      proposedCashComplement: offer?.cashComplement,
      moderationStatus: 'aprovada',
      piiFlags: [],
      escalatedToSenior: false,
      createdAt: now,
      approvedAt: now,
    };

    this.state.notifications.unshift({
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: neg.sellerId,
      negotiationId: neg.id,
      eventType: 'counteroffer_received',
      title: `Nova proposta recebida (${neg.code})`,
      body: 'O comprador refez a proposta! Entre na negociação para avaliar e decidir se fecha negócio.',
      read: false,
      createdAt: now,
    });

    this.saveState();
    return neg;
  }

  public deleteNegotiation(negotiationId: string): void {
    const neg = this.state.negotiations[negotiationId];
    if (!neg) throw new Error('Negociação não encontrada.');
    delete this.state.negotiations[negotiationId];

    for (const [id, offer] of Object.entries(this.state.tradeInOffers)) {
      if (offer.negotiationId === negotiationId) delete this.state.tradeInOffers[id];
    }
    const removedTivIds = new Set<string>();
    for (const [id, tiv] of Object.entries(this.state.tradeInVehicles)) {
      if (tiv.negotiationId === negotiationId) {
        removedTivIds.add(id);
        delete this.state.tradeInVehicles[id];
      }
    }
    for (const [id, img] of Object.entries(this.state.tradeInImages)) {
      if (removedTivIds.has(img.tradeInVehicleId)) delete this.state.tradeInImages[id];
    }
    for (const [id, msg] of Object.entries(this.state.messages)) {
      if (msg.negotiationId === negotiationId) delete this.state.messages[id];
    }
    for (const [id, appt] of Object.entries(this.state.safeMeetingAppointments)) {
      if (appt.negotiationId === negotiationId) delete this.state.safeMeetingAppointments[id];
    }
    this.state.notifications = this.state.notifications.filter(
      (n) => n.negotiationId !== negotiationId
    );
    this.saveState();
  }

  public getAdminDashboard(adminId: string) {
    if (!this.isAdmin(adminId)) {
      throw new Error('Acesso negado: painel exclusivo da equipe administrativa.');
    }

    const allMessages = Object.values(this.state.messages);
    const approvedMessages = allMessages.filter((m) =>
      ['aprovada', 'encaminhada', 'visualizada', 'respondida'].includes(m.moderationStatus)
    );
    const rejectedMessages = allMessages.filter((m) => m.moderationStatus === 'rejeitada');

    const moderationDurations = approvedMessages
      .filter((m) => m.approvedAt)
      .map((m) => (new Date(m.approvedAt!).getTime() - new Date(m.createdAt).getTime()) / 1000);

    const avgModerationSeconds =
      moderationDurations.length > 0
        ? Math.round(moderationDurations.reduce((a, b) => a + b, 0) / moderationDurations.length)
        : 0;

    const allNegotiations = Object.values(this.state.negotiations);
    const metrics: AdminDashboardMetrics = {
      mensagensRecebidas: allMessages.length,
      mensagensAprovadas: approvedMessages.length,
      mensagensRejeitadas: rejectedMessages.length,
      tempoMedioModeracaoSegundos: avgModerationSeconds,
      propostasEmDinheiro: allNegotiations.filter((n) => n.modality === 'cash_only').length,
      propostasComPermuta: allNegotiations.filter((n) => n.modality === 'trade_in_plus_cash').length,
      acordosConfirmados: allNegotiations.filter((n) => n.status === 'ACORDO_CONFIRMADO').length,
      encontrosAgendados: Object.keys(this.state.safeMeetingAppointments).length,
    };

    const pendingMessages = allMessages
      .filter((m) => ['aguardando_moderacao', 'em_analise'].includes(m.moderationStatus))
      .map((m) => {
        const neg = this.state.negotiations[m.negotiationId];
        const veh = neg ? this.state.vehicles[neg.vehicleId] : undefined;
        const tiv = neg
          ? Object.values(this.state.tradeInVehicles).find((t) => t.negotiationId === neg.id)
          : undefined;
        const off = neg
          ? Object.values(this.state.tradeInOffers).find((o) => o.negotiationId === neg.id)
          : undefined;
        const imgs = tiv
          ? Object.values(this.state.tradeInImages)
              .filter((i) => i.tradeInVehicleId === tiv.id)
              .sort((a, b) => a.displayOrder - b.displayOrder)
          : [];
        const senderProfile = this.state.profiles[m.senderId];
        const history = allMessages
          .filter((hm) => hm.negotiationId === m.negotiationId && hm.id !== m.id)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

        return {
          message: m,
          negotiation: neg,
          vehicle: veh ? this.getPublicVehicleById(veh.id) : null,
          tradeInVehicle: tiv ?? null,
          offer: off ?? null,
          images: imgs,
          senderIdentityForAdmin: senderProfile
            ? {
                id: senderProfile.id,
                fullName: senderProfile.fullName,
                email: senderProfile.email,
                phone: senderProfile.phone,
              }
            : null,
          history,
        };
      });

    return {
      metrics,
      pendingMessages,
      cashProposals: allNegotiations.filter((n) => n.modality === 'cash_only'),
      tradeInProposals: allNegotiations.filter((n) => n.modality === 'trade_in_plus_cash'),
      counteroffers: allMessages.filter((m) => m.messageType === 'counteroffer'),
      acceptedNegotiations: allNegotiations.filter((n) =>
        ['accepted_pending_confirmation', 'ACORDO_CONFIRMADO'].includes(n.status)
      ),
      completedNegotiations: allNegotiations.filter((n) =>
        ['ACORDO_CONFIRMADO', 'completed'].includes(n.status)
      ),
      appointments: Object.values(this.state.safeMeetingAppointments),
      blockedUsers: Object.values(this.state.profiles).filter((p) => p.isBlocked),
      moderationLogs: this.state.moderationLogs,
    };
  }

  /**
   * Classifica o valor total da proposta exclusivamente no backend:
   * - red: abaixo do preço mínimo confidencial
   * - yellow: >= mínimo e < preço pedido
   * - green: >= preço pedido
   */
  public classifyProposalTier(totalAmount: number, vehicle?: VehicleRecord | null): ProposalColorTier {
    if (!vehicle) return 'red';
    const asking = vehicle.askingPrice ?? vehicle.fipePrice ?? 0;
    const min = vehicle.minConfidentialPrice ?? 0;
    if (asking > 0 && totalAmount >= asking) return 'green';
    if (min > 0 && totalAmount >= min) return 'yellow';
    return 'red';
  }

  public async dispatchProposalWhatsAppNotification(input: {
    negotiationId: string;
    totalAmount: number;
    dedupKey: string;
  }): Promise<WhatsAppNotificationLog> {
    if (!this.state.whatsappNotifications) this.state.whatsappNotifications = [];

    const existing = this.state.whatsappNotifications.find((n) => n.dedupKey === input.dedupKey);
    if (existing) {
      return existing;
    }

    const neg = this.state.negotiations[input.negotiationId];
    if (!neg) throw new Error('Negociação não encontrada para notificação.');
    const vehicle = this.state.vehicles[neg.vehicleId];
    const seller = this.state.profiles[neg.sellerId];
    const colorTier = this.classifyProposalTier(input.totalAmount, vehicle);
    const messageBody = buildProposalNotificationMessage(colorTier, input.totalAmount);
    const consentVerified = seller?.whatsappNotificationsConsent !== false;
    const inQuietHours = isWithinQuietHours(seller);

    const dispatchResult = await sendWhatsAppBusinessNotification({
      recipientPhone: seller?.whatsapp || seller?.phone || '',
      messageBody,
      colorTier,
      formattedAmount: formatBRLValue(input.totalAmount),
      consentVerified,
      inQuietHours,
    });

    const log: WhatsAppNotificationLog = {
      id: uid('wnotif'),
      negotiationId: neg.id,
      recipientUserId: neg.sellerId,
      recipientPhone: seller?.whatsapp || seller?.phone || '',
      colorTier,
      dedupKey: input.dedupKey,
      messageBody,
      templateName: dispatchResult.templateName,
      providerMessageId: dispatchResult.providerMessageId,
      status: dispatchResult.status,
      errorMessage: dispatchResult.errorMessage,
      retryCount: 0,
      consentVerified,
      createdAt: new Date().toISOString(),
      sentAt: dispatchResult.status === 'sent' ? new Date().toISOString() : undefined,
    };

    this.state.whatsappNotifications.push(log);
    this.saveState();
    return log;
  }

  public async retryWhatsAppNotification(adminId: string, notificationId: string): Promise<WhatsAppNotificationLog> {
    if (!this.isAdmin(adminId)) {
      throw new Error('Acesso negado: apenas administradores podem reenviar notificações.');
    }
    if (!this.state.whatsappNotifications) this.state.whatsappNotifications = [];
    const log = this.state.whatsappNotifications.find((n) => n.id === notificationId);
    if (!log) throw new Error('Registro de notificação não encontrado.');

    const seller = this.state.profiles[log.recipientUserId];
    const result = await sendWhatsAppBusinessNotification({
      recipientPhone: log.recipientPhone,
      messageBody: log.messageBody,
      colorTier: log.colorTier,
      formattedAmount: '',
      consentVerified: log.consentVerified,
      inQuietHours: isWithinQuietHours(seller),
    });

    log.retryCount += 1;
    log.status = result.status;
    log.errorMessage = result.errorMessage;
    log.providerMessageId = result.providerMessageId ?? log.providerMessageId;
    if (result.status === 'sent') {
      log.sentAt = new Date().toISOString();
    }
    this.saveState();
    return log;
  }

  public advanceWorkflowStage(input: {
    negotiationId: string;
    actorId: string;
    toStage: NegotiationWorkflowStage;
    reason?: string;
  }): Negotiation {
    const neg = this.state.negotiations[input.negotiationId];
    if (!neg) throw new Error('Negociação não encontrada.');
    const isAdmin = this.isAdmin(input.actorId);
    if (!isAdmin && input.actorId !== neg.buyerId && input.actorId !== neg.sellerId) {
      throw new Error('Acesso negado: usuário não pertence a esta negociação.');
    }

    const actorRole: NegotiationStageEvent['actorRole'] = isAdmin
      ? 'admin'
      : input.actorId === neg.buyerId
        ? 'buyer'
        : 'seller';

    const fromStage = neg.workflowStage ?? 'PROPOSTA_RECEBIDA';
    neg.workflowStage = input.toStage;
    neg.updatedAt = new Date().toISOString();
    if (input.toStage === 'CONCLUIDO' || input.toStage === 'CANCELADO' || input.toStage === 'RECUSADO') {
      neg.closedAt = neg.updatedAt;
      neg.awaitingParty = 'none';
    }

    if (!this.state.stageEvents) this.state.stageEvents = [];
    this.state.stageEvents.push({
      id: uid('evt'),
      negotiationId: neg.id,
      fromStage,
      toStage: input.toStage,
      actorId: input.actorId,
      actorRole,
      reason: input.reason,
      createdAt: neg.updatedAt,
    });

    this.saveState();
    return neg;
  }

  public getNegotiationCentralData(adminId: string) {
    if (!this.isAdmin(adminId)) {
      throw new Error('Acesso negado: apenas administradores podem acessar a Central de Negociações.');
    }

    const negotiations = Object.values(this.state.negotiations).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    const history = this.state.proposalHistory ?? [];

    const rows = negotiations.map((neg) => {
      const veh = this.state.vehicles[neg.vehicleId] ?? null;
      const offer = Object.values(this.state.tradeInOffers).find(
        (o) => o.negotiationId === neg.id
      );
      const lastHistory = [...history]
        .filter((h) => h.negotiationId === neg.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

      const latestProposalAmount =
        neg.latestProposalAmount ??
        lastHistory?.totalAmount ??
        neg.agreedTotalValue ??
        offer?.totalOfferValue ??
        0;

      const colorTier: ProposalColorTier =
        neg.latestColorTier ??
        lastHistory?.colorTier ??
        this.classifyProposalTier(latestProposalAmount, veh);

      const stage: NegotiationWorkflowStage =
        neg.workflowStage ??
        (neg.status === 'completed'
          ? 'CONCLUIDO'
          : neg.status === 'cancelled'
            ? 'CANCELADO'
            : neg.status === 'rejected'
              ? 'RECUSADO'
              : neg.status === 'ACORDO_CONFIRMADO'
                ? 'NEGOCIO_ACEITO'
                : neg.status === 'accepted_pending_confirmation'
                  ? 'NEGOCIO_EM_APROVACAO'
                  : neg.status === 'counteroffer'
                    ? 'CONTRAPROPOSTA'
                    : 'PROPOSTA_RECEBIDA');

      const tradeInVeh = Object.values(this.state.tradeInVehicles).find(
        (t) => t.negotiationId === neg.id
      );

      return {
        id: neg.id,
        code: neg.code,
        vehicleId: neg.vehicleId,
        vehiclePhoto: veh?.imageUrl ?? '',
        vehicleTitle: veh ? `${veh.brand} ${veh.model} ${veh.modelYear}` : 'Veículo removido',
        vehicleSubtitle: veh ? `${veh.version} • ${veh.manufactureYear}/${veh.modelYear} • ${veh.city}/${veh.state}` : '',
        dealTypes: veh?.dealTypes ?? [],
        desiredTradeIn: veh?.desiredTradeIn ?? '',
        publicPrice: veh?.fipePrice ?? 0,
        askingPrice: veh?.askingPrice ?? 0,
        minConfidentialPrice: veh?.minConfidentialPrice ?? 0,
        tradeInValue: neg.agreedTradeInValue ?? tradeInVeh?.declaredValue ?? 0,
        cashComplement: neg.agreedCashComplement ?? offer?.cashComplement ?? latestProposalAmount,
        latestProposalAmount,
        colorTier,
        buyerAlias: neg.buyerAlias,
        sellerAlias: neg.sellerAlias,
        updatedAt: neg.updatedAt,
        workflowStage: stage,
        awaitingParty: neg.awaitingParty ?? (neg.status === 'counteroffer' ? 'buyer' : 'seller'),
        modality: neg.modality,
      };
    });

    const indicators = {
      negociacoesAtivas: rows.filter(
        (r) => !['CONCLUIDO', 'CANCELADO', 'RECUSADO', 'EXPIRADO'].includes(r.workflowStage)
      ).length,
      totalPropostasRecebidas: Math.max(rows.length, history.length),
      aguardandoVendedor: rows.filter((r) => r.awaitingParty === 'seller').length,
      aguardandoComprador: rows.filter((r) => r.awaitingParty === 'buyer').length,
      ofertasAbaixoMinimo: rows.filter((r) => r.colorTier === 'red').length,
      atingiramMinimo: rows.filter((r) => r.colorTier === 'yellow').length,
      atingiramPedido: rows.filter((r) => r.colorTier === 'green').length,
      emFaseFechamento: rows.filter((r) =>
        ['VISITA_OU_INSPECAO', 'NEGOCIO_EM_APROVACAO', 'NEGOCIO_ACEITO'].includes(r.workflowStage)
      ).length,
      concluidas: rows.filter((r) => r.workflowStage === 'CONCLUIDO').length,
      canceladas: rows.filter((r) =>
        ['CANCELADO', 'RECUSADO'].includes(r.workflowStage)
      ).length,
    };

    return {
      indicators,
      rows,
      whatsappNotifications: [...(this.state.whatsappNotifications ?? [])].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      ),
      contactLeakAttempts: [...(this.state.contactLeakAttempts ?? [])].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      ),
      stageEvents: this.state.stageEvents ?? [],
    };
  }
}

// Singleton compartilhado no servidor Next.js
const globalForStore = globalThis as unknown as { __marketplaceStore?: MarketplaceStore };
export function getMarketplaceStore(): MarketplaceStore {
  if (!globalForStore.__marketplaceStore) {
    globalForStore.__marketplaceStore = new MarketplaceStore();
  }
  return globalForStore.__marketplaceStore;
}
