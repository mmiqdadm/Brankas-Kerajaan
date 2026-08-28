import React, { useState, useMemo } from 'react';
import { useFinancial } from '../../context/FinancialContext';
import { formatRupiah } from '../../utils/formatters';
import { IconRenderer } from '../Common/IconRenderer';
import { Transaction } from '../../types';
import {
  X,
  Plus,
  ArrowRightLeft,
  RotateCcw,
  Edit2,
  Trash2,
  Search,
  Building2,
  Wallet as WalletIcon,
  TrendingDown,
  TrendingUp,
  Receipt,
  Calendar,
  Filter,
} from 'lucide-react';

interface AccountHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  accountId: string | null;
  accountType: 'wallet' | 'bank' | null;
  onOpenEditAccount: () => void;
}

export const AccountHistoryModal: React.FC<AccountHistoryModalProps> = ({
  isOpen,
  onClose,
  accountId,
  accountType,
  onOpenEditAccount,
}) => {
  const {
    banks,
    wallets,
    transactions,
    categories,
    profile,
    openAddTxWithPreset,
    setIsTransferModalOpen,
    resetBankAccountBalance,
    resetWalletBalance,
    setEditingTransaction,
    setIsAddTxModalOpen,
    deleteTransaction,
    requestConfirm,
  } = useFinancial();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income' | 'transfer'>('all');

  // Find the active account object
  const account = useMemo(() => {
    if (!accountId || !accountType) return null;
    if (accountType === 'bank') {
      return banks.find((b) => b.id === accountId) || null;
    }
    return wallets.find((w) => w.id === accountId) || null;
  }, [accountId, accountType, banks, wallets]);

  // Find all transactions involving this account
  const accountTransactions = useMemo(() => {
    if (!accountId || !accountType) return [];
    return transactions.filter(
      (tx) =>
        (tx.sourceId === accountId && tx.sourceType === accountType) ||
        (tx.targetId === accountId && tx.targetType === accountType)
    );
  }, [transactions, accountId, accountType]);

  // Calculate stats for this specific account
  const { totalIn, totalOut } = useMemo(() => {
    let inSum = 0;
    let outSum = 0;

    for (const tx of accountTransactions) {
      if (tx.type === 'income') {
        if (tx.sourceId === accountId) inSum += tx.amount;
      } else if (tx.type === 'expense') {
        if (tx.sourceId === accountId) outSum += tx.amount;
      } else if (tx.type === 'transfer') {
        if (tx.targetId === accountId) {
          inSum += tx.amount;
        } else if (tx.sourceId === accountId) {
          outSum += tx.amount;
        }
      }
    }

    return { totalIn: inSum, totalOut: outSum };
  }, [accountTransactions, accountId]);

  // Filtered transactions for display
  const filteredTxs = useMemo(() => {
    return accountTransactions
      .filter((tx) => {
        // Filter by type
        if (filterType !== 'all' && tx.type !== filterType) return false;

        // Filter by search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const descMatch = tx.description.toLowerCase().includes(q);
          const cat = categories.find((c) => c.id === tx.categoryId);
          const catMatch = cat?.name.toLowerCase().includes(q);
          const payerMatch = tx.payer.toLowerCase().includes(q);
          const notesMatch = tx.notes?.toLowerCase().includes(q);
          if (!descMatch && !catMatch && !payerMatch && !notesMatch) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
  }, [accountTransactions, filterType, searchQuery, categories]);

  if (!isOpen || !account || !accountType) return null;

  const isBank = accountType === 'bank';
  const bankAcc = isBank ? (account as any) : null;
  const walletAcc = !isBank ? (account as any) : null;

  const handleAddNewTx = () => {
    openAddTxWithPreset({
      sourceType: accountType,
      sourceId: account.id,
      type: isBank ? 'income' : 'expense',
    });
  };

  const handleResetBalance = () => {
    requestConfirm({
      title: isBank ? 'Reset Saldo Rekening Bank?' : 'Reset Saldo Kantong Belanja?',
      message: `Apakah Anda yakin ingin me-reset saldo "${account.name}" (${formatRupiah(account.balance)}) menjadi Rp 0?`,
      confirmLabel: 'Reset ke Rp 0',
      isDestructive: true,
      onConfirm: () => {
        if (isBank) {
          resetBankAccountBalance(account.id);
        } else {
          resetWalletBalance(account.id);
        }
      },
    });
  };

  const handleDeleteTx = (tx: Transaction) => {
    requestConfirm({
      title: 'Hapus Transaksi?',
      message: `Apakah Anda yakin ingin menghapus catatan "${tx.description}" (${formatRupiah(tx.amount)})? Saldo akun dan histori di Ringkasan & Analitik akan otomatis disesuaikan.`,
      confirmLabel: 'Hapus Transaksi',
      isDestructive: true,
      onConfirm: () => deleteTransaction(tx.id),
    });
  };

  const handleEditTx = (tx: Transaction) => {
    setEditingTransaction(tx);
    setIsAddTxModalOpen(true);
  };

  return (
    <div
      id="account-history-modal-overlay"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-sm"
    >
      <div className="fixed inset-0" onClick={onClose} />

      <div
        id="account-history-modal-content"
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92dvh] sm:max-h-[90vh] overflow-hidden animate-fadeIn relative z-10"
      >
        {/* Modal Top Header with Account Identity */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-md shrink-0"
                style={{ backgroundColor: account.color }}
              >
                <IconRenderer name={account.icon || (isBank ? 'Building2' : 'ShoppingBag')} className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-black text-slate-900 dark:text-white truncate">
                    {account.name}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                    {isBank ? `${bankAcc.bankName || 'Bank'}` : walletAcc.type === 'cash' ? 'Tunai' : walletAcc.type === 'ewallet' ? 'E-Wallet' : 'Kantong Pos'}
                  </span>
                  {bankAcc?.isPrimary && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                      Payroll
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isBank
                    ? `No. Rek: ${bankAcc.accountNumber || '-'}`
                    : walletAcc.description || 'Kantong operasional keluarga'}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 active:scale-95 transition-all"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Current Balance Display */}
          <div className="mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Saldo Saat Ini
              </p>
              <p className="text-3xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
                {formatRupiah(account.balance, profile.privacyMode)}
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleAddNewTx}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>+ Transaksi</span>
              </button>

              <button
                onClick={() => setIsTransferModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 active:scale-95 transition-all shadow-sm"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-blue-500" />
                <span>Transfer</span>
              </button>

              <button
                onClick={handleResetBalance}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-semibold hover:bg-amber-100 active:scale-95 transition-all shadow-sm"
                title="Reset Saldo ke 0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset 0</span>
              </button>

              <button
                onClick={onOpenEditAccount}
                className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white active:scale-95 transition-all shadow-sm"
                title="Ubah Akun"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Account Metrics Bar */}
          <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-700/50 text-center">
            <div className="p-2 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/50 dark:border-slate-700/50">
              <p className="text-[10px] font-semibold text-slate-400 uppercase">Dana Masuk</p>
              <p className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                +{formatRupiah(totalIn, profile.privacyMode)}
              </p>
            </div>
            <div className="p-2 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/50 dark:border-slate-700/50">
              <p className="text-[10px] font-semibold text-slate-400 uppercase">Dana Keluar</p>
              <p className="text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                -{formatRupiah(totalOut, profile.privacyMode)}
              </p>
            </div>
            <div className="p-2 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/50 dark:border-slate-700/50">
              <p className="text-[10px] font-semibold text-slate-400 uppercase">Total Riwayat</p>
              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {accountTransactions.length} Transaksi
              </p>
            </div>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="p-3 sm:px-5 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari transaksi di akun ini..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs rounded-xl bg-slate-100 dark:bg-slate-800 border-none pl-9 pr-3 py-2 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
            {(['all', 'expense', 'income', 'transfer'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all ${
                  filterType === t
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                }`}
              >
                {t === 'all' ? 'Semua' : t === 'expense' ? 'Pengeluaran' : t === 'income' ? 'Pemasukan' : 'Transfer'}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Transaction List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-2.5">
          {filteredTxs.length === 0 ? (
            <div className="text-center py-12 px-4">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mx-auto mb-3">
                <Receipt className="w-7 h-7" />
              </div>
              <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Belum ada transaksi di akun ini
              </h4>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Setiap transaksi yang menggunakan {account.name} sebagai sumber atau tujuan dana akan tercatat di sini secara otomatis.
              </p>
              <button
                onClick={handleAddNewTx}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>+ Catat Transaksi Pertama</span>
              </button>
            </div>
          ) : (
            filteredTxs.map((tx) => {
              const cat = categories.find((c) => c.id === tx.categoryId);
              const isIncome = tx.type === 'income';
              const isTransfer = tx.type === 'transfer';
              const isIncomingTransfer = isTransfer && tx.targetId === accountId;

              const isPositiveAmount = isIncome || isIncomingTransfer;

              return (
                <div
                  key={tx.id}
                  className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 shadow-sm flex items-center justify-between gap-3 group hover:border-indigo-300 dark:hover:border-indigo-700 transition-all"
                >
                  {/* Left: Icon & Info */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
                      style={{
                        backgroundColor: isTransfer
                          ? '#3b82f6'
                          : cat?.color || (isIncome ? '#10b981' : '#f43f5e'),
                      }}
                    >
                      <IconRenderer
                        name={isTransfer ? 'ArrowRightLeft' : cat?.icon || (isIncome ? 'TrendingUp' : 'Receipt')}
                        className="w-5 h-5"
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {tx.description}
                        </p>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          {tx.payer}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {tx.date} {tx.time ? `• ${tx.time}` : ''}
                        </span>
                        {isTransfer ? (
                          <span className="text-blue-500 font-medium">
                            {isIncomingTransfer ? 'Transfer Masuk' : 'Transfer Keluar'}
                          </span>
                        ) : (
                          <span>{cat?.name || 'Kategori'}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Amount & Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <p
                        className={`text-xs sm:text-sm font-black tracking-tight ${
                          isPositiveAmount
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isPositiveAmount ? '+' : '-'}
                        {formatRupiah(tx.amount, profile.privacyMode)}
                      </p>
                    </div>

                    {/* Edit & Delete Action Buttons */}
                    <div className="flex items-center gap-1 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleEditTx(tx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 transition-all"
                        title="Ubah Transaksi"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteTx(tx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 active:scale-95 transition-all"
                        title="Hapus Transaksi"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>Menampilkan {filteredTxs.length} transaksi</span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold hover:bg-slate-300 active:scale-95"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
