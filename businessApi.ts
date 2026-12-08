import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { apiFetch } from './api';
import { EMPTY_BUSINESS_DATA, loadBusinessData, saveBusinessData } from './businessService';
import type { BusinessData, Shop, ShopMember } from '../types/lifegen';

/**
 * LEVEL 2 — Business Suite server client.
 * Shop records live in the backend database, isolated per shop. The browser
 * keeps an offline cache (localStorage) but the server is the source of truth
 * whenever the user is signed in. Existing local records are migrated once
 * into the user's first shop — nothing is ever deleted.
 */

/* ---------- raw API ---------- */

export async function getShops(): Promise<{ shops: Shop[] }> {
  return apiFetch('/api/business/shops');
}

export async function createShop(name: string): Promise<{ shop: Shop }> {
  return apiFetch('/api/business/shops', { method: 'POST', body: JSON.stringify({ name }) });
}

export async function getShop(shopId: string): Promise<{ shop: Shop; members: ShopMember[] }> {
  return apiFetch(`/api/business/shops/${encodeURIComponent(shopId)}`);
}

export async function addShopMember(shopId: string, email: string): Promise<{ member: ShopMember }> {
  return apiFetch(`/api/business/shops/${encodeURIComponent(shopId)}/members`, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function getShopData(shopId: string): Promise<{ shopId: string; data: BusinessData }> {
  return apiFetch(`/api/business/shops/${encodeURIComponent(shopId)}/data`);
}

export async function putShopData(shopId: string, data: BusinessData): Promise<{ ok: boolean }> {
  return apiFetch(`/api/business/shops/${encodeURIComponent(shopId)}/data`, {
    method: 'PUT',
    body: JSON.stringify({ data }),
  });
}

/* ---------- shared active-shop selection (synced across components) ---------- */

const SHOP_KEY = 'lifegen_shop_id';
let activeShopId: string | null = null;
try {
  activeShopId = localStorage.getItem(SHOP_KEY);
} catch {
  activeShopId = null;
}
const shopListeners = new Set<() => void>();

function getShopSnapshot(): string | null {
  return activeShopId;
}

function subscribeShop(fn: () => void): () => void {
  shopListeners.add(fn);
  return () => {
    shopListeners.delete(fn);
  };
}

export function setActiveShopId(id: string | null): void {
  activeShopId = id;
  try {
    if (id) localStorage.setItem(SHOP_KEY, id);
    else localStorage.removeItem(SHOP_KEY);
  } catch {
    /* ignore restricted storage */
  }
  shopListeners.forEach((fn) => fn());
}

export function useActiveShopId(): [string | null, (id: string | null) => void] {
  const id = useSyncExternalStore(subscribeShop, getShopSnapshot);
  return [id, setActiveShopId];
}

/* ---------- server-backed business data hook ---------- */

function isEmptyData(data: BusinessData): boolean {
  return !data.parties.length && !data.inventory.length && !data.entries.length && !data.expenses.length;
}

function hasLocalData(data: BusinessData): boolean {
  return !isEmptyData(data);
}

export interface ServerBusiness {
  data: BusinessData;
  shops: Shop[];
  shopId: string | null;
  members: ShopMember[];
  shopRole: 'owner' | 'member' | null;
  loading: boolean;
  error: string;
  migrated: boolean;
  selectShop: (id: string) => void;
  createShop: (name: string) => Promise<void>;
  addMember: (email: string) => Promise<void>;
  commit: (next: BusinessData) => void;
  refresh: () => Promise<void>;
}

export function useServerBusiness(): ServerBusiness {
  const [shopId, selectShop] = useActiveShopId();
  const [shops, setShops] = useState<Shop[]>([]);
  const [members, setMembers] = useState<ShopMember[]>([]);
  const [shopRole, setShopRole] = useState<'owner' | 'member' | null>(null);
  const [data, setData] = useState<BusinessData>(() => loadBusinessData());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [migrated, setMigrated] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { shops: myShops } = await getShops();
      let list = myShops;
      if (!list.length) {
        const created = await createShop('My Shop');
        list = [created.shop];
      }
      setShops(list);
      let id = activeShopId;
      if (!id || !list.some((s) => s.id === id)) {
        id = list[0].id;
        setActiveShopId(id);
      }
      const [shopDetail, shopData] = await Promise.all([getShop(id), getShopData(id)]);
      setMembers(shopDetail.members);
      setShopRole(shopDetail.shop.role);
      const local = loadBusinessData();
      if (isEmptyData(shopData.data) && hasLocalData(local) && !localStorage.getItem(`lifegen_migrated_${id}`)) {
        // One-time migration: preserve this browser's existing records.
        await putShopData(id, local);
        try {
          localStorage.setItem(`lifegen_migrated_${id}`, '1');
        } catch {
          /* ignore */
        }
        setMigrated(true);
        setData(local);
      } else {
        setData(shopData.data);
        saveBusinessData(shopData.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load shop data.');
      setData(loadBusinessData());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, shopId]);

  const commit = useCallback(
    (next: BusinessData) => {
      setData(next);
      saveBusinessData(next);
      const id = activeShopId;
      if (!id) return;
      void putShopData(id, next).catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Could not save shop data.');
      });
    },
    [],
  );

  const handleCreateShop = useCallback(async (name: string) => {
    const created = await createShop(name);
    const { shops: myShops } = await getShops();
    setShops(myShops);
    setActiveShopId(created.shop.id);
  }, []);

  const handleAddMember = useCallback(
    async (email: string) => {
      const id = activeShopId;
      if (!id) throw new Error('No active shop.');
      await addShopMember(id, email);
      const detail = await getShop(id);
      setMembers(detail.members);
    },
    [],
  );

  return {
    data,
    shops,
    shopId,
    members,
    shopRole,
    loading,
    error,
    migrated,
    selectShop,
    createShop: handleCreateShop,
    addMember: handleAddMember,
    commit,
    refresh,
  };
}

export { EMPTY_BUSINESS_DATA };
