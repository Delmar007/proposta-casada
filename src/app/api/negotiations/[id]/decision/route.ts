import { NextRequest, NextResponse } from 'next/server';
import { getActiveUserId } from '@/lib/api/auth';
import { getMarketplaceStore } from '@/lib/domain/store';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const actorId = getActiveUserId(req);
    const body = await req.json();
    const decision = body?.decision as
      | 'close_deal'
      | 'request_new_proposal'
      | 'revise_proposal';

    if (!['close_deal', 'request_new_proposal', 'revise_proposal'].includes(decision)) {
      return NextResponse.json({ error: 'Decisão inválida.' }, { status: 400 });
    }

    const store = getMarketplaceStore();
    const negotiation = store.handleNegotiationDecision({
      negotiationId: id,
      actorId,
      decision,
      reason: typeof body?.reason === 'string' ? body.reason : undefined,
      newCashComplement:
        typeof body?.newCashComplement === 'number' ? body.newCashComplement : undefined,
      newTradeIn: body?.newTradeIn && typeof body.newTradeIn === 'object' ? body.newTradeIn : undefined,
    });

    return NextResponse.json({ negotiation });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao processar etapa da negociação.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
