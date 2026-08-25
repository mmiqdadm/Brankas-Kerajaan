import React, { useState } from 'react';
import { useFinancial } from '../../context/FinancialContext';
import { formatRupiah, formatShortRupiah, formatIndoDate } from '../../utils/formatters';
import { Transaction } from '../../types';
import { IconRenderer } from '../Common/IconRenderer';
import {
  Search,
  Filter,
  Plus,
  Camera,
  ArrowRightLeft,
  Calendar,
  Edit2,
  Trash2,
  Image as ImageIcon,
  Building2,
  Wallet,
  X,
} from 'lucide-react';

export const TransactionsTab: React.FC = () => {
  const {
    transactions,
    categories,
    wallets,
    banks,
    profile,
    deleteTransaction,
    setEditingTransaction,
    setIsAddTxModalOpen,
    setIsReceiptModalOpen,
    filterOptions,
    setFilterOptions,
    resetFilters,
    filteredTransactions,
    requestConfirm,
  } = useFinancial();

  const [activeTypeTab, setActiveTypeTab] = useState<'all' | 'expense' | 'income' | 'transfer'>('all');
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Filter based on activeTypeTab as well
  const displayedTransactions = filteredTransactions.filter((t) => {
    if (activeTypeTab === 'all') return true;
    return t.type === activeTypeTab;
  });

  const totalExpense = displayedTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalIncome = displayedTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const handleEdit = (tx: Transaction) => {
    setEditingTransaction(tx);
    setIsAddTxModalOpen(true);
  };

  const handleDelete = (tx: Transaction) => {
    requestConfirm({
      title: 'Hapus Catatan Transaksi?',
      message: `Apakah Anda yakin ingin menghapus transaksi "${tx.description}" (${formatRupiah(tx.amount)})? Efek saldo akun akan otomatis dikembalikan.`,
      confirmLabel: 'Hapus Transaksi',
      isDestructive: true,
      onConfirm: () => deleteTransaction(tx.id),
    });
  };

  return (
    <div id="transactions-tab-view" className="space-y-6">
      
      {/* 1. Header with Fast Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            Riwayat Transaksi Keuangan
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Daftar lengkap seluruh arus kas masuk, pengeluaran belanja, dan pemindahan dana bank ke kantong.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="btn-scan-struk-tx-tab"
            onClick={() => setIsReceiptModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-semibold hover:bg-teal-100 active:scale-95 transition-all shadow-sm"
          >
            <Camera className="w-4 h-4" />
            <span>Scan Struk</span>
          </button>

          <button
            id="btn-add-tx-tx-tab"
            onClick={() => {
              setEditingTransaction(null);
              setIsAddTxModalOpen(true);
            }}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold active:scale-95 transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Transaksi</span>
          </button>
        </div>
      </div>

      {/* 2. Type Tabs & Summary Badges */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        
        {/* Sub-tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
          {[
            { id: 'all', label: 'Semua Transaksi' },
            { id: 'expense', label: 'Pengeluaran' },
            { id: 'income', label: 'Pemasukan' },
            { id: 'transfer', label: 'Transfer / Pindah Pos' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTypeTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTypeTab === tab.id
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Totals Pill */}
        <div className="flex items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span>{displayedTransactions.length} Transaksi</span>
          {totalIncome > 0 && (
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
              +{formatRupiah(totalIncome, profile.privacyMode)}
            </span>
          )}
          {totalExpense > 0 && (
            <span className="text-rose-600 dark:text-rose-400 font-bold">
              -{formatRupiah(totalExpense, profile.privacyMode)}
            </span>
          )}
        </div>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <input
            id="tx-search-input"
            type="text"
            value={filterOptions.searchQuery}
            onChange={(e) => setFilterOptions((prev) => ({ ...prev, searchQuery: e.target.value }))}
            placeholder="Cari deskripsi, catatan, atau tagihan..."
            className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 pl-8 text-slate-900 dark:text-white"
          />
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          <select
            value={filterOptions.categoryIds[0] || ''}
            onChange={(e) =>
              setFilterOptions((prev) => ({
                ...prev,
                categoryIds: e.target.value ? [e.target.value] : [],
              }))
            }
            className="text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
          >
            <option value="">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filterOptions.payers[0] || ''}
            onChange={(e) =>
              setFilterOptions((prev) => ({
                ...prev,
                payers: e.target.value ? [e.target.value] : [],
              }))
            }
            className="text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
          >
            <option value="">Semua Pembayar</option>
            <option value={profile.partner1Name || 'Suami'}>{profile.partner1Name || 'Suami'}</option>
            <option value={profile.partner2Name || 'Istri'}>{profile.partner2Name || 'Istri'}</option>
            <option value={profile.childName || 'Anak'}>{profile.childName || 'Anak'}</option>
            <option value="Bersama">Bersama</option>
          </select>

          {(filterOptions.searchQuery || filterOptions.categoryIds.length > 0 || filterOptions.payers.length > 0) && (
            <button
              onClick={resetFilters}
              className="px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* 4. Transactions List */}
      <div className="rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm overflow-hidden">
        {displayedTransactions.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-700/60 text-slate-400 flex items-center justify-center">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">Belum Ada Transaksi</h4>
              <p className="text-xs text-slate-400 max-w-xs mt-1">
                {filterOptions.searchQuery
                  ? 'Tidak ada transaksi yang cocok dengan kata kunci pencarian.'
                  : 'Belum ada transaksi pada kategori atau filter yang dipilih.'}
              </p>
            </div>
            <button
              onClick={() => {
                setEditingTransaction(null);
                setIsAddTxModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold active:scale-95 transition-all shadow-sm flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Transaksi Baru</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {displayedTransactions.map((tx) => {
              const category = categories.find((c) => c.id === tx.categoryId);
              const sourceAcc =
                tx.sourceType === 'bank'
                  ? banks.find((b) => b.id === tx.sourceId)
                  : wallets.find((w) => w.id === tx.sourceId);

              const destId = tx.destinationSourceId || tx.targetId;
              const destType = tx.destinationSourceType || tx.targetType;
              const destinationAcc =
                destType === 'bank'
                  ? banks.find((b) => b.id === destId)
                  : wallets.find((w) => w.id === destId);

              const isExpense = tx.type === 'expense';
              const isIncome = tx.type === 'income';
              const isTransfer = tx.type === 'transfer';

              return (
                <div
                  key={tx.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors group"
                >
                  {/* Left info */}
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white mt-0.5"
                      style={{
                        backgroundColor: category?.color || (isTransfer ? '#3B82F6' : '#64748B'),
                      }}
                    >
                      <IconRenderer
                        name={category?.icon || (isTransfer ? 'ArrowRightLeft' : 'CreditCard')}
                        className="w-5 h-5"
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {tx.description}
                        </h4>
                        {tx.receiptImage && (
                          <button
                            onClick={() => setPreviewImage(tx.receiptImage || null)}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300 border border-teal-200 dark:border-teal-800 hover:scale-105 transition-transform"
                            title="Lihat Foto Struk / Nota"
                          >
                            <ImageIcon className="w-3 h-3" />
                            <span>Struk</span>
                          </button>
                        )}
                        {tx.isRecurring && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                            Tagihan Rutin
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          {formatIndoDate(tx.date)}
                        </span>
                        <span>•</span>
                        <span>
                          {isTransfer ? (
                            <span className="text-blue-600 dark:text-blue-400 font-medium">
                              {sourceAcc?.name} → {destinationAcc?.name}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                              {tx.sourceType === 'bank' ? (
                                <Building2 className="w-3 h-3 text-blue-500" />
                              ) : (
                                <Wallet className="w-3 h-3 text-emerald-500" />
                              )}
                              {sourceAcc?.name || '-'}
                            </span>
                          )}
                        </span>
                        <span>•</span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium text-[11px]">
                          {tx.payer || 'Bersama'}
                        </span>
                      </div>

                      {tx.notes && (
                        <p className="text-xs text-slate-400 italic mt-1">
                          {tx.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right Amount & Quick Actions */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-700">
                    <p
                      className={`text-sm sm:text-base font-black tracking-tight ${
                        isExpense
                          ? 'text-rose-600 dark:text-rose-400'
                          : isIncome
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      {isExpense ? '-' : isIncome ? '+' : ''}
                      {formatRupiah(tx.amount, profile.privacyMode)}
                    </p>

                    <div className="flex items-center gap-1 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleEdit(tx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                        title="Ubah Transaksi"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(tx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Hapus Transaksi"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Image Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="max-w-lg w-full bg-white dark:bg-slate-800 rounded-2xl overflow-hidden shadow-2xl p-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Foto Struk / Nota Pembelian
              </h3>
              <button
                onClick={() => setPreviewImage(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={previewImage}
              alt="Foto Struk"
              className="w-full max-h-[70vh] object-contain rounded-xl bg-slate-100 dark:bg-slate-900"
            />
          </div>
        </div>
      )}

    </div>
  );
};
