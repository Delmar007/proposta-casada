'use client';

import type { PublicVehicle, VehicleRecord } from '@/lib/domain/types';

const IDB_NAME = 'mp_vehicles_db';
const IDB_STORE = 'vehicles_store';
const IDB_KEY = 'all_vehicles';
const DELETED_KEY = 'deleted_vehicle_ids';

export type StoredVehicleItem = Partial<VehicleRecord> &
  PublicVehicle & {
    sellerName?: string;
    sellerWhatsapp?: string;
    sellerEmail?: string;
  };

function openVehicleDb(): Promise<IDBDatabase | null> {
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

async function idbGet<T>(key: string, fallback: T): Promise<T> {
  const db = await openVehicleDb();
  if (!db) return fallback;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? fallback);
      req.onerror = () => resolve(fallback);
    } catch {
      resolve(fallback);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openVehicleDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadClientVehicles(): Promise<StoredVehicleItem[]> {
  const list = await idbGet<StoredVehicleItem[]>(IDB_KEY, []);
  return Array.isArray(list) ? list : [];
}

export async function loadDeletedVehicleIds(): Promise<string[]> {
  const list = await idbGet<string[]>(DELETED_KEY, []);
  return Array.isArray(list) ? list : [];
}

export async function saveVehicleToClientStore(vehicle: StoredVehicleItem): Promise<void> {
  const current = await loadClientVehicles();
  const next = [vehicle, ...current.filter((v) => v.id !== vehicle.id)];
  await idbSet(IDB_KEY, next);
}

export async function updateClientVehicleData(
  vehicleId: string,
  updated: StoredVehicleItem
): Promise<void> {
  const current = await loadClientVehicles();
  const exists = current.some((v) => v.id === vehicleId);
  const next = exists
    ? current.map((v) => (v.id === vehicleId ? { ...v, ...updated, id: vehicleId } : v))
    : [{ ...updated, id: vehicleId }, ...current];
  await idbSet(IDB_KEY, next);
}

export async function updateClientVehicleModeration(
  vehicleId: string,
  action: 'approve' | 'pause' | 'delete',
  fallbackVehicle?: StoredVehicleItem
): Promise<void> {
  const current = await loadClientVehicles();
  if (action === 'delete') {
    await idbSet(
      IDB_KEY,
      current.filter((v) => v.id !== vehicleId)
    );
    const deleted = await loadDeletedVehicleIds();
    if (!deleted.includes(vehicleId)) {
      await idbSet(DELETED_KEY, [...deleted, vehicleId]);
    }
    return;
  }

  const nextStatus = action === 'approve' ? 'approved' : 'paused';
  const exists = current.some((v) => v.id === vehicleId);
  const next = exists
    ? current.map((v) => (v.id === vehicleId ? { ...v, moderationStatus: nextStatus } : v))
    : fallbackVehicle
      ? [{ ...fallbackVehicle, moderationStatus: nextStatus }, ...current]
      : current;
  await idbSet(IDB_KEY, next);
}

/**
 * Mescla anúncios vindos da API do servidor com o espelho local IndexedDB,
 * garantindo que nenhum anúncio desapareça em ambientes serverless (Vercel).
 */
export async function mergeWithClientVehicles<T extends StoredVehicleItem>(
  serverVehicles: T[],
  options?: { onlyApproved?: boolean }
): Promise<T[]> {
  const [clientVehicles, deletedIds] = await Promise.all([
    loadClientVehicles(),
    loadDeletedVehicleIds(),
  ]);
  const deletedSet = new Set(deletedIds);
  const byId = new Map<string, T>();

  for (const sv of serverVehicles) {
    if (!deletedSet.has(sv.id)) {
      byId.set(sv.id, sv);
    }
  }

  for (const cv of clientVehicles) {
    if (deletedSet.has(cv.id)) continue;
    const existing = byId.get(cv.id);
    if (existing) {
      // Preserva o status de moderação mais recente do cliente caso o Lambda tenha reiniciado
      byId.set(cv.id, {
        ...existing,
        ...cv,
        moderationStatus: cv.moderationStatus ?? existing.moderationStatus,
      } as T);
    } else {
      byId.set(cv.id, cv as T);
    }
  }

  let merged = Array.from(byId.values());
  if (options?.onlyApproved) {
    merged = merged.filter((v) => (v.moderationStatus ?? 'approved') === 'approved');
  }
  return merged;
}
