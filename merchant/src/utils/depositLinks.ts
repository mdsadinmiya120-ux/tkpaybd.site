import { DepositLinkItem } from '../types';
import { database } from '../firebase';
import { ref, set, get, remove, onValue, update } from 'firebase/database';

const STORAGE_KEY = 'chaopaopay_deposit_links';

export const getLocalDepositLinks = (): DepositLinkItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
};

const saveLocalDepositLinks = (list: DepositLinkItem[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event('depositLinksUpdated'));
  } catch (e) {}
};

export const saveDepositLink = async (item: DepositLinkItem) => {
  const current = getLocalDepositLinks().filter(l => l.transactionId !== item.transactionId);
  const updated = [item, ...current];
  saveLocalDepositLinks(updated);

  if (database && item.transactionId) {
    try {
      await set(ref(database, `deposit_links/${item.transactionId}`), item);
    } catch (e) {
      console.warn('Firebase saveDepositLink error:', e);
    }
  }
};

export const updateDepositLinkControl = async (
  txId: string,
  changes: Partial<Pick<DepositLinkItem, 'isActive' | 'status' | 'note' | 'amount' | 'method'>>
) => {
  const current = getLocalDepositLinks();
  const updated = current.map(l => (l.transactionId === txId ? { ...l, ...changes } : l));
  saveLocalDepositLinks(updated);

  if (database && txId) {
    try {
      await update(ref(database, `deposit_links/${txId}`), changes);
    } catch (e) {
      console.warn('Firebase updateDepositLinkControl error:', e);
    }
  }
};

export const deleteDepositLink = async (txId: string) => {
  const current = getLocalDepositLinks().filter(l => l.transactionId !== txId);
  saveLocalDepositLinks(current);

  if (database && txId) {
    try {
      await remove(ref(database, `deposit_links/${txId}`));
    } catch (e) {
      console.warn('Firebase deleteDepositLink error:', e);
    }
  }
};

export const subscribeDepositLinks = (
  onUpdate: (links: DepositLinkItem[]) => void
): (() => void) => {
  const local = getLocalDepositLinks();
  if (local.length > 0) {
    onUpdate(local);
  }

  if (!database) return () => {};

  const unsub = onValue(ref(database, 'deposit_links'), (snap) => {
    if (snap.exists()) {
      const val = snap.val() as Record<string, DepositLinkItem>;
      const list = Object.values(val || {})
        .filter(item => item && item.transactionId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      saveLocalDepositLinks(list);
      onUpdate(list);
    } else {
      saveLocalDepositLinks([]);
      onUpdate([]);
    }
  });

  return () => unsub();
};

export const fetchDepositLinkById = async (txId: string): Promise<DepositLinkItem | null> => {
  const localMatch = getLocalDepositLinks().find(l => l.transactionId === txId);
  if (!database || !txId) return localMatch || null;

  try {
    const snap = await get(ref(database, `deposit_links/${txId}`));
    if (snap.exists()) {
      return snap.val() as DepositLinkItem;
    }
  } catch (e) {}

  return localMatch || null;
};
