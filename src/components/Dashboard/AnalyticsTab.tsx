import React, { useMemo } from 'react';
import { useFinancial } from '../../context/FinancialContext';
import { formatRupiah, formatShortRupiah, formatIndoDate } from '../../utils/formatters';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import { IconRenderer } from '../Common/IconRenderer';
import {
  PieChart,
  BarChart3,
  TrendingUp,
  FileSpreadsheet,
  FileText,
  Filter,
  RotateCcw,
  Users,
  Wallet,
  Search,
} from 'lucide-react';

export const AnalyticsTab: React.FC = () => {
  const {
    transactions,
    categories,
    wallets,
    banks,
    bills,
    activeCycle,
    profile,
    cycleIncome,
    cycleExpense,
    cycleNetSavings,
    filterOptions,
    setFilterOptions,
    resetFilters,
    filteredTransactions,
    showToast,
  } = useFinancial();

  const [isExportingExcel, setIsExportingExcel] = React.useState(false);
  const [isExportingPDF, setIsExportingPDF] = React.useState(false);

  // 1. Category Expense Breakdown
  const categoryStats = useMemo(() => {
    const expenses = filteredTransactions.filter((t) => t.type === 'expense');
    const totalExp = expenses.reduce((sum, t) => sum + t.amount, 0);

    const map: Record<string, { total: number; count: number }> = {};
    expenses.forEach((t) => {
      if (!map[t.categoryId]) map[t.categoryId] = { total: 0, count: 0 };
      map[t.categoryId].total += t.amount;
      map[t.categoryId].count += 1;
    });

    return Object.entries(map)
      .map(([catId, data]) => {
        const cat = categories.find((c) => c.id === catId);
        const percent = totalExp > 0 ? Math.round((data.total / totalExp) * 100) : 0;
        return {
          id: catId,
          name: cat?.name || 'Lain-lain',
          icon: cat?.icon || 'Tags',
          color: cat?.color || '#64748B',
          total: data.total,
          count: data.count,
          percent,
          budgetLimit: cat?.monthlyBudgetLimit || 0,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [filteredTransactions, categories]);

  // 2. Payer Breakdown (Suami vs Istri vs Anak vs Bersama)
  const payerStats = useMemo(() => {
    const expenses = filteredTransactions.filter((t) => t.type === 'expense');
    const totalExp = expenses.reduce((sum, t) => sum + t.amount, 0);

    const map: Record<string, number> = {
      [profile.partner1Name || 'Suami']: 0,
      [profile.partner2Name || 'Istri']: 0,
      [profile.childName || 'Anak']: 0,
      Bersama: 0,
    };

    expenses.forEach((t) => {
      const p = t.payer || 'Bersama';
      map[p] = (map[p] || 0) + t.amount;
    });

    return Object.entries(map).map(([name, total]) => ({
      name,
      total,
      percent: totalExp > 0 ? Math.round((total / totalExp) * 100) : 0,
    }));
  }, [filteredTransactions, profile]);

  // 3. Source Wallet Breakdown
  const walletStats = useMemo(() => {
    const expenses = filteredTransactions.filter((t) => t.type === 'expense');
    const totalExp = expenses.reduce((sum, t) => sum + t.amount, 0);

    const map: Record<string, number> = {};
    expenses.forEach((t) => {
      map[t.sourceId] = (map[t.sourceId] || 0) + t.amount;
    });

    return Object.entries(map)
      .map(([walletId, total]) => {
        const w = wallets.find((item) => item.id === walletId);
        return {
          id: walletId,
          name: w?.name || 'Kantong Lain',
          icon: w?.icon || 'Wallet',
          color: w?.color || '#10B981',
          total,
          percent: totalExp > 0 ? Math.round((total / totalExp) * 100) : 0,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [filteredTransactions, wallets]);

  // 4. Daily Spending Trend in Active Cycle (Days 1 to 31)
  const dailySpendingTrend = useMemo(() => {
    const cycleExp = transactions.filter(
      (t) => t.type === 'expense' && t.date >= activeCycle.startDate && t.date <= activeCycle.endDate
    );

    const dayMap: Record<string, number> = {};
    cycleExp.forEach((t) => {
      dayMap[t.date] = (dayMap[t.date] || 0) + t.amount;
    });

    // Generate array of all days in cycle
    const start = new Date(activeCycle.startDate);
    const end = new Date(activeCycle.endDate);
    const days: { dateStr: string; dayLabel: string; amount: number }[] = [];

    const curr = new Date(start);
    while (curr <= end) {
      const dateStr = curr.toISOString().split('T')[0];
      const dayNum = curr.getDate();
      days.push({
        dateStr,
        dayLabel: `${dayNum}`,
        amount: dayMap[dateStr] || 0,
      });
      curr.setDate(curr.getDate() + 1);
    }

    const maxAmount = Math.max(1, ...days.map((d) => d.amount));

    return { days, maxAmount };
  }, [transactions, activeCycle]);

  // Export handlers
  const handleExportExcel = async () => {
    try {
      setIsExportingExcel(true);
      await exportToExcel({
        cycle: activeCycle,
        transactions: filteredTransactions,
        categories,
        wallets,
        banks,
        bills,
        totalIncome: cycleIncome,
        totalExpense: cycleExpense,
        netSavings: cycleNetSavings,
        familyName: 'Brankas Kerajaan',
      });
      showToast('📊 Laporan Excel (.xlsx) berhasil diunduh', 'success');
    } catch (err) {
      showToast('Gagal membuat laporan Excel', 'error');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleExportPDF = async () => {
    try {
      setIsExportingPDF(true);
      await exportToPDF({
        cycle: activeCycle,
        transactions: filteredTransactions,
        categories,
        wallets,
        banks,
        bills,
        totalIncome: cycleIncome,
        totalExpense: cycleExpense,
        netSavings: cycleNetSavings,
        familyName: 'Brankas Kerajaan',
      });
      showToast('📄 Dokumen PDF berhasil dicetak', 'success');
    } catch (err) {
      showToast('Gagal mencetak dokumen PDF', 'error');
    } finally {
      setIsExportingPDF(false);
    }
  };

  return (
    <div id="analytics-tab-view" className="space-y-6">
      
      {/* 1. Header & Export Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            Laporan Analitik & Visualisasi Tren
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Analisa menyeluruh arus kas, pola belanja pasangan, dan ekspor laporan format PDF / Excel.
          </p>
        </div>

        {/* Export Buttons */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            id="btn-export-excel"
            disabled={isExportingExcel}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 disabled:opacity-60 text-xs font-semibold active:scale-95 transition-all shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>{isExportingExcel ? 'Menyiapkan Excel...' : 'Ekspor Excel (.xlsx)'}</span>
          </button>

          <button
            id="btn-export-pdf"
            disabled={isExportingPDF}
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 disabled:opacity-60 text-xs font-semibold active:scale-95 transition-all shadow-sm"
          >
            <FileText className="w-4 h-4 text-rose-600" />
            <span>{isExportingPDF ? 'Mencetak PDF...' : 'Cetak PDF'}</span>
          </button>
        </div>
      </div>

      {/* 2. Comprehensive Filter Toolbar */}
      <div id="analytics-filter-toolbar" className="p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5" /> Filter Analisis Keuangan
          </span>
          <button
            id="btn-reset-filters"
            onClick={resetFilters}
            className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-medium"
          >
            <RotateCcw className="w-3 h-3" /> Reset Filter
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          
          {/* Periode Waktu */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Periode Waktu
            </label>
            <select
              id="select-filter-period"
              value={filterOptions.dateRangeType}
              onChange={(e) =>
                setFilterOptions((prev) => ({
                  ...prev,
                  dateRangeType: e.target.value as any,
                }))
              }
              className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
            >
              <option value="cycle">Siklus Berjalan ({activeCycle.formattedLabel})</option>
              <option value="this_month">Bulan Kalender Ini</option>
              <option value="last_month">Bulan Lalu</option>
              <option value="custom">Kustom Tanggal...</option>
            </select>
          </div>

          {/* Kategori Pengeluaran */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Kategori
            </label>
            <select
              id="select-filter-category"
              value={filterOptions.categoryIds[0] || ''}
              onChange={(e) =>
                setFilterOptions((prev) => ({
                  ...prev,
                  categoryIds: e.target.value ? [e.target.value] : [],
                }))
              }
              className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type === 'income' ? 'Pemasukan' : 'Pengeluaran'})
                </option>
              ))}
            </select>
          </div>

          {/* Pembayar / Pasangan */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Pembayar (Pasangan)
            </label>
            <select
              id="select-filter-payer"
              value={filterOptions.payers[0] || ''}
              onChange={(e) =>
                setFilterOptions((prev) => ({
                  ...prev,
                  payers: e.target.value ? [e.target.value] : [],
                }))
              }
              className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
            >
              <option value="">Semua Pembayar</option>
              <option value={profile.partner1Name || 'Suami'}>{profile.partner1Name || 'Suami'}</option>
              <option value={profile.partner2Name || 'Istri'}>{profile.partner2Name || 'Istri'}</option>
              <option value={profile.childName || 'Anak'}>{profile.childName || 'Anak'}</option>
              <option value="Bersama">Bersama</option>
            </select>
          </div>

          {/* Search Keyword */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Cari Transaksi
            </label>
            <div className="relative">
              <input
                id="input-filter-search"
                type="text"
                value={filterOptions.searchQuery}
                onChange={(e) =>
                  setFilterOptions((prev) => ({
                    ...prev,
                    searchQuery: e.target.value,
                  }))
                }
                placeholder="Cari merchant, toko, nota..."
                className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 pl-8 text-slate-900 dark:text-white"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
            </div>
          </div>

        </div>

        {/* Custom date range inputs */}
        {filterOptions.dateRangeType === 'custom' && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Dari Tanggal</label>
              <input
                type="date"
                value={filterOptions.startDate || ''}
                onChange={(e) => setFilterOptions((prev) => ({ ...prev, startDate: e.target.value }))}
                className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sampai Tanggal</label>
              <input
                type="date"
                value={filterOptions.endDate || ''}
                onChange={(e) => setFilterOptions((prev) => ({ ...prev, endDate: e.target.value }))}
                className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2 text-slate-900 dark:text-white"
              />
            </div>
          </div>
        )}
      </div>

      {/* 3. Daily Spending Rhythm Bar Chart */}
      <div id="daily-rhythm-card" className="p-6 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Ritme Pengeluaran Harian Sepanjang Siklus ({activeCycle.formattedLabel})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Grafik pengeluaran per tanggal untuk melihat pola belanja boros vs hemat.
            </p>
          </div>
        </div>

        {/* Visual Bar Chart */}
        <div className="pt-4">
          <div className="h-44 flex items-end gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar pb-2">
            {dailySpendingTrend.days.map((item, idx) => {
              const heightPercent = dailySpendingTrend.maxAmount > 0
                ? Math.max(6, Math.min(100, Math.round((item.amount / dailySpendingTrend.maxAmount) * 100)))
                : 6;

              const isToday = item.dateStr === new Date().toISOString().split('T')[0];

              return (
                <div key={idx} className="flex-1 min-w-[20px] sm:min-w-[24px] flex flex-col items-center group relative">
                  {/* Tooltip on hover */}
                  <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[10px] py-1 px-2 rounded pointer-events-none whitespace-nowrap z-20 shadow">
                    {formatIndoDate(item.dateStr)}: {formatRupiah(item.amount)}
                  </div>

                  <div className="w-full flex items-end justify-center h-32">
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        item.amount === 0
                          ? 'bg-slate-100 dark:bg-slate-700/50'
                          : isToday
                          ? 'bg-emerald-500 shadow-sm'
                          : 'bg-emerald-400/80 dark:bg-emerald-600/80 group-hover:bg-emerald-500'
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />
                  </div>
                  <span className={`text-[10px] mt-1 font-medium ${isToday ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-400'}`}>
                    {item.dayLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Category Breakdown & Payer Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Category Breakdown (2 Cols) */}
        <div id="category-breakdown-card" className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <PieChart className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Rincian Pengeluaran Berdasarkan Kategori
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {categoryStats.length} Kategori Aktif
            </span>
          </div>

          {categoryStats.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              Belum ada data pengeluaran pada filter ini.
            </div>
          ) : (
            <div className="space-y-4">
              {categoryStats.map((cat) => {
                const isOverBudget = cat.budgetLimit > 0 && cat.total > cat.budgetLimit;
                return (
                  <div key={cat.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: cat.color }}
                        >
                          <IconRenderer name={cat.icon} className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {cat.name}
                        </span>
                        <span className="text-slate-400 text-[11px]">({cat.count} tx)</span>
                      </div>

                      <div className="text-right">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatRupiah(cat.total, profile.privacyMode)}
                        </span>
                        <span className="text-slate-400 text-[11px] ml-1.5 font-medium">
                          ({cat.percent}%)
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-2 bg-slate-100 dark:bg-slate-700/60 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${cat.percent}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>

                    {cat.budgetLimit > 0 && (
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span>Batas Anggaran: {formatShortRupiah(cat.budgetLimit)}</span>
                        <span className={isOverBudget ? 'text-rose-500 font-bold' : ''}>
                          {isOverBudget ? 'Melebihi Anggaran' : `Sisa ${formatShortRupiah(cat.budgetLimit - cat.total)}`}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Payer & Pocket Breakdown (1 Col) */}
        <div className="space-y-6">
          
          {/* Payer Split Card */}
          <div id="payer-breakdown-card" className="p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-500" />
              Porsi Pengeluaran Pasangan
            </h3>

            <div className="space-y-3">
              {payerStats.map((p, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/40">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{p.name}</span>
                    <span className="font-bold text-slate-900 dark:text-white">{formatRupiah(p.total, profile.privacyMode)}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full"
                      style={{ width: `${p.percent}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 block text-right">{p.percent}% dari total</span>
                </div>
              ))}
            </div>
          </div>

          {/* Wallet Source Split */}
          <div id="wallet-breakdown-card" className="p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-500" />
              Kantong Sumber Pengeluaran
            </h3>

            <div className="space-y-2.5">
              {walletStats.map((w) => (
                <div key={w.id} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: w.color }} />
                    <span className="text-slate-700 dark:text-slate-300 truncate font-medium">{w.name}</span>
                  </div>
                  <span className="font-semibold text-slate-900 dark:text-white shrink-0">
                    {formatShortRupiah(w.total)} ({w.percent}%)
                  </span>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
