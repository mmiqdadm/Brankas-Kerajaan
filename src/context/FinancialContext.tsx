import React, { createContext, useContext, useState, useEffect, useMemo, useRef, ReactNode } from 'react';
import {
  Transaction,
  Category,
  Wallet,
  BankAccount,
  RecurringBill,
  FinancialCycleConfig,
  BudgetThresholds,
  HouseholdProfile,
  AISummaryResult,
  ChatMessage,
  FilterOptions,
  CyclePeriod,
  ToastMessage,
  ToastType,
  ConfirmDialogOptions,
} from '../types';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_BANKS,
  DEFAULT_WALLETS,
  DEFAULT_RECURRING_BILLS,
  DEFAULT_CYCLE_CONFIG,
  DEFAULT_BUDGET_THRESHOLDS,
  DEFAULT_PROFILE,
  generateInitialTransactions,
} from '../utils/mockInitialData';
import { calculateCyclePeriod, toDateInputValue, formatRupiah } from '../utils/formatters';
import { mergeHouseholdData, SyncPayload } from '../utils/syncMerger';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { db, FIRESTORE_ROOMS_COLLECTION } from '../lib/firebase';

interface FinancialContextType {
  // Core Data
  transactions: Transaction[];
  categories: Category[];
  wallets: Wallet[];
  banks: BankAccount[];
  bills: RecurringBill[];
  cycleConfig: FinancialCycleConfig;
  budgetThresholds: BudgetThresholds;
  profile: HouseholdProfile;
  aiSummary: AISummaryResult | null;
  chatMessages: ChatMessage[];
  filterOptions: FilterOptions;
  isDarkMode: boolean;
  isLocked: boolean;
  activeCycle: CyclePeriod;

  // Global Feedback & Modals
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastType, duration?: number) => void;
  dismissToast: (id: string) => void;
  confirmDialog: ConfirmDialogOptions | null;
  requestConfirm: (options: ConfirmDialogOptions) => void;
  closeConfirm: () => void;

  // Modals & UI state
  isAddTxModalOpen: boolean;
  isTransferModalOpen: boolean;
  isReceiptModalOpen: boolean;
  isAIModalOpen: boolean;
  isChatOpen: boolean;
  isSettingsOpen: boolean;
  editingTransaction: Transaction | null;
  selectedReceiptScanData: any | null;
  txPreset: { type?: 'expense' | 'income' | 'transfer'; sourceType?: 'wallet' | 'bank'; sourceId?: string; targetId?: string } | null;

  // Actions - Core Modals
  setIsAddTxModalOpen: (open: boolean) => void;
  setIsTransferModalOpen: (open: boolean) => void;
  setIsReceiptModalOpen: (open: boolean) => void;
  setIsAIModalOpen: (open: boolean) => void;
  setIsChatOpen: (open: boolean) => void;
  setIsSettingsOpen: (open: boolean) => void;
  setEditingTransaction: (tx: Transaction | null) => void;
  setSelectedReceiptScanData: (data: any | null) => void;
  setTxPreset: (preset: { type?: 'expense' | 'income' | 'transfer'; sourceType?: 'wallet' | 'bank'; sourceId?: string; targetId?: string } | null) => void;
  openAddTxWithPreset: (preset: { type?: 'expense' | 'income' | 'transfer'; sourceType?: 'wallet' | 'bank'; sourceId?: string; targetId?: string }) => void;
  toggleDarkMode: () => void;
  togglePrivacyMode: () => void;
  unlockApp: (pin: string) => boolean;
  lockApp: () => void;

  // Actions - CRUD
  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => { success: boolean; error?: string };
  addMultipleTransactions: (txList: Array<Omit<Transaction, 'id' | 'createdAt'>>) => { success: boolean; count: number; error?: string };
  updateTransaction: (id: string, updated: Partial<Transaction>) => { success: boolean; error?: string };
  deleteTransaction: (id: string) => void;

  addWallet: (wallet: Omit<Wallet, 'id' | 'balance'>, initialBalance?: number) => void;
  updateWallet: (id: string, updated: Partial<Wallet>) => void;
  deleteWallet: (id: string) => void;
  resetWalletBalance: (id: string) => void;

  addBankAccount: (bank: Omit<BankAccount, 'id' | 'balance'>, initialBalance?: number) => void;
  updateBankAccount: (id: string, updated: Partial<BankAccount>) => void;
  deleteBankAccount: (id: string) => void;
  resetBankAccountBalance: (id: string) => void;

  transferFunds: (
    sourceId: string,
    sourceType: 'wallet' | 'bank',
    targetId: string,
    targetType: 'wallet' | 'bank',
    amount: number,
    description: string,
    payer: string,
    date?: string
  ) => { success: boolean; error?: string };

  addCategory: (cat: Omit<Category, 'id'>) => void;
  updateCategory: (id: string, updated: Partial<Category>) => void;
  deleteCategory: (id: string) => void;

  addBill: (bill: Omit<RecurringBill, 'id' | 'isPaidThisCycle'>) => void;
  updateBill: (id: string, updated: Partial<RecurringBill>) => void;
  deleteBill: (id: string) => void;
  payBill: (billId: string, walletId: string, customAmount?: number) => { success: boolean; error?: string };

  updateCycleConfig: (config: Partial<FinancialCycleConfig>) => void;
  updateBudgetThresholds: (thresholds: Partial<BudgetThresholds>) => void;
  updateProfile: (profile: Partial<HouseholdProfile>) => void;
  setFilterOptions: React.Dispatch<React.SetStateAction<FilterOptions>>;
  resetFilters: () => void;

  // AI & Chat
  setAISummary: (summary: AISummaryResult | null) => void;
  addChatMessage: (message: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  clearChatHistory: () => void;

  // Calculations & Analytics
  totalNetWorth: number; // Total Banks + Total Wallets
  totalBankBalance: number;
  totalWalletBalance: number;
  cycleIncome: number;
  cycleExpense: number;
  cycleNetSavings: number;
  todayExpense: number;
  unpaidBillsTotal: number;
  dailyExpenseAverage: number;
  forecastEndCycleExpense: number;
  forecastRemainingBalance: number;
  filteredTransactions: Transaction[];

  // Cloud Sync (Server-Authoritative)
  syncWithCloud: (isManual?: boolean) => Promise<{ success: boolean; message: string }>;
  ensureFreshServerData: () => Promise<void>;
  isSyncing: boolean;
  lastSyncTime: number | null;
  preSyncBackupTime: number | null;
  restorePreSyncBackup: () => void;
  resetAllData: () => void;
  clearAllTransactionsAndBalances: () => void;
}

const FinancialContext = createContext<FinancialContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'mkr_household_finance_live_v1';
const BACKUP_BEFORE_SYNC_KEY = 'mkr_household_finance_pre_sync_backup_v1';
const THEME_STORAGE_KEY = 'mkr_theme_mode';

const initialFilterOptions: FilterOptions = {
  dateRangeType: 'cycle',
  type: 'all',
  categoryIds: [],
  sourceIds: [],
  payers: [],
  searchQuery: '',
  tags: [],
};

export const FinancialProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // 1. Initialize State with safe LocalStorage recovery
  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_tx`);
      return saved ? JSON.parse(saved) : generateInitialTransactions();
    } catch {
      return generateInitialTransactions();
    }
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_cats`);
      return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
    } catch {
      return DEFAULT_CATEGORIES;
    }
  });

  const [wallets, setWallets] = useState<Wallet[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_wallets`);
      return saved ? JSON.parse(saved) : DEFAULT_WALLETS;
    } catch {
      return DEFAULT_WALLETS;
    }
  });

  const [banks, setBanks] = useState<BankAccount[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_banks`);
      return saved ? JSON.parse(saved) : DEFAULT_BANKS;
    } catch {
      return DEFAULT_BANKS;
    }
  });

  const [bills, setBills] = useState<RecurringBill[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_bills`);
      return saved ? JSON.parse(saved) : DEFAULT_RECURRING_BILLS;
    } catch {
      return DEFAULT_RECURRING_BILLS;
    }
  });

  const [cycleConfig, setCycleConfig] = useState<FinancialCycleConfig>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_cycle`);
      return saved ? JSON.parse(saved) : DEFAULT_CYCLE_CONFIG;
    } catch {
      return DEFAULT_CYCLE_CONFIG;
    }
  });

  const [budgetThresholds, setBudgetThresholds] = useState<BudgetThresholds>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_thresholds`);
      return saved ? JSON.parse(saved) : DEFAULT_BUDGET_THRESHOLDS;
    } catch {
      return DEFAULT_BUDGET_THRESHOLDS;
    }
  });

  const [profile, setProfile] = useState<HouseholdProfile>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_profile`);
      return saved ? JSON.parse(saved) : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  });

  const [aiSummary, setAISummary] = useState<AISummaryResult | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [filterOptions, setFilterOptions] = useState<FilterOptions>(initialFilterOptions);

  // Global Feedback States
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogOptions | null>(null);

  const showToast = (message: string, type: ToastType = 'success', duration: number = 3500) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
    setToasts((prev) => [...prev, { id, message, type, duration }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const requestConfirm = (options: ConfirmDialogOptions) => {
    setConfirmDialog(options);
  };

  const closeConfirm = () => {
    setConfirmDialog(null);
  };

  // Dark Mode
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved ? JSON.parse(saved) : false; // default light theme for clarity
    } catch {
      return false;
    }
  });

  // Lock status
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    return !!profile.isEncrypted && !!profile.pinCode;
  });

  // Modals state
  const [isAddTxModalOpen, setIsAddTxModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [selectedReceiptScanData, setSelectedReceiptScanData] = useState<any | null>(null);
  const [txPreset, setTxPreset] = useState<{
    type?: 'expense' | 'income' | 'transfer';
    sourceType?: 'wallet' | 'bank';
    sourceId?: string;
    targetId?: string;
  } | null>(null);

  const openAddTxWithPreset = (preset: {
    type?: 'expense' | 'income' | 'transfer';
    sourceType?: 'wallet' | 'bank';
    sourceId?: string;
    targetId?: string;
  }) => {
    setEditingTransaction(null);
    setTxPreset(preset);
    setIsAddTxModalOpen(true);
  };

  // Sync state
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(profile.syncLastUpdated || null);
  const [preSyncBackupTime, setPreSyncBackupTime] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem(BACKUP_BEFORE_SYNC_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return Number(parsed?.backedUpAt || 0) || null;
      }
    } catch {
      // Ignore parse error
    }
    return null;
  });
  const lastKnownSyncTimeRef = useRef<number>(profile.syncLastUpdated || 0);
  const pushDebounceTimerRef = useRef<any>(null);

  // Reference holding the absolute latest state of financial collections
  const latestStateRef = useRef({
    transactions,
    categories,
    wallets,
    banks,
    bills,
    cycleConfig,
    budgetThresholds,
    profile,
  });

  // Keep latestStateRef in sync
  useEffect(() => {
    latestStateRef.current = {
      transactions,
      categories,
      wallets,
      banks,
      bills,
      cycleConfig,
      budgetThresholds,
      profile,
    };
  }, [transactions, categories, wallets, banks, bills, cycleConfig, budgetThresholds, profile]);

  // Synchronize with LocalStorage
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_tx`, JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_cats`, JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_wallets`, JSON.stringify(wallets));
  }, [wallets]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_banks`, JSON.stringify(banks));
  }, [banks]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_bills`, JSON.stringify(bills));
  }, [bills]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_cycle`, JSON.stringify(cycleConfig));
  }, [cycleConfig]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_thresholds`, JSON.stringify(budgetThresholds));
  }, [budgetThresholds]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_profile`, JSON.stringify(profile));
  }, [profile]);

  /**
   * Helper: Strip undefined fields so Firestore setDoc never rejects objects
   */
  const sanitizeForFirestore = <T,>(obj: T): T => JSON.parse(JSON.stringify(obj));

  /**
   * Helper: Check if a financial state contains real user data (not empty/zeroed)
   */
  const hasMeaningfulData = (state: {
    transactions: Transaction[];
    wallets: Wallet[];
    banks: BankAccount[];
  }): boolean => {
    if ((state.transactions || []).length > 0) return true;
    if ((state.wallets || []).some((w) => Number(w.balance) !== 0)) return true;
    if ((state.banks || []).some((b) => Number(b.balance) !== 0)) return true;
    return false;
  };

  /**
   * Save automatic local backup before overwriting state from remote sync
   */
  const savePreSyncBackup = (curState: typeof latestStateRef.current) => {
    if (!hasMeaningfulData(curState)) return;
    try {
      const backedUpAt = Date.now();
      const snapshot = sanitizeForFirestore({
        transactions: curState.transactions,
        categories: curState.categories,
        wallets: curState.wallets,
        banks: curState.banks,
        bills: curState.bills,
        cycleConfig: curState.cycleConfig,
        budgetThresholds: curState.budgetThresholds,
        profile: curState.profile,
        backedUpAt,
      });
      localStorage.setItem(BACKUP_BEFORE_SYNC_KEY, JSON.stringify(snapshot));
      setPreSyncBackupTime(backedUpAt);
    } catch (err) {
      console.warn('Failed to save pre-sync backup:', err);
    }
  };

  /**
   * Restore automatic pre-sync backup and push back to Firestore
   */
  const restorePreSyncBackup = () => {
    try {
      const raw = localStorage.getItem(BACKUP_BEFORE_SYNC_KEY);
      if (!raw) {
        showToast('Tidak ada backup otomatis sebelum sinkronisasi.', 'error');
        return;
      }
      const b = JSON.parse(raw);
      if (Array.isArray(b.transactions)) setTransactions(b.transactions);
      if (Array.isArray(b.categories)) setCategories(b.categories);
      if (Array.isArray(b.wallets)) setWallets(b.wallets);
      if (Array.isArray(b.banks)) setBanks(b.banks);
      if (Array.isArray(b.bills)) setBills(b.bills);
      if (b.cycleConfig) setCycleConfig(b.cycleConfig);
      if (b.budgetThresholds) setBudgetThresholds(b.budgetThresholds);

      markUserActionAndPush({
        transactions: b.transactions || [],
        categories: b.categories || categories,
        wallets: b.wallets || wallets,
        banks: b.banks || banks,
        bills: b.bills || bills,
        cycleConfig: b.cycleConfig || cycleConfig,
        budgetThresholds: b.budgetThresholds || budgetThresholds,
      });

      showToast('✅ Data berhasil dipulihkan dari backup otomatis & diselaraskan ke Firebase!', 'success', 4000);
    } catch (err) {
      console.error('Failed to restore pre-sync backup:', err);
      showToast('Gagal memulihkan backup otomatis.', 'error');
    }
  };

  /**
   * Apply remote snapshot payload to React state & localStorage
   */
  const applyRemoteSnapshot = (remoteData: SyncPayload, remoteTime: number, showNotification: boolean) => {
    const cur = latestStateRef.current;

    // Safeguard 2: Always save a local backup before overwriting non-empty local data
    savePreSyncBackup(cur);

    const localTime = lastKnownSyncTimeRef.current || 0;
    const localPayload: SyncPayload = {
      transactions: cur.transactions,
      categories: cur.categories,
      wallets: cur.wallets,
      banks: cur.banks,
      bills: cur.bills,
      cycleConfig: cur.cycleConfig,
      budgetThresholds: cur.budgetThresholds,
      profile: cur.profile,
      updatedAt: localTime,
    };

    const { merged, newCountFromPartner, wasRemoteAuthoritative } = mergeHouseholdData(localPayload, remoteData);
    const d = merged as any;

    if (d.transactions) setTransactions(d.transactions);
    if (d.categories) setCategories(d.categories);
    if (d.wallets) setWallets(d.wallets);
    if (d.banks) setBanks(d.banks);
    if (d.bills) setBills(d.bills);
    if (d.cycleConfig) setCycleConfig(d.cycleConfig);
    if (d.budgetThresholds) setBudgetThresholds(d.budgetThresholds);
    if (d.profile) {
      setProfile((prev) => ({
        ...prev,
        ...d.profile,
        syncLastUpdated: remoteTime,
      }));
    }

    localStorage.setItem(`${LOCAL_STORAGE_KEY}_tx`, JSON.stringify(d.transactions || []));
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_wallets`, JSON.stringify(d.wallets || []));
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_banks`, JSON.stringify(d.banks || []));
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_bills`, JSON.stringify(d.bills || []));
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_cats`, JSON.stringify(d.categories || []));

    lastKnownSyncTimeRef.current = remoteTime;
    setLastSyncTime(remoteTime);

    if (showNotification) {
      if (newCountFromPartner > 0) {
        showToast(`🔄 Data realtime tersinkron (${newCountFromPartner} transaksi)`, 'info', 2200);
      } else if (wasRemoteAuthoritative) {
        showToast('🔄 Perubahan terbaru dari pasangan tersinkron', 'info', 2000);
      }
    }
  };

  /**
   * MUTATION-DRIVEN PUSH TO FIRESTORE:
   * Only called when a user intentionally creates, edits, deletes, or resets data.
   */
  const markUserActionAndPush = (overridePayload?: Partial<SyncPayload>) => {
    const cleanCode = (profile.syncRoomCode || '').trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 3) return;

    if (pushDebounceTimerRef.current) {
      clearTimeout(pushDebounceTimerRef.current);
    }

    pushDebounceTimerRef.current = setTimeout(async () => {
      try {
        setIsSyncing(true);
        const now = Date.now();
        const cur = latestStateRef.current;
        const senderName = (cur.profile?.partner1Name || 'Pengguna').trim().slice(0, 100) || 'Pengguna';

        const payload: SyncPayload = sanitizeForFirestore({
          transactions: overridePayload?.transactions !== undefined ? overridePayload.transactions : cur.transactions,
          categories: overridePayload?.categories !== undefined ? overridePayload.categories : cur.categories,
          wallets: overridePayload?.wallets !== undefined ? overridePayload.wallets : cur.wallets,
          banks: overridePayload?.banks !== undefined ? overridePayload.banks : cur.banks,
          bills: overridePayload?.bills !== undefined ? overridePayload.bills : cur.bills,
          cycleConfig: overridePayload?.cycleConfig !== undefined ? overridePayload.cycleConfig : cur.cycleConfig,
          budgetThresholds: overridePayload?.budgetThresholds !== undefined ? overridePayload.budgetThresholds : cur.budgetThresholds,
          profile: { ...(cur.profile || {}), syncLastUpdated: now },
          updatedAt: now,
          sender: senderName,
        });

        // Update local timestamp before writing so onSnapshot does not echo back
        lastKnownSyncTimeRef.current = now;
        setLastSyncTime(now);

        const roomRef = doc(db, FIRESTORE_ROOMS_COLLECTION, cleanCode);
        await setDoc(roomRef, {
          roomCode: cleanCode,
          pinHash: String(cur.profile?.pinCode || '').slice(0, 128),
          updatedAt: now,
          lastUpdatedBy: senderName,
          data: payload,
        });
      } catch (err) {
        console.warn('Firestore push error:', err);
      } finally {
        setIsSyncing(false);
      }
    }, 200);
  };

  // Helper alias to trigger mutation push to Firestore
  const markUserAction = (overridePayload?: Partial<SyncPayload>) => {
    markUserActionAndPush(overridePayload);
  };

  /**
   * Ensure fresh server data (kept for modal hooks compatibility; Firestore onSnapshot is already realtime)
   */
  const ensureFreshServerData = async () => {
    const cleanCode = (profile.syncRoomCode || '').trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 3) return;
    try {
      const snap = await getDoc(doc(db, FIRESTORE_ROOMS_COLLECTION, cleanCode));
      if (snap.exists()) {
        const room = snap.data() as any;
        const remoteTime = Number(room.updatedAt || 0);
        if (remoteTime > (lastKnownSyncTimeRef.current || 0) && room.data) {
          applyRemoteSnapshot(room.data, remoteTime, false);
        }
      }
    } catch (err) {
      // Silent fallback to local state
    }
  };

  // REALTIME FIRESTORE LISTENER (onSnapshot) + ZERO-DATA-LOSS AUTO-MIGRATION
  useEffect(() => {
    const cleanCode = (profile.syncRoomCode || '').trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 3) return;

    let isFirstSnapshot = true;
    const roomRef = doc(db, FIRESTORE_ROOMS_COLLECTION, cleanCode);

    const unsubscribe = onSnapshot(
      roomRef,
      async (docSnap) => {
        // Ignore local optimistic pending writes
        if (docSnap.metadata.hasPendingWrites) {
          isFirstSnapshot = false;
          return;
        }

        if (!docSnap.exists()) {
          // ZERO-DATA-LOSS AUTO-MIGRATION:
          // Room does not exist in Firestore yet. Migrate existing local/legacy data into Firestore!
          if (isFirstSnapshot) {
            isFirstSnapshot = false;
            try {
              const cur = latestStateRef.current;
              let basePayload: SyncPayload = {
                transactions: cur.transactions,
                categories: cur.categories,
                wallets: cur.wallets,
                banks: cur.banks,
                bills: cur.bills,
                cycleConfig: cur.cycleConfig,
                budgetThresholds: cur.budgetThresholds,
                profile: cur.profile,
                updatedAt: Date.now(),
              };

              // Best-effort check legacy /api/sync once so nothing stored in Vercel KV/cache is missed
              try {
                const pinQuery = cur.profile?.pinCode ? `?pinHash=${encodeURIComponent(cur.profile.pinCode)}` : '';
                const legacyRes = await fetch(`/api/sync/pull/${encodeURIComponent(cleanCode)}${pinQuery}`);
                if (legacyRes.ok) {
                  const legacyJson = await legacyRes.json();
                  if (legacyJson.success && legacyJson.exists && legacyJson.data) {
                    const legacyTime = Number(legacyJson.updatedAt || 0);
                    if (legacyTime > (lastKnownSyncTimeRef.current || 0) && cur.transactions.length === 0) {
                      basePayload = legacyJson.data;
                      applyRemoteSnapshot(legacyJson.data, legacyTime, false);
                    }
                  }
                }
              } catch {
                // Legacy endpoint offline/unavailable; continue with local data
              }

              const now = Date.now();
              const senderName = (cur.profile?.partner1Name || 'Pengguna').trim().slice(0, 100) || 'Pengguna';

              // Safeguard 1: NEVER auto-migrate empty/zero data to initialize a Firestore room!
              if (!hasMeaningfulData(basePayload)) {
                return;
              }

              const cleanPayload = sanitizeForFirestore({
                ...basePayload,
                profile: { ...(basePayload.profile || cur.profile || {}), syncLastUpdated: now },
                updatedAt: now,
                sender: senderName,
              });

              lastKnownSyncTimeRef.current = now;
              setLastSyncTime(now);

              await setDoc(roomRef, {
                roomCode: cleanCode,
                pinHash: String(cur.profile?.pinCode || '').slice(0, 128),
                updatedAt: now,
                lastUpdatedBy: senderName,
                data: cleanPayload,
              });
              showToast('☁️ Data & histori transaksi berhasil dimigrasikan ke Firebase Realtime!', 'success', 3500);
            } catch (migErr) {
              console.warn('Firestore auto-migration error:', migErr);
            }
          }
          return;
        }

        const room = docSnap.data() as any;
        const localPin = profile.pinCode || '';
        if (room.pinHash && localPin && room.pinHash !== localPin) {
          if (isFirstSnapshot) {
            showToast('PIN akses ruangan tidak cocok dengan data di Firebase.', 'error', 4000);
          }
          isFirstSnapshot = false;
          return;
        }

        const remoteTime = Number(room.updatedAt || 0);
        const localTime = lastKnownSyncTimeRef.current || 0;

        if (room.data && (isFirstSnapshot || remoteTime > localTime)) {
          applyRemoteSnapshot(room.data, remoteTime, !isFirstSnapshot);
        }
        isFirstSnapshot = false;
      },
      (err) => {
        console.warn('Firestore realtime listener error:', err);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [profile.syncRoomCode, profile.pinCode]);

  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(isDarkMode));
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Active Cycle Period
  const activeCycle = useMemo(() => {
    return calculateCyclePeriod(cycleConfig.startDay, new Date());
  }, [cycleConfig.startDay]);

  // Compute Total Balances
  const totalBankBalance = useMemo(() => {
    return banks.reduce((sum, b) => sum + b.balance, 0);
  }, [banks]);

  const totalWalletBalance = useMemo(() => {
    return wallets.reduce((sum, w) => sum + (w.isArchived ? 0 : w.balance), 0);
  }, [wallets]);

  const totalNetWorth = useMemo(() => {
    return totalBankBalance + totalWalletBalance;
  }, [totalBankBalance, totalWalletBalance]);

  // Current Cycle Transactions & Totals
  const cycleTransactions = useMemo(() => {
    return transactions.filter(
      (tx) => tx.date >= activeCycle.startDate && tx.date <= activeCycle.endDate
    );
  }, [transactions, activeCycle]);

  const cycleIncome = useMemo(() => {
    return cycleTransactions
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [cycleTransactions]);

  const cycleExpense = useMemo(() => {
    return cycleTransactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [cycleTransactions]);

  const cycleNetSavings = useMemo(() => {
    return cycleIncome - cycleExpense;
  }, [cycleIncome, cycleExpense]);

  const todayStr = useMemo(() => toDateInputValue(new Date()), []);

  const todayExpense = useMemo(() => {
    return transactions
      .filter((t) => t.type === 'expense' && t.date === todayStr)
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions, todayStr]);

  const unpaidBillsTotal = useMemo(() => {
    return bills
      .filter((b) => !b.isPaidThisCycle)
      .reduce((sum, b) => sum + b.amount, 0);
  }, [bills]);

  // Dynamic Forecasting
  const dailyExpenseAverage = useMemo(() => {
    if (activeCycle.daysElapsed <= 0) return 0;
    return cycleExpense / activeCycle.daysElapsed;
  }, [cycleExpense, activeCycle.daysElapsed]);

  const forecastEndCycleExpense = useMemo(() => {
    // Current spend + (avg daily * remaining days) + remaining unpaid fixed bills
    const estimatedVariableSpend = dailyExpenseAverage * activeCycle.daysRemaining;
    return Math.round(cycleExpense + estimatedVariableSpend + unpaidBillsTotal);
  }, [cycleExpense, dailyExpenseAverage, activeCycle.daysRemaining, unpaidBillsTotal]);

  const forecastRemainingBalance = useMemo(() => {
    return cycleIncome - forecastEndCycleExpense;
  }, [cycleIncome, forecastEndCycleExpense]);

  // Filtered Transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      // 1. Date Range
      if (filterOptions.dateRangeType === 'cycle') {
        if (tx.date < activeCycle.startDate || tx.date > activeCycle.endDate) return false;
      } else if (filterOptions.dateRangeType === 'this_month') {
        const now = new Date();
        const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        const end = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${lastDay}`;
        if (tx.date < start || tx.date > end) return false;
      } else if (filterOptions.dateRangeType === 'last_month') {
        const now = new Date();
        const prevMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
        const prevYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
        const start = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-01`;
        const lastDay = new Date(prevYear, prevMonth + 1, 0).getDate();
        const end = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${lastDay}`;
        if (tx.date < start || tx.date > end) return false;
      } else if (filterOptions.dateRangeType === 'custom') {
        if (filterOptions.startDate && tx.date < filterOptions.startDate) return false;
        if (filterOptions.endDate && tx.date > filterOptions.endDate) return false;
      }

      // 2. Type
      if (filterOptions.type && filterOptions.type !== 'all') {
        if (tx.type !== filterOptions.type) return false;
      }

      // 3. Categories
      if (filterOptions.categoryIds.length > 0) {
        if (!filterOptions.categoryIds.includes(tx.categoryId)) return false;
      }

      // 4. Source (Wallet or Bank)
      if (filterOptions.sourceIds.length > 0) {
        if (!filterOptions.sourceIds.includes(tx.sourceId) && (!tx.targetId || !filterOptions.sourceIds.includes(tx.targetId))) {
          return false;
        }
      }

      // 5. Payers
      if (filterOptions.payers.length > 0) {
        if (!filterOptions.payers.includes(tx.payer)) return false;
      }

      // 6. Min/Max Amount
      if (filterOptions.minAmount !== undefined && tx.amount < filterOptions.minAmount) return false;
      if (filterOptions.maxAmount !== undefined && tx.amount > filterOptions.maxAmount) return false;

      // 7. Search keyword
      if (filterOptions.searchQuery) {
        const q = filterOptions.searchQuery.toLowerCase();
        const descMatch = tx.description.toLowerCase().includes(q);
        const tagMatch = tx.tags?.some((t) => t.toLowerCase().includes(q));
        const cat = categories.find((c) => c.id === tx.categoryId);
        const catMatch = cat?.name.toLowerCase().includes(q);
        if (!descMatch && !tagMatch && !catMatch) return false;
      }

      return true;
    }).sort((a, b) => {
      // Sort by date desc, then createdAt desc
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [transactions, filterOptions, activeCycle, categories]);

  // Actions
  const toggleDarkMode = () => setIsDarkMode((prev) => !prev);

  const togglePrivacyMode = () => {
    setProfile((prev) => ({ ...prev, privacyMode: !prev.privacyMode }));
  };

  const unlockApp = (pin: string): boolean => {
    if (!profile.pinCode || profile.pinCode === pin) {
      setIsLocked(false);
      return true;
    }
    return false;
  };

  const lockApp = () => {
    if (profile.isEncrypted && profile.pinCode) {
      setIsLocked(true);
    }
  };

  const resetFilters = () => {
    setFilterOptions(initialFilterOptions);
  };

  // Add Transaction with validation and account balance updates
  const addTransaction = (txData: Omit<Transaction, 'id' | 'createdAt'>): { success: boolean; error?: string } => {
    // Validation: Bank account cannot be used for expense
    if (txData.type === 'expense' && txData.sourceType === 'bank') {
      return {
        success: false,
        error: 'Rekening Bank khusus untuk pemasukan dan transfer ke kantong. Silakan pilih Kantong/Dompet sebagai sumber pengeluaran.',
      };
    }

    const newTx: Transaction = {
      ...txData,
      id: `tx_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      createdAt: Date.now(),
    };

    // Update balances
    if (newTx.type === 'expense') {
      setWallets((prev) =>
        prev.map((w) => (w.id === newTx.sourceId ? { ...w, balance: w.balance - newTx.amount } : w))
      );
    } else if (newTx.type === 'income') {
      if (newTx.sourceType === 'bank') {
        setBanks((prev) =>
          prev.map((b) => (b.id === newTx.sourceId ? { ...b, balance: b.balance + newTx.amount } : b))
        );
      } else {
        setWallets((prev) =>
          prev.map((w) => (w.id === newTx.sourceId ? { ...w, balance: w.balance + newTx.amount } : w))
        );
      }
    }

    setTransactions((prev) => [newTx, ...prev]);
    markUserAction();
    showToast(
      newTx.type === 'expense'
        ? `✅ Pengeluaran ${newTx.description} (${formatRupiah(newTx.amount)}) dicatat`
        : `💰 Pemasukan ${newTx.description} (${formatRupiah(newTx.amount)}) dicatat`,
      'success'
    );
    return { success: true };
  };

  // Add Multiple Transactions in batch (e.g. from receipt split items)
  const addMultipleTransactions = (
    txList: Array<Omit<Transaction, 'id' | 'createdAt'>>
  ): { success: boolean; count: number; error?: string } => {
    if (!txList || txList.length === 0) {
      return { success: false, count: 0, error: 'Tidak ada transaksi untuk disimpan' };
    }

    // Validate bank restrictions for expenses
    for (const txData of txList) {
      if (txData.type === 'expense' && txData.sourceType === 'bank') {
        return {
          success: false,
          count: 0,
          error: 'Rekening Bank khusus untuk pemasukan dan transfer ke kantong. Silakan pilih Kantong/Dompet sebagai sumber pengeluaran.',
        };
      }
    }

    const timestamp = Date.now();
    const createdTxs: Transaction[] = txList.map((txData, index) => ({
      ...txData,
      id: `tx_${timestamp}_${index}_${Math.random().toString(36).substr(2, 4)}`,
      createdAt: timestamp + index,
    }));

    // Aggregate wallet balance deductions/additions
    const walletDeltaMap: Record<string, number> = {};
    const bankDeltaMap: Record<string, number> = {};

    for (const tx of createdTxs) {
      if (tx.type === 'expense') {
        walletDeltaMap[tx.sourceId] = (walletDeltaMap[tx.sourceId] || 0) - tx.amount;
      } else if (tx.type === 'income') {
        if (tx.sourceType === 'bank') {
          bankDeltaMap[tx.sourceId] = (bankDeltaMap[tx.sourceId] || 0) + tx.amount;
        } else {
          walletDeltaMap[tx.sourceId] = (walletDeltaMap[tx.sourceId] || 0) + tx.amount;
        }
      }
    }

    // Apply wallet deltas
    setWallets((prev) =>
      prev.map((w) => {
        const delta = walletDeltaMap[w.id];
        return delta !== undefined ? { ...w, balance: w.balance + delta } : w;
      })
    );

    // Apply bank deltas if any
    setBanks((prev) =>
      prev.map((b) => {
        const delta = bankDeltaMap[b.id];
        return delta !== undefined ? { ...b, balance: b.balance + delta } : b;
      })
    );

    // Prepend all new transactions
    setTransactions((prev) => [...createdTxs, ...prev]);
    markUserAction();
    showToast(`🧾 ${createdTxs.length} item struk belanja berhasil dicatat!`, 'success');

    return { success: true, count: createdTxs.length };
  };

  const updateTransaction = (id: string, updated: Partial<Transaction>): { success: boolean; error?: string } => {
    const existing = transactions.find((t) => t.id === id);
    if (!existing) return { success: false, error: 'Transaksi tidak ditemukan' };

    // Revert old transaction effect on balances
    if (existing.type === 'expense') {
      setWallets((prev) =>
        prev.map((w) => (w.id === existing.sourceId ? { ...w, balance: w.balance + existing.amount } : w))
      );
    } else if (existing.type === 'income') {
      if (existing.sourceType === 'bank') {
        setBanks((prev) =>
          prev.map((b) => (b.id === existing.sourceId ? { ...b, balance: b.balance - existing.amount } : b))
        );
      } else {
        setWallets((prev) =>
          prev.map((w) => (w.id === existing.sourceId ? { ...w, balance: w.balance - existing.amount } : w))
        );
      }
    } else if (existing.type === 'transfer') {
      // Revert transfer
      if (existing.sourceType === 'bank') {
        setBanks((prev) => prev.map((b) => (b.id === existing.sourceId ? { ...b, balance: b.balance + existing.amount } : b)));
      } else {
        setWallets((prev) => prev.map((w) => (w.id === existing.sourceId ? { ...w, balance: w.balance + existing.amount } : w)));
      }
      if (existing.targetType === 'bank') {
        setBanks((prev) => prev.map((b) => (b.id === existing.targetId ? { ...b, balance: b.balance - existing.amount } : b)));
      } else {
        setWallets((prev) => prev.map((w) => (w.id === existing.targetId ? { ...w, balance: w.balance - existing.amount } : w)));
      }
    }

    const merged: Transaction = { ...existing, ...updated, updatedAt: Date.now() };

    // Apply new effect on balances
    if (merged.type === 'expense') {
      setWallets((prev) =>
        prev.map((w) => (w.id === merged.sourceId ? { ...w, balance: w.balance - merged.amount } : w))
      );
    } else if (merged.type === 'income') {
      if (merged.sourceType === 'bank') {
        setBanks((prev) =>
          prev.map((b) => (b.id === merged.sourceId ? { ...b, balance: b.balance + merged.amount } : b))
        );
      } else {
        setWallets((prev) =>
          prev.map((w) => (w.id === merged.sourceId ? { ...w, balance: w.balance + merged.amount } : w))
        );
      }
    } else if (merged.type === 'transfer') {
      if (merged.sourceType === 'bank') {
        setBanks((prev) => prev.map((b) => (b.id === merged.sourceId ? { ...b, balance: b.balance - merged.amount } : b)));
      } else {
        setWallets((prev) => prev.map((w) => (w.id === merged.sourceId ? { ...w, balance: w.balance - merged.amount } : w)));
      }
      if (merged.targetType === 'bank') {
        setBanks((prev) => prev.map((b) => (b.id === merged.targetId ? { ...b, balance: b.balance + merged.amount } : b)));
      } else {
        setWallets((prev) => prev.map((w) => (w.id === merged.targetId ? { ...w, balance: w.balance + merged.amount } : w)));
      }
    }

    setTransactions((prev) => prev.map((t) => (t.id === id ? merged : t)));
    markUserAction();
    showToast('Transaksi berhasil diperbarui', 'success');
    return { success: true };
  };

  const deleteTransaction = (id: string) => {
    const existing = transactions.find((t) => t.id === id);
    if (!existing) return;

    // Revert balance
    if (existing.type === 'expense') {
      setWallets((prev) =>
        prev.map((w) => (w.id === existing.sourceId ? { ...w, balance: w.balance + existing.amount } : w))
      );
    } else if (existing.type === 'income') {
      if (existing.sourceType === 'bank') {
        setBanks((prev) =>
          prev.map((b) => (b.id === existing.sourceId ? { ...b, balance: b.balance - existing.amount } : b))
        );
      } else {
        setWallets((prev) =>
          prev.map((w) => (w.id === existing.sourceId ? { ...w, balance: w.balance - existing.amount } : w))
        );
      }
    } else if (existing.type === 'transfer') {
      if (existing.sourceType === 'bank') {
        setBanks((prev) => prev.map((b) => (b.id === existing.sourceId ? { ...b, balance: b.balance + existing.amount } : b)));
      } else {
        setWallets((prev) => prev.map((w) => (w.id === existing.sourceId ? { ...w, balance: w.balance + existing.amount } : w)));
      }
      if (existing.targetType === 'bank') {
        setBanks((prev) => prev.map((b) => (b.id === existing.targetId ? { ...b, balance: b.balance - existing.amount } : b)));
      } else {
        setWallets((prev) => prev.map((w) => (w.id === existing.targetId ? { ...w, balance: w.balance - existing.amount } : w)));
      }
    }

    setTransactions((prev) => prev.filter((t) => t.id !== id));
    markUserAction();
    showToast('🗑️ Transaksi telah dihapus', 'info');
  };

  // Transfer funds
  const transferFunds = (
    sourceId: string,
    sourceType: 'wallet' | 'bank',
    targetId: string,
    targetType: 'wallet' | 'bank',
    amount: number,
    description: string,
    payer: string,
    date?: string
  ): { success: boolean; error?: string } => {
    if (sourceId === targetId && sourceType === targetType) {
      return { success: false, error: 'Sumber dan tujuan transfer tidak boleh sama' };
    }
    if (amount <= 0) {
      return { success: false, error: 'Nominal transfer harus lebih dari 0' };
    }

    // Deduct source
    if (sourceType === 'bank') {
      const bank = banks.find((b) => b.id === sourceId);
      if (!bank || bank.balance < amount) {
        return { success: false, error: `Saldo rekening bank ${bank?.name || ''} tidak mencukupi` };
      }
      setBanks((prev) => prev.map((b) => (b.id === sourceId ? { ...b, balance: b.balance - amount } : b)));
    } else {
      const wallet = wallets.find((w) => w.id === sourceId);
      if (!wallet || wallet.balance < amount) {
        return { success: false, error: `Saldo kantong ${wallet?.name || ''} tidak mencukupi` };
      }
      setWallets((prev) => prev.map((w) => (w.id === sourceId ? { ...w, balance: w.balance - amount } : w)));
    }

    // Add target
    if (targetType === 'bank') {
      setBanks((prev) => prev.map((b) => (b.id === targetId ? { ...b, balance: b.balance + amount } : b)));
    } else {
      setWallets((prev) => prev.map((w) => (w.id === targetId ? { ...w, balance: w.balance + amount } : w)));
    }

    // Record transfer transaction
    const newTx: Transaction = {
      id: `tx_tf_${Date.now()}`,
      type: 'transfer',
      amount,
      date: date || toDateInputValue(new Date()),
      time: new Date().toTimeString().slice(0, 5),
      categoryId: '',
      sourceId,
      sourceType,
      targetId,
      targetType,
      destinationSourceId: targetId,
      destinationSourceType: targetType,
      description: description || 'Transfer Dana',
      payer,
      tags: ['Transfer'],
      createdAt: Date.now(),
    };

    setTransactions((prev) => [newTx, ...prev]);
    markUserAction();
    showToast(`🔄 Transfer dana ${formatRupiah(amount)} berhasil`, 'success');
    return { success: true };
  };

  // Wallets CRUD
  const addWallet = (walletData: Omit<Wallet, 'id' | 'balance'>, initialBalance: number = 0) => {
    const newWallet: Wallet = {
      ...walletData,
      id: `wallet_${Date.now()}`,
      balance: initialBalance,
    };
    setWallets((prev) => [...prev, newWallet]);
    markUserAction();
    showToast(`✨ Kantong "${walletData.name}" berhasil dibuat`, 'success');
  };

  const updateWallet = (id: string, updated: Partial<Wallet>) => {
    setWallets((prev) => prev.map((w) => (w.id === id ? { ...w, ...updated } : w)));
    markUserAction();
    showToast('Kantong berhasil diperbarui', 'success');
  };

  const deleteWallet = (id: string) => {
    const wName = wallets.find((w) => w.id === id)?.name || 'Kantong';
    setWallets((prev) => prev.filter((w) => w.id !== id));
    markUserAction();
    showToast(`🗑️ ${wName} telah dihapus`, 'info');
  };

  const resetWalletBalance = (id: string) => {
    const wName = wallets.find((w) => w.id === id)?.name || 'Kantong';
    setWallets((prev) => prev.map((w) => (w.id === id ? { ...w, balance: 0 } : w)));
    markUserAction();
    showToast(`🔄 Saldo kantong "${wName}" berhasil di-reset ke Rp 0`, 'info');
  };

  // Bank Accounts CRUD
  const addBankAccount = (bankData: Omit<BankAccount, 'id' | 'balance'>, initialBalance: number = 0) => {
    const newBank: BankAccount = {
      ...bankData,
      id: `bank_${Date.now()}`,
      balance: initialBalance,
    };
    setBanks((prev) => [...prev, newBank]);
    markUserAction();
    showToast(`🏦 Rekening Bank "${bankData.name}" berhasil ditambahkan`, 'success');
  };

  const updateBankAccount = (id: string, updated: Partial<BankAccount>) => {
    setBanks((prev) => prev.map((b) => (b.id === id ? { ...b, ...updated } : b)));
    markUserAction();
    showToast('Rekening bank berhasil diperbarui', 'success');
  };

  const deleteBankAccount = (id: string) => {
    const bName = banks.find((b) => b.id === id)?.name || 'Rekening';
    setBanks((prev) => prev.filter((b) => b.id !== id));
    markUserAction();
    showToast(`🗑️ ${bName} telah dihapus`, 'info');
  };

  const resetBankAccountBalance = (id: string) => {
    const bName = banks.find((b) => b.id === id)?.name || 'Rekening';
    setBanks((prev) => prev.map((b) => (b.id === id ? { ...b, balance: 0 } : b)));
    markUserAction();
    showToast(`🔄 Saldo rekening "${bName}" berhasil di-reset ke Rp 0`, 'info');
  };

  // Categories CRUD
  const addCategory = (catData: Omit<Category, 'id'>) => {
    const newCat: Category = {
      ...catData,
      id: `cat_custom_${Date.now()}`,
    };
    setCategories((prev) => [...prev, newCat]);
    showToast(`🏷️ Kategori "${catData.name}" berhasil dibuat`, 'success');
  };

  const updateCategory = (id: string, updated: Partial<Category>) => {
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, ...updated } : c)));
    showToast('Kategori berhasil diperbarui', 'success');
  };

  const deleteCategory = (id: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== id));
    showToast('Kategori telah dihapus', 'info');
  };

  // Recurring Bills CRUD & Payment
  const addBill = (billData: Omit<RecurringBill, 'id' | 'isPaidThisCycle'>) => {
    const newBill: RecurringBill = {
      ...billData,
      id: `bill_${Date.now()}`,
      isPaidThisCycle: false,
    };
    setBills((prev) => [...prev, newBill]);
    showToast(`⏰ Tagihan "${billData.name}" berhasil ditambahkan`, 'success');
  };

  const updateBill = (id: string, updated: Partial<RecurringBill>) => {
    setBills((prev) => prev.map((b) => (b.id === id ? { ...b, ...updated } : b)));
    showToast('Tagihan berhasil diperbarui', 'success');
  };

  const deleteBill = (id: string) => {
    const billName = bills.find((b) => b.id === id)?.name || 'Tagihan';
    setBills((prev) => prev.filter((b) => b.id !== id));
    showToast(`🗑️ ${billName} telah dihapus`, 'info');
  };

  const payBill = (billId: string, walletId: string, customAmount?: number): { success: boolean; error?: string } => {
    const bill = bills.find((b) => b.id === billId);
    if (!bill) return { success: false, error: 'Tagihan tidak ditemukan' };

    const wallet = wallets.find((w) => w.id === walletId);
    if (!wallet) return { success: false, error: 'Kantong pembayar tidak ditemukan' };

    const paymentAmount = customAmount !== undefined ? customAmount : bill.amount;
    if (wallet.balance < paymentAmount) {
      return { success: false, error: `Saldo kantong ${wallet.name} tidak cukup untuk bayar tagihan` };
    }

    // Log expense transaction
    const txResult = addTransaction({
      type: 'expense',
      amount: paymentAmount,
      date: toDateInputValue(new Date()),
      time: new Date().toTimeString().slice(0, 5),
      categoryId: bill.categoryId,
      sourceId: walletId,
      sourceType: 'wallet',
      description: `Bayar Tagihan: ${bill.name}`,
      payer: bill.payer || 'Bersama',
      tags: ['TagihanBulanan', bill.name],
    });

    if (!txResult.success) return txResult;

    // Mark bill as paid this cycle
    setBills((prev) =>
      prev.map((b) =>
        b.id === billId
          ? {
              ...b,
              isPaidThisCycle: true,
              lastPaidDate: toDateInputValue(new Date()),
            }
          : b
      )
    );

    showToast(`✅ Tagihan ${bill.name} (${formatRupiah(paymentAmount)}) berhasil dibayar`, 'success');
    return { success: true };
  };

  // Other Settings
  const updateCycleConfig = (config: Partial<FinancialCycleConfig>) => {
    setCycleConfig((prev) => ({ ...prev, ...config }));
  };

  const updateBudgetThresholds = (thresholds: Partial<BudgetThresholds>) => {
    setBudgetThresholds((prev) => ({ ...prev, ...thresholds }));
  };

  const updateProfile = (prof: Partial<HouseholdProfile>) => {
    setProfile((prev) => ({ ...prev, ...prof }));
  };

  // Chat
  const addChatMessage = (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const newMsg: ChatMessage = {
      ...msg,
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      timestamp: Date.now(),
    };
    setChatMessages((prev) => [...prev, newMsg]);
  };

  const clearChatHistory = () => {
    setChatMessages([]);
  };

  // Cloud Sync (Firebase Firestore Two-Way Pull, Merge, and Push)
  const syncWithCloud = async (isManual: boolean = false): Promise<{ success: boolean; message: string }> => {
    const roomCode = (profile.syncRoomCode || '').trim().toUpperCase();
    if (!roomCode || roomCode.length < 3) {
      const msg = 'Kode Ruangan Sinkronisasi minimal 3 karakter di menu Pengaturan -> Cloud Pasangan';
      if (isManual) showToast(msg, 'error');
      return { success: false, message: msg };
    }

    try {
      setIsSyncing(true);

      const cur = latestStateRef.current;
      const pinCode = String(cur.profile?.pinCode || '').slice(0, 128);
      const localKnownTime = lastKnownSyncTimeRef.current || 0;
      const senderName = (cur.profile?.partner1Name || 'Pengguna').trim().slice(0, 100) || 'Pengguna';

      const localPayload: SyncPayload = {
        transactions: cur.transactions,
        categories: cur.categories,
        wallets: cur.wallets,
        banks: cur.banks,
        bills: cur.bills,
        cycleConfig: cur.cycleConfig,
        budgetThresholds: cur.budgetThresholds,
        profile: { ...cur.profile, syncLastUpdated: localKnownTime },
        updatedAt: localKnownTime,
        sender: senderName,
      };

      let finalPayload: SyncPayload = localPayload;
      let newCount = 0;

      const roomRef = doc(db, FIRESTORE_ROOMS_COLLECTION, roomCode);

      // STEP 1: PULL latest data from Firestore
      const snap = await getDoc(roomRef);
      if (snap.exists()) {
        const room = snap.data() as any;
        if (room.pinHash && pinCode && room.pinHash !== pinCode) {
          throw new Error('PIN akses ruangan tidak cocok dengan data di Firebase.');
        }

        if (room.data) {
          savePreSyncBackup(cur);
          const mergeResult = mergeHouseholdData(localPayload, room.data);
          finalPayload = mergeResult.merged;
          newCount = mergeResult.newCountFromPartner;

          // Apply merged updates locally
          setTransactions(finalPayload.transactions);
          setCategories(finalPayload.categories);
          setWallets(finalPayload.wallets);
          setBanks(finalPayload.banks);
          setBills(finalPayload.bills);
          if (finalPayload.cycleConfig) setCycleConfig(finalPayload.cycleConfig);
          if (finalPayload.budgetThresholds) setBudgetThresholds(finalPayload.budgetThresholds);
          if (finalPayload.profile) {
            setProfile((prev) => ({
              ...prev,
              ...finalPayload.profile,
              syncLastUpdated: finalPayload.updatedAt || Date.now(),
            }));
          }
        }
      }

      // STEP 2: PUSH the reconciled & merged state to Firestore
      const syncTime = Date.now();
      const cleanPayload = sanitizeForFirestore({
        ...finalPayload,
        profile: { ...(finalPayload.profile || cur.profile), syncLastUpdated: syncTime },
        updatedAt: syncTime,
        sender: senderName,
      });

      lastKnownSyncTimeRef.current = syncTime;
      setLastSyncTime(syncTime);

      await setDoc(roomRef, {
        roomCode,
        pinHash: (snap.exists() && snap.data()?.pinHash) ? String(snap.data()?.pinHash) : pinCode,
        updatedAt: syncTime,
        lastUpdatedBy: senderName,
        data: cleanPayload,
      });

      setProfile((prev) => ({ ...prev, syncLastUpdated: syncTime }));

      const successMsg = newCount > 0
        ? `🎉 Sinkronisasi Firebase Berhasil! ${newCount} transaksi diselaraskan.`
        : isManual
        ? '✅ Sinkronisasi Firebase Berhasil! Data kedua perangkat sudah selaras realtime.'
        : 'Data tersinkronisasi ke Firebase.';

      showToast(successMsg, 'success');
      return { success: true, message: successMsg };
    } catch (err: any) {
      console.error('Firebase sync error:', err);
      const errMsg = err.message || 'Koneksi ke Firebase Firestore gagal.';
      if (isManual) showToast(errMsg, 'error');
      return { success: false, message: errMsg };
    } finally {
      setIsSyncing(false);
    }
  };

  // Reset all data to factory defaults
  const resetAllData = () => {
    const initTxs = generateInitialTransactions();
    setTransactions(initTxs);
    setCategories(DEFAULT_CATEGORIES);
    setWallets(DEFAULT_WALLETS);
    setBanks(DEFAULT_BANKS);
    setBills(DEFAULT_RECURRING_BILLS);
    setCycleConfig(DEFAULT_CYCLE_CONFIG);
    setBudgetThresholds(DEFAULT_BUDGET_THRESHOLDS);
    setProfile(DEFAULT_PROFILE);
    setChatMessages([]);
    setAISummary(null);

    markUserActionAndPush({
      transactions: initTxs,
      categories: DEFAULT_CATEGORIES,
      wallets: DEFAULT_WALLETS,
      banks: DEFAULT_BANKS,
      bills: DEFAULT_RECURRING_BILLS,
      cycleConfig: DEFAULT_CYCLE_CONFIG,
      budgetThresholds: DEFAULT_BUDGET_THRESHOLDS,
      profile: DEFAULT_PROFILE,
    });

    showToast('Data dikembalikan ke pengaturan awal & diselaraskan ke server', 'info');
  };

  // Clear all transactions and zero all bank/wallet balances for real-life usage
  const clearAllTransactionsAndBalances = () => {
    const nextWallets = wallets.map((w) => ({ ...w, balance: 0 }));
    const nextBanks = banks.map((b) => ({ ...b, balance: 0 }));
    const nextBills = bills.map((b) => ({ ...b, isPaidThisCycle: false, lastPaidDate: undefined }));

    setTransactions([]);
    setWallets(nextWallets);
    setBanks(nextBanks);
    setBills(nextBills);
    setChatMessages([]);
    setAISummary(null);

    // Save directly to localStorage
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_tx`, JSON.stringify([]));
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_wallets`, JSON.stringify(nextWallets));
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_banks`, JSON.stringify(nextBanks));
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_bills`, JSON.stringify(nextBills));

    // Immediately push to Server as Authoritative Zero State!
    markUserActionAndPush({
      transactions: [],
      wallets: nextWallets,
      banks: nextBanks,
      bills: nextBills,
    });

    showToast('Semua transaksi dan saldo telah di-reset ke 0 & diselaraskan ke server', 'info');
  };

  const value: FinancialContextType = {
    transactions,
    categories,
    wallets,
    banks,
    bills,
    cycleConfig,
    budgetThresholds,
    profile,
    aiSummary,
    chatMessages,
    filterOptions,
    isDarkMode,
    isLocked,
    activeCycle,

    toasts,
    showToast,
    dismissToast,
    confirmDialog,
    requestConfirm,
    closeConfirm,

    isAddTxModalOpen,
    isTransferModalOpen,
    isReceiptModalOpen,
    isAIModalOpen,
    isChatOpen,
    isSettingsOpen,
    editingTransaction,
    selectedReceiptScanData,
    txPreset,

    setIsAddTxModalOpen,
    setIsTransferModalOpen,
    setIsReceiptModalOpen,
    setIsAIModalOpen,
    setIsChatOpen,
    setIsSettingsOpen,
    setEditingTransaction,
    setSelectedReceiptScanData,
    setTxPreset,
    openAddTxWithPreset,
    toggleDarkMode,
    togglePrivacyMode,
    unlockApp,
    lockApp,

    addTransaction,
    addMultipleTransactions,
    updateTransaction,
    deleteTransaction,

    addWallet,
    updateWallet,
    deleteWallet,
    resetWalletBalance,

    addBankAccount,
    updateBankAccount,
    deleteBankAccount,
    resetBankAccountBalance,

    transferFunds,

    addCategory,
    updateCategory,
    deleteCategory,

    addBill,
    updateBill,
    deleteBill,
    payBill,

    updateCycleConfig,
    updateBudgetThresholds,
    updateProfile,
    setFilterOptions,
    resetFilters,

    setAISummary,
    addChatMessage,
    clearChatHistory,

    totalNetWorth,
    totalBankBalance,
    totalWalletBalance,
    cycleIncome,
    cycleExpense,
    cycleNetSavings,
    todayExpense,
    unpaidBillsTotal,
    dailyExpenseAverage,
    forecastEndCycleExpense,
    forecastRemainingBalance,
    filteredTransactions,

    syncWithCloud,
    ensureFreshServerData,
    isSyncing,
    lastSyncTime,
    preSyncBackupTime,
    restorePreSyncBackup,
    resetAllData,
    clearAllTransactionsAndBalances,
  };

  return <FinancialContext.Provider value={value}>{children}</FinancialContext.Provider>;
};

export const useFinancial = (): FinancialContextType => {
  const context = useContext(FinancialContext);
  if (!context) {
    throw new Error('useFinancial must be used within a FinancialProvider');
  }
  return context;
};
