import React, { useState } from 'react';
import { FinancialProvider, useFinancial } from './context/FinancialContext';
import { Navbar } from './components/Navbar';
import { LockScreen } from './components/LockScreen';
import { OverviewTab } from './components/Dashboard/OverviewTab';
import { AnalyticsTab } from './components/Dashboard/AnalyticsTab';
import { WalletsAndBanksTab } from './components/Dashboard/WalletsAndBanksTab';
import { RecurringBillsTab } from './components/Dashboard/RecurringBillsTab';
import { TransactionsTab } from './components/Dashboard/TransactionsTab';

// Modals & Drawers
import { AddTransactionModal } from './components/Modals/AddTransactionModal';
import { TransferModal } from './components/Modals/TransferModal';
import { ReceiptScannerModal } from './components/Modals/ReceiptScannerModal';
import { AIAssistantModal } from './components/Modals/AIAssistantModal';
import { AIChatDrawer } from './components/Modals/AIChatDrawer';
import { SettingsAndSyncModal } from './components/Modals/SettingsAndSyncModal';

import { Crown, Cloud, Sparkles, ShieldCheck } from 'lucide-react';

const MainLayout: React.FC = () => {
  const { isLocked, profile, activeCycle } = useFinancial();
  const [activeTab, setActiveTab] = useState<string>('overview');

  if (isLocked) {
    return <LockScreen />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* Top Navbar */}
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-6">
        {activeTab === 'overview' && <OverviewTab setActiveTab={setActiveTab} />}
        {activeTab === 'analytics' && <AnalyticsTab />}
        {activeTab === 'wallets' && <WalletsAndBanksTab />}
        {activeTab === 'bills' && <RecurringBillsTab />}
        {activeTab === 'transactions' && <TransactionsTab />}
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

      {/* Global Modals & Drawers */}
      <AddTransactionModal />
      <TransferModal />
      <ReceiptScannerModal />
      <AIAssistantModal />
      <AIChatDrawer />
      <SettingsAndSyncModal />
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
