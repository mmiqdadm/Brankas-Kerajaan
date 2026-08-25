import {
  Category,
  Wallet,
  BankAccount,
  RecurringBill,
  Transaction,
  FinancialCycleConfig,
  BudgetThresholds,
  HouseholdProfile,
} from '../types';
import { calculateCyclePeriod, toDateInputValue } from './formatters';

export const DEFAULT_CATEGORIES: Category[] = [
  // Expense categories
  { id: 'cat_exp_1', name: 'Belanja Dapur & Makan', type: 'expense', icon: 'Utensils', color: '#EF4444', monthlyBudgetLimit: 3000000, isDefault: true },
  { id: 'cat_exp_2', name: 'Tagihan & Utilitas', type: 'expense', icon: 'Zap', color: '#F59E0B', monthlyBudgetLimit: 1500000, isDefault: true },
  { id: 'cat_exp_3', name: 'Transportasi & Bensin', type: 'expense', icon: 'Car', color: '#3B82F6', monthlyBudgetLimit: 800000, isDefault: true },
  { id: 'cat_exp_4', name: 'Cicilan & Tempat Tinggal', type: 'expense', icon: 'Home', color: '#8B5CF6', monthlyBudgetLimit: 3500000, isDefault: true },
  { id: 'cat_exp_5', name: 'Anak & Pendidikan', type: 'expense', icon: 'GraduationCap', color: '#EC4899', monthlyBudgetLimit: 1200000, isDefault: true },
  { id: 'cat_exp_6', name: 'Kesehatan & Skincare', type: 'expense', icon: 'HeartPulse', color: '#10B981', monthlyBudgetLimit: 600000, isDefault: true },
  { id: 'cat_exp_7', name: 'Jajan & Hiburan', type: 'expense', icon: 'Coffee', color: '#6366F1', monthlyBudgetLimit: 1000000, isDefault: true },
  { id: 'cat_exp_8', name: 'Sedekah & Zakat', type: 'expense', icon: 'Gift', color: '#14B8A6', monthlyBudgetLimit: 500000, isDefault: true },
  { id: 'cat_exp_9', name: 'Perbaikan & Darurat', type: 'expense', icon: 'Wrench', color: '#64748B', monthlyBudgetLimit: 500000, isDefault: true },

  // Income categories
  { id: 'cat_inc_1', name: 'Gaji Suami', type: 'income', icon: 'Briefcase', color: '#10B981', isDefault: true },
  { id: 'cat_inc_2', name: 'Gaji Istri', type: 'income', icon: 'Sparkles', color: '#06B6D4', isDefault: true },
  { id: 'cat_inc_3', name: 'Side Hustle / Bisnis', type: 'income', icon: 'TrendingUp', color: '#8B5CF6', isDefault: true },
  { id: 'cat_inc_4', name: 'Bonus / THR', type: 'income', icon: 'Award', color: '#F59E0B', isDefault: true },
  { id: 'cat_inc_5', name: 'Dividen & Investasi', type: 'income', icon: 'Landmark', color: '#3B82F6', isDefault: true },
];

export const DEFAULT_BANKS: BankAccount[] = [
  {
    id: 'bank_1',
    name: 'BCA Rekening Gaji Utama',
    bankName: 'BCA',
    accountNumber: '8210-9921-44',
    balance: 0,
    icon: 'Building2',
    color: '#00529B',
    isPrimary: true,
    notes: 'Rekening penerimaan gaji utama (BCA Payroll). Hanya untuk terima gaji & transfer ke kantong belanja.',
  },
  {
    id: 'bank_2',
    name: 'Mandiri Cadangan & KPR',
    bankName: 'Mandiri',
    accountNumber: '137-00-19283-1',
    balance: 0,
    icon: 'Building',
    color: '#003366',
    isPrimary: false,
    notes: 'Rekening khusus simpanan cadangan dan auto-debet cicilan KPR rumah.',
  },
];

export const DEFAULT_WALLETS: Wallet[] = [
  {
    id: 'wallet_1',
    name: 'Kantong Belanja Dapur',
    type: 'pocket',
    balance: 0,
    targetBudget: 3000000,
    icon: 'ShoppingBag',
    color: '#10B981',
    description: 'Belanja sayur, lauk, bumbu pasar, dan supermarket mingguan.',
  },
  {
    id: 'wallet_2',
    name: 'Kantong Jajan & Liburan',
    type: 'pocket',
    balance: 0,
    targetBudget: 1200000,
    icon: 'Coffee',
    color: '#F59E0B',
    description: 'Ngopi weekend, jajan anak, kuliner keluarga.',
  },
  {
    id: 'wallet_3',
    name: 'Kantong Dana Darurat',
    type: 'pocket',
    balance: 0,
    targetBudget: 10000000,
    icon: 'ShieldCheck',
    color: '#6366F1',
    description: 'Tabungan cadangan untuk kesehatan atau servis mendesak.',
  },
  {
    id: 'wallet_4',
    name: 'E-Wallet (GoPay & OVO)',
    type: 'ewallet',
    balance: 0,
    targetBudget: 800000,
    icon: 'Smartphone',
    color: '#00A5CF',
    description: 'Saldo dompet digital untuk Gojek, Grab, QRIS cepat.',
  },
  {
    id: 'wallet_5',
    name: 'Dompet Tunai Fisik',
    type: 'cash',
    balance: 0,
    targetBudget: 500000,
    icon: 'Wallet',
    color: '#84CC16',
    description: 'Uang cash di dompet untuk parkir, kurir, dan jajan warung.',
  },
];

export const DEFAULT_RECURRING_BILLS: RecurringBill[] = [
  {
    id: 'bill_1',
    name: 'Listrik PLN Pasca/Token',
    amount: 550000,
    dueDay: 15,
    categoryId: 'cat_exp_2',
    defaultWalletId: 'wallet_1',
    isPaidThisCycle: false,
    reminderDaysBefore: 3,
    notes: 'No meter: 51239981245 (Token / Pasca)',
    payer: 'Suami',
  },
  {
    id: 'bill_2',
    name: 'WiFi Indihome / Biznet 50Mbps',
    amount: 385000,
    dueDay: 20,
    categoryId: 'cat_exp_2',
    defaultWalletId: 'wallet_1',
    isPaidThisCycle: false,
    reminderDaysBefore: 3,
    notes: 'ID Pelanggan: 1229381928',
    payer: 'Bersama',
  },
  {
    id: 'bill_3',
    name: 'BPJS Kesehatan Keluarga',
    amount: 300000,
    dueDay: 10,
    categoryId: 'cat_exp_6',
    defaultWalletId: 'wallet_1',
    isPaidThisCycle: false,
    reminderDaysBefore: 2,
    notes: 'Kelas 1 untuk 2 orang (Suami & Istri)',
    payer: 'Istri',
  },
  {
    id: 'bill_4',
    name: 'Air PDAM Rumah',
    amount: 145000,
    dueDay: 24,
    categoryId: 'cat_exp_2',
    defaultWalletId: 'wallet_1',
    isPaidThisCycle: false,
    reminderDaysBefore: 2,
    notes: 'Batas akhir tgl 25 tiap bulan',
    payer: 'Suami',
  },
  {
    id: 'bill_5',
    name: 'Langganan Netflix Family & Spotify',
    amount: 186000,
    dueDay: 27,
    categoryId: 'cat_exp_7',
    defaultWalletId: 'wallet_4',
    isPaidThisCycle: false,
    reminderDaysBefore: 1,
    notes: 'Auto-charge tiap tanggal 27',
    payer: 'Istri',
  },
];

export const DEFAULT_CYCLE_CONFIG: FinancialCycleConfig = {
  startDay: 26, // Default: 26th of month to 25th of next month
  cycleName: 'Siklus Gajian 26',
};

export const DEFAULT_BUDGET_THRESHOLDS: BudgetThresholds = {
  dailyLimit: 200000, // Rp 200.000 / hari
  monthlyLimit: 9500000, // Rp 9.500.000 / siklus
  enableDailyAlerts: true,
  enableMonthlyAlerts: true,
};

export const DEFAULT_PROFILE: HouseholdProfile = {
  partner1Name: 'Suami',
  partner2Name: 'Istri',
  childName: 'Anak',
  currency: 'IDR',
  isEncrypted: false,
  privacyMode: false,
  syncRoomCode: 'BRANKAS-KITA-26',
};

export function generateInitialTransactions(): Transaction[] {
  // Empty transactions list for real-life usage
  return [];
}
