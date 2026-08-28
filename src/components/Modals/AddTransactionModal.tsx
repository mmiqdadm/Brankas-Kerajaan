import React, { useState, useEffect } from 'react';
import { useFinancial } from '../../context/FinancialContext';
import { formatRupiah, formatShortRupiah } from '../../utils/formatters';
import { IconRenderer } from '../Common/IconRenderer';
import { CurrencyInput } from '../Common/CurrencyInput';
import { compressImageFile } from '../../utils/imageCompressor';
import {
  X,
  Plus,
  Building2,
  Wallet as WalletIcon,
  Calendar,
  DollarSign,
  Camera,
  Upload,
  AlertCircle,
  Tag,
  Check,
  Loader2,
  Trash2,
} from 'lucide-react';

export const AddTransactionModal: React.FC = () => {
  const {
    isAddTxModalOpen,
    setIsAddTxModalOpen,
    editingTransaction,
    setEditingTransaction,
    txPreset,
    setTxPreset,
    categories,
    wallets,
    banks,
    profile,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    requestConfirm,
    ensureFreshServerData,
  } = useFinancial();

  const [type, setType] = useState<'expense' | 'income' | 'transfer'>('expense');
  const [amount, setAmount] = useState<number | string>('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sourceType, setSourceType] = useState<'bank' | 'wallet'>('wallet');
  const [sourceId, setSourceId] = useState('');
  const [destinationSourceType, setDestinationSourceType] = useState<'bank' | 'wallet'>('wallet');
  const [destinationSourceId, setDestinationSourceId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [payer, setPayer] = useState(profile.partner1Name || 'Suami');
  const [notes, setNotes] = useState('');
  const [receiptImage, setReceiptImage] = useState<string | undefined>(undefined);
  const [errorMessage, setErrorMessage] = useState('');
  const [isCompressingImg, setIsCompressingImg] = useState(false);

  // Pre-fill or reset state when modal opens or editingTransaction changes
  useEffect(() => {
    if (!isAddTxModalOpen) return;
    ensureFreshServerData();

    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(editingTransaction.amount);
      setDescription(editingTransaction.description);
      setCategoryId(editingTransaction.categoryId);
      setSourceType(editingTransaction.sourceType);
      setSourceId(editingTransaction.sourceId);
      setDestinationSourceType(editingTransaction.destinationSourceType || 'wallet');
      setDestinationSourceId(editingTransaction.destinationSourceId || '');
      setDate(editingTransaction.date);
      setPayer(editingTransaction.payer || profile.partner1Name || 'Suami');
      setNotes(editingTransaction.notes || '');
      setReceiptImage(editingTransaction.receiptImage);
    } else {
      const initialType = txPreset?.type || 'expense';
      const initialSourceType = txPreset?.sourceType || 'wallet';
      const initialSourceId = txPreset?.sourceId || (initialSourceType === 'bank' ? banks[0]?.id || '' : wallets[0]?.id || '');

      setType(initialType);
      setAmount('');
      setDescription('');
      const defaultCat = categories.find((c) => c.type === (initialType === 'transfer' ? 'expense' : initialType));
      setCategoryId(defaultCat ? defaultCat.id : categories[0]?.id || '');
      setSourceType(initialSourceType);
      setSourceId(initialSourceId);
      setDestinationSourceType('wallet');
      setDestinationSourceId(wallets[1]?.id || wallets[0]?.id || '');
      setDate(new Date().toISOString().split('T')[0]);
      setPayer(profile.partner1Name || 'Suami');
      setNotes('');
      setReceiptImage(undefined);
    }
    setErrorMessage('');
  }, [isAddTxModalOpen, editingTransaction, txPreset, categories, wallets, banks, profile]);

  // Filter categories by type
  const availableCategories = categories.filter((c) => {
    if (type === 'transfer') return true;
    return c.type === type;
  });

  const handleTypeChange = (newType: 'expense' | 'income' | 'transfer') => {
    setType(newType);
    setErrorMessage('');
    const matchedCat = categories.find((c) => c.type === (newType === 'transfer' ? 'expense' : newType));
    if (matchedCat) setCategoryId(matchedCat.id);

    // Rule: Expense MUST be from Wallet!
    if (newType === 'expense') {
      setSourceType('wallet');
      if (!wallets.some((w) => w.id === sourceId)) {
        setSourceId(wallets[0]?.id || '');
      }
    } else if (newType === 'income') {
      // Income can be into Bank
      setSourceType('bank');
      setSourceId(banks[0]?.id || wallets[0]?.id || '');
    }
  };

  const addAmountBump = (val: number) => {
    const curr = Number(amount) || 0;
    setAmount(curr + val);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsCompressingImg(true);
      const { dataUrl } = await compressImageFile(file, {
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 0.75,
      });
      setReceiptImage(dataUrl);
    } catch (err) {
      console.error('Image compression failed:', err);
      // Fallback
      const reader = new FileReader();
      reader.onload = () => {
        setReceiptImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    } finally {
      setIsCompressingImg(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setErrorMessage('Masukkan jumlah nominal transaksi yang valid (> 0)');
      return;
    }
    if (!description.trim()) {
      setErrorMessage('Masukkan deskripsi transaksi');
      return;
    }
    if (!sourceId) {
      setErrorMessage('Pilih akun / kantong sumber');
      return;
    }

    // Rule enforcement: Bank cannot be expense source!
    if (type === 'expense' && sourceType === 'bank') {
      setErrorMessage('Rekening bank tidak dapat digunakan untuk pengeluaran belanja langsung. Gunakan kantong belanja atau transfer terlebih dahulu.');
      return;
    }

    if (type === 'transfer' && (!destinationSourceId || sourceId === destinationSourceId)) {
      setErrorMessage('Tujuan transfer harus berbeda dengan akun asal');
      return;
    }

    if (editingTransaction) {
      const res = updateTransaction(editingTransaction.id, {
        type,
        amount: numAmount,
        description: description.trim(),
        categoryId,
        sourceType,
        sourceId,
        destinationSourceType: type === 'transfer' ? destinationSourceType : undefined,
        destinationSourceId: type === 'transfer' ? destinationSourceId : undefined,
        date,
        payer,
        notes: notes.trim(),
        receiptImage,
      });

      if (!res.success) {
        setErrorMessage(res.error || 'Gagal mengubah transaksi');
        return;
      }
    } else {
      const res = addTransaction({
        type,
        amount: numAmount,
        description: description.trim(),
        categoryId,
        sourceType,
        sourceId,
        destinationSourceType: type === 'transfer' ? destinationSourceType : undefined,
        destinationSourceId: type === 'transfer' ? destinationSourceId : undefined,
        date,
        payer,
        notes: notes.trim(),
        receiptImage,
      });

      if (!res.success) {
        setErrorMessage(res.error || 'Gagal mencatat transaksi');
        return;
      }
    }

    setIsAddTxModalOpen(false);
    setEditingTransaction(null);
    setTxPreset(null);
  };

  if (!isAddTxModalOpen) return null;

  return (
    <div id="add-tx-modal-overlay" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-sm">
      <div
        className="fixed inset-0"
        onClick={() => {
          setIsAddTxModalOpen(false);
          setEditingTransaction(null);
          setTxPreset(null);
        }}
      />
      <div id="add-tx-modal-content" className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92dvh] sm:max-h-[90vh] overflow-hidden animate-fadeIn relative z-10">
        
        {/* Fixed Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {editingTransaction ? 'Ubah Catatan Transaksi' : 'Catat Transaksi Baru'}
            </h3>
            <p className="text-xs text-slate-400">
              {type === 'expense' ? 'Pengeluaran dari Kantong Anggaran' : type === 'income' ? 'Pemasukan ke Kas / Bank' : 'Pemindahan Saldo'}
            </p>
          </div>
          <button
            id="btn-close-add-tx"
            onClick={() => {
              setIsAddTxModalOpen(false);
              setEditingTransaction(null);
              setTxPreset(null);
            }}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
            
            {/* Type Selector Tabs */}
            <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => handleTypeChange('expense')}
                className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                  type === 'expense'
                    ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Pengeluaran (-)
              </button>

              <button
                type="button"
                onClick={() => handleTypeChange('income')}
                className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                  type === 'income'
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Pemasukan (+)
              </button>

              <button
                type="button"
                onClick={() => handleTypeChange('transfer')}
                className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                  type === 'transfer'
                    ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Pindah Dana (⇄)
              </button>
            </div>
          
          {/* Amount input with live formatting & terbilang */}
          <CurrencyInput
            id="input-tx-amount"
            label="Nominal Transaksi (Rp)"
            required
            size="lg"
            autoFocus
            value={amount}
            onChange={(val) => setAmount(val)}
            shortcutAmounts={[20000, 50000, 100000, 250000, 500000, 1000000]}
          />

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Deskripsi / Toko / Merchant
            </label>
            <input
              id="input-tx-desc"
              type="text"
              required
              placeholder={type === 'expense' ? 'Misal: Belanja Sayur Pasar, Kopi Kenangan, Bensin Pertamax' : 'Misal: Gaji Bulanan Suami, Bonus Freelance, Hadiah'}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
            />
          </div>

          {/* Category & Date Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Kategori
              </label>
              <select
                id="select-tx-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
              >
                {availableCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Transaksi
              </label>
              <input
                id="input-tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Source Account (Bank or Wallet) */}
          {type !== 'transfer' ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {type === 'expense' ? 'Potong dari Kantong Belanja' : 'Masuk ke Rekening / Kantong'}
                </label>
                {type === 'expense' && (
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                    🔒 Khusus Kantong Belanja
                  </span>
                )}
              </div>

              {type === 'expense' ? (
                // Only wallets for expense
                <select
                  id="select-tx-source-wallet"
                  value={sourceId}
                  onChange={(e) => {
                    setSourceType('wallet');
                    setSourceId(e.target.value);
                  }}
                  className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} (Saldo: {formatShortRupiah(w.balance)})
                    </option>
                  ))}
                </select>
              ) : (
                // Income can go to Bank or Wallet
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <select
                      value={sourceType}
                      onChange={(e) => {
                        const nextType = e.target.value as 'bank' | 'wallet';
                        setSourceType(nextType);
                        if (nextType === 'bank') setSourceId(banks[0]?.id || '');
                        else setSourceId(wallets[0]?.id || '');
                      }}
                      className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                    >
                      <option value="bank">Rekening Bank</option>
                      <option value="wallet">Kantong / E-Wallet</option>
                    </select>
                  </div>
                  <div>
                    <select
                      value={sourceId}
                      onChange={(e) => setSourceId(e.target.value)}
                      className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                    >
                      {sourceType === 'bank'
                        ? banks.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} ({formatShortRupiah(b.balance)})
                            </option>
                          ))
                        : wallets.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({formatShortRupiah(w.balance)})
                            </option>
                          ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          ) : (
            // Transfer options
            <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40">
              <div>
                <label className="block text-[11px] font-semibold text-blue-900 dark:text-blue-200 mb-1">
                  Dari Akun Sumber
                </label>
                <select
                  value={`${sourceType}:${sourceId}`}
                  onChange={(e) => {
                    const [sT, sId] = e.target.value.split(':');
                    setSourceType(sT as any);
                    setSourceId(sId);
                  }}
                  className="w-full text-xs rounded-xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 p-2 text-slate-900 dark:text-white"
                >
                  <optgroup label="Rekening Bank">
                    {banks.map((b) => (
                      <option key={`bank:${b.id}`} value={`bank:${b.id}`}>
                        {b.name} ({formatShortRupiah(b.balance)})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Kantong Belanja">
                    {wallets.map((w) => (
                      <option key={`wallet:${w.id}`} value={`wallet:${w.id}`}>
                        {w.name} ({formatShortRupiah(w.balance)})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-blue-900 dark:text-blue-200 mb-1">
                  Ke Akun Tujuan
                </label>
                <select
                  value={`${destinationSourceType}:${destinationSourceId}`}
                  onChange={(e) => {
                    const [dT, dId] = e.target.value.split(':');
                    setDestinationSourceType(dT as any);
                    setDestinationSourceId(dId);
                  }}
                  className="w-full text-xs rounded-xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 p-2 text-slate-900 dark:text-white"
                >
                  <optgroup label="Kantong Belanja">
                    {wallets.map((w) => (
                      <option key={`wallet:${w.id}`} value={`wallet:${w.id}`}>
                        {w.name} ({formatShortRupiah(w.balance)})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Rekening Bank">
                    {banks.map((b) => (
                      <option key={`bank:${b.id}`} value={`bank:${b.id}`}>
                        {b.name} ({formatShortRupiah(b.balance)})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>
          )}

          {/* Payer & Notes Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Pencatat / Pembayar
              </label>
              <select
                id="select-tx-payer"
                value={payer}
                onChange={(e) => setPayer(e.target.value)}
                className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
              >
                <option value={profile.partner1Name || 'Suami'}>{profile.partner1Name || 'Suami'}</option>
                <option value={profile.partner2Name || 'Istri'}>{profile.partner2Name || 'Istri'}</option>
                <option value={profile.childName || 'Anak'}>{profile.childName || 'Anak'}</option>
                <option value="Bersama">Bersama</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Catatan Tambahan (Opsional)
              </label>
              <input
                id="input-tx-notes"
                type="text"
                placeholder="Misal: Diskon promo, titipan mertua"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Photo Receipt Attachment */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Lampiran Foto Struk / Nota (Opsional)
              </label>
              {receiptImage && (
                <button
                  type="button"
                  onClick={() => setReceiptImage(undefined)}
                  className="text-[11px] text-rose-500 hover:underline"
                >
                  Hapus Foto
                </button>
              )}
            </div>

            {receiptImage ? (
              <div className="flex items-center gap-3 p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <img
                  src={receiptImage}
                  alt="Preview Nota"
                  className="w-12 h-12 object-cover rounded-lg"
                />
                <span className="text-xs text-slate-600 dark:text-slate-400">
                  Foto struk tersimpan
                </span>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 hover:border-emerald-500 text-xs font-medium text-slate-600 dark:text-slate-400 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
                <Upload className="w-4 h-4 text-slate-400" />
                <span>Klik untuk unggah foto nota belanja</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {errorMessage && (
            <p className="text-xs text-rose-500 font-semibold p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errorMessage}
            </p>
          )}

          </div>

          {/* Fixed Footer Buttons */}
          <div className="flex items-center justify-between px-5 py-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
            <div className="flex items-center gap-2">
              {editingTransaction && (
                <button
                  type="button"
                  onClick={() => {
                    requestConfirm({
                      title: 'Hapus Transaksi?',
                      message: `Apakah Anda yakin ingin menghapus catatan "${editingTransaction.description}" (${formatRupiah(editingTransaction.amount)})? Saldo akun serta data di Ringkasan & Analitik akan otomatis disesuaikan.`,
                      confirmLabel: 'Hapus Transaksi',
                      isDestructive: true,
                      onConfirm: () => {
                        deleteTransaction(editingTransaction.id);
                        setIsAddTxModalOpen(false);
                        setEditingTransaction(null);
                        setTxPreset(null);
                      },
                    });
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5 transition-colors border border-rose-200 dark:border-rose-900/60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Transaksi</span>
                </button>
              )}
              {isCompressingImg && (
                <span className="text-[11px] text-amber-500 flex items-center gap-1 font-medium">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Mengompres foto...
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsAddTxModalOpen(false);
                  setEditingTransaction(null);
                  setTxPreset(null);
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                id="btn-save-transaction"
                type="submit"
                disabled={isCompressingImg}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white shadow-sm shadow-emerald-600/20 active:scale-95 transition-all"
              >
                {editingTransaction ? 'Simpan Perubahan' : 'Catat Transaksi'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
