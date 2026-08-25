import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useFinancial } from '../../context/FinancialContext';
import { formatRupiah, formatShortRupiah } from '../../utils/formatters';
import { compressImageFile } from '../../utils/imageCompressor';
import {
  X,
  Camera,
  Upload,
  Sparkles,
  Check,
  RefreshCw,
  AlertCircle,
  ShoppingBag,
  Plus,
  Trash2,
  Layers,
  FileText,
  Calendar,
  Wallet as WalletIcon,
  User,
  Tag,
  Store,
  Info,
} from 'lucide-react';

interface EditableReceiptItem {
  id: string;
  name: string;
  price: number | string;
  qty: number;
  originalPrice?: number;
  discount?: number;
  categoryId: string;
  notes?: string;
  selected: boolean;
}

export const ReceiptScannerModal: React.FC = () => {
  const {
    isReceiptModalOpen,
    setIsReceiptModalOpen,
    categories,
    wallets,
    profile,
    addTransaction,
    addMultipleTransactions,
  } = useFinancial();

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isCompressing, setIsCompressing] = useState(false);

  // Split vs Single mode toggle (default: 'split' as requested)
  const [splitMode, setSplitMode] = useState<'split' | 'single'>('split');

  // Common Header fields
  const [merchant, setMerchant] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedWalletId, setSelectedWalletId] = useState('');
  const [payer, setPayer] = useState(profile.partner1Name || 'Suami');
  const [generalNotes, setGeneralNotes] = useState('');

  // Itemized list for split mode
  const [items, setItems] = useState<EditableReceiptItem[]>([]);

  // Single transaction amount & category (for single mode)
  const [singleAmount, setSingleAmount] = useState<number | string>('');
  const [singleCategoryId, setSingleCategoryId] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  const defaultExpenseCategoryId = useMemo(
    () => expenseCategories[0]?.id || '',
    [expenseCategories]
  );

  // Helper to match category name to existing category ID
  const matchCategoryId = (suggestedCatName?: string, itemName?: string): string => {
    if (!suggestedCatName && !itemName) return defaultExpenseCategoryId;

    const query1 = (suggestedCatName || '').toLowerCase().trim();
    const query2 = (itemName || '').toLowerCase().trim();

    // 1. Direct match with suggested category
    if (query1) {
      const found = expenseCategories.find(
        (c) =>
          c.name.toLowerCase().includes(query1) ||
          query1.includes(c.name.toLowerCase())
      );
      if (found) return found.id;
    }

    // 2. Keyword heuristic match based on item name
    if (query2) {
      if (
        query2.includes('lip') ||
        query2.includes('skincare') ||
        query2.includes('shampoo') ||
        query2.includes('sabun') ||
        query2.includes('obat') ||
        query2.includes('vitamin') ||
        query2.includes('pasta gigi') ||
        query2.includes('parfum')
      ) {
        const healthCat = expenseCategories.find((c) =>
          c.name.toLowerCase().includes('kesehatan') || c.name.toLowerCase().includes('skincare')
        );
        if (healthCat) return healthCat.id;
      }

      if (
        query2.includes('baby') ||
        query2.includes('bayi') ||
        query2.includes('popok') ||
        query2.includes('pampers') ||
        query2.includes('susu anak') ||
        query2.includes('buku')
      ) {
        const childCat = expenseCategories.find((c) =>
          c.name.toLowerCase().includes('anak') || c.name.toLowerCase().includes('pendidikan')
        );
        if (childCat) return childCat.id;
      }

      if (
        query2.includes('bensin') ||
        query2.includes('pertalite') ||
        query2.includes('pertamax') ||
        query2.includes('solar') ||
        query2.includes('parkir') ||
        query2.includes('toll')
      ) {
        const transCat = expenseCategories.find((c) =>
          c.name.toLowerCase().includes('transportasi') || c.name.toLowerCase().includes('bensin')
        );
        if (transCat) return transCat.id;
      }

      if (
        query2.includes('kopi') ||
        query2.includes('snack') ||
        query2.includes('es krim') ||
        query2.includes('chiki') ||
        query2.includes('biskuit') ||
        query2.includes('wafer')
      ) {
        const snackCat = expenseCategories.find((c) =>
          c.name.toLowerCase().includes('jajan') || c.name.toLowerCase().includes('hiburan')
        );
        if (snackCat) return snackCat.id;
      }
    }

    return defaultExpenseCategoryId;
  };

  useEffect(() => {
    if (isReceiptModalOpen) {
      setImagePreview(null);
      setErrorMessage('');
      setSplitMode('split');
      setSelectedWalletId(wallets[0]?.id || '');
      setPayer(profile.partner1Name || 'Suami');
      setItems([]);
      setMerchant('');
      setGeneralNotes('');
      setSingleAmount('');
      setSingleCategoryId(defaultExpenseCategoryId);
    } else {
      stopCamera();
    }
  }, [isReceiptModalOpen, wallets, profile, defaultExpenseCategoryId]);

  const startCamera = async () => {
    try {
      setErrorMessage('');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraActive(true);
    } catch (err) {
      console.error(err);
      setErrorMessage('Tidak dapat mengakses kamera. Silakan pilih opsi upload file foto.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const capturePhoto = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    const maxDimension = 1024;
    let width = video.videoWidth || 640;
    let height = video.videoHeight || 480;

    if (width > maxDimension || height > maxDimension) {
      if (width > height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
      setImagePreview(dataUrl);
      stopCamera();
      analyzeReceipt(dataUrl);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsCompressing(true);
      const { dataUrl } = await compressImageFile(file, {
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 0.75,
      });
      setImagePreview(dataUrl);
      stopCamera();
      analyzeReceipt(dataUrl);
    } catch (err) {
      console.error('File compression error:', err);
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        setImagePreview(dataUrl);
        stopCamera();
        analyzeReceipt(dataUrl);
      };
      reader.readAsDataURL(file);
    } finally {
      setIsCompressing(false);
    }
  };

  const analyzeReceipt = async (base64Image: string) => {
    try {
      setIsAnalyzing(true);
      setErrorMessage('');

      const existingCatNames = expenseCategories.map((c) => c.name);

      const response = await fetch('/api/gemini/scan-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64Image,
          existingCategories: existingCatNames,
        }),
      });

      const resData = await response.json();

      if (!response.ok || !resData.success) {
        throw new Error(resData.error || 'Gagal membaca struk dengan AI');
      }

      const receiptData = resData.data || resData.receiptData || {};

      const detectedMerchant =
        receiptData.merchant ||
        receiptData.merchantName ||
        receiptData.store ||
        'Belanja Struk';

      const detectedDate =
        receiptData.date || new Date().toISOString().split('T')[0];

      const detectedTotal = Number(
        receiptData.totalAmount || receiptData.amount || 0
      );

      setMerchant(detectedMerchant);
      setDate(detectedDate);
      setSingleAmount(detectedTotal > 0 ? detectedTotal : '');
      setGeneralNotes(receiptData.notes || '');

      const defaultMatchedCatId = matchCategoryId(
        receiptData.suggestedCategory || receiptData.category
      );
      setSingleCategoryId(defaultMatchedCatId);

      // Parse individual items
      const rawItems = Array.isArray(receiptData.items) ? receiptData.items : [];
      if (rawItems.length > 0) {
        const formattedItems: EditableReceiptItem[] = rawItems.map(
          (it: any, index: number) => {
            const itemCatId = matchCategoryId(it.category, it.name);
            const itemPrice = Number(it.price || it.amount || 0);
            return {
              id: `item_${Date.now()}_${index}`,
              name: String(it.name || `Item ${index + 1}`).trim(),
              price: itemPrice > 0 ? itemPrice : '',
              qty: Number(it.qty || 1),
              originalPrice: it.originalPrice ? Number(it.originalPrice) : undefined,
              discount: it.discount ? Number(it.discount) : undefined,
              categoryId: itemCatId,
              notes: it.notes || '',
              selected: true,
            };
          }
        );
        setItems(formattedItems);
      } else {
        // Fallback single item
        setItems([
          {
            id: `item_${Date.now()}_0`,
            name: detectedMerchant,
            price: detectedTotal > 0 ? detectedTotal : '',
            qty: 1,
            categoryId: defaultMatchedCatId,
            notes: receiptData.notes || '',
            selected: true,
          },
        ]);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage(
        err.message || 'Gagal menganalisa struk. Anda tetap dapat memasukkan nominal manual.'
      );
      setMerchant('Belanja Struk');
      setItems([
        {
          id: `item_${Date.now()}_0`,
          name: 'Belanja Struk',
          price: '',
          qty: 1,
          categoryId: defaultExpenseCategoryId,
          notes: '',
          selected: true,
        },
      ]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Item manipulations
  const handleItemChange = (
    id: string,
    field: keyof EditableReceiptItem,
    val: any
  ) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, [field]: val } : it))
    );
  };

  const handleAddItem = () => {
    const newItem: EditableReceiptItem = {
      id: `item_${Date.now()}_${items.length}`,
      name: '',
      price: '',
      qty: 1,
      categoryId: defaultExpenseCategoryId,
      notes: '',
      selected: true,
    };
    setItems((prev) => [...prev, newItem]);
  };

  const handleDeleteItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleToggleSelectAll = (select: boolean) => {
    setItems((prev) => prev.map((it) => ({ ...it, selected: select })));
  };

  // Calculate sum of selected items in split mode
  const selectedItems = useMemo(
    () => items.filter((it) => it.selected),
    [items]
  );

  const totalSplitAmount = useMemo(() => {
    return selectedItems.reduce((sum, it) => sum + (Number(it.price) || 0), 0);
  }, [selectedItems]);

  const selectedWallet = wallets.find((w) => w.id === selectedWalletId);

  // Save handler
  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!selectedWalletId) {
      setErrorMessage('Pilih kantong belanja yang digunakan untuk memotong saldo.');
      return;
    }

    if (splitMode === 'split') {
      // 1. SPLIT MODE: Save each item as an individual transaction
      if (selectedItems.length === 0) {
        setErrorMessage('Pilih minimal 1 item untuk disimpan sebagai transaksi.');
        return;
      }

      for (const item of selectedItems) {
        const itemPrice = Number(item.price);
        if (!itemPrice || itemPrice <= 0) {
          setErrorMessage(`Nominal untuk item "${item.name || 'Barang'}" harus lebih dari 0.`);
          return;
        }
      }

      const txList = selectedItems.map((item) => {
        const cleanItemName = item.name.trim() || 'Item Belanja';
        const cleanMerchant = merchant.trim();
        const desc = cleanMerchant
          ? `${cleanItemName} (${cleanMerchant})`
          : cleanItemName;

        let noteText = `Struk ${cleanMerchant || 'Belanja'}`;
        if (item.qty > 1) {
          noteText += ` • ${item.qty} pcs`;
        }
        if (item.discount) {
          noteText += ` • Diskon ${formatShortRupiah(item.discount)}`;
        }
        if (item.notes) {
          noteText += ` • ${item.notes}`;
        }
        if (generalNotes) {
          noteText += ` • ${generalNotes}`;
        }

        return {
          type: 'expense' as const,
          amount: Number(item.price),
          description: desc,
          categoryId: item.categoryId || defaultExpenseCategoryId,
          sourceType: 'wallet' as const,
          sourceId: selectedWalletId,
          date: date,
          payer: payer,
          notes: noteText,
          receiptImage: imagePreview || undefined,
        };
      });

      const res = addMultipleTransactions(txList);
      if (!res.success) {
        setErrorMessage(res.error || 'Gagal menyimpan transaksi');
        return;
      }

      setIsReceiptModalOpen(false);
    } else {
      // 2. SINGLE MODE: Save aggregate total as 1 transaction
      const numAmount = Number(singleAmount);
      if (!numAmount || numAmount <= 0) {
        setErrorMessage('Nominal total harus lebih dari 0.');
        return;
      }

      // Combine item names into note summary
      const itemsSummary = items
        .filter((i) => i.name)
        .map((i) => `${i.name} (${formatShortRupiah(Number(i.price) || 0)})`)
        .join(', ');

      const combinedNote = [
        generalNotes,
        itemsSummary ? `Item: ${itemsSummary}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const res = addTransaction({
        type: 'expense',
        amount: numAmount,
        description: merchant.trim() || 'Belanja Struk',
        categoryId: singleCategoryId || defaultExpenseCategoryId,
        sourceType: 'wallet',
        sourceId: selectedWalletId,
        date: date,
        payer: payer,
        notes: combinedNote,
        receiptImage: imagePreview || undefined,
      });

      if (!res.success) {
        setErrorMessage(res.error || 'Gagal menyimpan transaksi');
        return;
      }

      setIsReceiptModalOpen(false);
    }
  };

  if (!isReceiptModalOpen) return null;

  return (
    <div
      id="receipt-modal-overlay"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
    >
      <div
        id="receipt-modal-content"
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[94dvh] sm:max-h-[90vh] overflow-hidden animate-fadeIn"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 shadow-sm border border-teal-100 dark:border-teal-900/50">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Scan Struk & Pecah Item AI
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  Gemini Flash
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pecah otomatis transaksi per barang dengan kategori masing-masing
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              setIsReceiptModalOpen(false);
            }}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* 1. Camera / Upload Screen */}
          {!imagePreview && (
            <div className="space-y-3">
              {isCameraActive ? (
                <div className="relative rounded-2xl overflow-hidden bg-black aspect-video flex items-center justify-center shadow-inner">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  <canvas ref={canvasRef} className="hidden" />

                  {/* Camera Controls */}
                  <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-4 z-10">
                    <button
                      type="button"
                      onClick={capturePhoto}
                      className="w-14 h-14 rounded-full bg-white text-emerald-600 flex items-center justify-center shadow-lg active:scale-95 transition-transform"
                      title="Ambil Foto Nota"
                    >
                      <div className="w-11 h-11 rounded-full border-2 border-emerald-600 flex items-center justify-center">
                        <Camera className="w-6 h-6" />
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-3.5 py-2 rounded-xl bg-slate-900/80 text-white text-xs font-semibold hover:bg-slate-900 backdrop-blur-sm"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="p-6 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-400 bg-slate-50 dark:bg-slate-900/50 flex flex-col items-center justify-center gap-2.5 group transition-all"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
                      <Camera className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Buka Kamera Foto
                    </span>
                    <span className="text-[11px] text-slate-400 text-center">
                      Foto langsung struk belanja fisik
                    </span>
                  </button>

                  <label className="p-6 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-400 bg-slate-50 dark:bg-slate-900/50 flex flex-col items-center justify-center gap-2.5 group transition-all cursor-pointer">
                    <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
                      <Upload className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Unggah File Foto Struk
                    </span>
                    <span className="text-[11px] text-slate-400 text-center">
                      Pilih dari galeri foto (JPG, PNG, WebP)
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* 2. Image Preview Banner */}
          {imagePreview && (
            <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm">
              <img
                src={imagePreview}
                alt="Preview Struk"
                className="w-14 h-16 object-cover rounded-xl shrink-0 shadow-sm border border-slate-200 dark:border-slate-700"
              />
              <div className="min-w-0 flex-1">
                {isAnalyzing || isCompressing ? (
                  <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400 text-xs font-semibold">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Gemini AI sedang membaca dan memecah rincian tiap item...</span>
                  </div>
                ) : (
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                      Struk Terbaca: {items.length} Item Ditemukan
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Setiap barang dapat disimpan ke kategori pengeluaran masing-masing.
                    </p>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setImagePreview(null);
                  setItems([]);
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0 transition-colors"
              >
                Foto Ulang
              </button>
            </div>
          )}

          {/* 3. Form Editor after Scanning */}
          {imagePreview && !isAnalyzing && (
            <form onSubmit={handleSave} className="space-y-4">
              {/* Header Info: Toko, Tanggal, Kantong, Pembayar */}
              <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                      <Store className="w-3.5 h-3.5 text-slate-400" />
                      Nama Toko / Merchant
                    </label>
                    <input
                      type="text"
                      required
                      value={merchant}
                      onChange={(e) => setMerchant(e.target.value)}
                      placeholder="Contoh: Alfamart Sukoraharjo"
                      className="w-full text-xs font-bold rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      Tanggal Transaksi
                    </label>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full text-xs font-semibold rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                      <WalletIcon className="w-3.5 h-3.5 text-teal-500" />
                      Potong Dari Kantong Belanja
                    </label>
                    <select
                      value={selectedWalletId}
                      onChange={(e) => setSelectedWalletId(e.target.value)}
                      className="w-full text-xs font-medium rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} (Saldo: {formatShortRupiah(w.balance)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      Pembayar / Pencatat
                    </label>
                    <select
                      value={payer}
                      onChange={(e) => setPayer(e.target.value)}
                      className="w-full text-xs font-medium rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500"
                    >
                      <option value={profile.partner1Name || 'Suami'}>
                        {profile.partner1Name || 'Suami'}
                      </option>
                      <option value={profile.partner2Name || 'Istri'}>
                        {profile.partner2Name || 'Istri'}
                      </option>
                      <option value={profile.childName || 'Anak'}>
                        {profile.childName || 'Anak'}
                      </option>
                      <option value="Bersama">Bersama</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Mode Switcher Tabs */}
              <div className="flex items-center justify-between gap-2 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setSplitMode('split')}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    splitMode === 'split'
                      ? 'bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>Pecah Tiap Item Terpisah</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    Rekomendasi
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSplitMode('single')}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    splitMode === 'single'
                      ? 'bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  <span>Gabung Jadi 1 Transaksi</span>
                </button>
              </div>

              {/* MODE 1: ITEM-BY-ITEM SPLIT VIEW */}
              {splitMode === 'split' ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Rincian Barang & Kategori ({items.length} Item)
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => handleToggleSelectAll(true)}
                        className="text-teal-600 dark:text-teal-400 hover:underline text-[11px] font-semibold"
                      >
                        Pilih Semua
                      </button>
                      <span className="text-slate-300 dark:text-slate-700">•</span>
                      <button
                        type="button"
                        onClick={handleAddItem}
                        className="text-teal-600 dark:text-teal-400 hover:underline text-[11px] font-bold flex items-center gap-0.5"
                      >
                        <Plus className="w-3 h-3" /> Tambah Item
                      </button>
                    </div>
                  </div>

                  {/* List of Individual Items */}
                  <div className="space-y-2.5 max-h-[38vh] overflow-y-auto pr-1">
                    {items.map((item, idx) => {
                      const itemCategory = categories.find((c) => c.id === item.categoryId);

                      return (
                        <div
                          key={item.id}
                          className={`p-3 rounded-2xl border transition-all ${
                            item.selected
                              ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 shadow-sm'
                              : 'bg-slate-50 dark:bg-slate-900/40 border-slate-100 dark:border-slate-800 opacity-60'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            {/* Checkbox */}
                            <input
                              type="checkbox"
                              checked={item.selected}
                              onChange={(e) =>
                                handleItemChange(item.id, 'selected', e.target.checked)
                              }
                              className="mt-1 w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 dark:border-slate-600 shrink-0 cursor-pointer"
                            />

                            {/* Item Main Data */}
                            <div className="flex-1 min-w-0 space-y-2">
                              {/* Row 1: Item Name & Price */}
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                <div className="flex-1 min-w-0">
                                  <input
                                    type="text"
                                    required={item.selected}
                                    placeholder="Nama barang / produk"
                                    value={item.name}
                                    onChange={(e) =>
                                      handleItemChange(item.id, 'name', e.target.value)
                                    }
                                    className="w-full text-xs font-bold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-slate-900 dark:text-white"
                                  />
                                </div>

                                <div className="w-full sm:w-36 shrink-0 flex items-center gap-1">
                                  <div className="relative flex-1">
                                    <span className="absolute left-2 top-1.5 text-[10px] font-bold text-slate-400">
                                      Rp
                                    </span>
                                    <input
                                      type="number"
                                      required={item.selected}
                                      min="1"
                                      placeholder="0"
                                      value={item.price}
                                      onChange={(e) =>
                                        handleItemChange(item.id, 'price', e.target.value)
                                      }
                                      className="w-full text-xs font-black rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 pl-7 pr-2 py-1.5 text-slate-900 dark:text-white text-right"
                                    />
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteItem(item.id)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                                    title="Hapus baris item"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              {/* Row 2: Category Selector & Info Badges */}
                              <div className="flex flex-wrap items-center gap-2">
                                <div className="flex-1 min-w-[180px]">
                                  <div className="flex items-center gap-1.5">
                                    <Tag className="w-3 h-3 text-slate-400 shrink-0" />
                                    <select
                                      value={item.categoryId}
                                      onChange={(e) =>
                                        handleItemChange(item.id, 'categoryId', e.target.value)
                                      }
                                      className="w-full text-[11px] font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1 text-slate-800 dark:text-slate-200"
                                    >
                                      {expenseCategories.map((c) => (
                                        <option key={c.id} value={c.id}>
                                          {c.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>

                                {item.discount ? (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                                    Disc -{formatShortRupiah(item.discount)}
                                  </span>
                                ) : null}

                                {item.qty > 1 && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                    {item.qty} pcs
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Summary of split transactions */}
                  <div className="p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900/60 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-teal-950 dark:text-teal-200">
                        {selectedItems.length} Transaksi Terpisah Akan Dibuat
                      </p>
                      <p className="text-[11px] text-teal-700 dark:text-teal-400">
                        Diproses ke pos pengeluaran masing-masing
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-black text-teal-800 dark:text-teal-300">
                        {formatRupiah(totalSplitAmount)}
                      </p>
                      {selectedWallet && (
                        <p className="text-[10px] text-teal-600 dark:text-teal-400">
                          Sisa saldo: {formatShortRupiah(selectedWallet.balance - totalSplitAmount)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* MODE 2: SINGLE AGGREGATE VIEW */
                <div className="space-y-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Total Nominal Belanja (Rp)
                      </label>
                      <input
                        type="number"
                        required
                        min="1"
                        placeholder="0"
                        value={singleAmount}
                        onChange={(e) => setSingleAmount(e.target.value)}
                        className="w-full text-sm font-black rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Kategori Pengeluaran
                      </label>
                      <select
                        value={singleCategoryId}
                        onChange={(e) => setSingleCategoryId(e.target.value)}
                        className="w-full text-xs font-medium rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                      >
                        {expenseCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Catatan Rincian Barang
                    </label>
                    <input
                      type="text"
                      placeholder="Daftar item belanjaan"
                      value={generalNotes}
                      onChange={(e) => setGeneralNotes(e.target.value)}
                      className="w-full text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              {/* Error Message */}
              {errorMessage && (
                <p className="text-xs text-rose-500 font-semibold p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {errorMessage}
                </p>
              )}

              {/* Modal Footer Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setIsReceiptModalOpen(false);
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>

                <button
                  id="btn-confirm-scanned-receipt"
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white shadow-md active:scale-95 transition-all flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {splitMode === 'split'
                    ? `Simpan ${selectedItems.length} Transaksi Terpisah (${formatShortRupiah(
                        totalSplitAmount
                      )})`
                    : `Simpan Transaksi (${formatShortRupiah(Number(singleAmount) || 0)})`}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
