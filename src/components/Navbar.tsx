import React, { useState } from 'react';
import { useFinancial } from '../context/FinancialContext';
import { formatRupiah } from '../utils/formatters';
import {
  Sparkles,
  MessageSquare,
  Moon,
  Sun,
  Eye,
  EyeOff,
  Plus,
  ArrowRightLeft,
  Camera,
  Settings,
  Calendar,
  Crown,
  Menu,
  X,
  LayoutDashboard,
  BarChart3,
  Wallet,
  Receipt,
  ListFilter,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab }) => {
  const {
    profile,
    activeCycle,
    totalNetWorth,
    isDarkMode,
    isSyncing,
    toggleDarkMode,
    togglePrivacyMode,
    setIsAddTxModalOpen,
    setIsTransferModalOpen,
    setIsReceiptModalOpen,
    setIsAIModalOpen,
    setIsChatOpen,
    setIsSettingsOpen,
    setEditingTransaction,
  } = useFinancial();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navItems = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'analytics', label: 'Analitik & Tren', icon: BarChart3 },
    { id: 'wallets', label: 'Kantong & Bank', icon: Wallet },
    { id: 'bills', label: 'Tagihan Rutin', icon: Receipt },
    { id: 'transactions', label: 'Semua Transaksi', icon: ListFilter },
  ];

  const handleOpenNewTx = () => {
    setEditingTransaction(null);
    setIsAddTxModalOpen(true);
    setIsMobileMenuOpen(false);
  };

  const handleTabClick = (tabId: string) => {
    setActiveTab(tabId);
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      <header id="app-navbar" className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-2">
            
            {/* Logo & App Name */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              {/* Royal Vault Crown Logo */}
              <div className="relative w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-600 via-amber-500 to-yellow-400 text-slate-950 flex items-center justify-center shadow-md shadow-amber-500/25 shrink-0">
                <Crown className="w-5 h-5 text-slate-950 fill-slate-950" />
                <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center">
                  <ShieldCheck className="w-2.5 h-2.5 text-white" />
                </div>
              </div>

              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white truncate">
                  Brankas Kerajaan
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-amber-500 dark:text-amber-400 shrink-0" />
                  <span>Siklus: <strong className="text-slate-700 dark:text-slate-200">{activeCycle.formattedLabel}</strong></span>
                  {profile.syncRoomCode && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium ml-1">
                      <span className={`w-1.5 h-1.5 rounded-full bg-emerald-500 ${isSyncing ? 'animate-ping' : ''}`} />
                      Live Sync
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Desktop Right Quick Actions */}
            <div className="hidden md:flex items-center gap-2 lg:gap-3">
              
              {/* Total Kas & Bank Pill */}
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80">
                <div className="text-right">
                  <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400 tracking-wider">
                    Total Kas & Bank
                  </p>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {formatRupiah(totalNetWorth, profile.privacyMode)}
                  </p>
                </div>
                <button
                  id="btn-toggle-privacy-nav"
                  onClick={togglePrivacyMode}
                  aria-label={profile.privacyMode ? "Tampilkan Saldo" : "Sembunyikan Saldo"}
                  title={profile.privacyMode ? "Tampilkan Saldo" : "Sembunyikan Saldo"}
                  className="p-2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  {profile.privacyMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* AI Assistant Quick Button */}
              <button
                id="btn-open-ai-analysis"
                onClick={() => setIsAIModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-slate-950 text-xs font-bold shadow-sm shadow-amber-500/20 active:scale-95 transition-all"
                title="Analisa Finansial Cerdas & Trivia AI"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Analisa AI</span>
              </button>

              {/* AI Chatbot Button */}
              <button
                id="btn-open-ai-chat"
                onClick={() => setIsChatOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold active:scale-95 transition-all"
                title="Tanya Chatbot AI Keuangan"
              >
                <MessageSquare className="w-3.5 h-3.5 text-amber-500" />
                <span>Tanya AI</span>
              </button>

              {/* Scan Receipt */}
              <button
                id="btn-open-receipt-scanner"
                onClick={() => setIsReceiptModalOpen(true)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold active:scale-95 transition-all flex items-center gap-1.5"
                title="Scan Foto Struk / Nota AI"
              >
                <Camera className="w-4 h-4 text-emerald-500" />
                <span className="hidden lg:inline">Scan Nota</span>
              </button>

              {/* Transfer Bank -> Kantong */}
              <button
                id="btn-open-transfer"
                onClick={() => setIsTransferModalOpen(true)}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors"
                title="Transfer Antar Bank & Kantong"
              >
                <ArrowRightLeft className="w-4 h-4" />
              </button>

              {/* New Transaction Button */}
              <button
                id="btn-add-transaction-nav"
                onClick={handleOpenNewTx}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm shadow-emerald-600/30 active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Catat</span>
              </button>

              {/* Dark Mode toggle */}
              <button
                id="btn-toggle-theme"
                onClick={toggleDarkMode}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors"
                title={isDarkMode ? "Mode Terang" : "Mode Gelap"}
              >
                {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
              </button>

              {/* Settings & Sync Button */}
              <button
                id="btn-open-settings"
                onClick={() => setIsSettingsOpen(true)}
                className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors"
                title="Pengaturan & Sinkronisasi"
              >
                <Settings className="w-4 h-4" />
                {profile.syncRoomCode && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                )}
              </button>
            </div>

            {/* Mobile View Controls */}
            <div className="flex md:hidden items-center gap-1.5">
              {/* Quick Catat on mobile */}
              <button
                id="btn-add-transaction-mobile"
                onClick={handleOpenNewTx}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Catat</span>
              </button>

              {/* Dark mode button for mobile */}
              <button
                id="btn-toggle-theme-mobile"
                onClick={toggleDarkMode}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                title={isDarkMode ? "Mode Terang" : "Mode Gelap"}
              >
                {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
              </button>

              {/* Burger Menu Toggle Button */}
              <button
                id="btn-burger-menu-toggle"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 active:scale-95 transition-all"
                aria-label={isMobileMenuOpen ? "Tutup Menu" : "Buka Menu"}
              >
                {isMobileMenuOpen ? <X className="w-5 h-5 text-amber-500" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>

          </div>

          {/* Desktop Tab Bar Navigation */}
          <div className="hidden md:flex items-center gap-1.5 overflow-x-auto no-scrollbar py-2 -mb-px border-t border-slate-100 dark:border-slate-800/80">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  id={`tab-nav-${item.id}`}
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/20 font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Mobile Burger Menu Full Overlay & Scroll-Safe Drawer */}
      {isMobileMenuOpen && (
        <div
          id="mobile-burger-menu-backdrop"
          onClick={() => setIsMobileMenuOpen(false)}
          className="fixed inset-x-0 top-16 bottom-0 z-50 bg-slate-950/70 backdrop-blur-sm md:hidden flex flex-col justify-start animate-fadeIn"
        >
          <div
            id="mobile-burger-menu-container"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[calc(100dvh-4.5rem)] overflow-y-auto bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-2xl rounded-b-3xl px-4 pt-4 pb-10 space-y-4"
          >
            {/* Header info in Mobile Drawer */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500 fill-amber-500" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">Menu Navigasi & Pintasan</span>
              </div>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1.5 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Balance Header in Mobile Drawer */}
            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80">
              <div>
                <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                  Total Kas & Bank
                </p>
                <p className="text-sm font-black text-slate-900 dark:text-white">
                  {formatRupiah(totalNetWorth, profile.privacyMode)}
                </p>
              </div>
              <button
                onClick={togglePrivacyMode}
                className="p-1.5 rounded-xl bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600 text-xs flex items-center gap-1 active:scale-95"
              >
                {profile.privacyMode ? <EyeOff className="w-3.5 h-3.5 text-amber-500" /> : <Eye className="w-3.5 h-3.5" />}
                <span className="text-[11px] font-medium">{profile.privacyMode ? 'Buka' : 'Sensor'}</span>
              </button>
            </div>

            {/* Navigation Tab Links */}
            <div className="space-y-1">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1 mb-1">
                Menu Utama
              </p>
              <div className="grid grid-cols-1 gap-1">
                {navItems.map((item) => {
                  const isActive = activeTab === item.id;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      id={`mobile-menu-tab-${item.id}`}
                      onClick={() => handleTabClick(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:bg-slate-200'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="flex-1 text-left">{item.label}</span>
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-slate-950 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Action Tools Grid */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
                Aksi & Pintasan Cerdas
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    setIsAIModalOpen(true);
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800/60 text-xs font-semibold text-left active:scale-95"
                >
                  <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Analisa AI</span>
                </button>

                <button
                  onClick={() => {
                    setIsChatOpen(true);
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 border border-indigo-200/80 dark:border-indigo-800/60 text-xs font-semibold text-left active:scale-95"
                >
                  <MessageSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>Tanya AI</span>
                </button>

                <button
                  onClick={() => {
                    setIsReceiptModalOpen(true);
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200/80 dark:border-emerald-800/60 text-xs font-semibold text-left active:scale-95"
                >
                  <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Scan Nota AI</span>
                </button>

                <button
                  onClick={() => {
                    setIsTransferModalOpen(true);
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 border border-blue-200/80 dark:border-blue-800/60 text-xs font-semibold text-left active:scale-95"
                >
                  <ArrowRightLeft className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>Pindah Dana</span>
                </button>
              </div>

              <button
                onClick={() => {
                  setIsSettingsOpen(true);
                  setIsMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold mt-1 active:scale-95"
              >
                <div className="flex items-center gap-2">
                  <Settings className="w-4 h-4 text-slate-500" />
                  <span>Pengaturan & Cloud Pasangan</span>
                </div>
                {profile.syncRoomCode && (
                  <span className="text-[10px] px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    {profile.syncRoomCode}
                  </span>
                )}
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
};
