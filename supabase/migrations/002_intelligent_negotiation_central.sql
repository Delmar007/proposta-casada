-- ============================================================================
-- MÓDULO INTELIGENTE DE NEGOCIAÇÃO MONITORADA — PROPOSTA CASADA
-- Migration: 002_intelligent_negotiation_central.sql
-- ============================================================================

-- 1. Estender negotiations com estágio de 9 etapas, classificação e consentimento
ALTER TABLE public.negotiations
  ADD COLUMN IF NOT EXISTS workflow_stage TEXT NOT NULL DEFAULT 'PROPOSTA_RECEBIDA' CHECK (
    workflow_stage IN (
      'ANUNCIO_PUBLICADO',
      'PROPOSTA_RECEBIDA',
      'EM_AVALIACAO',
      'CONTRAPROPOSTA',
      'INTERESSE_CONFIRMADO',
      'VISITA_OU_INSPECAO',
      'NEGOCIO_EM_APROVACAO',
      'NEGOCIO_ACEITO',
      'CONCLUIDO',
      'RECUSADO',
      'CANCELADO',
      'EXPIRADO',
      'SUSPENSO_PARA_ANALISE'
    )
  ),
  ADD COLUMN IF NOT EXISTS latest_proposal_amount NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS latest_color_tier TEXT CHECK (latest_color_tier IN ('red', 'yellow', 'green')),
  ADD COLUMN IF NOT EXISTS awaiting_party TEXT CHECK (awaiting_party IN ('seller', 'buyer', 'admin', 'none')),
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;

-- 2. Histórico imutável de propostas e contrapropostas
CREATE TABLE IF NOT EXISTS public.proposal_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  negotiation_id UUID NOT NULL REFERENCES public.negotiations(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('buyer', 'seller', 'admin')),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('initial_offer', 'counteroffer', 'revised_offer')),
  cash_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  trade_in_value NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
  -- Classificação congelada no momento do envio (calculada exclusivamente no backend)
  color_tier TEXT NOT NULL CHECK (color_tier IN ('red', 'yellow', 'green')),
  asking_price_snapshot NUMERIC(12,2),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Impede UPDATE/DELETE no histórico de propostas (imutabilidade)
CREATE OR REPLACE FUNCTION public.prevent_proposal_history_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'proposal_history é imutável e não pode ser alterado ou excluído.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_proposal_history_immutable ON public.proposal_history;
CREATE TRIGGER trg_proposal_history_immutable
  BEFORE UPDATE OR DELETE ON public.proposal_history
  FOR EACH ROW EXECUTE FUNCTION public.prevent_proposal_history_mutation();

-- 3. Eventos de estágio da negociação (linha do tempo)
CREATE TABLE IF NOT EXISTS public.negotiation_stage_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  negotiation_id UUID NOT NULL REFERENCES public.negotiations(id) ON DELETE CASCADE,
  from_stage TEXT,
  to_stage TEXT NOT NULL,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('buyer', 'seller', 'admin', 'system')),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Log e controle de notificações WhatsApp Business
CREATE TABLE IF NOT EXISTS public.whatsapp_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  negotiation_id UUID NOT NULL REFERENCES public.negotiations(id) ON DELETE CASCADE,
  recipient_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_phone TEXT NOT NULL,
  color_tier TEXT NOT NULL CHECK (color_tier IN ('red', 'yellow', 'green')),
  dedup_key TEXT NOT NULL UNIQUE,
  message_body TEXT NOT NULL,
  template_name TEXT,
  provider_message_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'skipped_quiet_hours', 'skipped_no_consent')),
  error_message TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  consent_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ
);

-- 5. Registro de tentativas antiburla (compartilhamento de contato)
CREATE TABLE IF NOT EXISTS public.contact_leak_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  negotiation_id UUID NOT NULL REFERENCES public.negotiations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('buyer', 'seller')),
  raw_content TEXT NOT NULL,
  detected_flags TEXT[] NOT NULL DEFAULT '{}',
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. RLS (Row Level Security)
ALTER TABLE public.proposal_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.negotiation_stage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_leak_attempts ENABLE ROW LEVEL SECURITY;

-- Comprador e vendedor só veem histórico e eventos de suas próprias negociações; admin vê tudo
CREATE POLICY "proposal_history_select_party_or_admin" ON public.proposal_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.negotiations n
      WHERE n.id = proposal_history.negotiation_id
        AND (n.buyer_id = auth.uid() OR n.seller_id = auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('moderator', 'senior_moderator', 'admin')
    )
  );

CREATE POLICY "stage_events_select_party_or_admin" ON public.negotiation_stage_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.negotiations n
      WHERE n.id = negotiation_stage_events.negotiation_id
        AND (n.buyer_id = auth.uid() OR n.seller_id = auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('moderator', 'senior_moderator', 'admin')
    )
  );

-- Notificações WhatsApp e tentativas antiburla: restrito ao admin/moderação
CREATE POLICY "whatsapp_notifications_admin_only" ON public.whatsapp_notifications
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('moderator', 'senior_moderator', 'admin')
    )
  );

CREATE POLICY "contact_leak_attempts_admin_only" ON public.contact_leak_attempts
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('moderator', 'senior_moderator', 'admin')
    )
  );
