export type BannerTransitionType = 'top-to-bottom' | 'side-to-side' | 'fade';
export type BannerPlacement = 'top' | 'feed';
export type BannerListingScope = 'all' | 'vehicle' | 'property';

export interface BannerItem {
  id: string;
  title: string;
  imageUrl: string;
  linkUrl?: string;
  transition: BannerTransitionType;
  durationSeconds: number;
  active: boolean;
  createdAt: string;
  placement?: BannerPlacement;
  listingType?: BannerListingScope;
  category?: string;
  subcategory?: string;
}

export function getBannerTargetLabel(banner: BannerItem): string {
  if ((banner.placement ?? 'top') === 'top') {
    return 'Topo Principal (764×180)';
  }
  if (banner.category && banner.subcategory) {
    return `Feed • ${banner.category} → ${banner.subcategory}`;
  }
  if (banner.category) {
    return `Feed • ${banner.category}`;
  }
  if (banner.listingType === 'property') {
    return 'Feed • Página Principal Imóveis';
  }
  if (banner.listingType === 'vehicle') {
    return 'Feed • Página Principal Carros';
  }
  return 'Feed • Geral (Todas as Páginas)';
}

function normBannerText(s?: string | null): string {
  return (s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Seleciona os banners rotativos do feed (764x180) segmentados por:
 * 1) Categoria + Subcategoria exata (ex.: Carros → Sedã, Residências → Casa)
 * 2) Categoria exata (ex.: Carros, Motos, Residências)
 * 3) Página principal da seção (Carros ou Imóveis)
 * 4) Geral (todas as páginas)
 */
export function getMatchingFeedBanners(
  banners: BannerItem[],
  opts: {
    sidebarMode: 'vehicle' | 'property';
    activeCategory?: string | null;
    activeSubcategory?: string | null;
  }
): BannerItem[] {
  const activeFeed = banners.filter(
    (b) => b.active && b.imageUrl && b.placement === 'feed'
  );
  if (activeFeed.length === 0) return [];

  const normCat = normBannerText(opts.activeCategory);
  const normSub = normBannerText(opts.activeSubcategory);

  // 1. Categoria + Subcategoria específica
  if (normCat && normSub) {
    const exactSub = activeFeed.filter(
      (b) => normBannerText(b.category) === normCat && normBannerText(b.subcategory) === normSub
    );
    if (exactSub.length > 0) return exactSub;
  }

  // 2. Categoria específica (sem subcategoria)
  if (normCat) {
    const exactCat = activeFeed.filter(
      (b) => normBannerText(b.category) === normCat && !normBannerText(b.subcategory)
    );
    if (exactCat.length > 0) return exactCat;
  }

  // 3. Página principal da seção (Carros ou Imóveis)
  const sectionMain = activeFeed.filter(
    (b) =>
      b.listingType === opts.sidebarMode &&
      !normBannerText(b.category) &&
      !normBannerText(b.subcategory)
  );
  if (sectionMain.length > 0) return sectionMain;

  // 4. Fallback geral do feed
  const general = activeFeed.filter(
    (b) =>
      (!b.listingType || b.listingType === 'all') &&
      !normBannerText(b.category) &&
      !normBannerText(b.subcategory)
  );
  return general;
}

const STORAGE_KEY = 'mp_custom_banners';
const IDB_NAME = 'mp_banners_db';
const IDB_STORE = 'banners_store';
const IDB_KEY = 'all_banners';
export const BANNERS_UPDATED_EVENT = 'mp-banners-updated';

export const BANNER_TRANSITION_LABELS: Record<BannerTransitionType, string> = {
  'top-to-bottom': 'De cima para baixo',
  'side-to-side': 'De um lado para o outro',
  fade: 'Suave (Fade)',
};

function openBannerDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function loadBannersFromIdb(): Promise<BannerItem[]> {
  const db = await openBannerDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result;
        resolve(Array.isArray(val) ? val : []);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function saveBannersToIdb(banners: BannerItem[]): Promise<void> {
  const db = await openBannerDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(banners, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function loadStoredBanners(): BannerItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (b): b is BannerItem =>
        Boolean(b && typeof b.id === 'string' && typeof b.imageUrl === 'string')
    );
  } catch {
    return [];
  }
}

export function saveStoredBanners(banners: BannerItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(banners));
  } catch {
    // Ignora QuotaExceededError do localStorage quando houver muitos banners;
    // a persistência principal ilimitada fica no servidor (/api/banners) + IndexedDB.
  }
  window.dispatchEvent(new Event(BANNERS_UPDATED_EVENT));
}

/**
 * Carrega banners persistidos (API do servidor + IndexedDB ilimitado + migração de localStorage).
 * Garante que os banners nunca desapareçam ao reabrir o site e suporta quantidade ilimitada.
 */
const CLEARED_FLAG_KEY = 'mp_banners_cleared';

export async function fetchPersistedBanners(): Promise<BannerItem[]> {
  let serverBanners: BannerItem[] = [];
  let serverResponded = false;
  try {
    const res = await fetch('/api/banners', { cache: 'no-store' });
    if (res.ok) {
      serverResponded = true;
      const data = await res.json();
      if (Array.isArray(data.banners)) {
        serverBanners = data.banners;
      }
    }
  } catch {
    // Fallback para IndexedDB/localStorage se offline
  }

  const idbBanners = await loadBannersFromIdb();
  const legacyBanners = loadStoredBanners();

  if (serverBanners.length > 0) {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(CLEARED_FLAG_KEY);
    }
    await saveBannersToIdb(serverBanners);
    return serverBanners;
  }

  const explicitlyCleared =
    typeof window !== 'undefined' && window.localStorage.getItem(CLEARED_FLAG_KEY) === 'true';
  if (serverResponded && explicitlyCleared) {
    await saveBannersToIdb([]);
    return [];
  }

  const localFallback = idbBanners.length > 0 ? idbBanners : legacyBanners;
  if (localFallback.length > 0) {
    // Restaura no servidor e no IndexedDB para permanecerem sempre ativos
    await saveBannersToIdb(localFallback);
    try {
      await fetch('/api/banners', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ banners: localFallback }),
      });
    } catch {
      // ignora erro de rede temporário
    }
    return localFallback;
  }

  return [];
}

/**
 * Salva banners de forma ilimitada no IndexedDB e sincroniza no servidor (/api/banners).
 */
export async function savePersistedBanners(
  banners: BannerItem[]
): Promise<{ ok: boolean; error?: string }> {
  if (typeof window !== 'undefined') {
    if (banners.length === 0) {
      window.localStorage.setItem(CLEARED_FLAG_KEY, 'true');
    } else {
      window.localStorage.removeItem(CLEARED_FLAG_KEY);
    }
  }

  await saveBannersToIdb(banners);
  saveStoredBanners(banners);

  let serverOk = false;
  let serverError: string | undefined;
  try {
    const res = await fetch('/api/banners', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ banners }),
    });
    if (res.ok) {
      serverOk = true;
    } else {
      const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
      serverError = errJson?.error || `Erro HTTP ${res.status} ao salvar no servidor.`;
    }
  } catch {
    serverError = 'Não foi possível conectar ao servidor para gravar os banners.';
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(BANNERS_UPDATED_EVENT));
  }

  return serverOk ? { ok: true } : { ok: false, error: serverError };
}

/**
 * Lê um arquivo de imagem como Data URL original (sem cortar) para permitir
 * posicionamento e zoom livres dentro da grade 1024x250.
 */
export function readBannerFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

/**
 * Renderiza a imagem posicionada (panX/panY em [-1, 1] e zoom >= 1)
 * exatamente dentro da grade final de 764 x 180 px.
 */
export function renderPositionedBannerToDataUrl(
  imageUrl: string,
  panX: number,
  panY: number,
  zoom: number,
  targetWidth = 764,
  targetHeight = 180
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!imageUrl.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onerror = () => {
      // Se URL externa bloquear CORS no canvas, preserva a URL original para não impedir o salvamento
      resolve(imageUrl);
    };
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(imageUrl);
        return;
      }

      const baseScale = Math.max(targetWidth / img.width, targetHeight / img.height);
      const scale = baseScale * Math.max(0.2, zoom);
      const drawW = img.width * scale;
      const drawH = img.height * scale;

      const maxOffsetX = Math.abs(drawW - targetWidth) / 2;
      const maxOffsetY = Math.abs(drawH - targetHeight) / 2;
      const clampedPanX = Math.max(-1, Math.min(1, panX));
      const clampedPanY = Math.max(-1, Math.min(1, panY));

      const x = (targetWidth - drawW) / 2 + clampedPanX * maxOffsetX;
      const y = (targetHeight - drawH) / 2 + clampedPanY * maxOffsetY;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, x, y, drawW, drawH);

      try {
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      } catch {
        resolve(imageUrl);
      }
    };
    img.src = imageUrl;
  });
}

/**
 * Converte um arquivo de imagem importado em Data URL otimizado para 1024x250.
 */
export function processBannerImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo não é uma imagem válida.'));
      img.onload = () => {
        const targetWidth = 1024;
        const targetHeight = Math.min(250, Math.round((img.height / img.width) * targetWidth) || 250);
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
