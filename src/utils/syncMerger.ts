/**
 * Smart Household Financial Sync Merger (V2 - State Authoritative)
 * 
 * Prinsip Sinkronisasi Multi-Perangkat Suami-Istri:
 * 1. TRANSAKSI (Append-Only Event Ledger):
 *    - Digabungkan berdasarkan ID unik.
 *    - Transaksi baru yang dicatat suami dan transaksi baru yang dicatat istri
 *      keduanya tetap ada dan tidak akan saling menghapus.
 * 
 * 2. KANTONG (WALLETS), REKENING BANK (BANKS), TAGIHAN (BILLS), & KATEGORI (CATEGORIES):
 *    - Bersifat "Koleksi Deklaratif" (bisa diedit namanya, saldonya, atau dihapus).
 *    - JANGAN PERNAH di-union sembarangan! Union array menyebabkan kantong yang sudah
 *      dihapus hidup kembali (resurrection bug) atau menduplikasi diri.
 *    - Digunakan prinsip "Snapshot Terkini yang Berkuasa (Authoritative Snapshot)":
 *      Jika remote diperbarui lebih baru dari lokal, maka daftar remote menggantikan
 *      daftar lokal secara utuh. Sebaliknya jika lokal lebih baru, daftar lokal dipertahankan.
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
): { merged: SyncPayload; newCountFromPartner: number; wasRemoteAuthoritative: boolean } {
  if (!remote || !Array.isArray(remote.transactions)) {
    return { merged: local, newCountFromPartner: 0, wasRemoteAuthoritative: false };
  }
  if (!local || !Array.isArray(local.transactions)) {
    return { merged: remote, newCountFromPartner: remote.transactions.length, wasRemoteAuthoritative: true };
  }

  // 1. GABUNGKAN TRANSAKSI (Event Sourcing / Ledger Deduping)
  const txMap = new Map<string, Transaction>();
  let newCountFromPartner = 0;

  // Masukkan transaksi lokal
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

  // Urutkan transaksi: tanggal terbaru & jam terbaru di atas
  const mergedTransactions = Array.from(txMap.values()).sort((a, b) => {
    const dateTimeA = `${a.date || ''} ${a.time || '00:00'}`;
    const dateTimeB = `${b.date || ''} ${b.time || '00:00'}`;
    if (dateTimeB !== dateTimeA) {
      return dateTimeB.localeCompare(dateTimeA);
    }
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  // 2. TENTUKAN WAKTU PEMBARUAN (Timestamp Resolution)
  const localTime = local.profile?.syncLastUpdated || local.updatedAt || 0;
  const remoteTime = remote.profile?.syncLastUpdated || remote.updatedAt || 0;

  // Remote dianggap lebih baru jika memiliki selisih waktu positif
  const isRemoteNewer = remoteTime > localTime;

  // 3. KOLEKSI DEKLARATIF: Authoritative Snapshot (Mencegah Duplikasi / Hantu Kantong)
  // Jika remote lebih baru (misal: istri baru saja menambah/mengedit/menghapus kantong),
  // maka daftar kantong, bank, tagihan, dan kategori remote MENGGANTIKAN versi lokal secara utuh.
  const mergedWallets = isRemoteNewer
    ? (Array.isArray(remote.wallets) && remote.wallets.length > 0 ? remote.wallets : local.wallets)
    : (Array.isArray(local.wallets) && local.wallets.length > 0 ? local.wallets : remote.wallets);

  const mergedBanks = isRemoteNewer
    ? (Array.isArray(remote.banks) && remote.banks.length > 0 ? remote.banks : local.banks)
    : (Array.isArray(local.banks) && local.banks.length > 0 ? local.banks : remote.banks);

  const mergedBills = isRemoteNewer
    ? (Array.isArray(remote.bills) ? remote.bills : local.bills)
    : (Array.isArray(local.bills) ? local.bills : remote.bills);

  const mergedCategories = isRemoteNewer
    ? (Array.isArray(remote.categories) && remote.categories.length > 0 ? remote.categories : local.categories)
    : (Array.isArray(local.categories) && local.categories.length > 0 ? local.categories : remote.categories);

  const mergedCycleConfig = isRemoteNewer
    ? (remote.cycleConfig || local.cycleConfig)
    : (local.cycleConfig || remote.cycleConfig);

  const mergedBudgetThresholds = isRemoteNewer
    ? (remote.budgetThresholds || local.budgetThresholds)
    : (local.budgetThresholds || remote.budgetThresholds);

  const finalTimestamp = Math.max(localTime, remoteTime, Date.now());

  const mergedPayload: SyncPayload = {
    transactions: mergedTransactions,
    categories: mergedCategories,
    wallets: mergedWallets,
    banks: mergedBanks,
    bills: mergedBills,
    cycleConfig: mergedCycleConfig,
    budgetThresholds: mergedBudgetThresholds,
    profile: {
      ...(local.profile || {}),
      ...(remote.profile || {}),
      syncLastUpdated: finalTimestamp,
    } as HouseholdProfile,
    updatedAt: finalTimestamp,
  };

  return {
    merged: mergedPayload,
    newCountFromPartner,
    wasRemoteAuthoritative: isRemoteNewer,
  };
}
