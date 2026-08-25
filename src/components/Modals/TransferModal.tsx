import React, { useState, useEffect } from 'react';
import { useFinancial } from '../../context/FinancialContext';
import { formatRupiah, formatShortRupiah } from '../../utils/formatters';
import {
  X,
  ArrowRightLeft,
  Building2,
  Wallet as WalletIcon,
  ArrowDown,
  AlertCircle,
} from 'lucide-react';

export const TransferModal: React.FC = () => {
  const {
    isTransferModalOpen,
    setIsTransferModalOpen,
    banks,
    wallets,
    profile,
    addTransaction,
  } = useFinancial();

  const [fromType, setFromType] = useState<'bank' | 'wallet'>('bank');
  const [fromId, setFromId] = useState('');
  const [toType, setToType] = useState<'bank' | 'wallet'>('wallet');
  const [toId, setToId] = useState('');
  const [amount, setAmount] = useState<number | string>('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [payer, setPayer] = useState(profile.partner1Name || 'Suami');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isTransferModalOpen) {
      setFromType('bank');
      setFromId(banks[0]?.id || '');
      setToType('wallet');
      setToId(wallets[0]?.id || '');
      setAmount('');
      setDate(new Date().toISOString().split('T')[0]);
      setPayer(profile.partner1Name || 'Suami');
      setNotes('Pindah dana operasional mingguan');
      setError('');
    }
  }, [isTransferModalOpen, banks, wallets, profile]);

  const sourceAccount = fromType === 'bank' ? banks.find((b) => b.id === fromId) : wallets.find((w) => w.id === fromId);
  const targetAccount = toType === 'bank' ? banks.find((b) => b.id === toId) : wallets.find((w) => w.id === toId);

  const numAmount = Number(amount) || 0;
  const isBalanceSufficient = sourceAccount ? sourceAccount.balance >= numAmount : true;

  const handleQuickAmount = (val: number) => {
    setAmount(val);
  };

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!numAmount || numAmount <= 0) {
      setError('Nominal transfer harus lebih dari 0');
      return;
    }

    if (fromType === toType && fromId === toId) {
      setError('Akun asal dan akun tujuan tidak boleh sama');
      return;
    }

    if (sourceAccount && sourceAccount.balance < numAmount) {
      setError(`Saldo sumber tidak mencukupi (Tersedia: ${formatRupiah(sourceAccount.balance)})`);
      return;
    }

    const desc = `Transfer ${sourceAccount?.name || ''} ke ${targetAccount?.name || ''}`;

    const res = addTransaction({
      type: 'transfer',
      amount: numAmount,
      description: desc,
      categoryId: '',
      sourceType: fromType,
      sourceId: fromId,
      destinationSourceType: toType,
      destinationSourceId: toId,
      date,
      payer,
      notes: notes.trim(),
    });

    if (!res.success) {
      setError(res.error || 'Gagal memproses pemindahan dana');
      return;
    }

    setIsTransferModalOpen(false);
  };

  if (!isTransferModalOpen) return null;

  return (
    <div id="transfer-modal-overlay" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-sm">
      <div id="transfer-modal-content" className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92dvh] sm:max-h-[90vh] overflow-hidden animate-fadeIn">
        
        {/* Fixed Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Pindah Dana / Transfer
              </h3>
              <p className="text-xs text-slate-400">Pindahkan saldo antar Bank atau Kantong</p>
            </div>
          </div>
          <button
            onClick={() => setIsTransferModalOpen(false)}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleTransfer} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
            
            {/* Source and Destination Cards */}
            <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              
              {/* From */}
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 mb-1">
                  <span>Sumber Asal (Saldo Dikurangi)</span>
                  {sourceAccount && (
                    <span>Saldo: {formatRupiah(sourceAccount.balance, profile.privacyMode)}</span>
                  )}
                </div>
                <select
                  value={`${fromType}:${fromId}`}
                  onChange={(e) => {
                    const [fT, fId] = e.target.value.split(':');
                    setFromType(fT as any);
                    setFromId(fId);
                  }}
                  className="w-full text-xs font-semibold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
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

              {/* Divider Arrow */}
              <div className="flex justify-center -my-1">
                <div className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-600 dark:text-blue-300 flex items-center justify-center shadow-sm">
                  <ArrowDown className="w-4 h-4" />
                </div>
              </div>

              {/* To */}
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 mb-1">
                  <span>Tujuan Masuk (Saldo Bertambah)</span>
                  {targetAccount && (
                    <span>Saldo: {formatRupiah(targetAccount.balance, profile.privacyMode)}</span>
                  )}
                </div>
                <select
                  value={`${toType}:${toId}`}
                  onChange={(e) => {
                    const [tT, tId] = e.target.value.split(':');
                    setToType(tT as any);
                    setToId(tId);
                  }}
                  className="w-full text-xs font-semibold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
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

            {/* Amount */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nominal Transfer (Rp)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-base font-bold text-slate-400">Rp</span>
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full text-lg font-black rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 pl-12 text-slate-900 dark:text-white"
                />
              </div>

              {/* Shortcut amounts */}
              <div className="flex items-center gap-1.5 mt-2 overflow-x-auto no-scrollbar">
                {[250000, 500000, 1000000, 2000000, 5000000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleQuickAmount(val)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950 dark:hover:text-blue-300 shrink-0 transition-colors"
                  >
                    {formatShortRupiah(val)}
                  </button>
                ))}
              </div>
            </div>

            {/* Notes & Payer */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Eksekutor / Pelaksana
                </label>
                <select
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
            </div>

            {error && (
              <p className="text-xs text-rose-500 font-semibold p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </p>
            )}

          </div>

          {/* Fixed Footer */}
          <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
            <button
              type="button"
              onClick={() => setIsTransferModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20 active:scale-95 transition-all"
            >
              Proses Pemindahan Saldo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
