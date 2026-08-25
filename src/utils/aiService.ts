import { GoogleGenAI, Type } from '@google/genai';
import { reconcileReceiptData } from './receiptReconciler';

const PRIMARY_MODEL = 'gemini-3.1-flash-lite';
const FALLBACK_MODEL = 'gemini-3.6-flash';

// Safe helper to extract and parse JSON from API response or AI text
function safeExtractJson(text: string): any {
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch (_e) {
    const cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch (_e2) {
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (match) {
        return JSON.parse(match[0]);
      }
      throw new Error('Respon AI tidak dapat diuraikan sebagai format JSON');
    }
  }
}

// Get client-side Gemini API key if available
export function getClientApiKey(): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      const storedKey = localStorage.getItem('gemini_api_key');
      if (storedKey && storedKey.trim()) return storedKey.trim();
    }
    const meta = import.meta as any;
    if (meta && meta.env) {
      const viteKey = meta.env.VITE_GEMINI_API_KEY || meta.env.GEMINI_API_KEY;
      if (viteKey && viteKey.trim()) return viteKey.trim();
    }
  } catch (_e) {
    // ignore
  }
  return null;
}

export function validateGeminiApiKey(key: string): { valid: boolean; message: string } {
  const clean = key.trim();
  if (!clean) {
    return { valid: false, message: 'Kunci API kosong.' };
  }
  if (clean.length < 15) {
    return { valid: false, message: 'Panjang API Key terlalu pendek.' };
  }
  return { valid: true, message: 'Format API Key terdeteksi.' };
}

/**
 * Test connection to Gemini API using Gemini 3.1 Flash Lite
 */
export async function testGeminiConnection(customKey?: string): Promise<{ success: boolean; message: string }> {
  const apiKey = customKey?.trim() || getClientApiKey();
  if (!apiKey) {
    return {
      success: false,
      message: 'Kunci API belum diisi. Masukkan API Key Gemini dari Google AI Studio.',
    };
  }

  const validation = validateGeminiApiKey(apiKey);
  if (!validation.valid) {
    return { success: false, message: validation.message };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    let response;
    try {
      response = await ai.models.generateContent({
        model: PRIMARY_MODEL,
        contents: 'Balas dengan 1 kata: OK',
      });
    } catch (_primaryErr) {
      response = await ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: 'Balas dengan 1 kata: OK',
      });
    }

    if (response.text) {
      return { success: true, message: `Koneksi ke Google Gemini AI (${PRIMARY_MODEL}) Berhasil! 🎉` };
    }
    return { success: false, message: 'Tidak menerima respon dari Gemini.' };
  } catch (err: any) {
    return { success: false, message: `Gagal: ${err.message || 'Kunci API tidak valid atau kuota habis.'}` };
  }
}

/**
 * Scan receipt with backend API and client-side fallback
 */
export async function scanReceiptWithAI(
  imageBase64: string,
  existingCategories: string[] = []
): Promise<any> {
  const cleanBase64 = imageBase64.replace(/^data:image\/[a-z0-9.+_-]+;base64,/, '');

  // 1. Attempt Backend Express / Serverless Route
  try {
    const response = await fetch('/api/gemini/scan-receipt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: cleanBase64,
        existingCategories,
      }),
    });

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const resData = await response.json();
      if (response.ok && (resData.success || resData.data || resData.receiptData)) {
        const raw = resData.data || resData.receiptData;
        return reconcileReceiptData(raw, existingCategories);
      }
      if (resData.error && !resData.error.includes('Unexpected token')) {
        throw new Error(resData.error);
      }
    }
  } catch (backendErr: any) {
    if (backendErr.message && !backendErr.message.includes('Unexpected token') && !backendErr.message.includes('JSON')) {
      console.warn('Backend returned error:', backendErr.message);
    }
  }

  // 2. Client-side Fallback using @google/genai directly in browser
  const clientKey = getClientApiKey();
  if (clientKey) {
    const keyVal = validateGeminiApiKey(clientKey);
    if (!keyVal.valid) {
      throw new Error(`Kunci API tidak valid: ${keyVal.message}`);
    }

    try {
      const ai = new GoogleGenAI({ apiKey: clientKey });
      const promptText = `Anda adalah asisten AI akuntansi rumah tangga Indonesia yang membaca foto struk / nota belanja fisik maupun digital (Indomaret, Alfamart, Superindo, Hypermart, SPBU, PLN, apotek, restoran, warung, toko obat, dsb).

Tugas Utama Anda: Ekstrak informasi toko serta RINCIAN SETIAP ITEM BARANG/JASA yang dibeli secara terpisah dalam format JSON murni.
Daftar Kategori: ${existingCategories.join(', ') || 'Belanja Dapur & Makan, Tagihan & Utilitas, Transportasi & Bensin, Cicilan & Tempat Tinggal, Anak & Pendidikan, Kesehatan & Skincare, Jajan & Hiburan, Sedekah & Zakat, Perbaikan & Darurat, Lain-lain'}.

ATURAN KRUSIAL STRUK & DISKON INDONESIA:
1. "totalAmount": TOTAL AKHIR BERSIH YANG DIBAYAR KONSUMEN (angka murni setelah semua diskon/voucher/hemat). Jika di struk tertulis TOTAL BELANJA 54.400 dan ANDA HEMAT 10.100, maka totalAmount adalah 54400.
2. "totalDiscount": Total penghematan diskon.
3. "items":
   - "originalPrice": Harga normal sebelum diskon (misal 5000).
   - "discount": Nilai potongan diskon item jika ada (misal baris DISKON: (1.100)).
   - "price": HARGA BERSIH SETELAH DISKON (misal 5000 - 1100 = 3900). Jika gratis isi 0.
   - GOLDEN RULE: Jumlah total seluruh price item harus seimbang dengan totalAmount!`;

      const contents = {
        parts: [
          { inlineData: { data: cleanBase64, mimeType: 'image/jpeg' } },
          { text: promptText },
        ],
      };

      const schemaConfig = {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            merchant: { type: Type.STRING },
            date: { type: Type.STRING },
            totalAmount: { type: Type.NUMBER },
            totalDiscount: { type: Type.NUMBER },
            suggestedCategory: { type: Type.STRING },
            notes: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  qty: { type: Type.NUMBER },
                  price: { type: Type.NUMBER },
                  originalPrice: { type: Type.NUMBER },
                  discount: { type: Type.NUMBER },
                  category: { type: Type.STRING },
                  notes: { type: Type.STRING },
                },
                required: ['name', 'price'],
              },
            },
          },
          required: ['merchant', 'totalAmount', 'items'],
        },
      };

      let response;
      try {
        response = await ai.models.generateContent({
          model: PRIMARY_MODEL,
          contents,
          config: schemaConfig,
        });
      } catch (_primaryErr) {
        response = await ai.models.generateContent({
          model: FALLBACK_MODEL,
          contents,
          config: schemaConfig,
        });
      }

      const parsed = safeExtractJson(response.text || '{}');
      return reconcileReceiptData(parsed, existingCategories);
    } catch (clientErr: any) {
      console.error('Client-side Gemini failed:', clientErr);
      throw new Error(`Gagal memproses struk dengan Gemini AI: ${clientErr.message || 'Periksa API Key Anda'}`);
    }
  }

  // 3. Informative Error Description
  throw new Error(
    'Kunci API Gemini belum dipasang di environment Vercel (GEMINI_API_KEY / VITE_GEMINI_API_KEY) atau file .env.'
  );
}

/**
 * AI Financial Analysis with fallback
 */
export async function analyzeFinancialWithAI(financialData: any): Promise<any> {
  // 1. Try Backend
  try {
    const response = await fetch('/api/gemini/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(financialData),
    });

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await response.json();
      if (response.ok && data.success && data.analysis) {
        return data.analysis;
      }
      throw new Error(data.error || 'Gagal memuat analisa AI');
    }
  } catch (err: any) {
    if (err.message && !err.message.includes('Unexpected token')) {
      // continue to client fallback
    }
  }

  // 2. Client Fallback
  const clientKey = getClientApiKey();
  if (clientKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: clientKey });
      const prompt = `Anda adalah Penasihat Keuangan Rumah Tangga Indonesia yang ramah, bijak, dan cerdas.
Berikut adalah data keuangan rumah tangga pengguna:
${JSON.stringify(financialData, null, 2)}
Berikan evaluasi kesehatan finansial dalam format JSON dengan properti: healthScore (0-100), status (Sehat/Waspada/Kritis), summary, keyInsights (array string), actionableTips (array string), funFacts (array string), burnRateEvaluation.`;

      let response;
      try {
        response = await ai.models.generateContent({
          model: PRIMARY_MODEL,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
          },
        });
      } catch (_e) {
        response = await ai.models.generateContent({
          model: FALLBACK_MODEL,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
          },
        });
      }

      return safeExtractJson(response.text || '{}');
    } catch (clientErr: any) {
      throw new Error(`Analisa AI gagal: ${clientErr.message}`);
    }
  }

  throw new Error(
    'Kunci API Gemini belum dipasang. Buka menu Pengaturan -> Konfigurasi AI untuk memasukkan API Key Anda.'
  );
}

/**
 * AI Chat Assistant with fallback
 */
export async function chatFinancialWithAI(
  message: string,
  history: any[],
  financialData: any
): Promise<string> {
  // 1. Try Backend
  try {
    const response = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history, financialData }),
    });

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await response.json();
      if (response.ok && data.success && data.reply) {
        return data.reply;
      }
      throw new Error(data.error || 'Gagal berkomunikasi dengan AI');
    }
  } catch (err: any) {
    if (err.message && !err.message.includes('Unexpected token')) {
      // continue to client fallback
    }
  }

  // 2. Client Fallback
  const clientKey = getClientApiKey();
  if (clientKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: clientKey });
      const prompt = `Anda adalah Asisten Keuangan Keluarga Pasangan Brankas Kerajaan.
Data Keuangan Siklus:
- Pemasukan: Rp ${financialData.income || 0}
- Pengeluaran: Rp ${financialData.expense || 0}
- Tabungan Bersih: Rp ${financialData.netSavings || 0}
- Nama Pasangan: ${financialData.profile?.partner1Name || 'Suami'} & ${financialData.profile?.partner2Name || 'Istri'}

Riwayat Chat:
${history.map((h: any) => `${h.role}: ${h.text || h.content}`).join('\n')}

User: ${message}`;

      let response;
      try {
        response = await ai.models.generateContent({
          model: PRIMARY_MODEL,
          contents: prompt,
        });
      } catch (_e) {
        response = await ai.models.generateContent({
          model: FALLBACK_MODEL,
          contents: prompt,
        });
      }

      return response.text || 'Maaf, saya tidak dapat merespon saat ini.';
    } catch (clientErr: any) {
      throw new Error(`Chatbot AI gagal: ${clientErr.message}`);
    }
  }

  throw new Error(
    'Kunci API Gemini belum dipasang. Buka menu Pengaturan -> Konfigurasi AI untuk memasukkan API Key Anda.'
  );
}
