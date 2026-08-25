import React, { useMemo } from 'react';
import { angkaTerbilang, formatShortRupiah } from '../../utils/formatters';
import { RotateCcw } from 'lucide-react';

interface CurrencyInputProps {
  id?: string;
  name?: string;
  label?: string;
  value: number | string;
  onChange: (val: number) => void;
  placeholder?: string;
  required?: boolean;
  min?: number;
  max?: number;
  autoFocus?: boolean;
  size?: 'md' | 'lg';
  showTerbilang?: boolean;
  showShortcuts?: boolean;
  shortcutAmounts?: number[];
  className?: string;
  inputClassName?: string;
}

export const CurrencyInput: React.FC<CurrencyInputProps> = ({
  id,
  name,
  label,
  value,
  onChange,
  placeholder = '0',
  required = false,
  min,
  max,
  autoFocus = false,
  size = 'md',
  showTerbilang = true,
  showShortcuts = true,
  shortcutAmounts = [50000, 100000, 250000, 500000, 1000000],
  className = '',
  inputClassName = '',
}) => {
  const numericValue = typeof value === 'number' ? value : Number(String(value).replace(/\D/g, '')) || 0;

  // Formatted display value with thousands separator
  const displayString = numericValue > 0 ? numericValue.toLocaleString('id-ID') : '';

  const terbilangText = useMemo(() => {
    if (!showTerbilang || numericValue <= 0) return '';
    return angkaTerbilang(numericValue);
  }, [numericValue, showTerbilang]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    const num = raw ? parseInt(raw, 10) : 0;
    if (max !== undefined && num > max) return;
    onChange(num);
  };

  const handleAddBump = (delta: number) => {
    const next = numericValue + delta;
    if (max !== undefined && next > max) return;
    onChange(next);
  };

  const handleReset = () => {
    onChange(0);
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        <span
          className={`absolute left-3.5 font-bold text-slate-400 dark:text-slate-500 pointer-events-none select-none ${
            size === 'lg' ? 'text-base sm:text-lg' : 'text-sm'
          }`}
        >
          Rp
        </span>

        <input
          id={id}
          name={name}
          type="text"
          inputMode="numeric"
          autoFocus={autoFocus}
          required={required}
          value={displayString}
          onChange={handleInputChange}
          placeholder={placeholder}
          className={`w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-bold transition-all focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 ${
            size === 'lg'
              ? 'text-lg sm:text-xl font-black py-3 pl-12 pr-10'
              : 'text-sm font-bold py-2.5 pl-11 pr-10'
          } ${inputClassName}`}
        />

        {numericValue > 0 && (
          <button
            type="button"
            onClick={handleReset}
            className="absolute right-2.5 p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
            title="Reset Nilai"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Terbilang Live Banner */}
      {terbilangText && (
        <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium px-1 italic animate-fadeIn flex items-center gap-1">
          <span>✨ {terbilangText}</span>
        </p>
      )}

      {/* Quick Add Shortcut Chips */}
      {showShortcuts && (
        <div className="flex items-center gap-1.5 pt-1 overflow-x-auto no-scrollbar">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider shrink-0 mr-0.5">
            + Tambah:
          </span>
          {shortcutAmounts.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => handleAddBump(amt)}
              className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-amber-100 hover:text-amber-900 dark:hover:bg-amber-950 dark:hover:text-amber-300 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 shrink-0 transition-colors active:scale-95"
            >
              +{formatShortRupiah(amt)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
