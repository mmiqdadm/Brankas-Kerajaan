import { CyclePeriod } from '../types';

export function formatRupiah(amount: number, hide: boolean = false): string {
  if (hide) return 'Rp ••••••••';
  const isNegative = amount < 0;
  const absAmount = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(absAmount);

  return isNegative ? `-${formatted}` : formatted;
}

export function formatShortRupiah(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(1).replace('.0', '')} M`;
  }
  if (abs >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace('.0', '')} Jt`;
  }
  if (abs >= 1_000) {
    return `${(amount / 1_000).toFixed(0)} Rb`;
  }
  return `${amount}`;
}

export const INDO_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export const INDO_MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

export const INDO_DAYS = [
  'Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'
];

export function formatIndoDate(dateStr: string, withDay: boolean = false): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;

  const year = parseInt(parts[0], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);

  const d = new Date(year, monthIdx, day);
  const dayName = withDay ? `${INDO_DAYS[d.getDay()]}, ` : '';
  const monthName = INDO_MONTHS[monthIdx] || parts[1];

  return `${dayName}${day} ${monthName} ${year}`;
}

export function formatIndoDateShort(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  return `${day} ${INDO_MONTHS_SHORT[monthIdx] || parts[1]}`;
}

export function toDateInputValue(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calculates current cycle period based on startDay (e.g. 26).
 * If startDay is 26, cycle starts on 26th of previous month and ends on 25th of current month (if today < 26)
 * or starts on 26th of current month and ends on 25th of next month (if today >= 26).
 */
export function calculateCyclePeriod(startDay: number = 26, refDate: Date = new Date()): CyclePeriod {
  const currentYear = refDate.getFullYear();
  const currentMonth = refDate.getMonth(); // 0 - 11
  const currentDay = refDate.getDate();

  let startYear = currentYear;
  let startMonth = currentMonth;
  let endYear = currentYear;
  let endMonth = currentMonth;

  if (startDay <= 1) {
    // Calendar month cycle (1st to last day of month)
    startYear = currentYear;
    startMonth = currentMonth;
    endYear = currentYear;
    endMonth = currentMonth;
    const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    
    const start = new Date(startYear, startMonth, 1);
    const end = new Date(endYear, endMonth, lastDayOfMonth);
    const totalDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const daysElapsed = Math.min(totalDays, Math.max(1, currentDay));
    const daysRemaining = Math.max(0, totalDays - daysElapsed);
    const percentElapsed = Math.round((daysElapsed / totalDays) * 100);

    return {
      startDate: toDateInputValue(start),
      endDate: toDateInputValue(end),
      startDay: 1,
      totalDays,
      daysElapsed,
      daysRemaining,
      percentElapsed,
      formattedLabel: `1 - ${lastDayOfMonth} ${INDO_MONTHS[currentMonth]} ${currentYear}`,
    };
  }

  // If salary date e.g. 26:
  if (currentDay >= startDay) {
    // Current cycle starts in this month (e.g. 26 Aug) and ends in next month (e.g. 25 Sep)
    startYear = currentYear;
    startMonth = currentMonth;
    if (currentMonth === 11) {
      endYear = currentYear + 1;
      endMonth = 0;
    } else {
      endYear = currentYear;
      endMonth = currentMonth + 1;
    }
  } else {
    // Current cycle started last month (e.g. 26 Jul) and ends this month (e.g. 25 Aug)
    if (currentMonth === 0) {
      startYear = currentYear - 1;
      startMonth = 11;
    } else {
      startYear = currentYear;
      startMonth = currentMonth - 1;
    }
    endYear = currentYear;
    endMonth = currentMonth;
  }

  const endDay = startDay - 1;
  const start = new Date(startYear, startMonth, startDay);
  const end = new Date(endYear, endMonth, endDay);

  const totalTime = end.getTime() - start.getTime();
  const totalDays = Math.max(1, Math.round(totalTime / (1000 * 60 * 60 * 24)) + 1);

  const todayZero = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const elapsedMs = todayZero.getTime() - start.getTime();
  const rawElapsed = Math.round(elapsedMs / (1000 * 60 * 60 * 24)) + 1;
  const daysElapsed = Math.min(totalDays, Math.max(1, rawElapsed));
  const daysRemaining = Math.max(0, totalDays - daysElapsed);
  const percentElapsed = Math.min(100, Math.max(0, Math.round((daysElapsed / totalDays) * 100)));

  const label = `${startDay} ${INDO_MONTHS_SHORT[startMonth]} - ${endDay} ${INDO_MONTHS_SHORT[endMonth]} ${endYear}`;

  return {
    startDate: toDateInputValue(start),
    endDate: toDateInputValue(end),
    startDay,
    totalDays,
    daysElapsed,
    daysRemaining,
    percentElapsed,
    formattedLabel: label,
  };
}

export function isDateInCycle(dateStr: string, cycle: CyclePeriod): boolean {
  if (!dateStr) return false;
  return dateStr >= cycle.startDate && dateStr <= cycle.endDate;
}

const SATUAN = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];

function konversiAngka(n: number): string {
  n = Math.floor(Math.abs(n));
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${konversiAngka(n - 10)} Belas`;
  if (n < 100) return `${konversiAngka(Math.floor(n / 10))} Puluh ${konversiAngka(n % 10)}`.trim();
  if (n < 200) return `Seratus ${konversiAngka(n - 100)}`.trim();
  if (n < 1000) return `${konversiAngka(Math.floor(n / 100))} Ratus ${konversiAngka(n % 100)}`.trim();
  if (n < 2000) return `Seribu ${konversiAngka(n - 1000)}`.trim();
  if (n < 1000000) return `${konversiAngka(Math.floor(n / 1000))} Ribu ${konversiAngka(n % 1000)}`.trim();
  if (n < 1000000000) return `${konversiAngka(Math.floor(n / 1000000))} Juta ${konversiAngka(n % 1000000)}`.trim();
  if (n < 1000000000000) return `${konversiAngka(Math.floor(n / 1000000000))} Miliar ${konversiAngka(n % 1000000000)}`.trim();
  return `${konversiAngka(Math.floor(n / 1000000000000))} Triliun ${konversiAngka(n % 1000000000000)}`.trim();
}

export function angkaTerbilang(amount: number): string {
  if (!amount || amount === 0 || isNaN(amount)) return '';
  const hasil = konversiAngka(Math.round(amount));
  return hasil ? `${hasil} Rupiah` : '';
}

