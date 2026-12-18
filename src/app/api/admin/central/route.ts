import { NextRequest, NextResponse } from 'next/server';
import { getMarketplaceStore } from '@/lib/domain/store';
import { getActiveUserId } from '@/lib/api/auth';
import type { NegotiationWorkflowStage } from '@/lib/domain/types';

export async function GET(req: NextRequest) {
  try {
    const adminId = getActiveUserId(req);
    const store = getMarketplaceStore();
    const data = store.getNegotiationCentralData(adminId);
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Acesso negado.';
    return NextResponse.json({ error: message }, { status: 403 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminId = getActiveUserId(req);
    const body = await req.json();
    const store = getMarketplaceStore();

    if (body.action === 'advance_stage') {
      const neg = store.advanceWorkflowStage({
        negotiationId: String(body.negotiationId),
        actorId: adminId,
        toStage: body.toStage as NegotiationWorkflowStage,
        reason: body.reason ? String(body.reason) : undefined,
      });
      return NextResponse.json({ negotiation: neg });
    }

    if (body.action === 'retry_whatsapp') {
      const log = await store.retryWhatsAppNotification(adminId, String(body.notificationId));
      return NextResponse.json({ notification: log });
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro na operação.';
    const status = message.includes('Acesso negado') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
