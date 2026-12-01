import React, { useState, useEffect, useCallback } from 'react';
import { useFinancial } from '../context/FinancialContext';
import { Lock, Crown, KeyRound } from 'lucide-react';

export const LockScreen: React.FC = () => {
  const { unlockApp, profile } = useFinancial();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const targetLength = profile.pinCode?.length || 4;

  const verify = useCallback((inputPin: string) => {
    const ok = unlockApp(inputPin);
    if (!ok) {
      setError('PIN salah, silakan coba lagi');
      setPin('');
    }
  }, [unlockApp]);

  const handleNumberClick = useCallback((num: string) => {
    setPin((prev) => {
      if (prev.length >= 6) return prev;
      const nextPin = prev + num;
      setError('');
      if (nextPin.length === targetLength) {
        setTimeout(() => verify(nextPin), 0);
      }
      return nextPin;
    });
  }, [targetLength, verify]);

  const handleDelete = useCallback(() => {
    setPin((prev) => prev.slice(0, -1));
    setError('');
  }, []);

  // Keyboard support for PIN entry (0-9, Backspace, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleNumberClick(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleDelete();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setPin('');
        setError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNumberClick, handleDelete]);

  return (
    <div id="lock-screen-container" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950 text-white p-4">
      <div id="lock-card" className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-800 p-8 text-center shadow-2xl backdrop-blur-md">
        <div className="mx-auto w-16 h-16 mb-4 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
          <Crown className="w-8 h-8" />
        </div>

        <h2 className="text-2xl font-black tracking-tight text-white mb-1">
          Brankas Kerajaan
        </h2>
        <p className="text-xs text-slate-400 mb-6 flex items-center justify-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-amber-500" /> Vault Keuangan Terenkripsi & Terkunci
        </p>

        {/* PIN dots */}
        <div className="flex justify-center items-center gap-3 mb-6">
          {Array.from({ length: targetLength }).map((_, idx) => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full transition-all duration-200 ${
                idx < pin.length
                  ? 'bg-emerald-400 scale-110 shadow-sm shadow-emerald-400/50'
                  : 'bg-slate-700 border border-slate-600'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="text-rose-400 text-xs font-medium mb-4 animate-shake">
            {error}
          </p>
        )}

        {/* Numpad */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <button
              id={`pin-btn-${num}`}
              key={num}
              onClick={() => handleNumberClick(num)}
              className="h-14 rounded-xl bg-slate-700/60 hover:bg-slate-700 text-xl font-semibold text-white transition-all active:scale-95 border border-slate-600/40 hover:border-slate-500"
            >
              {num}
            </button>
          ))}
          <button
            id="pin-btn-clear"
            onClick={() => setPin('')}
            className="h-14 rounded-xl bg-slate-700/30 hover:bg-slate-700/60 text-xs font-medium text-slate-400 transition-all active:scale-95 flex items-center justify-center"
          >
            Reset
          </button>
          <button
            id="pin-btn-0"
            onClick={() => handleNumberClick('0')}
            className="h-14 rounded-xl bg-slate-700/60 hover:bg-slate-700 text-xl font-semibold text-white transition-all active:scale-95 border border-slate-600/40 hover:border-slate-500"
          >
            0
          </button>
          <button
            id="pin-btn-backspace"
            onClick={handleDelete}
            className="h-14 rounded-xl bg-slate-700/30 hover:bg-slate-700/60 text-sm font-medium text-slate-300 transition-all active:scale-95 flex items-center justify-center"
          >
            Hapus
          </button>
        </div>

        <p className="text-xs text-slate-400 mt-4 flex items-center justify-center gap-1">
          <KeyRound className="w-3 h-3" aria-hidden="true" /> Data terlindungi secara lokal & cloud privat
        </p>
      </div>
    </div>
  );
};
