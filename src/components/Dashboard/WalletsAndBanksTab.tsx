import React, { useState } from 'react';
import { useFinancial } from '../../context/FinancialContext';
import { formatRupiah, formatShortRupiah } from '../../utils/formatters';
import { IconRenderer } from '../Common/IconRenderer';
import { CurrencyInput } from '../Common/CurrencyInput';
import { AccountHistoryModal } from '../Modals/AccountHistoryModal';
import { Wallet, BankAccount } from '../../types';
import {
  Building2,
  Wallet as WalletIcon,
  Plus,
  ArrowRightLeft,
  ShieldAlert,
  Edit2,
  Trash2,
  Check,
  X,
  CreditCard,
  RotateCcw,
} from 'lucide-react';

export const WalletsAndBanksTab: React.FC = () => {
  const {
    banks,
    wallets,
    totalBankBalance,
    totalWalletBalance,
    totalNetWorth,
    profile,
    addBankAccount,
    updateBankAccount,
    deleteBankAccount,
    resetBankAccountBalance,
    addWallet,
    updateWallet,
    deleteWallet,
    resetWalletBalance,
    setIsTransferModalOpen,
    requestConfirm,
    ensureFreshServerData,
  } = useFinancial();

  // Modal for account transaction history
  const [historyModalState, setHistoryModalState] = useState<{
    isOpen: boolean;
    accountId: string | null;
    accountType: 'wallet' | 'bank' | null;
  }>({
    isOpen: false,
    accountId: null,
    accountType: null,
  });

  // Modals for add/edit bank & pocket
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<BankAccount | null>(null);
  const [bankFormData, setBankFormData] = useState({
    name: '',
    bankName: 'BCA',
    accountNumber: '',
    initialBalance: 0,
    notes: '',
    color: '#00529B',
    icon: 'Building2',
  });

  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [walletFormData, setWalletFormData] = useState({
    name: '',
    type: 'pocket' as 'cash' | 'ewallet' | 'pocket',
    initialBalance: 0,
    targetBudget: 0,
    description: '',
    color: '#10B981',
    icon: 'ShoppingBag',
  });

  // Open Add Bank
  const handleOpenAddBank = () => {
    setEditingBank(null);
    setBankFormData({
      name: '',
      bankName: 'BCA',
      accountNumber: '',
      initialBalance: 0,
      notes: '',
      color: '#00529B',
      icon: 'Building2',
    });
    setIsBankModalOpen(true);
  };

  // Open Edit Bank
  const handleOpenEditBank = (bank: BankAccount) => {
    setEditingBank(bank);
    setBankFormData({
      name: bank.name,
      bankName: bank.bankName,
      accountNumber: bank.accountNumber || '',
      initialBalance: bank.balance,
      notes: bank.notes || '',
      color: bank.color,
      icon: bank.icon,
    });
    setIsBankModalOpen(true);
  };

  // Submit Bank
  const handleSaveBank = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankFormData.name.trim()) return;

    if (editingBank) {
      updateBankAccount(editingBank.id, {
        name: bankFormData.name,
        bankName: bankFormData.bankName,
        accountNumber: bankFormData.accountNumber,
        balance: bankFormData.initialBalance,
        notes: bankFormData.notes,
        color: bankFormData.color,
        icon: bankFormData.icon,
      });
    } else {
      addBankAccount(
        {
          name: bankFormData.name,
          bankName: bankFormData.bankName,
          accountNumber: bankFormData.accountNumber,
          notes: bankFormData.notes,
          color: bankFormData.color,
          icon: bankFormData.icon,
        },
        Number(bankFormData.initialBalance) || 0
      );
    }
    setIsBankModalOpen(false);
  };

  // Open Add Pocket
  const handleOpenAddWallet = () => {
    setEditingWallet(null);
    setWalletFormData({
      name: '',
      type: 'pocket',
      initialBalance: 0,
      targetBudget: 0,
      description: '',
      color: '#10B981',
      icon: 'ShoppingBag',
    });
    setIsWalletModalOpen(true);
  };

  // Open Edit Pocket
  const handleOpenEditWallet = (wallet: Wallet) => {
    setEditingWallet(wallet);
    setWalletFormData({
      name: wallet.name,
      type: wallet.type,
      initialBalance: wallet.balance,
      targetBudget: wallet.targetBudget || 0,
      description: wallet.description || '',
      color: wallet.color,
      icon: wallet.icon,
    });
    setIsWalletModalOpen(true);
  };

  // Submit Pocket
  const handleSaveWallet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletFormData.name.trim()) return;

    if (editingWallet) {
      updateWallet(editingWallet.id, {
        name: walletFormData.name,
        type: walletFormData.type,
        balance: walletFormData.initialBalance,
        targetBudget: Number(walletFormData.targetBudget) || 0,
        description: walletFormData.description,
        color: walletFormData.color,
        icon: walletFormData.icon,
      });
    } else {
      addWallet(
        {
          name: walletFormData.name,
          type: walletFormData.type,
          targetBudget: Number(walletFormData.targetBudget) || 0,
          description: walletFormData.description,
          color: walletFormData.color,
          icon: walletFormData.icon,
        },
        Number(walletFormData.initialBalance) || 0
      );
    }
    setIsWalletModalOpen(false);
  };

  const bankColors = ['#00529B', '#003366', '#0070BA', '#E5222A', '#008444', '#7C3AED', '#2563EB'];
  const walletColors = ['#10B981', '#F59E0B', '#6366F1', '#EC4899', '#06B6D4', '#84CC16', '#EF4444', '#8B5CF6'];

  return (
    <div id="wallets-banks-tab-view" className="space-y-8">
      
      {/* 1. Net Worth Header Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm">
          <p className="text-xs uppercase font-semibold text-slate-500 dark:text-slate-400">
            Total Kekayaan Rumah Tangga
          </p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {formatRupiah(totalNetWorth, profile.privacyMode)}
          </p>
          <p className="text-xs text-slate-400 mt-2">Gabungan seluruh saldo bank & kantong aktif</p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase font-semibold text-slate-500 dark:text-slate-400">
              Total di Rekening Bank
            </p>
            <Building2 className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">
            {formatRupiah(totalBankBalance, profile.privacyMode)}
          </p>
          <p className="text-xs text-slate-400 mt-2">{banks.length} Rekening terdaftar</p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase font-semibold text-slate-500 dark:text-slate-400">
              Total di Kantong & E-Wallet
            </p>
            <WalletIcon className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {formatRupiah(totalWalletBalance, profile.privacyMode)}
          </p>
          <p className="text-xs text-slate-400 mt-2">{wallets.length} Kantong siap belanja</p>
        </div>
      </div>

      {/* 2. Rekening Bank Section (Khusus Pemasukan & Transfer) */}
      <div id="bank-accounts-section" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Akun Rekening Bank Utama
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>
                <strong>Aturan Khusus:</strong> Rekening bank hanya menerima pemasukan & transfer ke kantong (tidak dapat digunakan langsung untuk belanja pengeluaran).
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="btn-transfer-from-bank"
              onClick={() => setIsTransferModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold hover:bg-blue-100 active:scale-95 transition-all shadow-sm"
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>Transfer ke Kantong</span>
            </button>

            <button
              id="btn-add-bank"
              onClick={handleOpenAddBank}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 active:scale-95 transition-all shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Bank</span>
            </button>
          </div>
        </div>

        {/* Bank Account Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {banks.map((bank) => (
            <div
              key={bank.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                ensureFreshServerData();
                setHistoryModalState({ isOpen: true, accountId: bank.id, accountType: 'bank' });
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  ensureFreshServerData();
                  setHistoryModalState({ isOpen: true, accountId: bank.id, accountType: 'bank' });
                }
              }}
              className="p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm relative overflow-hidden flex flex-col justify-between group cursor-pointer hover:border-blue-500/70 dark:hover:border-blue-500/70 hover:shadow-md transition-all active:scale-[0.99]"
              title="Klik untuk melihat histori transaksi rekening ini"
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
                    style={{ backgroundColor: bank.color }}
                  >
                    <IconRenderer name={bank.icon || 'Building2'} className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      {bank.name}
                      {bank.isPrimary && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                          Payroll
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {bank.bankName} • Rek: {bank.accountNumber || '-'}
                    </p>
                  </div>
                </div>

                {/* Edit / Delete / Reset actions */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      requestConfirm({
                        title: 'Reset Saldo Rekening?',
                        message: `Apakah Anda yakin ingin me-reset saldo rekening "${bank.name}" (${formatRupiah(bank.balance)}) menjadi Rp 0?`,
                        confirmLabel: 'Reset ke Rp 0',
                        isDestructive: true,
                        onConfirm: () => resetBankAccountBalance(bank.id),
                      });
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                    title="Reset Saldo ke Rp 0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenEditBank(bank);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                    title="Ubah Rekening"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {banks.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        requestConfirm({
                          title: 'Hapus Rekening Bank?',
                          message: `Apakah Anda yakin ingin menghapus rekening "${bank.name}" (${formatRupiah(bank.balance)})?`,
                          confirmLabel: 'Hapus Rekening',
                          isDestructive: true,
                          onConfirm: () => deleteBankAccount(bank.id),
                        });
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Hapus Rekening"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Saldo Tersedia di Bank
                </p>
                <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5 tracking-tight">
                  {formatRupiah(bank.balance, profile.privacyMode)}
                </p>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/50 flex items-center justify-between text-[11px] text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                <span className="truncate">{bank.notes || 'Rekening aktif'}</span>
                <span className="font-semibold shrink-0 ml-2">Histori Transaksi &gt;</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Kantong / Dompet Belanja Section */}
      <div id="pockets-wallets-section" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <WalletIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Kantong & Dompet Belanja
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pos anggaran aktif yang digunakan untuk operasional harian, belanja dapur, jajan, dan e-wallet.
            </p>
          </div>

          <button
            id="btn-add-wallet"
            onClick={handleOpenAddWallet}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold active:scale-95 transition-all shadow-sm self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Kantong Baru</span>
          </button>
        </div>

        {/* Wallets Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {wallets.map((w) => {
            const target = w.targetBudget || 0;
            const percentFilled = target > 0 ? Math.min(100, Math.round((w.balance / target) * 100)) : 0;

            return (
              <div
                key={w.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  ensureFreshServerData();
                  setHistoryModalState({ isOpen: true, accountId: w.id, accountType: 'wallet' });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    ensureFreshServerData();
                    setHistoryModalState({ isOpen: true, accountId: w.id, accountType: 'wallet' });
                  }
                }}
                className="p-5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 shadow-sm relative overflow-hidden flex flex-col justify-between group cursor-pointer hover:border-emerald-500/70 dark:hover:border-emerald-500/70 hover:shadow-md transition-all active:scale-[0.99]"
                title="Klik untuk melihat histori transaksi kantong ini"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
                        style={{ backgroundColor: w.color }}
                      >
                        <IconRenderer name={w.icon || 'ShoppingBag'} className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {w.name}
                        </h4>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {w.type === 'cash' ? 'Tunai Fisik' : w.type === 'ewallet' ? 'E-Wallet' : 'Kantong Pos'}
                        </span>
                      </div>
                    </div>

                    {/* Edit / Delete / Reset actions */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          requestConfirm({
                            title: 'Reset Saldo Kantong?',
                            message: `Apakah Anda yakin ingin me-reset saldo kantong "${w.name}" (${formatRupiah(w.balance)}) menjadi Rp 0?`,
                            confirmLabel: 'Reset ke Rp 0',
                            isDestructive: true,
                            onConfirm: () => resetWalletBalance(w.id),
                          });
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                        title="Reset Saldo ke Rp 0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEditWallet(w);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                        title="Ubah Kantong"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {wallets.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            requestConfirm({
                              title: 'Hapus Kantong Belanja?',
                              message: `Apakah Anda yakin ingin menghapus kantong "${w.name}" (${formatRupiah(w.balance)})?`,
                              confirmLabel: 'Hapus Kantong',
                              isDestructive: true,
                              onConfirm: () => deleteWallet(w.id),
                            });
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Hapus Kantong"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="my-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Saldo Kantong</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5 tracking-tight">
                      {formatRupiah(w.balance, profile.privacyMode)}
                    </p>
                  </div>

                  {target > 0 && (
                    <div className="space-y-1.5 mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/50">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400">Target Alokasi:</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {formatShortRupiah(target)}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${percentFilled}%`,
                            backgroundColor: w.color,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-700/50 flex items-center justify-between text-[11px] text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                  <span className="truncate">{w.description || 'Kantong pos anggaran'}</span>
                  <span className="font-semibold shrink-0 ml-2">Histori Transaksi &gt;</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bank Modal */}
      {isBankModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingBank ? 'Ubah Akun Bank' : 'Tambah Akun Bank Baru'}
              </h3>
              <button
                onClick={() => setIsBankModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBank} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Akun / Rekening
                </label>
                <input
                  type="text"
                  required
                  placeholder="Misal: BCA Gaji Utama, Mandiri Tabungan"
                  value={bankFormData.name}
                  onChange={(e) => setBankFormData({ ...bankFormData, name: e.target.value })}
                  className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Bank
                  </label>
                  <select
                    value={bankFormData.bankName}
                    onChange={(e) => setBankFormData({ ...bankFormData, bankName: e.target.value })}
                    className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                  >
                    <option value="BCA">BCA</option>
                    <option value="Mandiri">Bank Mandiri</option>
                    <option value="BRI">BRI</option>
                    <option value="BNI">BNI</option>
                    <option value="BSI">BSI (Syariah)</option>
                    <option value="CIMB">CIMB Niaga</option>
                    <option value="Jago">Bank Jago</option>
                    <option value="Jenius">Jenius / BTPN</option>
                    <option value="Lainnya">Bank Lainnya</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nomor Rekening (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Misal: 82910281"
                    value={bankFormData.accountNumber}
                    onChange={(e) => setBankFormData({ ...bankFormData, accountNumber: e.target.value })}
                    className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {editingBank ? 'Nominal Saldo Saat Ini (Rp)' : 'Saldo Awal Rekening (Rp, Opsional - Default Rp 0)'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setBankFormData((prev) => ({ ...prev, initialBalance: 0 }))}
                    className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset ke Rp 0</span>
                  </button>
                </div>
                <CurrencyInput
                  label=""
                  required={false}
                  placeholder="0"
                  value={bankFormData.initialBalance}
                  onChange={(val) => setBankFormData({ ...bankFormData, initialBalance: val })}
                  shortcutAmounts={[0, 1000000, 5000000, 10000000, 25000000]}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Warna Tema Bank
                </label>
                <div className="flex items-center gap-2">
                  {bankColors.map((col) => (
                    <button
                      type="button"
                      key={col}
                      onClick={() => setBankFormData({ ...bankFormData, color: col })}
                      className={`w-7 h-7 rounded-full transition-transform ${
                        bankFormData.color === col ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : ''
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan / Keterangan (Opsional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Misal: Rekening utama untuk terima gaji & simpanan darurat"
                  value={bankFormData.notes}
                  onChange={(e) => setBankFormData({ ...bankFormData, notes: e.target.value })}
                  className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsBankModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm"
                >
                  {editingBank ? 'Simpan Perubahan' : 'Tambah Rekening'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Wallet / Pocket Modal */}
      {isWalletModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-6 animate-scale-up">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingWallet ? 'Ubah Kantong' : 'Tambah Kantong Belanja Baru'}
              </h3>
              <button
                onClick={() => setIsWalletModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveWallet} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Kantong
                </label>
                <input
                  type="text"
                  required
                  placeholder="Misal: Kantong Belanja Dapur, GoPay Jajan, Tabungan Liburan"
                  value={walletFormData.name}
                  onChange={(e) => setWalletFormData({ ...walletFormData, name: e.target.value })}
                  className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tipe Dompet
                </label>
                <select
                  value={walletFormData.type}
                  onChange={(e) => setWalletFormData({ ...walletFormData, type: e.target.value as any })}
                  className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                >
                  <option value="pocket">Kantong Pos Anggaran</option>
                  <option value="ewallet">E-Wallet (GoPay, OVO, ShopeePay)</option>
                  <option value="cash">Uang Kas Tunai</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CurrencyInput
                  label="Target Alokasi/Bulan"
                  value={walletFormData.targetBudget}
                  onChange={(val) => setWalletFormData({ ...walletFormData, targetBudget: val })}
                  shortcutAmounts={[500000, 1000000, 2000000]}
                />

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {editingWallet ? 'Nominal Saldo Saat Ini' : 'Saldo Awal (Opsional - Default Rp 0)'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setWalletFormData((prev) => ({ ...prev, initialBalance: 0 }))}
                      className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset ke Rp 0</span>
                    </button>
                  </div>
                  <CurrencyInput
                    label=""
                    required={false}
                    placeholder="0"
                    value={walletFormData.initialBalance}
                    onChange={(val) => setWalletFormData({ ...walletFormData, initialBalance: val })}
                    shortcutAmounts={[0, 100000, 250000, 500000, 1000000]}
                  />
                  {!editingWallet && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      💡 Saldo awal default Rp 0. Isi saldo kantong kapan saja lewat menu <strong>Pindah Dana / Tarik Uang dari Bank</strong>.
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Warna Kantong
                </label>
                <div className="flex items-center gap-2">
                  {walletColors.map((col) => (
                    <button
                      type="button"
                      key={col}
                      onClick={() => setWalletFormData({ ...walletFormData, color: col })}
                      className={`w-7 h-7 rounded-full transition-transform ${
                        walletFormData.color === col ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : ''
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Keterangan / Tujuan Penggunaan (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Misal: Belanja sayur pasar & supermarket mingguan"
                  value={walletFormData.description}
                  onChange={(e) => setWalletFormData({ ...walletFormData, description: e.target.value })}
                  className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsWalletModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                >
                  Simpan Kantong
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Account Transaction History Modal */}
      <AccountHistoryModal
        isOpen={historyModalState.isOpen}
        onClose={() => setHistoryModalState({ isOpen: false, accountId: null, accountType: null })}
        accountId={historyModalState.accountId}
        accountType={historyModalState.accountType}
        onOpenEditAccount={() => {
          if (historyModalState.accountType === 'bank') {
            const b = banks.find((item) => item.id === historyModalState.accountId);
            if (b) handleOpenEditBank(b);
          } else {
            const w = wallets.find((item) => item.id === historyModalState.accountId);
            if (w) handleOpenEditWallet(w);
          }
          setHistoryModalState({ isOpen: false, accountId: null, accountType: null });
        }}
      />

    </div>
  );
};
