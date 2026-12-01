import React, { useState } from 'react';
import { useFinancial } from '../../context/FinancialContext';
import { formatRupiah, formatShortRupiah } from '../../utils/formatters';
import { IconRenderer } from '../Common/IconRenderer';
import { CurrencyInput } from '../Common/CurrencyInput';
import { Category } from '../../types';
import { mergeHouseholdData } from '../../utils/syncMerger';
import {
  X,
  Settings,
  Calendar,
  DollarSign,
  Cloud,
  Shield,
  Tag,
  Plus,
  Edit2,
  Trash2,
  Users,
  KeyRound,
  Download,
  Upload,
  RefreshCw,
  Check,
  AlertCircle,
  Copy,
  ClipboardPaste,
  Share2,
} from 'lucide-react';

export const SettingsAndSyncModal: React.FC = () => {
  const {
    isSettingsOpen,
    setIsSettingsOpen,
    profile,
    updateProfile,
    budgetThresholds,
    updateBudgetThresholds,
    categories,
    addCategory,
    updateCategory,
    deleteCategory,
    syncWithCloud,
    isSyncing,
    lastSyncTime,
    preSyncBackupTime,
    restorePreSyncBackup,
    transactions,
    wallets,
    banks,
    bills,
    cycleConfig,
    resetAllData,
    clearAllTransactionsAndBalances,
    requestConfirm,
    showToast,
  } = useFinancial();

  const [activeTab, setActiveTab] = useState<'cycle' | 'categories' | 'sync' | 'security' | 'backup'>('cycle');

  // Cycle & Budget form
  const [cycleStartDay, setCycleStartDay] = useState(profile.salaryCycleStartDay || 26);
  const [dailyLimit, setDailyLimit] = useState(budgetThresholds.dailyLimit || 200000);
  const [monthlyLimit, setMonthlyLimit] = useState(budgetThresholds.monthlyLimit || 9500000);
  const [partner1, setPartner1] = useState(profile.partner1Name || 'Suami');
  const [partner2, setPartner2] = useState(profile.partner2Name || 'Istri');
  const [childName, setChildName] = useState(profile.childName || 'Anak');

  // Cloud Sync form
  const [roomCode, setRoomCode] = useState(profile.syncRoomCode || '');
  const [syncStatusMsg, setSyncStatusMsg] = useState('');
  const [isPastingP2P, setIsPastingP2P] = useState(false);
  const [p2pInputText, setP2PInputText] = useState('');

  // Security form
  const [isPinEnabled, setIsPinEnabled] = useState(profile.isPinProtected || false);
  const [pinCode, setPinCode] = useState(profile.pinCode || '1234');

  // Category form modal state
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catFormData, setCatFormData] = useState({
    name: '',
    type: 'expense' as 'income' | 'expense',
    icon: 'Tags',
    color: '#10B981',
    monthlyBudgetLimit: 0,
  });

  const availableIcons = [
    'ShoppingBag', 'Coffee', 'Utensils', 'Car', 'Home', 'Zap', 'HeartPulse',
    'GraduationCap', 'Plane', 'Film', 'Smile', 'Gift', 'Briefcase', 'TrendingUp',
    'Laptop', 'Wifi', 'CreditCard', 'ShieldCheck', 'Tags', 'Baby'
  ];

  const availableColors = [
    '#10B981', '#F59E0B', '#EF4444', '#3B82F6', '#8B5CF6', '#EC4899', '#06B6D4',
    '#14B8A6', '#84CC16', '#64748B', '#F97316', '#A855F7'
  ];

  const handleSaveCycleAndProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      salaryCycleStartDay: Number(cycleStartDay),
      partner1Name: partner1.trim(),
      partner2Name: partner2.trim(),
      childName: childName.trim(),
    });
    updateBudgetThresholds({
      dailyLimit: Number(dailyLimit),
      monthlyLimit: Number(monthlyLimit),
    });
    setSyncStatusMsg('Pengaturan siklus & anggaran berhasil disimpan!');
    setTimeout(() => setSyncStatusMsg(''), 3000);
  };

  const handleManualSync = async () => {
    if (!roomCode.trim()) {
      setSyncStatusMsg('Silakan masukkan Kode Ruang Pasangan terlebih dahulu.');
      return;
    }
    updateProfile({ syncRoomCode: roomCode.trim().toUpperCase() });
    const res = await syncWithCloud(true);
    if (res.success) {
      setSyncStatusMsg(res.message);
    } else {
      setSyncStatusMsg(`Gagal sync: ${res.message}`);
    }
  };

  const handleCopyP2P = () => {
    const p2pPayload = {
      transactions,
      categories,
      wallets,
      banks,
      bills,
      cycleConfig,
      budgetThresholds,
      profile: { ...profile, syncLastUpdated: Date.now() },
      updatedAt: Date.now(),
      sender: profile.partner1Name || 'Pengguna',
    };
    navigator.clipboard.writeText(JSON.stringify(p2pPayload));
    showToast('📋 Data keuangan berhasil disalin! Silakan kirimkan ke WhatsApp pasangan Anda.', 'success');
  };

  const handleMergeP2P = () => {
    try {
      if (!p2pInputText.trim()) {
        showToast('Tempelkan teks data dari pasangan terlebih dahulu.', 'error');
        return;
      }
      const remoteData = JSON.parse(p2pInputText.trim());
      const localData = {
        transactions,
        categories,
        wallets,
        banks,
        bills,
        cycleConfig,
        budgetThresholds,
        profile,
      };

      const { merged, newCountFromPartner } = mergeHouseholdData(localData, remoteData);
      const keyPrefix = 'mkr_household_finance_live_v1';
      localStorage.setItem(`${keyPrefix}_tx`, JSON.stringify(merged.transactions));
      localStorage.setItem(`${keyPrefix}_cats`, JSON.stringify(merged.categories));
      localStorage.setItem(`${keyPrefix}_wallets`, JSON.stringify(merged.wallets));
      localStorage.setItem(`${keyPrefix}_banks`, JSON.stringify(merged.banks));
      localStorage.setItem(`${keyPrefix}_bills`, JSON.stringify(merged.bills));
      if (merged.cycleConfig) localStorage.setItem(`${keyPrefix}_cycle`, JSON.stringify(merged.cycleConfig));
      if (merged.budgetThresholds) localStorage.setItem(`${keyPrefix}_thresholds`, JSON.stringify(merged.budgetThresholds));
      if (merged.profile) localStorage.setItem(`${keyPrefix}_profile`, JSON.stringify(merged.profile));

      showToast(`🎉 Berhasil menyelaraskan ${newCountFromPartner} transaksi baru dari pasangan!`, 'success');
      setIsPastingP2P(false);
      setP2PInputText('');
      setTimeout(() => window.location.reload(), 1200);
    } catch (err: any) {
      showToast('Format data tidak valid. Pastikan Anda menyalin seluruh teks dari pasangan.', 'error');
    }
  };

  const handleSaveSecurity = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      isPinProtected: isPinEnabled,
      pinCode: pinCode.trim(),
    });
    setSyncStatusMsg('Pengaturan keamanan PIN berhasil diperbarui!');
    setTimeout(() => setSyncStatusMsg(''), 3000);
  };

  // Category CRUD
  const handleOpenAddCat = () => {
    setEditingCategory(null);
    setCatFormData({
      name: '',
      type: 'expense',
      icon: 'Tags',
      color: '#10B981',
      monthlyBudgetLimit: 0,
    });
    setIsCatModalOpen(true);
  };

  const handleOpenEditCat = (cat: Category) => {
    setEditingCategory(cat);
    setCatFormData({
      name: cat.name,
      type: cat.type,
      icon: cat.icon,
      color: cat.color,
      monthlyBudgetLimit: cat.monthlyBudgetLimit || 0,
    });
    setIsCatModalOpen(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catFormData.name.trim()) return;

    if (editingCategory) {
      updateCategory(editingCategory.id, {
        name: catFormData.name.trim(),
        type: catFormData.type,
        icon: catFormData.icon,
        color: catFormData.color,
        monthlyBudgetLimit: Number(catFormData.monthlyBudgetLimit) || undefined,
      });
    } else {
      addCategory({
        name: catFormData.name.trim(),
        type: catFormData.type,
        icon: catFormData.icon,
        color: catFormData.color,
        monthlyBudgetLimit: Number(catFormData.monthlyBudgetLimit) || undefined,
      });
    }
    setIsCatModalOpen(false);
  };

  // Backup handlers
  const handleExportJSON = () => {
    const backupData = {
      transactions,
      categories,
      wallets,
      banks,
      bills,
      cycleConfig,
      budgetThresholds,
      profile,
      exportedAt: new Date().toISOString(),
    };
    const dataStr = JSON.stringify(backupData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `keuangan_keluarga_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.wallets && json.banks) {
          const keyPrefix = 'mkr_household_finance_live_v1';
          if (json.transactions) localStorage.setItem(`${keyPrefix}_tx`, JSON.stringify(json.transactions));
          if (json.categories) localStorage.setItem(`${keyPrefix}_cats`, JSON.stringify(json.categories));
          if (json.wallets) localStorage.setItem(`${keyPrefix}_wallets`, JSON.stringify(json.wallets));
          if (json.banks) localStorage.setItem(`${keyPrefix}_banks`, JSON.stringify(json.banks));
          if (json.bills) localStorage.setItem(`${keyPrefix}_bills`, JSON.stringify(json.bills));
          if (json.cycleConfig) localStorage.setItem(`${keyPrefix}_cycle`, JSON.stringify(json.cycleConfig));
          if (json.budgetThresholds) localStorage.setItem(`${keyPrefix}_thresholds`, JSON.stringify(json.budgetThresholds));
          if (json.profile) localStorage.setItem(`${keyPrefix}_profile`, JSON.stringify(json.profile));
          window.location.reload();
        } else {
          alert('Format file JSON backup tidak valid.');
        }
      } catch (err) {
        alert('Gagal membaca file backup.');
      }
    };
    reader.readAsText(file);
  };

  if (!isSettingsOpen) return null;

  return (
    <div id="settings-modal-overlay" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-sm">
      <div id="settings-modal-content" className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92dvh] sm:max-h-[90vh] overflow-hidden animate-fadeIn">
        
        {/* Fixed Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Pengaturan & Sinkronisasi Pasangan
              </h3>
              <p className="text-xs text-slate-400">Atur siklus gaji, batas harian, kategori, dan cloud sharing</p>
            </div>
          </div>
          <button
            onClick={() => setIsSettingsOpen(false)}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pinned Sub-nav Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
            {[
              { id: 'cycle', label: 'Siklus & Anggaran', icon: Calendar },
              { id: 'categories', label: 'Kategori Kustom', icon: Tag },
              { id: 'sync', label: 'Cloud Pasangan', icon: Cloud },
              { id: 'security', label: 'Kunci PIN & Enkripsi', icon: Shield },
              { id: 'backup', label: 'Backup / Restore', icon: Download },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Tab Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {syncStatusMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>{syncStatusMsg}</span>
            </div>
          )}

        {/* Tab 1: Siklus & Anggaran */}
        {activeTab === 'cycle' && (
          <form onSubmit={handleSaveCycleAndProfile} className="space-y-4 pt-1">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Siklus Periode Keuangan (Default: Tgl 26 s.d 25)
              </h4>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tanggal Mulai Siklus Gajian (Hari ke-1)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="1"
                    max="31"
                    required
                    value={cycleStartDay}
                    onChange={(e) => setCycleStartDay(Number(e.target.value))}
                    className="w-24 text-sm font-bold rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 text-center text-slate-900 dark:text-white"
                  />
                  <span className="text-xs text-slate-500">
                    Siklus berjalan otomatis: Tgl <strong>{cycleStartDay}</strong> bulan ini s.d tgl <strong>{cycleStartDay === 1 ? 'akhir' : cycleStartDay - 1}</strong> bulan berikutnya.
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <CurrencyInput
                  label="Batas Pengeluaran Harian (Rp)"
                  value={dailyLimit}
                  onChange={(val) => setDailyLimit(val)}
                  shortcutAmounts={[100000, 200000, 500000]}
                />
                <p className="text-[11px] text-slate-400 mt-1">Muncul indikator peringatan merah jika terlampaui.</p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <CurrencyInput
                  label="Batas Pengeluaran Siklus Bulanan (Rp)"
                  value={monthlyLimit}
                  onChange={(val) => setMonthlyLimit(val)}
                  shortcutAmounts={[5000000, 10000000, 15000000]}
                />
                <p className="text-[11px] text-slate-400 mt-1">Plafon maksimal total belanja siklus.</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Profil Anggota Pembayar / Pencatat
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Pasangan 1
                  </label>
                  <input
                    type="text"
                    value={partner1}
                    onChange={(e) => setPartner1(e.target.value)}
                    className="w-full text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Pasangan 2
                  </label>
                  <input
                    type="text"
                    value={partner2}
                    onChange={(e) => setPartner2(e.target.value)}
                    className="w-full text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Anak
                  </label>
                  <input
                    type="text"
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    className="w-full text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
              >
                Simpan Siklus & Anggaran
              </button>
            </div>
          </form>
        )}

        {/* Tab 2: Kategori Kustom */}
        {activeTab === 'categories' && (
          <div className="space-y-4 pt-1">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Kustomisasi Kategori
                </h4>
                <p className="text-xs text-slate-400">
                  Tambah atau ubah pos kategori pemasukan & pengeluaran rumah tangga.
                </p>
              </div>
              <button
                onClick={handleOpenAddCat}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Kategori</span>
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/50 flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: c.color }}
                    >
                      <IconRenderer name={c.icon} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {c.name}
                      </p>
                      <span className="text-[10px] text-slate-400">
                        {c.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                        {c.monthlyBudgetLimit ? ` • Plafon: ${formatShortRupiah(c.monthlyBudgetLimit)}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEditCat(c)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Edit Kategori"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        requestConfirm({
                          title: 'Hapus Kategori?',
                          message: `Apakah Anda yakin ingin menghapus kategori "${c.name}"? Transaksi yang sudah ada tetap tersimpan.`,
                          confirmLabel: 'Hapus Kategori',
                          isDestructive: true,
                          onConfirm: () => deleteCategory(c.id),
                        });
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      title="Hapus Kategori"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Cloud Real-time Sharing Pasangan */}
        {activeTab === 'sync' && (
          <div className="space-y-4 pt-1">
            <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-900 to-slate-900 text-white shadow-md border border-indigo-700/50 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cloud className="w-5 h-5 text-indigo-300" />
                  <h4 className="text-sm font-bold">Sinkronisasi Cloud Real-Time Pasangan</h4>
                </div>
                {profile.syncRoomCode && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Aktif
                  </span>
                )}
              </div>
              <p className="text-xs text-indigo-200 leading-relaxed">
                Bagikan <strong>Kode Ruang Pasangan</strong> ke perangkat suami / istri Anda. Setiap pencatatan transaksi, scan struk, atau pemindahan saldo akan otomatis tersinkronisasi.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Kode Ruang Bersama Pasangan (Room Code)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Misal: KLRG-8891"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    className="flex-1 text-sm font-mono font-bold tracking-widest rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const code = `KLRG-${Math.floor(1000 + Math.random() * 9000)}`;
                      setRoomCode(code);
                    }}
                    className="px-3 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-300"
                  >
                    Acak Kode
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Gunakan kode yang persis sama di HP / Laptop pasangan Anda.
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                <span className="text-xs text-slate-500">
                  {lastSyncTime ? `Terakhir sync: ${new Date(lastSyncTime).toLocaleTimeString()}` : 'Belum pernah sync'}
                </span>

                <button
                  onClick={handleManualSync}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm active:scale-95 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}</span>
                </button>
              </div>
            </div>

            {/* Direct P2P WhatsApp Sync Card */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Sinkronisasi Cadangan Langsung (WhatsApp / P2P)</span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Opsi instan tanpa server: Salin data dari HP pasangan lalu tempelkan di sini untuk menyelaraskan transaksi secara langsung.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyP2P}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold hover:bg-slate-300 dark:hover:bg-slate-600 active:scale-95 transition-all"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Salin Data untuk Pasangan</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsPastingP2P(!isPastingP2P)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm active:scale-95 transition-all"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>{isPastingP2P ? 'Tutup Kolom Tempel' : 'Tempel Data dari Pasangan'}</span>
                </button>
              </div>

              {isPastingP2P && (
                <div className="mt-2 space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <textarea
                    rows={3}
                    placeholder="Tempelkan teks data yang dikirim oleh pasangan Anda di sini..."
                    value={p2pInputText}
                    onChange={(e) => setP2PInputText(e.target.value)}
                    className="w-full text-xs font-mono rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleMergeP2P}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm active:scale-95"
                    >
                      Gabungkan Transaksi Pasangan
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 4: Security & PIN */}
        {activeTab === 'security' && (
          <form onSubmit={handleSaveSecurity} className="space-y-4 pt-1">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Proteksi Kunci PIN Aplikasi
                  </h4>
                  <p className="text-xs text-slate-400">
                    Minta kode PIN setiap kali aplikasi dibuka untuk menjaga privasi finansial.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={isPinEnabled}
                  onChange={(e) => setIsPinEnabled(e.target.checked)}
                  className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500"
                />
              </div>

              {isPinEnabled && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kode PIN Rahasia (4-6 Angka)
                  </label>
                  <input
                    type="password"
                    maxLength={6}
                    required
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    className="w-40 text-center font-mono text-lg tracking-widest font-black rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 text-slate-900 dark:text-white"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
              >
                Simpan Pengaturan Keamanan
              </button>
            </div>
          </form>
        )}

        {/* Tab 5: Backup & Restore */}
        {activeTab === 'backup' && (
          <div className="space-y-4 pt-1">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Cadangkan & Pulihkan Data (JSON)
                </h4>
                <p className="text-xs text-slate-400">
                  Unduh seluruh database offline atau pulihkan dari cadangan sebelumnya.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleExportJSON}
                  className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 flex items-center justify-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 shadow-sm transition-all"
                >
                  <Download className="w-4 h-4 text-emerald-600" />
                  <span>Download Backup JSON</span>
                </button>

                <label className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 flex items-center justify-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 shadow-sm cursor-pointer transition-all">
                  <Upload className="w-4 h-4 text-blue-600" />
                  <span>Pulihkan dari File JSON</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportJSON}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Auto-Backup Before Sync Restore Section */}
            <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 space-y-2.5">
              <div>
                <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <RefreshCw className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  Backup Otomatis Sebelum Sinkronisasi
                </h4>
                <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                  {preSyncBackupTime
                    ? `Tersedia cadangan otomatis terakhir pada ${new Date(preSyncBackupTime).toLocaleString('id-ID')}.`
                    : 'Setiap kali data lokal hendak diperbarui dari server, aplikasi akan otomatis mencadangkan versi sebelumnya di perangkat ini.'}
                </p>
              </div>

              {preSyncBackupTime && (
                <button
                  type="button"
                  onClick={() => {
                    requestConfirm({
                      title: 'Pulihkan Data Backup Sebelum Sinkronisasi?',
                      message:
                        'Data lokal dan Firebase akan dikembalikan ke kondisi sebelum sinkronisasi terakhir.',
                      confirmLabel: 'Ya, Pulihkan Data',
                      isDestructive: false,
                      onConfirm: () => {
                        restorePreSyncBackup();
                      },
                    });
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-xs font-bold shadow-sm transition-all flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Restore Backup Sebelum Sync</span>
                </button>
              )}
            </div>

            {/* Real Life Start / Wipe Data Section */}
            {/* Real Life Start / Wipe Data Section */}
            <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 space-y-3">
              <div>
                <h4 className="text-sm font-bold text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
                  <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  Mulai Penggunaan Nyata (Real-Life)
                </h4>
                <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                  Hapus seluruh histori transaksi dummy dan setel ulang seluruh saldo rekening bank & dompet/kantong menjadi Rp 0 agar Anda siap mencatat keuangan rumah tangga yang sebenarnya.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    requestConfirm({
                      title: 'Kosongkan Transaksi & Nol-kan Saldo?',
                      message:
                        'Semua data transaksi dummy akan dihapus dan semua saldo bank & kantong akan direset ke Rp 0. Gunakan opsi ini saat Anda siap memakai aplikasi di kehidupan nyata.',
                      confirmLabel: 'Ya, Kosongkan Semua',
                      isDestructive: true,
                      onConfirm: () => {
                        clearAllTransactionsAndBalances();
                      },
                    });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-bold shadow-sm transition-all flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Kosongkan Transaksi & Nol-kan Semua Saldo</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    requestConfirm({
                      title: 'Kembalikan ke Pengaturan Awal (Reset)?',
                      message: 'Semua data akan dikembalikan ke kondisi awal contoh simulasi.',
                      confirmLabel: 'Kembalikan Data Contoh',
                      isDestructive: false,
                      onConfirm: () => {
                        resetAllData();
                      },
                    });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-800 dark:text-slate-200 active:scale-95 text-xs font-bold transition-all flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset ke Data Awal Contoh</span>
                </button>
              </div>
            </div>
          </div>
        )}

        </div>
      </div>

      {/* Category Add/Edit Sub-Modal */}
      {isCatModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingCategory ? 'Ubah Kategori' : 'Tambah Kategori Baru'}
              </h4>
              <button
                onClick={() => setIsCatModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Kategori
                </label>
                <input
                  type="text"
                  required
                  placeholder="Misal: Olahraga & Hobi"
                  value={catFormData.name}
                  onChange={(e) => setCatFormData({ ...catFormData, name: e.target.value })}
                  className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Jenis
                </label>
                <select
                  value={catFormData.type}
                  onChange={(e) => setCatFormData({ ...catFormData, type: e.target.value as any })}
                  className="w-full text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                >
                  <option value="expense">Pengeluaran</option>
                  <option value="income">Pemasukan</option>
                </select>
              </div>

              <div>
                <CurrencyInput
                  label="Plafon / Bulan (Opsional)"
                  value={catFormData.monthlyBudgetLimit}
                  onChange={(val) => setCatFormData({ ...catFormData, monthlyBudgetLimit: val })}
                  shortcutAmounts={[500000, 1000000, 2000000]}
                />
              </div>

              {/* Icon selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Pilih Ikon
                </label>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                  {availableIcons.map((ic) => (
                    <button
                      type="button"
                      key={ic}
                      onClick={() => setCatFormData({ ...catFormData, icon: ic })}
                      className={`p-2 rounded-xl border shrink-0 ${
                        catFormData.icon === ic
                          ? 'bg-emerald-50 text-emerald-600 border-emerald-500'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <IconRenderer name={ic} className="w-4 h-4" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Color selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Pilih Warna
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {availableColors.map((col) => (
                    <button
                      type="button"
                      key={col}
                      onClick={() => setCatFormData({ ...catFormData, color: col })}
                      className={`w-6 h-6 rounded-full transition-transform ${
                        catFormData.color === col ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : ''
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCatModalOpen(false)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Simpan Kategori
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
