import { ProposalColorTier, UserProfile } from '@/lib/domain/types';

export function formatBRLValue(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/**
 * Gera a mensagem oficial de acordo com a classificação da proposta.
 * Nunca inclui preço mínimo confidencial nem dados pessoais do comprador.
 */
export function buildProposalNotificationMessage(
  colorTier: ProposalColorTier,
  totalAmount: number
): string {
  const formatted = formatBRLValue(totalAmount);

  if (colorTier === 'green') {
    return `Proposta Casada: excelente notícia! Alguém ofertou ${formatted} pelo seu veículo. Seu preço pedido foi atingido!`;
  }
  if (colorTier === 'yellow') {
    return `Proposta Casada: alguém ofertou ${formatted} pelo seu veículo. Sua faixa mínima de negociação foi atingida!`;
  }
  return `Proposta Casada: alguém ofertou ${formatted} pelo seu veículo. Acesse sua Central de Negociações para acompanhar.`;
}

export function isWithinQuietHours(profile?: UserProfile, now = new Date()): boolean {
  if (!profile) return false;
  const start = profile.quietHoursStart;
  const end = profile.quietHoursEnd;
  if (typeof start !== 'number' || typeof end !== 'number') return false;
  const hour = now.getHours();
  if (start === end) return false;
  if (start < end) {
    return hour >= start && hour < end;
  }
  // Ex: 22h às 08h
  return hour >= start || hour < end;
}

export function normalizePhoneForWhatsApp(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`;
}

export interface WhatsAppDispatchResult {
  status: 'sent' | 'failed' | 'skipped_quiet_hours' | 'skipped_no_consent';
  providerMessageId?: string;
  errorMessage?: string;
  templateName?: string;
}

/**
 * Envia notificação pela API oficial do WhatsApp Business (Meta Cloud API).
 * Não simula envio quando as variáveis de ambiente não estão configuradas.
 */
export async function sendWhatsAppBusinessNotification(params: {
  recipientPhone: string;
  messageBody: string;
  colorTier: ProposalColorTier;
  formattedAmount: string;
  consentVerified: boolean;
  inQuietHours: boolean;
}): Promise<WhatsAppDispatchResult> {
  if (!params.consentVerified) {
    return {
      status: 'skipped_no_consent',
      errorMessage: 'Destinatário sem consentimento ativo para notificações via WhatsApp.',
    };
  }

  if (params.inQuietHours) {
    return {
      status: 'skipped_quiet_hours',
      errorMessage: 'Envio adiado: horário de silêncio configurado pelo usuário.',
    };
  }

  const token = process.env.WHATSAPP_CLOUD_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    return {
      status: 'failed',
      errorMessage:
        'Integração WhatsApp Business não configurada (WHATSAPP_CLOUD_TOKEN / WHATSAPP_PHONE_NUMBER_ID ausentes).',
    };
  }

  const toDigits = normalizePhoneForWhatsApp(params.recipientPhone);
  if (toDigits.length < 12) {
    return {
      status: 'failed',
      errorMessage: 'Número de telefone do destinatário inválido para WhatsApp.',
    };
  }

  const templateMap: Record<ProposalColorTier, string | undefined> = {
    red: process.env.WHATSAPP_TEMPLATE_RED,
    yellow: process.env.WHATSAPP_TEMPLATE_YELLOW,
    green: process.env.WHATSAPP_TEMPLATE_GREEN,
  };
  const templateName = templateMap[params.colorTier];

  const payload = templateName
    ? {
        messaging_product: 'whatsapp',
        to: toDigits,
        type: 'template',
        template: {
          name: templateName,
          language: { code: 'pt_BR' },
          components: [
            {
              type: 'body',
              parameters: [{ type: 'text', text: params.formattedAmount }],
            },
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        to: toDigits,
        type: 'text',
        text: { body: params.messageBody },
      };

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }
    );

    const data = (await res.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return {
        status: 'failed',
        templateName,
        errorMessage: data.error?.message || `Erro HTTP ${res.status} na API do WhatsApp Business.`,
      };
    }

    return {
      status: 'sent',
      templateName,
      providerMessageId: data.messages?.[0]?.id,
    };
  } catch (err) {
    return {
      status: 'failed',
      templateName,
      errorMessage: err instanceof Error ? err.message : 'Falha de rede ao chamar API do WhatsApp.',
    };
  }
}
