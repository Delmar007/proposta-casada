export type UserRole = 'user' | 'moderator' | 'senior_moderator' | 'admin';

export interface UserProfile {
  id: string;
  fullName: string;
  cpf: string;
  phone: string;
  whatsapp: string;
  email: string;
  residentialAddress: string;
  socialMedia: string;
  role: UserRole;
  isBlocked: boolean;
  blockedReason?: string;
  blockedAt?: string;
  whatsappNotificationsConsent?: boolean;
  quietHoursStart?: number; // 0-23 (ex: 22)
  quietHoursEnd?: number;   // 0-23 (ex: 8)
}

export type DealTypeOption =
  | 'no_dinheiro'
  | 'menor_valor'
  | 'maior_valor'
  | 'troca_na_orelha'
  | 'imovel_na_troca'
  | 'imovel_menor_valor'
  | 'imovel_maior_valor'
  | 'imovel_mesmo_preco'
  | 'carro_mais_dinheiro';

export const VEHICLE_HIGHLIGHT_BADGES = [
  'Garantia de fábrica',
  'Único dono',
  'Revisado na concessionária',
  'Nunca bateu',
  'Baixo KM',
  'Vistoria cautelar',
] as const;

export interface PublicVehicle {
  id: string;
  listingType?: 'vehicle' | 'property';
  category?: string;
  subcategory?: string;
  highlights?: string[];
  dealTypes?: DealTypeOption[];
  desiredTradeIn?: string;
  brand: string;
  brandLogoUrl?: string;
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
  fipeCode?: string;
  /** Confidencial: nunca expor ao comprador */
  askingPrice?: number;
  description: string;
  sellerNotes?: string;
  textReviewed?: boolean;
  imageUrl: string;
  images?: string[];
  // Campos específicos para imóveis
  propertyType?: string;
  totalAreaM2?: number;
  builtAreaM2?: number;
  bedrooms?: number;
  bathrooms?: number;
  suites?: number;
  livingRooms?: number;
  kitchens?: number;
  parkingSpaces?: number;
  condoFee?: number;
  iptu?: number;
  status: 'active' | 'negotiation_locked' | 'sold' | 'inactive';
  moderationStatus?: 'pending' | 'approved' | 'paused';
  createdAt: string;
}

export interface VehicleRecord extends PublicVehicle {
  sellerId: string;
  /** Confidencial: nunca expor ao comprador */
  minConfidentialPrice: number;
}

export type NegotiationModality = 'cash_only' | 'trade_in_plus_cash';

export type NegotiationStatus =
  | 'open'
  | 'counteroffer'
  | 'accepted_pending_confirmation'
  | 'ACORDO_CONFIRMADO'
  | 'completed'
  | 'cancelled'
  | 'rejected';

export type MessageModerationStatus =
  | 'rascunho'
  | 'aguardando_moderacao'
  | 'em_analise'
  | 'aprovada'
  | 'rejeitada'
  | 'encaminhada'
  | 'visualizada'
  | 'respondida';

export const PHOTO_SLOT_LABELS = [
  '1. Frente',
  '2. Traseira',
  '3. Lateral direita',
  '4. Lateral esquerda',
  '5. Interior',
  '6. Painel e quilometragem',
] as const;

export interface TradeInVehicle {
  id: string;
  negotiationId: string;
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
  createdAt: string;
}

export interface TradeInImage {
  id: string;
  tradeInVehicleId: string;
  storagePath: string;
  originalStoragePath: string;
  displayOrder: number;
  slotLabel: string;
  moderationStatus: 'rascunho' | 'aguardando_moderacao' | 'em_analise' | 'aprovada' | 'rejeitada';
  exifStripped: boolean;
  privacyFlags: string[];
  previewDataUrl: string;
  createdAt: string;
}

export interface SellerTradeInEvaluation {
  tradeInValueAssessment?: string;
  conditionAssessment?: string;
  photosAssessment?: string;
  cashAssessment?: string;
  totalAssessment?: string;
  evaluatedAt?: string;
}

export interface TradeInOffer {
  id: string;
  negotiationId: string;
  tradeInVehicleId?: string;
  cashComplement: number;
  totalOfferValue: number;
  status: MessageModerationStatus | 'aceita';
  sellerEvaluation?: SellerTradeInEvaluation;
}

export interface PIIFlag {
  category:
    | 'telefone'
    | 'whatsapp'
    | 'email'
    | 'link_externo'
    | 'endereco_residencial'
    | 'rede_social'
    | 'qr_code'
    | 'documento_pessoal';
  match: string;
  description: string;
}

export interface PIIDetectionResult {
  isSuspicious: boolean;
  flags: PIIFlag[];
  riskLevel: 'baixo' | 'medio' | 'alto';
  summary: string;
}

export interface NegotiationMessage {
  id: string;
  negotiationId: string;
  senderId: string;
  senderAlias: string;
  senderRole: 'buyer' | 'seller';
  messageType: 'proposal' | 'counteroffer' | 'message';
  proposedCashComplement?: number;
  proposedTradeInValue?: number;
  proposedTotalValue?: number;
  messageText: string;
  originalMessage: string;
  moderationStatus: MessageModerationStatus;
  moderatedBy?: string;
  moderationReason?: string;
  piiFlags: PIIFlag[];
  escalatedToSenior: boolean;
  correctionRequested?: boolean;
  createdAt: string;
  approvedAt?: string;
  viewedAt?: string;
}

export type ModerationAction =
  | 'approve'
  | 'edit_and_approve'
  | 'reject'
  | 'request_correction'
  | 'block_user'
  | 'escalate_senior'
  | 'view_identity';

export interface NegotiationModerationLog {
  id: string;
  messageId: string;
  negotiationId: string;
  administratorId: string;
  administratorName: string;
  action: ModerationAction;
  reason: string;
  previousText?: string;
  newText?: string;
  createdAt: string;
}

export interface SafeMeetingLocation {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  locationType: string;
  active: boolean;
  approved: boolean;
}

export interface SafeMeetingAppointment {
  id: string;
  negotiationId: string;
  locationId: string;
  locationName: string;
  locationAddress: string;
  scheduledAt: string;
  meetingType: 'vistoria_veiculo' | 'conferencia_documental' | 'vistoria_e_conferencia';
  vehicleInspection: boolean;
  documentCheck: boolean;
  status: 'agendado' | 'confirmado' | 'concluido' | 'cancelado';
  createdAt: string;
}

export interface NegotiationNotification {
  id: string;
  userId: string;
  negotiationId: string;
  eventType:
    | 'message_approved'
    | 'message_rejected'
    | 'counteroffer_received'
    | 'offer_accepted'
    | 'negotiation_concluded'
    | 'correction_requested';
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export type NegotiationAdminStage =
  | 'enviada_ao_cliente'
  | 'quer_ver_o_carro'
  | 'negocio_fechado';

export type ProposalColorTier = 'red' | 'yellow' | 'green';

export type NegotiationWorkflowStage =
  | 'ANUNCIO_PUBLICADO'
  | 'PROPOSTA_RECEBIDA'
  | 'EM_AVALIACAO'
  | 'CONTRAPROPOSTA'
  | 'INTERESSE_CONFIRMADO'
  | 'VISITA_OU_INSPECAO'
  | 'NEGOCIO_EM_APROVACAO'
  | 'NEGOCIO_ACEITO'
  | 'CONCLUIDO'
  | 'RECUSADO'
  | 'CANCELADO'
  | 'EXPIRADO'
  | 'SUSPENSO_PARA_ANALISE';

export const WORKFLOW_STAGE_LABELS: Record<NegotiationWorkflowStage, string> = {
  ANUNCIO_PUBLICADO: '1. Anúncio Publicado',
  PROPOSTA_RECEBIDA: '2. Proposta Recebida',
  EM_AVALIACAO: '3. Em Avaliação',
  CONTRAPROPOSTA: '4. Contraproposta',
  INTERESSE_CONFIRMADO: '5. Interesse Confirmado',
  VISITA_OU_INSPECAO: '6. Visita ou Inspeção',
  NEGOCIO_EM_APROVACAO: '7. Negócio em Aprovação',
  NEGOCIO_ACEITO: '8. Negócio Aceito',
  CONCLUIDO: '9. Concluído',
  RECUSADO: 'Recusado',
  CANCELADO: 'Cancelado',
  EXPIRADO: 'Expirado',
  SUSPENSO_PARA_ANALISE: 'Suspenso para Análise',
};

export const BUYER_PRESET_PHRASES = [
  'Gostei do veículo e quero saber mais.',
  'Tenho interesse. Podemos negociar o valor?',
  'Minha proposta é esta. Aguardo seu retorno.',
  'Posso melhorar minha oferta.',
  'Aceito conversar sobre uma contraproposta.',
  'Gostaria de agendar uma visita.',
  'Gostei do carro, mas identifiquei algumas avarias.',
  'Gostaria de apresentar um veículo como parte do pagamento.',
  'Tenho disponibilidade para fechar negócio.',
  'Preciso de mais informações sobre o veículo.',
] as const;

export const SELLER_PRESET_PHRASES = [
  'Obrigado pela proposta. Vou avaliar.',
  'Sua proposta está abaixo do que pretendo receber.',
  'Gostei da sua proposta. Podemos avançar.',
  'Faça uma oferta melhor para chegarmos a um acordo.',
  'Posso considerar uma negociação com permuta.',
  'Gostaria de saber mais sobre o veículo oferecido na troca.',
  'O valor está próximo do que desejo.',
  'Podemos agendar uma visita.',
  'Precisamos ajustar o valor da permuta.',
  'Sua proposta foi aceita. Vamos iniciar o fechamento.',
] as const;

export interface ProposalHistoryEntry {
  id: string;
  negotiationId: string;
  actorId: string;
  actorRole: 'buyer' | 'seller' | 'admin';
  entryType: 'initial_offer' | 'counteroffer' | 'revised_offer';
  cashAmount: number;
  tradeInValue: number;
  totalAmount: number;
  colorTier: ProposalColorTier;
  askingPriceSnapshot?: number;
  note?: string;
  createdAt: string;
}

export interface NegotiationStageEvent {
  id: string;
  negotiationId: string;
  fromStage?: NegotiationWorkflowStage;
  toStage: NegotiationWorkflowStage;
  actorId: string;
  actorRole: 'buyer' | 'seller' | 'admin' | 'system';
  reason?: string;
  createdAt: string;
}

export interface WhatsAppNotificationLog {
  id: string;
  negotiationId: string;
  recipientUserId: string;
  recipientPhone: string;
  colorTier: ProposalColorTier;
  dedupKey: string;
  messageBody: string;
  templateName?: string;
  providerMessageId?: string;
  status: 'pending' | 'sent' | 'failed' | 'skipped_quiet_hours' | 'skipped_no_consent';
  errorMessage?: string;
  retryCount: number;
  consentVerified: boolean;
  createdAt: string;
  sentAt?: string;
}

export interface ContactLeakAttempt {
  id: string;
  negotiationId: string;
  senderId: string;
  senderRole: 'buyer' | 'seller';
  rawContent: string;
  detectedFlags: string[];
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface Negotiation {
  id: string;
  code: string;
  vehicleId: string;
  buyerId: string;
  sellerId: string;
  buyerAlias: string;
  sellerAlias: string;
  modality: NegotiationModality;
  status: NegotiationStatus;
  workflowStage?: NegotiationWorkflowStage;
  latestProposalAmount?: number;
  latestColorTier?: ProposalColorTier;
  awaitingParty?: 'seller' | 'buyer' | 'admin' | 'none';
  adminStage?: NegotiationAdminStage;
  agreedTotalValue?: number;
  agreedTradeInValue?: number;
  agreedCashComplement?: number;
  buyerConfirmed: boolean;
  sellerConfirmed: boolean;
  buyerConfirmedAt?: string;
  sellerConfirmedAt?: string;
  contactDisclosureAuthorizedBuyer: boolean;
  contactDisclosureAuthorizedSeller: boolean;
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
}

export interface AdminDashboardMetrics {
  mensagensRecebidas: number;
  mensagensAprovadas: number;
  mensagensRejeitadas: number;
  tempoMedioModeracaoSegundos: number;
  propostasEmDinheiro: number;
  propostasComPermuta: number;
  acordosConfirmados: number;
  encontrosAgendados: number;
}
