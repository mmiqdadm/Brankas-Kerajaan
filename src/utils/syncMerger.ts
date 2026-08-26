/**
 * Smart Household Financial Sync Merger
 * Menggabungkan data finansial pasangan dari dua perangkat (suami & istri) secara cerdas:
 * - Transaksi digabungkan berdasarkan ID unik tanpa saling hapus / timpa
 * - Saldo kantong & bank diselaraskan dengan pembaruan paling mutakhir
 * - Kategori baru dari kedua belah pihak dipertahankan
 * - Tagihan bulanan disinkronkan status pembayarannya
 */

import { Transaction, Category, Wallet, BankAccount, RecurringBill, HouseholdProfile } from '../types';

export interface SyncPayload {
  transactions: Transaction[];
  categories: Category[];
  wallets: Wallet[];
  banks: BankAccount[];
  bills: RecurringBill[];
  cycleConfig?: any;
  budgetThresholds?: any;
  profile?: HouseholdProfile;
  updatedAt?: number;
  sender?: string;
}

export function mergeHouseholdData(
  local: SyncPayload,
  remote: SyncPayload
): { merged: SyncPayload; newCountFromPartner: number } {
  if (!remote || !Array.isArray(remote.transactions)) {
    return { merged: local, newCountFromPartner: 0 };
  }
  if (!local || !Array.isArray(local.transactions)) {
    return { merged: remote, newCountFromPartner: remote.transactions.length };
  }

  // 1. Gabungkan Transaksi Berdasarkan ID Unik
  const txMap = new Map<string, Transaction>();
  let newCountFromPartner = 0;

  // Masukkan semua transaksi lokal
  (local.transactions || []).forEach((tx) => {
    if (tx && tx.id) {
      txMap.set(tx.id, tx);
    }
  });

  // Gabungkan transaksi remote dari pasangan
  (remote.transactions || []).forEach((tx) => {
    if (tx && tx.id) {
      if (!txMap.has(tx.id)) {
        txMap.set(tx.id, tx);
        newCountFromPartner++;
      } else {
        const localTx = txMap.get(tx.id)!;
        const remoteTime = tx.updatedAt || tx.createdAt || 0;
        const localTime = localTx.updatedAt || localTx.createdAt || 0;
        if (remoteTime > localTime) {
          txMap.set(tx.id, tx);
        }
      }
    }
  });

  // Urutkan transaksi dari yang paling baru ke paling lama
  const mergedTransactions = Array.from(txMap.values()).sort((a, b) => {
    const dateTimeA = `${a.date || ''} ${a.time || '00:00'}`;
    const dateTimeB = `${b.date || ''} ${b.time || '00:00'}`;
    return dateTimeB.localeCompare(dateTimeA);
  });

  // 2. Gabungkan Kategori (Pertahankan semua kategori unik)
  const catMap = new Map<string, Category>();
  (local.categories || []).forEach((c) => {
    if (c && c.id) catMap.set(c.id, c);
  });
  (remote.categories || []).forEach((c) => {
    if (c && c.id && !catMap.has(c.id)) {
      catMap.set(c.id, c);
    }
  });
  const mergedCategories = Array.from(catMap.values());

  // 3. Tentukan prioritas pembaruan saldo dompet & rekening bank
  const localLastUpdate = local.profile?.syncLastUpdated || local.updatedAt || 0;
  const remoteLastUpdate = remote.profile?.syncLastUpdated || remote.updatedAt || 0;
  const isRemoteNewer = remoteLastUpdate > localLastUpdate;

  // Saldo Kantong (Wallets)
  const walletMap = new Map<string, Wallet>();
  (local.wallets || []).forEach((w) => {
    if (w && w.id) walletMap.set(w.id, w);
  });
  (remote.wallets || []).forEach((w) => {
    if (w && w.id) {
      if (!walletMap.has(w.id)) {
        walletMap.set(w.id, w);
      } else if (isRemoteNewer) {
        walletMap.set(w.id, w);
      }
    }
  });
  const mergedWallets = Array.from(walletMap.values());

  // Rekening Bank
  const bankMap = new Map<string, BankAccount>();
  (local.banks || []).forEach((b) => {
    if (b && b.id) bankMap.set(b.id, b);
  });
  (remote.banks || []).forEach((b) => {
    if (b && b.id) {
      if (!bankMap.has(b.id)) {
        bankMap.set(b.id, b);
      } else if (isRemoteNewer) {
        bankMap.set(b.id, b);
      }
    }
  });
  const mergedBanks = Array.from(bankMap.values());

  // Tagihan Rutin (Bills)
  const billMap = new Map<string, RecurringBill>();
  (local.bills || []).forEach((b) => {
    if (b && b.id) billMap.set(b.id, b);
  });
  (remote.bills || []).forEach((b) => {
    if (b && b.id) {
      if (!billMap.has(b.id)) {
        billMap.set(b.id, b);
      } else if (isRemoteNewer || b.isPaidThisCycle) {
        billMap.set(b.id, b);
      }
    }
  });
  const mergedBills = Array.from(billMap.values());

  const mergedPayload: SyncPayload = {
    transactions: mergedTransactions,
    categories: mergedCategories,
    wallets: mergedWallets,
    banks: mergedBanks,
    bills: mergedBills,
    cycleConfig: isRemoteNewer ? (remote.cycleConfig || local.cycleConfig) : (local.cycleConfig || remote.cycleConfig),
    budgetThresholds: isRemoteNewer ? (remote.budgetThresholds || local.budgetThresholds) : (local.budgetThresholds || remote.budgetThresholds),
    profile: {
      ...(local.profile || {}),
      ...(remote.profile || {}),
      syncLastUpdated: Math.max(localLastUpdate, remoteLastUpdate, Date.now()),
    } as HouseholdProfile,
    updatedAt: Math.max(localLastUpdate, remoteLastUpdate, Date.now()),
  };

  return {
    merged: mergedPayload,
    newCountFromPartner,
  };
}
