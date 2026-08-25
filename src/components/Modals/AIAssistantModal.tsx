import React, { useState, useEffect } from 'react';
import { useFinancial } from '../../context/FinancialContext';
import { formatRupiah, formatShortRupiah } from '../../utils/formatters';
import confetti from 'canvas-confetti';
import {
  X,
  Sparkles,
  RefreshCw,
  Award,
  TrendingUp,
  AlertTriangle,
  Lightbulb,
  Smile,
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  Flame,
} from 'lucide-react';

export const AIAssistantModal: React.FC = () => {
  const {
    isAIModalOpen,
    setIsAIModalOpen,
    activeCycle,
    cycleIncome,
    cycleExpense,
    cycleNetSavings,
    budgetThresholds,
    unpaidBillsTotal,
    dailyExpenseAverage,
    forecastEndCycleExpense,
    transactions,
    categories,
    wallets,
    profile,
  } = useFinancial();

  const [isLoading, setIsLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<{
    healthScore: number;
    status: string;
    summary: string;
    keyInsights: string[];
    actionableTips: string[];
    funFacts: string[];
    burnRateEvaluation: string;
  } | null>(null);
  const [error, setError] = useState('');

  const fetchAIAnalysis = async () => {
    try {
      setIsLoading(true);
      setError('');

      const response = await fetch('/api/gemini/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cycle: activeCycle,
          income: cycleIncome,
          expense: cycleExpense,
          netSavings: cycleNetSavings,
          budgetThresholds,
          unpaidBillsTotal,
          dailyAverage: dailyExpenseAverage,
          forecastExpense: forecastEndCycleExpense,
          categories,
          wallets,
          transactions: transactions.slice(0, 30),
          profile,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Gagal memuat analisa AI');
      }

      setAnalysisResult(data.analysis);

      if (data.analysis.healthScore >= 80) {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Terjadi kesalahan saat memproses data dengan AI');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAIModalOpen && !analysisResult && !isLoading) {
      fetchAIAnalysis();
    }
  }, [isAIModalOpen]);

  if (!isAIModalOpen) return null;

  const score = analysisResult?.healthScore || 0;
  const scoreColor =
    score >= 80 ? 'text-emerald-500' : score >= 60 ? 'text-teal-500' : score >= 40 ? 'text-amber-500' : 'text-rose-500';

  return (
    <div id="ai-assistant-modal-overlay" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-sm">
      <div id="ai-assistant-modal-content" className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92dvh] sm:max-h-[90vh] overflow-hidden animate-fadeIn">
        
        {/* Fixed Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Diagnosa Finansial Cerdas AI
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  Gemini Flash Lite
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Evaluasi otomatis pola keuangan rumah tangga siklus {activeCycle.formattedLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={fetchAIAnalysis}
              disabled={isLoading}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              title="Analisa Ulang"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setIsAIModalOpen(false)}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
        {/* Loading State */}
        {isLoading && (
          <div className="py-16 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-500 flex items-center justify-center border border-amber-200 dark:border-amber-800 animate-spin">
              <Sparkles className="w-7 h-7" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Menganalisa Arus Kas & Tren Belanja Pasangan...
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Menghitung proyeksi akhir siklus, kebocoran pos anggaran, dan skor kesehatan finansial.
              </p>
            </div>
          </div>
        )}

        {/* Error State */}
        {error && !isLoading && (
          <div className="p-6 text-center rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-3">
            <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
            <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">{error}</p>
            <button
              onClick={fetchAIAnalysis}
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Result Content */}
        {analysisResult && !isLoading && (
          <div className="space-y-6">
            
            {/* Score & Status Hero Banner */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white shadow-lg border border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative w-18 h-18 rounded-2xl bg-slate-800/80 border border-slate-700 flex flex-col items-center justify-center p-3 shrink-0">
                  <span className={`text-2xl font-black ${scoreColor}`}>
                    {analysisResult.healthScore}
                  </span>
                  <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">
                    / 100 SKOR
                  </span>
                </div>

                <div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <ShieldCheck className="w-3.5 h-3.5" /> {analysisResult.status}
                  </span>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    {analysisResult.summary}
                  </p>
                </div>
              </div>
            </div>

            {/* Burn Rate & Forecast Evaluation */}
            {analysisResult.burnRateEvaluation && (
              <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-start gap-3">
                <Flame className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <span className="font-bold text-amber-900 dark:text-amber-200">
                    Evaluasi Kecepatan Belanja (Burn Rate):
                  </span>
                  <p className="text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed">
                    {analysisResult.burnRateEvaluation}
                  </p>
                </div>
              </div>
            )}

            {/* Key Insights Grid */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" /> Temuan Utama AI
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {analysisResult.keyInsights.map((insight, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/50 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{insight}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Actionable Tips */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Rekomendasi Aksi Pasangan
              </h4>
              <div className="space-y-2">
                {analysisResult.actionableTips.map((tip, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40 text-xs text-slate-800 dark:text-slate-200 flex items-start gap-2"
                  >
                    <ChevronRight className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Fun Facts / Trivia */}
            {analysisResult.funFacts && analysisResult.funFacts.length > 0 && (
              <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-800/40 space-y-1.5">
                <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 font-bold text-xs">
                  <Smile className="w-4 h-4" />
                  <span>Trivia & Kata Bijak Finansial:</span>
                </div>
                {analysisResult.funFacts.map((fact, idx) => (
                  <p key={idx} className="text-xs text-indigo-900 dark:text-indigo-200 italic">
                    "{fact}"
                  </p>
                ))}
              </div>
            )}

          </div>
        )}

        </div>
      </div>
    </div>
  );
};
