import React, { useState } from 'react';
import { useFinancial } from '../../context/FinancialContext';
import { formatRupiah, formatShortRupiah } from '../../utils/formatters';
import { RecurringBill } from '../../types';
import { IconRenderer } from '../Common/IconRenderer';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Edit2,
  Trash2,
  Zap,
  DollarSign,
  X,
  AlertTriangle,
} from 'lucide-react';

export const RecurringBillsTab: React.FC = () => {
  const {
    bills,
    categories,
    wallets,
    profile,
    addBill,
    updateBill,
    deleteBill,
    payBill,
  } = useFinancial();

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<RecurringBill | null>(null);
  const [payModalBill, setPayModalBill] = useState<RecurringBill | null>(null);
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [customPayAmount, setCustomPayAmount] = useState<number>(0);
  const [payError, setPayError] = useState<string>('');

  const [formData, setFormData] = useState({
    name: '',
    amount: 0,
    dueDay: 15,
    categoryId: categories[0]?.id || '',
    defaultWalletId: wallets[0]?.id || '',
    reminderDaysBefore: 3,
    notes: '',
    payer: 'Bersama',
  });

  const totalBills = bills.reduce((sum, b) => sum + b.amount, 0);
  const paidBills = bills.filter((b) => b.isPaidThisCycle).reduce((sum, b) => sum + b.amount, 0);
  const unpaidBills = bills.filter((b) => !b.isPaidThisCycle).reduce((sum, b) => sum + b.amount, 0);

  const todayDate = new Date().getDate();

  // Helper to determine due date urgency
  const getDueStatus = (bill: RecurringBill) => {
    if (bill.isPaidThisCycle) {
      return { label: 'Lunas Siklus Ini', color: 'emerald', isOverdue: false, daysDiff: 0 };
    }
    const diff = bill.dueDay - todayDate;
    if (diff < 0) {
      return { label: `Lewat ${Math.abs(diff)} Hari!`, color: 'rose', isOverdue: true, daysDiff: diff };
    }
    if (diff === 0) {
      return { label: 'Jatuh Tempo Hari Ini', color: 'amber', isOverdue: false, daysDiff: 0 };
    }
    if (diff <= bill.reminderDaysBefore) {
      return { label: `H-${diff} Jatuh Tempo`, color: 'amber', isOverdue: false, daysDiff: diff };
    }
    return { label: `Tgl ${bill.dueDay}`, color: 'slate', isOverdue: false, daysDiff: diff };
  };

  const handleOpenAdd = () => {
    setEditingBill(null);
    setFormData({
      name: '',
      amount: 0,
      dueDay: 15,
      categoryId: categories.find((c) => c.type === 'expense')?.id || '',
      defaultWalletId: wallets[0]?.id || '',
      reminderDaysBefore: 3,
      notes: '',
      payer: 'Bersama',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (bill: RecurringBill) => {
    setEditingBill(bill);
    setFormData({
      name: bill.name,
      amount: bill.amount,
      dueDay: bill.dueDay,
      categoryId: bill.categoryId,
      defaultWalletId: bill.defaultWalletId || wallets[0]?.id || '',
      reminderDaysBefore: bill.reminderDaysBefore || 3,
      notes: bill.notes || '',
      payer: bill.payer || 'Bersama',
    });
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    if (editingBill) {
      updateBill(editingBill.id, {
        name: formData.name,
        amount: Number(formData.amount) || 0,
        dueDay: Number(formData.dueDay) || 1,
        categoryId: formData.categoryId,
        defaultWalletId: formData.defaultWalletId,
        reminderDaysBefore: Number(formData.reminderDaysBefore) || 3,
        notes: formData.notes,
        payer: formData.payer,
      });
    } else {
      addBill({
        name: formData.name,
        amount: Number(formData.amount) || 0,
        dueDay: Number(formData.dueDay) || 1,
        categoryId: formData.categoryId,
        defaultWalletId: formData.defaultWalletId,
        reminderDaysBefore: Number(formData.reminderDaysBefore) || 3,
        notes: formData.notes,
        payer: formData.payer,
      });
    }
    setIsModalOpen(false);
  };

  const handleOpenPay = (bill: RecurringBill) => {
    setPayModalBill(bill);
    setSelectedWalletId(bill.defaultWalletId || wallets[0]?.id || '');
    setCustomPayAmount(bill.amount);
    setPayError('');
  };

  const handleConfirmPay = () => {
    if (!payModalBill || !selectedWalletId) return;
    const res = payBill(payModalBill.id, selectedWalletId, customPayAmount);
    if (res.success) {
      setPayModalBill(null);
    } else {
      setPayError(res.error || 'Gagal memproses pembayaran tagihan');
    }
  };

  return (
    <div id="recurring-bills-tab-view" className="space-y-6">
      
      {/* 1. Header & Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm">
          <p className="text-xs uppercase font-semibold text-slate-500 dark:text-slate-400">
            Total Beban Tagihan Rutin
          </p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {formatRupiah(totalBills, profile.privacyMode)}
          </p>
          <p className="text-xs text-slate-400 mt-2">{bills.length} Pos tagihan bulanan</p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase font-semibold text-slate-500 dark:text-slate-400">
              Sudah Lunas Siklus Ini
            </p>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {formatRupiah(paidBills, profile.privacyMode)}
          </p>
          <p className="text-xs text-slate-400 mt-2">
            {bills.filter((b) => b.isPaidThisCycle).length} dari {bills.length} tagihan lunas
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase font-semibold text-slate-500 dark:text-slate-400">
              Sisa Belum Dibayar
            </p>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
            {formatRupiah(unpaidBills, profile.privacyMode)}
          </p>
          <p className="text-xs text-slate-400 mt-2">
            {bills.filter((b) => !b.isPaidThisCycle).length} tagihan menanti
          </p>
        </div>
      </div>

      {/* 2. Bill List Toolbar */}
      <div className="flex items-center justify-between gap-4 p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-500" />
            Daftar Pengingat Tagihan Bulanan Otomatis
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Daftar tagihan otomatis tereset saat siklus tanggal gajian baru dimulai. Klik 'Bayar' untuk auto-debet kantong belanja.
          </p>
        </div>

        <button
          id="btn-add-recurring-bill"
          onClick={handleOpenAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold active:scale-95 transition-all shadow-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Tagihan</span>
        </button>
      </div>

      {/* 3. Bills Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {bills.map((bill) => {
          const category = categories.find((c) => c.id === bill.categoryId);
          const defaultWallet = wallets.find((w) => w.id === bill.defaultWalletId);
          const status = getDueStatus(bill);

          return (
            <div
              key={bill.id}
              className={`p-5 rounded-2xl bg-white dark:bg-slate-800/90 border transition-all flex flex-col justify-between shadow-sm relative overflow-hidden group ${
                status.isOverdue
                  ? 'border-rose-300 dark:border-rose-800/80 ring-1 ring-rose-400/20'
                  : bill.isPaidThisCycle
                  ? 'border-slate-200 dark:border-slate-700/70 opacity-90'
                  : 'border-amber-200 dark:border-amber-800/60'
              }`}
            >
              <div>
                {/* Top status & Action buttons */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${category?.color || '#F59E0B'}20`,
                        color: category?.color || '#F59E0B',
                      }}
                    >
                      <IconRenderer name={category?.icon || 'Zap'} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {bill.name}
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        {category?.name || 'Utilitas'} • {bill.payer || 'Bersama'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleOpenEdit(bill)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                      title="Ubah Tagihan"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Hapus tagihan ${bill.name}?`)) {
                          deleteBill(bill.id);
                        }
                      }}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Hapus Tagihan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Amount & Due Date */}
                <div className="my-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Nominal Tagihan</p>
                  <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5 tracking-tight">
                    {formatRupiah(bill.amount, profile.privacyMode)}
                  </p>
                </div>

                {/* Due status badge */}
                <div className="flex items-center gap-2 mb-3">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      status.color === 'emerald'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : status.color === 'rose'
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : status.color === 'amber'
                        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {bill.isPaidThisCycle ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    ) : status.isOverdue ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    {status.label}
                  </span>

                  {defaultWallet && (
                    <span className="text-[11px] text-slate-400 truncate">
                      Kantong: {defaultWallet.name}
                    </span>
                  )}
                </div>

                {bill.notes && (
                  <p className="text-xs text-slate-400 italic mb-3">
                    {bill.notes}
                  </p>
                )}
              </div>

              {/* Pay Action Button */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-700/50 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  {bill.isPaidThisCycle && bill.lastPaidDate
                    ? `Lunas pada ${bill.lastPaidDate}`
                    : `Jatuh tempo tgl ${bill.dueDay}`}
                </span>

                {bill.isPaidThisCycle ? (
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Lunas
                  </span>
                ) : (
                  <button
                    id={`btn-pay-recurring-${bill.id}`}
                    onClick={() => handleOpenPay(bill)}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold active:scale-95 transition-all shadow-sm"
                  >
                    Bayar Sekarang
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Pay Confirmation Modal */}
      {payModalBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Konfirmasi Bayar Tagihan
              </h3>
              <button
                onClick={() => setPayModalBill(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <p className="text-xs font-bold text-slate-900 dark:text-white">{payModalBill.name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Jatuh tempo tanggal {payModalBill.dueDay}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nominal Pembayaran (Rp)
              </label>
              <input
                type="number"
                value={customPayAmount}
                onChange={(e) => setCustomPayAmount(Number(e.target.value))}
                className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Potong dari Kantong Belanja
              </label>
              <select
                value={selectedWalletId}
                onChange={(e) => setSelectedWalletId(e.target.value)}
                className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} (Saldo: {formatShortRupiah(w.balance)})
                  </option>
                ))}
              </select>
            </div>

            {payError && (
              <p className="text-xs text-rose-500 font-medium">{payError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setPayModalBill(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmPay}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
              >
                Konfirmasi & Catat Pengeluaran
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Bill Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingBill ? 'Ubah Tagihan Bulanan' : 'Tambah Tagihan Bulanan Baru'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Tagihan
                </label>
                <input
                  type="text"
                  required
                  placeholder="Misal: Listrik PLN, WiFi Indihome, BPJS Kesehatan"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nominal / Estimasi (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                    className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jatuh Tempo (Tgl 1-31)
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="31"
                    value={formData.dueDay}
                    onChange={(e) => setFormData({ ...formData, dueDay: Number(e.target.value) })}
                    className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kategori Pengeluaran
                  </label>
                  <select
                    value={formData.categoryId}
                    onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                    className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                  >
                    {categories
                      .filter((c) => c.type === 'expense')
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kantong Pembayar Default
                  </label>
                  <select
                    value={formData.defaultWalletId}
                    onChange={(e) => setFormData({ ...formData, defaultWalletId: e.target.value })}
                    className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Penanggung Jawab
                  </label>
                  <select
                    value={formData.payer}
                    onChange={(e) => setFormData({ ...formData, payer: e.target.value })}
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
                    Ingatkan Berapa Hari Sebelumnya
                  </label>
                  <select
                    value={formData.reminderDaysBefore}
                    onChange={(e) => setFormData({ ...formData, reminderDaysBefore: Number(e.target.value) })}
                    className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                  >
                    <option value={1}>1 Hari Sebelumnya</option>
                    <option value={2}>2 Hari Sebelumnya</option>
                    <option value={3}>3 Hari Sebelumnya</option>
                    <option value={5}>5 Hari Sebelumnya</option>
                    <option value={7}>1 Minggu Sebelumnya</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan / No. Pelanggan / ID Tagihan (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Misal: ID Pelanggan PLN: 512399120"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                >
                  Simpan Tagihan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
