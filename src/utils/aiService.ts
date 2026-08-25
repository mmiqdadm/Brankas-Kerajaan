import { GoogleGenAI, Type } from '@google/genai';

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
function getClientApiKey(): string | null {
  try {
    const meta = import.meta as any;
    if (meta && meta.env) {
      const viteKey = meta.env.VITE_GEMINI_API_KEY || meta.env.GEMINI_API_KEY;
      if (viteKey) return viteKey;
    }
    if (typeof localStorage !== 'undefined') {
      const storedKey = localStorage.getItem('gemini_api_key');
      if (storedKey) return storedKey;
    }
  } catch (_e) {
    // ignore
  }
  return null;
}

/**
 * Scan receipt with backend API and client-side fallback
 */
export async function scanReceiptWithAI(
  imageBase64: string,
  existingCategories: string[] = []
): Promise<any> {
  const cleanBase64 = imageBase64.replace(/^data:image\/[a-z0-9.+_-]+;base64,/, '');

  // 1. Attempt Backend Express Route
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
        return resData.data || resData.receiptData;
      }
      if (resData.error && !resData.error.includes('Unexpected token')) {
        throw new Error(resData.error);
      }
    }
  } catch (backendErr: any) {
    // If it was an explicit business error from backend, rethrow it
    if (backendErr.message && !backendErr.message.includes('Unexpected token') && !backendErr.message.includes('JSON')) {
      console.warn('Backend returned error:', backendErr.message);
    }
  }

  // 2. Client-side Fallback using @google/genai directly in browser
  const clientKey = getClientApiKey();
  if (clientKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: clientKey });
      const promptText = `Anda adalah asisten AI akuntansi rumah tangga Indonesia yang membaca foto struk / nota belanja fisik maupun digital.
Ekstrak informasi toko serta RINCIAN SETIAP ITEM BARANG/JASA yang dibeli secara terpisah dalam format JSON murni.
Daftar Kategori: ${existingCategories.join(', ') || 'Belanja Dapur & Makan, Tagihan & Utilitas, Transportasi & Bensin, Cicilan & Tempat Tinggal, Anak & Pendidikan, Kesehatan & Skincare, Jajan & Hiburan, Sedekah & Zakat, Perbaikan & Darurat, Lain-lain'}.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            { inlineData: { data: cleanBase64, mimeType: 'image/jpeg' } },
            { text: promptText },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              merchant: { type: Type.STRING },
              date: { type: Type.STRING },
              totalAmount: { type: Type.NUMBER },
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
        },
      });

      const parsed = safeExtractJson(response.text || '{}');
      return parsed;
    } catch (clientErr: any) {
      console.error('Client-side Gemini failed:', clientErr);
    }
  }

  // 3. Informative Error Description
  throw new Error(
    'Server backend AI tidak dapat dihubungi atau mengembalikan halaman non-JSON. Pastikan Anda menjalankan aplikasi menggunakan perintah "npm run dev" (bukan vite biasa) dan pastikan GEMINI_API_KEY sudah terisi di file .env.'
  );
}

/**
 * AI Financial Analysis with fallback
 */
export async function analyzeFinancialWithAI(financialData: any): Promise<any> {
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
      throw err;
    }
  }

  throw new Error(
    'Server backend AI belum aktif. Jalankan server dengan perintah "npm run dev" dan pastikan GEMINI_API_KEY sudah disetel.'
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
      throw err;
    }
  }

  throw new Error(
    'Server backend AI belum aktif. Jalankan server dengan perintah "npm run dev" dan pastikan GEMINI_API_KEY sudah disetel.'
  );
}
