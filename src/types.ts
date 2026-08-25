export type TransactionType = 'income' | 'expense' | 'transfer';
export type AccountType = 'wallet' | 'bank';
export type PayerType = 'Suami' | 'Istri' | 'Anak' | 'Bersama' | string;

export interface ReceiptItem {
  name: string;
  price: number;
  qty?: number;
  originalPrice?: number;
  discount?: number;
  category?: string;
  categoryId?: string;
  notes?: string;
  selected?: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  categoryId: string;
  sourceId: string; // walletId or bankAccountId
  sourceType: AccountType;
  targetId?: string; // for transfer: target walletId or bankAccountId
  targetType?: AccountType;
  destinationSourceId?: string; // alias for targetId
  destinationSourceType?: AccountType; // alias for targetType
  description: string;
  payer: PayerType;
  tags?: string[];
  notes?: string;
  isRecurring?: boolean;
  receiptImage?: string; // base64 or thumbnail
  receiptItems?: ReceiptItem[];
  createdAt: number;
  updatedAt?: number;
}

export interface Wallet {
  id: string;
  name: string;
  type: 'cash' | 'ewallet' | 'pocket';
  balance: number;
  targetBudget?: number;
  icon: string;
  color: string;
  description?: string;
  isArchived?: boolean;
}

export interface BankAccount {
  id: string;
  name: string;
  bankName: string; // e.g., 'BCA', 'Mandiri', 'BRI', 'BNI', 'BSI', 'CIMB', 'Jago'
  accountNumber?: string;
  balance: number;
  icon: string;
  color: string;
  isPrimary?: boolean;
  notes?: string;
  // NOTE: Bank accounts cannot be used directly for expenses. Only for receiving income & transferring to pockets.
}

export interface Category {
  id: string;
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
  monthlyBudgetLimit?: number;
  isDefault?: boolean;
}

export interface RecurringBill {
  id: string;
  name: string;
  amount: number;
  dueDay: number; // 1 - 31
  categoryId: string;
  defaultWalletId?: string;
  isPaidThisCycle: boolean;
  lastPaidDate?: string;
  reminderDaysBefore: number; // e.g. 3 days before
  notes?: string;
  autoPayEnabled?: boolean;
  payer?: PayerType;
}

export interface FinancialCycleConfig {
  startDay: number; // Default: 26
  cycleName?: string;
}

export interface BudgetThresholds {
  dailyLimit: number; // e.g. 150000
  monthlyLimit: number; // e.g. 5000000
  enableDailyAlerts: boolean;
  enableMonthlyAlerts: boolean;
}

export interface HouseholdProfile {
  partner1Name: string; // e.g. "Suami" or "Rian"
  partner2Name: string; // e.g. "Istri" or "Nisa"
  childName?: string; // e.g. "Anak" or "Si Kecil"
  currency: string; // "IDR"
  isEncrypted: boolean;
  isPinProtected?: boolean;
  pinCode?: string;
  salaryCycleStartDay?: number;
  syncRoomCode?: string;
  syncLastUpdated?: number;
  privacyMode: boolean; // Hide balance with '••••••'
}

export interface AISummaryResult {
  healthScore: number;
  statusLabel: string;
  quickInsights: string[];
  actionableTips: string[];
  funFacts: string[];
  forecastAnalysis: string;
  generatedAt: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface FilterOptions {
  dateRangeType: 'cycle' | 'this_month' | 'last_month' | 'last_3_months' | 'custom';
  startDate?: string;
  endDate?: string;
  type?: 'all' | 'income' | 'expense' | 'transfer';
  categoryIds: string[];
  sourceIds: string[];
  payers: string[];
  minAmount?: number;
  maxAmount?: number;
  searchQuery: string;
  tags: string[];
}

export interface CyclePeriod {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startDay: number;
  totalDays: number;
  daysElapsed: number;
  daysRemaining: number;
  percentElapsed: number;
  formattedLabel: string;
}

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
}

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmText?: string;
  confirmLabel?: string;
  cancelText?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}

