/**
 * Server-Authoritative Household Financial Sync Merger (V3)
 * 
 * Prinsip Sinkronisasi Multi-Perangkat (Server as Single Source of Truth):
 * 1. SERVER-AUTHORITATIVE SNAPSHOT:
 *    - Data di server adalah patokan kebenaran utama (Single Source of Truth).
 *    - Jika server lebih baru (remoteTime >= localTime) atau device baru membuka tab:
 *      Versi server MENGGANTIKAN versi lokal secara utuh (termasuk jika user me-reset
 *      semua transaksi/saldo menjadi 0 di Device A, Device B akan otomatis ikut menjadi 0!).
 * 
 * 2. ANTI-RESURRECTION / ANTI-HANTU TRANSAKSI:
 *    - Transaksi lokal lama yang dibuat SEBELUM remoteTime (createdAt <= remoteTime)
 *      tetapi TIDAK ADA di server, TIDAK BOLEH dihidupkan kembali (karena berarti telah dihapus/di-reset).
 *    - Hanya transaksi offline yang benar-benar baru dibuat di perangkat ini SETELAH remoteTime
 *      (createdAt > remoteTime) yang akan dipertahankan.
 * 
 * 3. NO-PUSH ON STANDBY:
 *    - Saat aplikasi dibuka atau berada dalam mode standby/polling, perangkat HANYA melakukan PULL
 *      dan mengadopsi data server, tidak pernah melakukan push otomatis tanpa aksi user.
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
  if (!remote) {
    return { merged: local, newCountFromPartner: 0, wasRemoteAuthoritative: false };
  }
  if (!local) {
    return { merged: remote, newCountFromPartner: (remote.transactions || []).length, wasRemoteAuthoritative: true };
  }

  const localTime = Number(local.profile?.syncLastUpdated || local.updatedAt || 0);
  const remoteTime = Number(remote.profile?.syncLastUpdated || remote.updatedAt || 0);

  // Remote (Server) berkuasa jika remoteTime >= localTime atau jika perangkat lokal belum pernah sync
  const isRemoteAuthoritative = remoteTime >= localTime || localTime === 0;

  if (isRemoteAuthoritative) {
    const remoteTxList = Array.isArray(remote.transactions) ? remote.transactions : [];
    const remoteTxIds = new Set(remoteTxList.map((t) => t.id));

    // Hanya pertahankan transaksi lokal yang benar-benar baru dibuat secara offline SETELAH snapshot server
    const genuineNewOfflineTxs = (local.transactions || []).filter(
      (tx) => tx && tx.id && !remoteTxIds.has(tx.id) && (tx.createdAt || 0) > remoteTime
    );

    const mergedTransactions = [...genuineNewOfflineTxs, ...remoteTxList].sort((a, b) => {
      const dateTimeA = `${a.date || ''} ${a.time || '00:00'}`;
      const dateTimeB = `${b.date || ''} ${b.time || '00:00'}`;
      if (dateTimeB !== dateTimeA) return dateTimeB.localeCompare(dateTimeA);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    const mergedPayload: SyncPayload = {
      transactions: mergedTransactions,
      categories: Array.isArray(remote.categories) ? remote.categories : (local.categories || []),
      wallets: Array.isArray(remote.wallets) ? remote.wallets : (local.wallets || []),
      banks: Array.isArray(remote.banks) ? remote.banks : (local.banks || []),
      bills: Array.isArray(remote.bills) ? remote.bills : (local.bills || []),
      cycleConfig: remote.cycleConfig || local.cycleConfig,
      budgetThresholds: remote.budgetThresholds || local.budgetThresholds,
      profile: {
        ...(local.profile || {}),
        ...(remote.profile || {}),
        syncLastUpdated: remoteTime,
      } as HouseholdProfile,
      updatedAt: remoteTime,
      sender: remote.sender,
    };

    return {
      merged: mergedPayload,
      newCountFromPartner: remoteTxList.length,
      wasRemoteAuthoritative: true,
    };
  }

  // Jika lokal secara sah lebih baru (user baru saja melakukan mutasi transaksi di HP ini)
  return {
    merged: local,
    newCountFromPartner: 0,
    wasRemoteAuthoritative: false,
  };
}
