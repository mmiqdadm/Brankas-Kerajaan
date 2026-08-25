/**
 * Universal Indonesian Receipt Data Reconciler
 * Menyelaraskan harga kotor, diskon per-item, diskon global/voucher, pajak, dan total akhir belanja.
 */

export interface RawParsedReceiptItem {
  name?: string;
  qty?: number;
  price?: number;
  originalPrice?: number;
  discount?: number;
  category?: string;
  notes?: string;
}

export interface RawParsedReceipt {
  merchant?: string;
  merchantName?: string;
  store?: string;
  shopName?: string;
  date?: string;
  transactionDate?: string;
  totalAmount?: number;
  total?: number;
  amount?: number;
  grandTotal?: number;
  totalBayar?: number;
  suggestedCategory?: string;
  category?: string;
  notes?: string;
  totalDiscount?: number;
  andaHemat?: number;
  items?: RawParsedReceiptItem[];
}

export interface ReconciledReceiptItem {
  id: string;
  name: string;
  qty: number;
  price: number;
  originalPrice?: number;
  discount?: number;
  category: string;
  notes: string;
}

export interface ReconciledReceipt {
  merchant: string;
  merchantName: string;
  date: string;
  totalAmount: number;
  amount: number;
  grossAmount: number;
  totalDiscount: number;
  suggestedCategory: string;
  category: string;
  notes: string;
  items: ReconciledReceiptItem[];
}

export function reconcileReceiptData(
  raw: RawParsedReceipt,
  existingCategories: string[] = []
): ReconciledReceipt {
  const merchant = String(
    raw.merchant || raw.merchantName || raw.store || raw.shopName || 'Belanja Struk'
  ).trim();

  const defaultCategory =
    raw.suggestedCategory || raw.category || existingCategories[0] || 'Belanja Dapur & Makan';

  // 1. Tentukan tanggal transaksi
  let date = String(raw.date || raw.transactionDate || '').trim();
  if (!date || !date.match(/^\d{4}-\d{2}-\d{2}$/)) {
    // Normalisasi jika format DD-MM-YYYY atau DD.MM.YY
    const dmyMatch = date.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{2,4})/);
    if (dmyMatch) {
      const day = dmyMatch[1].padStart(2, '0');
      const month = dmyMatch[2].padStart(2, '0');
      let year = dmyMatch[3];
      if (year.length === 2) year = `20${year}`;
      date = `${year}-${month}-${day}`;
    } else {
      date = new Date().toISOString().split('T')[0];
    }
  }

  // 2. Tentukan Total Akhir Resmi Belanja (Total Bersih / Net Pay)
  const officialTotal = Math.max(
    0,
    Number(
      raw.totalAmount ?? raw.total ?? raw.amount ?? raw.grandTotal ?? raw.totalBayar ?? 0
    )
  );

  let rawItems = Array.isArray(raw.items) ? [...raw.items] : [];

  // Jika tidak ada item tapi ada totalAmount, buat 1 item default
  if (rawItems.length === 0 && officialTotal > 0) {
    rawItems = [
      {
        name: merchant,
        qty: 1,
        price: officialTotal,
        category: defaultCategory,
        notes: raw.notes || '',
      },
    ];
  }

  // 3. Normalisasi item per baris: Pisahkan harga kotor, diskon per item, dan harga bersih
  let totalCalculatedDiscount = 0;
  let items: ReconciledReceiptItem[] = rawItems.map((it, idx) => {
    const name = String(it.name || `Item ${idx + 1}`).trim();
    const qty = Math.max(1, Number(it.qty || 1));
    const grossPrice = Number(it.originalPrice || it.price || 0);
    const itemDiscount = Math.max(0, Number(it.discount || 0));

    let netPrice = Number(it.price || 0);

    // Jika harga asli ada dan diskon ada, pastikan netPrice sudah dikurangi diskon
    if (grossPrice > 0 && itemDiscount > 0) {
      if (netPrice === grossPrice || netPrice <= 0) {
        netPrice = Math.max(0, grossPrice - itemDiscount);
      }
    }

    if (itemDiscount > 0) {
      totalCalculatedDiscount += itemDiscount;
    }

    let notes = it.notes || '';
    if (itemDiscount > 0 && !notes.includes('Diskon')) {
      notes = notes
        ? `${notes} • Diskon Rp ${itemDiscount.toLocaleString('id-ID')}`
        : `Diskon Rp ${itemDiscount.toLocaleString('id-ID')}`;
    }

    return {
      id: `item_${Date.now()}_${idx}`,
      name,
      qty,
      price: netPrice,
      originalPrice: grossPrice > netPrice ? grossPrice : undefined,
      discount: itemDiscount > 0 ? itemDiscount : undefined,
      category: it.category || defaultCategory,
      notes,
    };
  });

  // 4. Rekonsiliasi Matematika: Cek selisih Total Item vs Total Akhir Struk
  const sumItems = items.reduce((s, it) => s + (Number(it.price) || 0), 0);
  const grossSum = items.reduce(
    (s, it) => s + (Number(it.originalPrice || it.price) || 0),
    0
  );

  let finalTotal = officialTotal > 0 ? officialTotal : sumItems;

  // Jika ada selisih antara penjumlahan item dan total akhir resmi (misal ada Diskon Global / Voucher Rp 8.000):
  if (officialTotal > 0 && sumItems > 0 && sumItems !== officialTotal) {
    const diff = sumItems - officialTotal;

    if (diff > 0) {
      // Ada potongan tambahan (voucher / hemat / promo global) sebesar `diff`
      totalCalculatedDiscount += diff;

      // Distribusikan diskon global ini secara proporsional ke item-item yang memiliki harga > 0
      const eligibleItems = items.filter((it) => it.price > 0);
      const eligibleSum = eligibleItems.reduce((s, it) => s + it.price, 0);

      if (eligibleSum > 0) {
        let distributed = 0;
        eligibleItems.forEach((it, i) => {
          if (i === eligibleItems.length - 1) {
            // Sisa pembulatan ke item terakhir
            const portion = diff - distributed;
            it.price = Math.max(0, it.price - portion);
            it.discount = (it.discount || 0) + portion;
            it.notes = it.notes
              ? `${it.notes} • Promo Struk Rp ${portion.toLocaleString('id-ID')}`
              : `Promo Struk Rp ${portion.toLocaleString('id-ID')}`;
          } else {
            const ratio = it.price / eligibleSum;
            const portion = Math.round(diff * ratio);
            it.price = Math.max(0, it.price - portion);
            it.discount = (it.discount || 0) + portion;
            distributed += portion;
            it.notes = it.notes
              ? `${it.notes} • Promo Struk Rp ${portion.toLocaleString('id-ID')}`
              : `Promo Struk Rp ${portion.toLocaleString('id-ID')}`;
          }
        });
      }
    } else if (diff < 0) {
      // Ada biaya tambahan yang belum masuk baris item (misal Pajak Restoran PB1 10% atau Service Charge)
      const extraFee = Math.abs(diff);
      items.push({
        id: `item_${Date.now()}_tax_fee`,
        name: 'Pajak PB1 / Biaya Layanan / Pembulatan',
        qty: 1,
        price: extraFee,
        originalPrice: undefined,
        discount: undefined,
        category: defaultCategory,
        notes: `Penyesuaian total struk Rp ${extraFee.toLocaleString('id-ID')}`,
      });
    }
  }

  // 5. Pastikan semua item gratis (price === 0) memiliki catatan yang jelas
  items.forEach((it) => {
    if (it.price === 0) {
      it.notes = it.notes ? `${it.notes} (Gratis / 100% Promo)` : 'Gratis / 100% Promo';
    }
  });

  return {
    merchant,
    merchantName: merchant,
    date,
    totalAmount: finalTotal,
    amount: finalTotal,
    grossAmount: grossSum > finalTotal ? grossSum : finalTotal,
    totalDiscount: totalCalculatedDiscount,
    suggestedCategory: defaultCategory,
    category: defaultCategory,
    notes: raw.notes || (totalCalculatedDiscount > 0 ? `Hemat Rp ${totalCalculatedDiscount.toLocaleString('id-ID')}` : ''),
    items,
  };
}
