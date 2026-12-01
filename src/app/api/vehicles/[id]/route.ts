import { NextRequest, NextResponse } from 'next/server';
import { getMarketplaceStore } from '@/lib/domain/store';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const store = getMarketplaceStore();
  const vehicle = store.getPublicVehicleById(id);
  if (!vehicle) {
    return NextResponse.json({ error: 'Veículo não encontrado.' }, { status: 404 });
  }
  return NextResponse.json({ vehicle });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const store = getMarketplaceStore();

    if (body.vehicle && typeof body.vehicle === 'object' && body.vehicle.id === id) {
      store.upsertVehicleFromClient(body.vehicle);
    }

    const patch = body.patch && typeof body.patch === 'object' ? body.patch : body;
    const updated = store.updateVehicleListing(id, patch);
    return NextResponse.json({ vehicle: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao atualizar anúncio.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const store = getMarketplaceStore();
    try {
      const body = await req.json().catch(() => null);
      if (body?.vehicle && typeof body.vehicle === 'object' && body.vehicle.id === id) {
        store.upsertVehicleFromClient(body.vehicle);
      }
    } catch {
      // sem body
    }
    const result = store.moderateVehicleListing(id, 'delete');
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao excluir anúncio.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
