import React from 'react';
import { useFinancial } from '../../context/FinancialContext';
import { formatRupiah, formatShortRupiah, formatIndoDate } from '../../utils/formatters';
import { IconRenderer } from '../Common/IconRenderer';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Building2,
  Calendar,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Plus,
  Camera,
  ArrowRightLeft,
  Clock,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';

interface OverviewTabProps {
  setActiveTab: (tab: string) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ setActiveTab }) => {
  const {
    profile,
    activeCycle,
    totalNetWorth,
    totalBankBalance,
    totalWalletBalance,
    cycleIncome,
    cycleExpense,
    cycleNetSavings,
    todayExpense,
    budgetThresholds,
    unpaidBillsTotal,
    dailyExpenseAverage,
    forecastEndCycleExpense,
    forecastRemainingBalance,
    transactions,
    categories,
    wallets,
    banks,
    bills,
    payBill,
    setIsAddTxModalOpen,
    setIsReceiptModalOpen,
    setIsTransferModalOpen,
    setIsAIModalOpen,
    setEditingTransaction,
  } = useFinancial();

  // Threshold Percentages
  const dailyPercent = budgetThresholds.dailyLimit > 0
    ? Math.min(100, Math.round((todayExpense / budgetThresholds.dailyLimit) * 100))
    : 0;

  const monthlyPercent = budgetThresholds.monthlyLimit > 0
    ? Math.min(100, Math.round((cycleExpense / budgetThresholds.monthlyLimit) * 100))
    : 0;

  const isDailyOver = budgetThresholds.dailyLimit > 0 && todayExpense > budgetThresholds.dailyLimit;
  const isMonthlyOver = budgetThresholds.monthlyLimit > 0 && cycleExpense > budgetThresholds.monthlyLimit;

  // Upcoming unpaid bills
  const pendingBills = bills.filter((b) => !b.isPaidThisCycle).slice(0, 3);

  // Recent 6 transactions
  const recentTransactions = transactions.slice(0, 6);

  return (
    <div id="overview-tab-view" className="space-y-6">
      
      {/* 1. Main Hero Financial Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Net Worth */}
        <div id="card-total-networth" className="rounded-2xl p-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Kas & Bank
            </span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {formatRupiah(totalNetWorth, profile.privacyMode)}
          </p>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-sky-500" />
              Bank: <strong>{formatShortRupiah(totalBankBalance)}</strong>
            </span>
            <span className="flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5 text-emerald-500" />
              Kantong: <strong>{formatShortRupiah(totalWalletBalance)}</strong>
            </span>
          </div>
        </div>

        {/* Pemasukan Siklus Ini */}
        <div id="card-cycle-income" className="rounded-2xl p-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pemasukan Siklus Ini
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
            +{formatRupiah(cycleIncome, profile.privacyMode)}
          </p>
          <p className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/60 text-xs text-slate-500 dark:text-slate-400">
            Mulai: {formatIndoDate(activeCycle.startDate)}
          </p>
        </div>

        {/* Pengeluaran Siklus Ini */}
        <div id="card-cycle-expense" className="rounded-2xl p-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pengeluaran Siklus Ini
            </span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 tracking-tight">
            -{formatRupiah(cycleExpense, profile.privacyMode)}
          </p>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Rata-rata/hari:</span>
            <strong>{formatRupiah(dailyExpenseAverage, profile.privacyMode)}</strong>
          </div>
        </div>

        {/* Sisa / Net Savings */}
        <div id="card-cycle-savings" className="rounded-2xl p-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Sisa Saldo Siklus
            </span>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              cycleNetSavings >= 0
                ? 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
                : 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'
            }`}>
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className={`text-2xl font-black tracking-tight ${
            cycleNetSavings >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-amber-600 dark:text-amber-400'
          }`}>
            {formatRupiah(cycleNetSavings, profile.privacyMode)}
          </p>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Tabungan rate:</span>
            <strong>
              {cycleIncome > 0 ? `${Math.max(0, Math.round((cycleNetSavings / cycleIncome) * 100))}%` : '0%'}
            </strong>
          </div>
        </div>
      </div>

      {/* 2. Salary Cycle Progress & Smart Forecast Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Cycle & Budget Threshold Tracking (2 Cols) */}
        <div id="cycle-and-budget-card" className="lg:col-span-2 rounded-2xl p-6 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-xs space-y-6">
          
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-sky-500 dark:text-sky-400" />
                Status Periode Keuangan & Batasan Anggaran
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Periode gajian: <strong>{activeCycle.formattedLabel}</strong> (Dimulai tgl {activeCycle.startDay})
              </p>
            </div>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 self-start sm:self-auto">
              Sisa {activeCycle.daysRemaining} hari lagi menuju gajian
            </span>
          </div>

          {/* Cycle Progress Bar */}
          <div>
            <div className="flex justify-between text-xs font-medium mb-1.5">
              <span className="text-slate-600 dark:text-slate-300">
                Waktu Berjalan: <strong>Hari ke-{activeCycle.daysElapsed}</strong> dari {activeCycle.totalDays} hari ({activeCycle.percentElapsed}%)
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                Selesai: {formatIndoDate(activeCycle.endDate)}
              </span>
            </div>
            <div className="w-full h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${activeCycle.percentElapsed}%` }}
              />
            </div>
          </div>

          {/* Threshold Monitoring Bars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            
            {/* Daily Threshold */}
            <div className={`p-4 rounded-xl border transition-all ${
              isDailyOver
                ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800'
                : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200/80 dark:border-slate-700/50'
            }`}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  Pengeluaran Hari Ini
                  {isDailyOver && (
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-500 animate-bounce" />
                  )}
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {formatRupiah(todayExpense, profile.privacyMode)}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mb-1.5">
                <div
                  className={`h-full rounded-full transition-all ${
                    isDailyOver
                      ? 'bg-rose-500'
                      : dailyPercent > 80
                      ? 'bg-amber-500'
                      : 'bg-sky-500'
                  }`}
                  style={{ width: `${Math.min(100, dailyPercent)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Batas: {formatShortRupiah(budgetThresholds.dailyLimit)}/hari</span>
                <span className={isDailyOver ? 'text-rose-600 dark:text-rose-400 font-bold' : ''}>
                  {isDailyOver ? 'Melebihi batas!' : `${dailyPercent}% terpakai`}
                </span>
              </div>
            </div>

            {/* Monthly Threshold */}
            <div className={`p-4 rounded-xl border transition-all ${
              isMonthlyOver
                ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800'
                : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200/80 dark:border-slate-700/50'
            }`}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  Batas Pengeluaran Siklus
                  {isMonthlyOver && (
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-500 animate-bounce" />
                  )}
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {formatRupiah(cycleExpense, profile.privacyMode)}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mb-1.5">
                <div
                  className={`h-full rounded-full transition-all ${
                    isMonthlyOver
                      ? 'bg-rose-500'
                      : monthlyPercent > 80
                      ? 'bg-amber-500'
                      : 'bg-sky-500'
                  }`}
                  style={{ width: `${Math.min(100, monthlyPercent)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Batas: {formatShortRupiah(budgetThresholds.monthlyLimit)}/siklus</span>
                <span className={isMonthlyOver ? 'text-rose-600 dark:text-rose-400 font-bold' : ''}>
                  {isMonthlyOver ? 'Melebihi batas!' : `${monthlyPercent}% terpakai`}
                </span>
              </div>
            </div>

          </div>
        </div>

        {/* AI Forecast & Projection Card (1 Col) */}
        <div id="forecast-card" className="rounded-2xl p-6 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white shadow-md border border-slate-700/80 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
            <Sparkles className="w-32 h-32 text-sky-400" />
          </div>

          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                <Sparkles className="w-3.5 h-3.5" /> Forecast AI Siklus
              </span>
              <button
                id="btn-overview-open-ai"
                onClick={() => setIsAIModalOpen(true)}
                className="text-xs text-amber-300 hover:text-amber-200 font-medium underline underline-offset-2 flex items-center gap-1"
              >
                Analisa Detail <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            <div>
              <p className="text-xs text-slate-300 uppercase tracking-wider font-medium">
                Proyeksi Pengeluaran Akhir Siklus
              </p>
              <p className="text-2xl font-black text-sky-400 mt-1">
                {formatRupiah(forecastEndCycleExpense, profile.privacyMode)}
              </p>
            </div>

            <div className="space-y-2 text-xs text-slate-300 pt-2 border-t border-slate-700">
              <div className="flex justify-between">
                <span>Rata-rata harian:</span>
                <span className="font-semibold text-white">{formatRupiah(dailyExpenseAverage, profile.privacyMode)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tagihan sisa belum lunas:</span>
                <span className="font-semibold text-amber-300">{formatRupiah(unpaidBillsTotal, profile.privacyMode)}</span>
              </div>
              <div className="flex justify-between">
                <span>Estimasi sisa saldo akhir:</span>
                <span className={`font-semibold ${forecastRemainingBalance >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {formatRupiah(forecastRemainingBalance, profile.privacyMode)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-700/80 relative z-10">
            <p className="text-xs text-slate-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
              <span>
                {forecastRemainingBalance >= 0
                  ? `Kondisi aman! Diperkirakan surplus ${formatShortRupiah(forecastRemainingBalance)} saat gajian tiba.`
                  : `Waspada defisit! Kurangi pengeluaran harian sekitar ${formatShortRupiah(Math.abs(forecastRemainingBalance) / (activeCycle.daysRemaining || 1))}/hari.`}
              </span>
            </p>
          </div>
        </div>

      </div>

      {/* 3. Quick Action Grid Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          id="quick-btn-add-tx"
          onClick={() => {
            setEditingTransaction(null);
            setIsAddTxModalOpen(true);
          }}
          className="p-4 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 hover:border-sky-500 dark:hover:border-sky-500 shadow-xs transition-all text-left group"
        >
          <div className="w-10 h-10 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
            <Plus className="w-5 h-5" />
          </div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Catat Transaksi</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Pemasukan / Pengeluaran</p>
        </button>

        <button
          id="quick-btn-scan-receipt"
          onClick={() => setIsReceiptModalOpen(true)}
          className="p-4 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 hover:border-sky-500 dark:hover:border-sky-500 shadow-xs transition-all text-left group"
        >
          <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
            <Camera className="w-5 h-5" />
          </div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Scan Struk AI</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Foto nota otomatis masuk</p>
        </button>

        <button
          id="quick-btn-transfer"
          onClick={() => setIsTransferModalOpen(true)}
          className="p-4 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 hover:border-sky-500 dark:hover:border-sky-500 shadow-xs transition-all text-left group"
        >
          <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
            <ArrowRightLeft className="w-5 h-5" />
          </div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Pindah Dana</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Bank ke Kantong Belanja</p>
        </button>

        <button
          id="quick-btn-ai-advisor"
          onClick={() => setIsAIModalOpen(true)}
          className="p-4 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 hover:border-amber-500 dark:hover:border-amber-500 shadow-xs transition-all text-left group"
        >
          <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
            <Sparkles className="w-5 h-5" />
          </div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">AI Financial Check</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Analisa, trivia & tips</p>
        </button>
      </div>

      {/* 4. Upcoming Bills & Recent Transactions Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Upcoming Bills Widget (1 Col) */}
        <div id="overview-bills-widget" className="rounded-2xl p-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Tagihan Belum Lunas</h3>
            </div>
            <button
              id="link-view-all-bills"
              onClick={() => setActiveTab('bills')}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
            >
              Semua ({bills.length})
            </button>
          </div>

          {pendingBills.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 mb-2" />
              Semua tagihan rutin siklus ini sudah lunas!
            </div>
          ) : (
            <div className="space-y-3">
              {pendingBills.map((bill) => {
                const defaultWallet = wallets.find((w) => w.id === bill.defaultWalletId) || wallets[0];
                return (
                  <div
                    key={bill.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {bill.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Tempo: Tgl {bill.dueDay} • {formatRupiah(bill.amount, profile.privacyMode)}
                      </p>
                    </div>
                    <button
                      id={`btn-pay-bill-${bill.id}`}
                      onClick={() => {
                        if (defaultWallet) {
                          payBill(bill.id, defaultWallet.id);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shrink-0 active:scale-95 transition-all"
                    >
                      Bayar
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Transactions List (2 Cols) */}
        <div id="overview-recent-tx-widget" className="lg:col-span-2 rounded-2xl p-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Transaksi Terakhir</h3>
            <button
              id="link-view-all-tx"
              onClick={() => setActiveTab('transactions')}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
            >
              Lihat Riwayat Lengkap <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              Belum ada transaksi. Klik "+ Catat Transaksi" untuk memulai.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {recentTransactions.map((tx) => {
                const category = categories.find((c) => c.id === tx.categoryId);
                const sourceAcc =
                  tx.sourceType === 'bank'
                    ? banks.find((b) => b.id === tx.sourceId)?.name
                    : wallets.find((w) => w.id === tx.sourceId)?.name;

                const isExpense = tx.type === 'expense';
                const isIncome = tx.type === 'income';

                return (
                  <div
                    key={tx.id}
                    className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-900/30 px-2 rounded-xl transition-colors cursor-pointer"
                    onClick={() => {
                      setEditingTransaction(tx);
                      setIsAddTxModalOpen(true);
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${category?.color || (tx.type === 'transfer' ? '#38BDF8' : '#64748B')}20`,
                          color: category?.color || (tx.type === 'transfer' ? '#38BDF8' : '#64748B'),
                        }}
                      >
                        <IconRenderer name={category?.icon || (tx.type === 'transfer' ? 'ArrowRightLeft' : 'CreditCard')} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {tx.description}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {formatIndoDate(tx.date)} • {sourceAcc || '-'} • <span className="font-medium text-slate-700 dark:text-slate-300">{tx.payer}</span>
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className={`text-xs font-bold ${
                        isExpense ? 'text-rose-600 dark:text-rose-400' : isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-600 dark:text-sky-400'
                      }`}>
                        {isExpense ? '-' : isIncome ? '+' : ''}{formatRupiah(tx.amount, profile.privacyMode)}
                      </p>
                      <span className="text-[10px] text-slate-400">
                        {category?.name || (tx.type === 'transfer' ? 'Transfer' : '-')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
