import { NextRequest, NextResponse } from 'next/server';
import { getMarketplaceStore } from '@/lib/domain/store';
import type { BannerItem } from '@/lib/banners/banner-store';
import {
  loadPersistedBannersFromServer,
  savePersistedBannersToServer,
} from '@/lib/persistence/banner-db';

export async function GET() {
  try {
    const banners = await loadPersistedBannersFromServer();
    return NextResponse.json({ banners });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao carregar banners.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const raw = Array.isArray(body?.banners) ? body.banners : [];
    const valid: BannerItem[] = raw.filter(
      (b: unknown): b is BannerItem =>
        Boolean(
          b &&
            typeof b === 'object' &&
            typeof (b as BannerItem).id === 'string' &&
            typeof (b as BannerItem).imageUrl === 'string'
        )
    );

    const result = await savePersistedBannersToServer(valid);
    try {
      const store = getMarketplaceStore();
      store.saveBanners(valid);
    } catch {
      // não impede se marketplace-state.json estiver ocupado
    }

    return NextResponse.json({
      ok: true,
      banners: result.banners,
      persistedToDisk: result.persistedToDisk,
      persistedToSupabase: result.persistedToSupabase,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao salvar banners.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
