import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import type { BannerItem } from '@/lib/banners/banner-store';

const BANNERS_FILE = process.env.VERCEL
  ? '/tmp/banners.json'
  : path.join(process.cwd(), '.data', 'banners.json');

const LEGACY_STATE_FILE = process.env.VERCEL
  ? '/tmp/marketplace-state.json'
  : path.join(process.cwd(), '.data', 'marketplace-state.json');

const globalForBanners = globalThis as unknown as {
  __persistedBannersCache?: BannerItem[];
};

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

function filterValidBanners(raw: unknown): BannerItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (b): b is BannerItem =>
      Boolean(
        b &&
          typeof b === 'object' &&
          typeof (b as BannerItem).id === 'string' &&
          typeof (b as BannerItem).imageUrl === 'string'
      )
  );
}

function readBannersFromDisk(): BannerItem[] {
  try {
    if (fs.existsSync(BANNERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(BANNERS_FILE, 'utf8')) as unknown;
      return filterValidBanners(parsed);
    }
    // Migração automática caso existam banners no arquivo legado marketplace-state.json
    if (fs.existsSync(LEGACY_STATE_FILE)) {
      const state = JSON.parse(fs.readFileSync(LEGACY_STATE_FILE, 'utf8')) as {
        banners?: unknown;
      };
      const migrated = filterValidBanners(state?.banners);
      if (migrated.length > 0) {
        writeBannersToDisk(migrated);
        return migrated;
      }
    }
  } catch {
    // fallback para cache em memória
  }
  return globalForBanners.__persistedBannersCache ?? [];
}

function writeBannersToDisk(banners: BannerItem[]): boolean {
  globalForBanners.__persistedBannersCache = banners;
  try {
    fs.mkdirSync(path.dirname(BANNERS_FILE), { recursive: true });
    fs.writeFileSync(BANNERS_FILE, JSON.stringify(banners, null, 2), 'utf8');
    return true;
  } catch {
    return false;
  }
}

export async function loadPersistedBannersFromServer(): Promise<BannerItem[]> {
  const supabase = getServerSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('site_banners')
        .select('banners_json')
        .eq('id', 'default')
        .maybeSingle();

      if (!error && data && Array.isArray(data.banners_json)) {
        const valid = filterValidBanners(data.banners_json);
        writeBannersToDisk(valid);
        return valid;
      }
    } catch {
      // tabela site_banners ainda não criada ou Supabase indisponível -> segue com disco/memória
    }
  }

  return readBannersFromDisk();
}

export async function savePersistedBannersToServer(
  banners: BannerItem[]
): Promise<{ banners: BannerItem[]; persistedToDisk: boolean; persistedToSupabase: boolean }> {
  const valid = filterValidBanners(banners);
  const persistedToDisk = writeBannersToDisk(valid);
  let persistedToSupabase = false;

  const supabase = getServerSupabase();
  if (supabase) {
    try {
      const { error } = await supabase.from('site_banners').upsert(
        {
          id: 'default',
          banners_json: valid,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (!error) {
        persistedToSupabase = true;
      }
    } catch {
      // fallback seguro em disco + memória
    }
  }

  return {
    banners: valid,
    persistedToDisk,
    persistedToSupabase,
  };
}
