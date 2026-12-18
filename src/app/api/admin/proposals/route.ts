import { NextRequest, NextResponse } from 'next/server';
import { getMarketplaceStore } from '@/lib/domain/store';
import type { NegotiationAdminStage } from '@/lib/domain/types';

export async function GET() {
  try {
    const store = getMarketplaceStore();
    const proposals = store.getAdminProposals();
    return NextResponse.json({ proposals });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao carregar propostas.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const negotiationId = String(body?.negotiationId ?? '').trim();
    const target =
      body?.target === 'seller' || body?.target === 'buyer' ? body.target : 'both';
    const text = String(body?.text ?? '').trim();

    if (!negotiationId || !text) {
      return NextResponse.json(
        { error: 'Informe a negociação e a mensagem.' },
        { status: 400 }
      );
    }

    const store = getMarketplaceStore();
    const message = store.sendAdminSiteMessage({ negotiationId, target, text });
    return NextResponse.json({ message }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao enviar mensagem.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const negotiationId = String(body?.negotiationId ?? '').trim();
    const action = body?.action as 'update_trade_in_images' | 'forward_trade_in' | undefined;

    if (!negotiationId) {
      return NextResponse.json({ error: 'Informe a negociação.' }, { status: 400 });
    }

    const store = getMarketplaceStore();

    if (action === 'update_trade_in_images' || action === 'forward_trade_in') {
      const maskedPhotos = Array.isArray(body?.maskedPhotos)
        ? body.maskedPhotos.map((u: unknown) => String(u ?? ''))
        : undefined;
      const negotiation = store.updateAndForwardTradeIn(negotiationId, {
        maskedPhotos,
        forwardToSeller: action === 'forward_trade_in',
      });
      return NextResponse.json({ negotiation });
    }

    const adminStage = body?.adminStage as NegotiationAdminStage;
    const validStages: NegotiationAdminStage[] = [
      'enviada_ao_cliente',
      'quer_ver_o_carro',
      'negocio_fechado',
    ];
    if (!validStages.includes(adminStage)) {
      return NextResponse.json(
        { error: 'Informe a negociação e um estágio válido.' },
        { status: 400 }
      );
    }

    const negotiation = store.updateNegotiationAdminStage(negotiationId, adminStage);
    return NextResponse.json({ negotiation });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao atualizar estágio.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = await req.json();
    const negotiationId = String(body?.negotiationId ?? '').trim();
    if (!negotiationId) {
      return NextResponse.json({ error: 'Informe a negociação.' }, { status: 400 });
    }
    const store = getMarketplaceStore();
    store.deleteNegotiation(negotiationId);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao excluir proposta.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
