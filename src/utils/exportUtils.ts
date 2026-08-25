import {
  Transaction,
  Category,
  Wallet,
  BankAccount,
  RecurringBill,
  CyclePeriod,
} from '../types';
import { formatIndoDate, formatRupiah } from './formatters';

interface ExportContext {
  cycle: CyclePeriod;
  transactions: Transaction[];
  categories: Category[];
  wallets: Wallet[];
  banks: BankAccount[];
  bills: RecurringBill[];
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  familyName?: string;
}

export async function exportToExcel(ctx: ExportContext): Promise<boolean> {
  try {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();

    // 1. Sheet: Ringkasan
    const summaryData = [
      { Parameter: 'Aplikasi', Nilai: 'Brankas Kerajaan' },
      { Parameter: 'Periode Siklus', Nilai: ctx.cycle.formattedLabel },
      { Parameter: 'Tanggal Mulai Siklus', Nilai: ctx.cycle.startDate },
      { Parameter: 'Tanggal Akhir Siklus', Nilai: ctx.cycle.endDate },
      { Parameter: 'Total Pemasukan', Nilai: ctx.totalIncome },
      { Parameter: 'Total Pengeluaran', Nilai: ctx.totalExpense },
      { Parameter: 'Sisa Bersih / Tabungan', Nilai: ctx.netSavings },
      { Parameter: 'Hari Berlalu / Total Hari', Nilai: `${ctx.cycle.daysElapsed} / ${ctx.cycle.totalDays} hari` },
      { Parameter: 'Waktu Ekspor', Nilai: new Date().toLocaleString('id-ID') },
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

    // 2. Sheet: Pengeluaran
    const expenseList = ctx.transactions
      .filter((t) => t.type === 'expense')
      .map((t) => {
        const cat = ctx.categories.find((c) => c.id === t.categoryId)?.name || 'Lain-lain';
        const source = ctx.wallets.find((w) => w.id === t.sourceId)?.name || 'Dompet/Kantong';
        return {
          Tanggal: t.date,
          Jam: t.time || '-',
          Deskripsi: t.description,
          Kategori: cat,
          Sumber_Kantong: source,
          Nominal: t.amount,
          Pembayar: t.payer,
          Tag: (t.tags || []).join(', '),
        };
      });
    const wsExpense = XLSX.utils.json_to_sheet(expenseList);
    XLSX.utils.book_append_sheet(wb, wsExpense, 'Pengeluaran');

    // 3. Sheet: Pemasukan
    const incomeList = ctx.transactions
      .filter((t) => t.type === 'income')
      .map((t) => {
        const cat = ctx.categories.find((c) => c.id === t.categoryId)?.name || 'Pemasukan';
        const bank = ctx.banks.find((b) => b.id === t.sourceId)?.name || 'Rekening Bank';
        return {
          Tanggal: t.date,
          Jam: t.time || '-',
          Deskripsi: t.description,
          Kategori: cat,
          Rekening_Tujuan: bank,
          Nominal: t.amount,
          Penerima: t.payer,
          Tag: (t.tags || []).join(', '),
        };
      });
    const wsIncome = XLSX.utils.json_to_sheet(incomeList);
    XLSX.utils.book_append_sheet(wb, wsIncome, 'Pemasukan');

    // 4. Sheet: Transfer Antar Rekening & Kantong
    const transferList = ctx.transactions
      .filter((t) => t.type === 'transfer')
      .map((t) => {
        const from =
          ctx.banks.find((b) => b.id === t.sourceId)?.name ||
          ctx.wallets.find((w) => w.id === t.sourceId)?.name ||
          '-';
        const destId = t.destinationSourceId || t.targetId;
        const to =
          ctx.wallets.find((w) => w.id === destId)?.name ||
          ctx.banks.find((b) => b.id === destId)?.name ||
          '-';
        return {
          Tanggal: t.date,
          Deskripsi: t.description,
          Dari: from,
          Ke: to,
          Nominal: t.amount,
          Oleh: t.payer,
        };
      });
    const wsTransfer = XLSX.utils.json_to_sheet(transferList);
    XLSX.utils.book_append_sheet(wb, wsTransfer, 'Transfer');

    // 5. Sheet: Pos Bank & Kantong
    const accountsData = [
      ...ctx.banks.map((b) => ({
        Jenis: 'Akun Bank',
        Nama: b.name,
        Institusi: b.bankName,
        Saldo_Saat_Ini: b.balance,
        Keterangan: b.notes || '-',
      })),
      ...ctx.wallets.map((w) => ({
        Jenis: 'Kantong / Dompet',
        Nama: w.name,
        Institusi: w.type.toUpperCase(),
        Saldo_Saat_Ini: w.balance,
        Keterangan: w.description || '-',
      })),
    ];
    const wsAccounts = XLSX.utils.json_to_sheet(accountsData);
    XLSX.utils.book_append_sheet(wb, wsAccounts, 'Saldo Bank & Kantong');

    // 6. Sheet: Tagihan Bulanan
    const billsData = ctx.bills.map((bill) => ({
      Nama_Tagihan: bill.name,
      Nominal: bill.amount,
      Jatuh_Tempo_Tgl: bill.dueDay,
      Status: bill.isPaidThisCycle ? 'Lunas Siklus Ini' : 'Belum Dibayar',
      Terakhir_Bayar: bill.lastPaidDate || '-',
      Pembayar: bill.payer || 'Bersama',
      Catatan: bill.notes || '-',
    }));
    const wsBills = XLSX.utils.json_to_sheet(billsData);
    XLSX.utils.book_append_sheet(wb, wsBills, 'Tagihan Rutin');

    const appName = ctx.familyName || 'Brankas_Kerajaan';
    const fileName = `Laporan_Keuangan_${appName.replace(/\s+/g, '_')}_${ctx.cycle.startDate}_sd_${ctx.cycle.endDate}.xlsx`;
    XLSX.writeFile(wb, fileName);
    return true;
  } catch (err) {
    console.error('Error exporting to Excel:', err);
    throw err;
  }
}

export async function exportToPDF(ctx: ExportContext): Promise<boolean> {
  try {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 16;

    // Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(180, 83, 9); // Amber gold
    doc.text(`Brankas Kerajaan - Laporan Keuangan`, 14, y);
    y += 7;

    doc.setFontSize(12);
    doc.setTextColor(55, 65, 81);
    doc.setFont('helvetica', 'normal');
    doc.text(`Periode: ${ctx.cycle.formattedLabel}`, 14, y);
    y += 10;

    // Summary Box
    doc.setFillColor(243, 244, 246);
    doc.roundedRect(14, y, pageWidth - 28, 28, 3, 3, 'F');
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(31, 41, 55);

    doc.text('TOTAL PEMASUKAN', 20, y + 8);
    doc.setTextColor(16, 185, 129);
    doc.text(formatRupiah(ctx.totalIncome), 20, y + 15);

    doc.setTextColor(31, 41, 55);
    doc.text('TOTAL PENGELUARAN', 80, y + 8);
    doc.setTextColor(239, 68, 68);
    doc.text(formatRupiah(ctx.totalExpense), 80, y + 15);

    doc.setTextColor(31, 41, 55);
    doc.text('SISA / TABUNGAN', 140, y + 8);
    doc.setTextColor(ctx.netSavings >= 0 ? 16 : 239, ctx.netSavings >= 0 ? 185 : 68, ctx.netSavings >= 0 ? 129 : 68);
    doc.text(formatRupiah(ctx.netSavings), 140, y + 15);

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(107, 114, 128);
    doc.text(
      `Dicetak pada: ${new Date().toLocaleString('id-ID')} | Progress Siklus: ${ctx.cycle.daysElapsed}/${ctx.cycle.totalDays} hari (${ctx.cycle.percentElapsed}%)`,
      20,
      y + 23
    );

    y += 36;

    // Section: Top Expense Categories
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(17, 24, 39);
    doc.text('Rincian Pengeluaran Berdasarkan Kategori', 14, y);
    y += 6;

    const categoryTotals: Record<string, number> = {};
    ctx.transactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        categoryTotals[t.categoryId] = (categoryTotals[t.categoryId] || 0) + t.amount;
      });

    const sortedCategories = Object.entries(categoryTotals)
      .sort((a, b) => b[1] - a[1])
      .map(([catId, total]) => {
        const cat = ctx.categories.find((c) => c.id === catId);
        const percentage = ctx.totalExpense > 0 ? ((total / ctx.totalExpense) * 100).toFixed(1) : '0';
        return {
          name: cat?.name || 'Lain-lain',
          total,
          percentage: `${percentage}%`,
        };
      });

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(75, 85, 99);
    doc.text('Kategori', 14, y);
    doc.text('Nominal', 120, y);
    doc.text('Porsi (%)', 170, y);
    y += 4;
    doc.setDrawColor(229, 231, 235);
    doc.line(14, y, pageWidth - 14, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    sortedCategories.slice(0, 8).forEach((item) => {
      doc.setTextColor(31, 41, 55);
      doc.text(item.name, 14, y);
      doc.text(formatRupiah(item.total), 120, y);
      doc.text(item.percentage, 170, y);
      y += 5;
    });

    y += 6;

    // Section: Recent Transactions List
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(17, 24, 39);
    doc.text('Daftar Transaksi Terakhir', 14, y);
    y += 6;

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(75, 85, 99);
    doc.text('Tgl', 14, y);
    doc.text('Deskripsi', 36, y);
    doc.text('Kategori / Pos', 110, y);
    doc.text('Nominal', 165, y);
    y += 4;
    doc.line(14, y, pageWidth - 14, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    const recentTx = ctx.transactions.slice(0, 18);
    recentTx.forEach((tx) => {
      if (y > 275) {
        doc.addPage();
        y = 16;
      }
      const catName = ctx.categories.find((c) => c.id === tx.categoryId)?.name || (tx.type === 'transfer' ? 'Transfer' : '-');
      const isExp = tx.type === 'expense';
      const isInc = tx.type === 'income';

      doc.setTextColor(75, 85, 99);
      doc.text(formatIndoDate(tx.date).slice(0, 6), 14, y);

      doc.setTextColor(17, 24, 39);
      const cleanDesc = tx.description.length > 38 ? tx.description.substring(0, 36) + '...' : tx.description;
      doc.text(cleanDesc, 36, y);

      doc.setTextColor(107, 114, 128);
      const cleanCat = catName.length > 24 ? catName.substring(0, 22) + '..' : catName;
      doc.text(cleanCat, 110, y);

      if (isExp) {
        doc.setTextColor(220, 38, 38);
        doc.text(`-${formatRupiah(tx.amount)}`, 165, y);
      } else if (isInc) {
        doc.setTextColor(16, 185, 129);
        doc.text(`+${formatRupiah(tx.amount)}`, 165, y);
      } else {
        doc.setTextColor(59, 130, 246);
        doc.text(`${formatRupiah(tx.amount)}`, 165, y);
      }

      y += 5.2;
    });

    const appName = ctx.familyName || 'Brankas_Kerajaan';
    const fileName = `Laporan_Keuangan_${appName.replace(/\s+/g, '_')}_${ctx.cycle.startDate}.pdf`;
    doc.save(fileName);
    return true;
  } catch (err) {
    console.error('Error exporting to PDF:', err);
    throw err;
  }
}
