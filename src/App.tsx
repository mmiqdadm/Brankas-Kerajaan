import React, { useState, lazy, Suspense } from 'react';
import { FinancialProvider, useFinancial } from './context/FinancialContext';
import { Navbar } from './components/Navbar';
import { LockScreen } from './components/LockScreen';
import { OverviewTab } from './components/Dashboard/OverviewTab';

// Lazy-loaded Tabs & Modals to minimize initial bundle transfer
const AnalyticsTab = lazy(() => import('./components/Dashboard/AnalyticsTab').then((m) => ({ default: m.AnalyticsTab })));
const WalletsAndBanksTab = lazy(() => import('./components/Dashboard/WalletsAndBanksTab').then((m) => ({ default: m.WalletsAndBanksTab })));
const RecurringBillsTab = lazy(() => import('./components/Dashboard/RecurringBillsTab').then((m) => ({ default: m.RecurringBillsTab })));
const TransactionsTab = lazy(() => import('./components/Dashboard/TransactionsTab').then((m) => ({ default: m.TransactionsTab })));

const AddTransactionModal = lazy(() => import('./components/Modals/AddTransactionModal').then((m) => ({ default: m.AddTransactionModal })));
const TransferModal = lazy(() => import('./components/Modals/TransferModal').then((m) => ({ default: m.TransferModal })));
const ReceiptScannerModal = lazy(() => import('./components/Modals/ReceiptScannerModal').then((m) => ({ default: m.ReceiptScannerModal })));
const AIAssistantModal = lazy(() => import('./components/Modals/AIAssistantModal').then((m) => ({ default: m.AIAssistantModal })));
const AIChatDrawer = lazy(() => import('./components/Modals/AIChatDrawer').then((m) => ({ default: m.AIChatDrawer })));
const SettingsAndSyncModal = lazy(() => import('./components/Modals/SettingsAndSyncModal').then((m) => ({ default: m.SettingsAndSyncModal })));

// Feedback & Confirmation Components
import { ToastContainer } from './components/Common/ToastContainer';
import { ConfirmModal } from './components/Common/ConfirmModal';

import {
  Crown,
  Cloud,
  ShieldCheck,
  Plus,
  Camera,
  ArrowRightLeft,
  MessageSquare,
  Sparkles,
  X,
} from 'lucide-react';

const MainLayout: React.FC = () => {
  const {
    isLocked,
    profile,
    activeCycle,
    toasts,
    dismissToast,
    confirmDialog,
    closeConfirm,
    setIsAddTxModalOpen,
    setIsReceiptModalOpen,
    setIsTransferModalOpen,
    setIsChatOpen,
    setEditingTransaction,
  } = useFinancial();

  const [activeTab, setActiveTab] = useState<string>('overview');
  const [isFabOpen, setIsFabOpen] = useState(false);

  if (isLocked) {
    return <LockScreen />;
  }

  const handleFabAction = (action: () => void) => {
    setIsFabOpen(false);
    action();
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* Top Navbar */}
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 md:pb-8">
        <Suspense
          fallback={
            <div className="flex items-center justify-center py-16 text-xs text-slate-400">
              Memuat tampilan...
            </div>
          }
        >
          {activeTab === 'overview' && <OverviewTab setActiveTab={setActiveTab} />}
          {activeTab === 'analytics' && <AnalyticsTab />}
          {activeTab === 'wallets' && <WalletsAndBanksTab />}
          {activeTab === 'bills' && <RecurringBillsTab />}
          {activeTab === 'transactions' && <TransactionsTab />}
        </Suspense>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-4 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <Crown className="w-4 h-4 text-amber-500" />
            <span>
              <strong>Brankas Kerajaan</strong> • Siklus: <strong>{activeCycle.formattedLabel}</strong>
            </span>
          </div>

          <div className="flex items-center gap-3">
            {profile.syncRoomCode && (
              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <Cloud className="w-3.5 h-3.5" />
                <span>Cloud: {profile.syncRoomCode}</span>
              </span>
            )}
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
              <span>Privasi Terlindungi</span>
            </span>
          </div>
        </div>
      </footer>

      {/* Mobile Floating Action Button (FAB) Speed-Dial */}
      <div className="fixed bottom-5 right-5 z-40 md:hidden flex flex-col items-end gap-2.5">
        {/* Speed-dial options */}
        {isFabOpen && (
          <div className="flex flex-col items-end gap-2 mb-1 animate-fadeIn">
            <button
              onClick={() =>
                handleFabAction(() => {
                  setIsChatOpen(true);
                })
              }
              className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-indigo-600 text-white text-xs font-bold shadow-lg active:scale-95 transition-all"
            >
              <span>Tanya Chatbot AI</span>
              <MessageSquare className="w-4 h-4" />
            </button>

            <button
              onClick={() =>
                handleFabAction(() => {
                  setIsTransferModalOpen(true);
                })
              }
              className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-blue-600 text-white text-xs font-bold shadow-lg active:scale-95 transition-all"
            >
              <span>Pindah Dana</span>
              <ArrowRightLeft className="w-4 h-4" />
            </button>

            <button
              onClick={() =>
                handleFabAction(() => {
                  setIsReceiptModalOpen(true);
                })
              }
              className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-teal-600 text-white text-xs font-bold shadow-lg active:scale-95 transition-all"
            >
              <span>Scan Nota AI</span>
              <Camera className="w-4 h-4" />
            </button>

            <button
              onClick={() =>
                handleFabAction(() => {
                  setEditingTransaction(null);
                  setIsAddTxModalOpen(true);
                })
              }
              className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-emerald-600 text-white text-xs font-bold shadow-lg active:scale-95 transition-all"
            >
              <span>Catat Transaksi</span>
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Main Floating Trigger Button */}
        <button
          onClick={() => setIsFabOpen(!isFabOpen)}
          className={`w-14 h-14 rounded-2xl shadow-xl flex items-center justify-center text-white transition-all active:scale-95 ${
            isFabOpen
              ? 'bg-slate-800 dark:bg-slate-700 rotate-45'
              : 'bg-gradient-to-tr from-emerald-600 to-teal-500 shadow-emerald-500/30'
          }`}
          aria-label={isFabOpen ? 'Tutup aksi cepat' : 'Buka menu aksi cepat'}
        >
          <Plus className="w-7 h-7" />
        </button>
      </div>

      {/* Global Modals & Drawers */}
      <Suspense fallback={null}>
        <AddTransactionModal />
        <TransferModal />
        <ReceiptScannerModal />
        <AIAssistantModal />
        <AIChatDrawer />
        <SettingsAndSyncModal />
      </Suspense>

      {/* Global Toast Feedback & Confirmation Modal */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <ConfirmModal
        isOpen={!!confirmDialog}
        options={confirmDialog}
        onClose={closeConfirm}
      />
    </div>
  );
};

export default function App() {
  return (
    <FinancialProvider>
      <MainLayout />
    </FinancialProvider>
  );
}
