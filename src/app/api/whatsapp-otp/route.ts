import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

interface PendingOtp {
  code: string;
  phoneDigits: string;
  expiresAt: number;
}

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_FILE = process.env.VERCEL
  ? '/tmp/whatsapp-otps.json'
  : path.join(process.cwd(), '.data', 'whatsapp-otps.json');

const globalForOtp = globalThis as unknown as {
  __whatsappOtpMap?: Record<string, PendingOtp>;
};

function loadOtpMap(): Record<string, PendingOtp> {
  if (globalForOtp.__whatsappOtpMap) return globalForOtp.__whatsappOtpMap;
  try {
    if (fs.existsSync(OTP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(OTP_FILE, 'utf8')) as Record<string, PendingOtp>;
      globalForOtp.__whatsappOtpMap = parsed;
      return parsed;
    }
  } catch {
    // ignore read error
  }
  globalForOtp.__whatsappOtpMap = {};
  return globalForOtp.__whatsappOtpMap;
}

function saveOtpMap(map: Record<string, PendingOtp>): void {
  globalForOtp.__whatsappOtpMap = map;
  try {
    fs.mkdirSync(path.dirname(OTP_FILE), { recursive: true });
    fs.writeFileSync(OTP_FILE, JSON.stringify(map, null, 2), 'utf8');
  } catch {
    // ignore read-only fs
  }
}

function normalizeBrazilPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  return `55${digits}`;
}

async function sendViaConfiguredWhatsappProvider(
  phoneE164Digits: string,
  code: string
): Promise<{ sent: boolean; provider?: string; error?: string }> {
  const message = `PropostaCasada: Seu código de confirmação é ${code}. Válido por 10 minutos. Não compartilhe este código.`;

  // 1. Evolution API (muito usada no Brasil para disparo via WhatsApp)
  const evoUrl = process.env.EVOLUTION_API_URL?.replace(/\/$/, '');
  const evoKey = process.env.EVOLUTION_API_KEY;
  const evoInstance = process.env.EVOLUTION_INSTANCE;
  if (evoUrl && evoKey && evoInstance) {
    const res = await fetch(`${evoUrl}/message/sendText/${encodeURIComponent(evoInstance)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: evoKey },
      body: JSON.stringify({ number: phoneE164Digits, text: message }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      return { sent: false, provider: 'evolution', error: `Falha na Evolution API (${res.status}): ${detail.slice(0, 120)}` };
    }
    return { sent: true, provider: 'evolution' };
  }

  // 2. Z-API
  const zapiInstance = process.env.ZAPI_INSTANCE_ID;
  const zapiToken = process.env.ZAPI_TOKEN;
  const zapiClientToken = process.env.ZAPI_CLIENT_TOKEN;
  if (zapiInstance && zapiToken) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (zapiClientToken) headers['Client-Token'] = zapiClientToken;
    const res = await fetch(
      `https://api.z-api.io/instances/${encodeURIComponent(zapiInstance)}/token/${encodeURIComponent(zapiToken)}/send-text`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ phone: phoneE164Digits, message }),
      }
    );
    if (!res.ok) {
      return { sent: false, provider: 'z-api', error: `Falha ao enviar pela Z-API (${res.status}).` };
    }
    return { sent: true, provider: 'z-api' };
  }

  // 3. Meta WhatsApp Cloud API oficial
  const metaToken = process.env.WHATSAPP_CLOUD_TOKEN;
  const metaPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (metaToken && metaPhoneId) {
    const templateName = process.env.WHATSAPP_OTP_TEMPLATE;
    const payload = templateName
      ? {
          messaging_product: 'whatsapp',
          to: phoneE164Digits,
          type: 'template',
          template: {
            name: templateName,
            language: { code: 'pt_BR' },
            components: [
              {
                type: 'body',
                parameters: [{ type: 'text', text: code }],
              },
            ],
          },
        }
      : {
          messaging_product: 'whatsapp',
          to: phoneE164Digits,
          type: 'text',
          text: { body: message },
        };

    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(metaPhoneId)}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${metaToken}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return { sent: false, provider: 'meta-cloud', error: `Falha na API oficial do WhatsApp (${res.status}).` };
    }
    return { sent: true, provider: 'meta-cloud' };
  }

  // 4. Twilio WhatsApp
  const twSid = process.env.TWILIO_ACCOUNT_SID;
  const twToken = process.env.TWILIO_AUTH_TOKEN;
  const twFrom = process.env.TWILIO_WHATSAPP_FROM;
  if (twSid && twToken && twFrom) {
    const form = new URLSearchParams({
      From: twFrom.startsWith('whatsapp:') ? twFrom : `whatsapp:${twFrom}`,
      To: `whatsapp:+${phoneE164Digits}`,
      Body: message,
    });
    const auth = Buffer.from(`${twSid}:${twToken}`).toString('base64');
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twSid)}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    if (!res.ok) {
      return { sent: false, provider: 'twilio', error: `Falha no Twilio WhatsApp (${res.status}).` };
    }
    return { sent: true, provider: 'twilio' };
  }

  // 5. Webhook genérico (n8n / Make / servidor próprio de WhatsApp)
  const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL;
  if (webhookUrl) {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phoneE164Digits, code, message }),
    });
    if (!res.ok) {
      return { sent: false, provider: 'webhook', error: `Falha no webhook de WhatsApp (${res.status}).` };
    }
    return { sent: true, provider: 'webhook' };
  }

  return {
    sent: false,
    error:
      'Integração de envio automático pelo WhatsApp não configurada no servidor. Configure EVOLUTION_API_URL/EVOLUTION_API_KEY/EVOLUTION_INSTANCE, ZAPI_INSTANCE_ID/ZAPI_TOKEN, WHATSAPP_CLOUD_TOKEN/WHATSAPP_PHONE_NUMBER_ID ou WHATSAPP_WEBHOOK_URL no .env.local.',
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = req.headers.get('x-user-id') || String(body?.userId || 'anon');
    const whatsapp = String(body?.whatsapp || '');
    const localDigits = whatsapp.replace(/\D/g, '');
    if (localDigits.length < 10) {
      return NextResponse.json(
        { error: 'Informe um número de WhatsApp válido com DDD.' },
        { status: 400 }
      );
    }

    const phoneE164Digits = normalizeBrazilPhone(localDigits);
    const code = String(Math.floor(100000 + Math.random() * 900000));

    const delivery = await sendViaConfiguredWhatsappProvider(phoneE164Digits, code);
    if (!delivery.sent) {
      return NextResponse.json(
        {
          sent: false,
          error: delivery.error,
        },
        { status: 503 }
      );
    }

    const map = loadOtpMap();
    map[`${userId}:${localDigits}`] = {
      code,
      phoneDigits: localDigits,
      expiresAt: Date.now() + OTP_TTL_MS,
    };
    saveOtpMap(map);

    // NUNCA retornar o código na resposta para o navegador — ele vai apenas para o WhatsApp
    return NextResponse.json({
      sent: true,
      message: 'Código enviado diretamente para o seu WhatsApp. Confira o aplicativo e digite os 6 dígitos.',
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao enviar código no WhatsApp.' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = req.headers.get('x-user-id') || String(body?.userId || 'anon');
    const whatsapp = String(body?.whatsapp || '');
    const code = String(body?.code || '').trim();
    const localDigits = whatsapp.replace(/\D/g, '');

    if (localDigits.length < 10 || code.length !== 6) {
      return NextResponse.json(
        { verified: false, error: 'Informe o WhatsApp e o código de 6 dígitos.' },
        { status: 400 }
      );
    }

    const map = loadOtpMap();
    const key = `${userId}:${localDigits}`;
    const entry = map[key];

    if (!entry) {
      return NextResponse.json(
        { verified: false, error: 'Nenhum código ativo encontrado. Solicite um novo código para o seu WhatsApp.' },
        { status: 400 }
      );
    }

    if (Date.now() > entry.expiresAt) {
      delete map[key];
      saveOtpMap(map);
      return NextResponse.json(
        { verified: false, error: 'Código expirado. Clique em "Reenviar código" para receber um novo no WhatsApp.' },
        { status: 400 }
      );
    }

    if (entry.code !== code) {
      return NextResponse.json(
        { verified: false, error: 'Código incorreto. Verifique a mensagem no seu WhatsApp.' },
        { status: 400 }
      );
    }

    delete map[key];
    saveOtpMap(map);

    return NextResponse.json({ verified: true });
  } catch (err) {
    return NextResponse.json(
      { verified: false, error: err instanceof Error ? err.message : 'Erro ao validar código.' },
      { status: 500 }
    );
  }
}
