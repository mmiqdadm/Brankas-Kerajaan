import express from "express";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { reconcileReceiptData } from "./src/utils/receiptReconciler";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Use high payload limit for receipt image uploads
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ extended: true, limit: "25mb" }));

// In-memory cloud sync store for household rooms (pair sharing)
interface SyncRoomData {
  roomCode: string;
  pinHash?: string;
  data: any;
  updatedAt: number;
  lastUpdatedBy?: string;
}

const syncRooms: Record<string, SyncRoomData> = {};

// Helper to initialize Gemini SDK safely
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is missing");
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// Preferred lightweight model for fast latency & high request limits
const PREFERRED_MODEL = "gemini-3.1-flash-lite";
const FALLBACK_MODEL = "gemini-3.6-flash";

// 1. Health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: Date.now() });
});

// Helper to safely extract JSON from Gemini text response (handling markdown code blocks if any)
function safeExtractJson(text: string): any {
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch (_e) {
    const cleaned = text.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
    try {
      return JSON.parse(cleaned);
    } catch (_e2) {
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (match) {
        return JSON.parse(match[0]);
      }
      throw new Error("Respon AI tidak dapat diuraikan sebagai format JSON");
    }
  }
}

// 2. Receipt Scan API with Gemini OCR & structured extraction
app.post("/api/gemini/scan-receipt", async (req, res) => {
  try {
    const { imageBase64, mimeType = "image/jpeg", existingCategories = [] } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ error: "No image provided" });
    }

    const ai = getGeminiClient();

    // Clean base64 string
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-z0-9.+_-]+;base64,/, "");

    const promptText = `Anda adalah asisten AI akuntansi rumah tangga Indonesia yang membaca foto struk / nota belanja fisik maupun digital (Indomaret, Alfamart, Superindo, Hypermart, SPBU, PLN, apotek, restoran, warung, toko obat, dsb).

Tugas Utama Anda: Analisis foto struk/nota ini dan ekstrak informasi toko serta RINCIAN SETIAP ITEM BARANG/JASA yang dibeli secara terpisah dalam format JSON murni.

Daftar Kategori Pengeluaran yang tersedia di aplikasi:
${existingCategories.join(", ") || "Belanja Dapur & Makan, Tagihan & Utilitas, Transportasi & Bensin, Cicilan & Tempat Tinggal, Anak & Pendidikan, Kesehatan & Skincare, Jajan & Hiburan, Sedekah & Zakat, Perbaikan & Darurat, Lain-lain"}.

ATURAN KRUSIAL STRUK & DISKON INDONESIA:
1. "merchant": Nama toko/merchant (misal: "Indomaret Fresh Colombo Sleman", "Alfamart", "Superindo", "Solaria").
2. "date": Tanggal transaksi format YYYY-MM-DD (misal: "2025-08-15").
3. "totalAmount": TOTAL AKHIR BERSIH YANG DIBAYAR KONSUMEN (angka murni setelah semua diskon, potongan voucher, pembulatan, dan pajak).
   PENTING:
   Jika di struk tertulis:
   - Subtotal / Total Kotor: 64.500
   - DISKON / ANDA HEMAT: 10.100
   - TOTAL BELANJA / BAYAR / NON TUNAI: 54.400
   Maka "totalAmount" WAJIB diisi 54400 (BUKAN 64500!).
4. "totalDiscount": Total penghematan / total diskon struk (misal: 10100).
5. "suggestedCategory": Kategori pengeluaran umum.
6. "notes": Catatan struk seperti metode pembayaran atau nomor bon.
7. "items": DAFTAR LENGKAP SEMUA BARANG:
   - "name": Nama barang jelas dan rapi.
   - "qty": Jumlah kuantitas.
   - "originalPrice": Harga sebelum diskon (misal 5000).
   - "discount": Nilai potongan diskon pada item tersebut jika ada (misal baris DISKON: (1.100)).
   - "price": HARGA BERSIH SETELAH DISKON (misal 5000 - 1100 = 3900). Jika diskon 100% (gratis), isi 0.
   - "category": Kategori khusus untuk item ini dipilih dari daftar kategori.
   - "notes": Keterangan tambahan (misal: "Diskon Rp 1.100").
   - GOLDEN RULE: Jumlah total seluruh price item harus pas dan seimbang dengan totalAmount!`;

    let response;
    try {
      response = await ai.models.generateContent({
        model: PREFERRED_MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                data: cleanBase64,
                mimeType: mimeType,
              },
            },
            {
              text: promptText,
            },
          ],
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              merchant: { type: Type.STRING, description: "Nama toko atau merchant" },
              date: { type: Type.STRING, description: "Tanggal transaksi YYYY-MM-DD" },
              totalAmount: { type: Type.NUMBER, description: "Total akhir pembayaran bersih setelah diskon" },
              totalDiscount: { type: Type.NUMBER, description: "Total potongan diskon / Anda Hemat" },
              suggestedCategory: { type: Type.STRING, description: "Kategori pengeluaran umum" },
              notes: { type: Type.STRING, description: "Catatan penting dari struk" },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING, description: "Nama barang yang dibeli" },
                    qty: { type: Type.NUMBER, description: "Jumlah kuantitas" },
                    price: { type: Type.NUMBER, description: "Harga bersih item setelah diskon" },
                    originalPrice: { type: Type.NUMBER, description: "Harga sebelum diskon jika ada" },
                    discount: { type: Type.NUMBER, description: "Nominal potongan diskon pada item" },
                    category: { type: Type.STRING, description: "Kategori khusus untuk item ini" },
                    notes: { type: Type.STRING, description: "Catatan item atau keterangan diskon" },
                  },
                  required: ["name", "price"],
                },
              },
            },
            required: ["merchant", "totalAmount", "items"],
          },
        },
      });
    } catch (primaryErr: any) {
      console.warn("Primary model failed, trying fallback model:", primaryErr?.message);
      response = await ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                data: cleanBase64,
                mimeType: mimeType,
              },
            },
            {
              text: promptText,
            },
          ],
        },
        config: {
          responseMimeType: "application/json",
        },
      });
    }

    const text = response.text || "{}";
    const rawParsed = safeExtractJson(text);

    // Apply rigorous Indonesian receipt reconciliation engine
    const reconciledData = reconcileReceiptData(rawParsed, existingCategories);

    return res.json({
      success: true,
      data: reconciledData,
      receiptData: reconciledData,
    });
  } catch (error: any) {
    console.error("Error scanning receipt:", error);
    return res.status(500).json({
      error: "Gagal menganalisa struk. Pastikan foto struk terlihat jelas dan coba lagi.",
      details: error.message,
    });
  }
});

// 3. Quick AI Analysis & Trivia Button API
app.post("/api/gemini/analyze", async (req, res) => {
  try {
    const bodyData = req.body.financialData || req.body;
    if (!bodyData) {
      return res.status(400).json({ error: "Missing financialData" });
    }

    const ai = getGeminiClient();

    const prompt = `Anda adalah Penasihat Keuangan Rumah Tangga Indonesia yang ramah, bijak, cerdas, dan menyenangkan.
Berikut adalah data keuangan rumah tangga pengguna untuk siklus berjalan saat ini:
${JSON.stringify(bodyData, null, 2)}

Tolong berikan analisa komprehensif, actionable, dan fun dalam format JSON:
1. "healthScore": Skor kesehatan keuangan dari 1 sampai 100 (contoh: 85) berdasarkan rasio tabungan, kontrol pengeluaran, dan kepatuhan batasan budget.
2. "status": Label singkat status keuangan (contoh: "Sangat Sehat", "Cukup Baik", "Perlu Waspada", "Boros di Awal Siklus").
3. "summary": Ringkasan kondisi keuangan 2 kalimat yang memberi kejelasan dan semangat.
4. "keyInsights": Array berisi 3-4 poin analisa tajam mengenai kebiasaan belanja, pos pengeluaran terbesar, dan kondisi kas.
5. "actionableTips": Array berisi 3 saran praktis & realistis untuk berhemat atau mengoptimalkan sisa siklus ini.
6. "funFacts": Array berisi 2 trivia/fakta unik atau analogi lucu yang positif terkait angka pengeluaran mereka (misal: "Pengeluaran kopi kalian setara dengan tiket liburan ke Bandung!").
7. "burnRateEvaluation": Analisa 2 kalimat tentang kecepatan pengeluaran (burn rate) dan apakah diperkirakan aman hingga tanggal gajian berikutnya.`;

    let response;
    try {
      response = await ai.models.generateContent({
        model: PREFERRED_MODEL,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              healthScore: { type: Type.NUMBER },
              status: { type: Type.STRING },
              summary: { type: Type.STRING },
              keyInsights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              actionableTips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              funFacts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              burnRateEvaluation: { type: Type.STRING },
            },
            required: ["healthScore", "status", "summary", "keyInsights", "actionableTips", "funFacts", "burnRateEvaluation"],
          },
        },
      });
    } catch (e) {
      response = await ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: prompt,
        config: { responseMimeType: "application/json" },
      });
    }

    const text = response.text || "{}";
    const rawParsed = safeExtractJson(text);

    const normalizedAnalysis = {
      healthScore: Number(rawParsed.healthScore || 75),
      status: rawParsed.status || rawParsed.statusLabel || "Kondisi Baik",
      summary: rawParsed.summary || "Arus kas keluarga terpantau aktif dan terkendali.",
      keyInsights: Array.isArray(rawParsed.keyInsights)
        ? rawParsed.keyInsights
        : Array.isArray(rawParsed.quickInsights)
        ? rawParsed.quickInsights
        : ["Pengeluaran berjalan sesuai rencana."],
      actionableTips: Array.isArray(rawParsed.actionableTips)
        ? rawParsed.actionableTips
        : ["Pantau pos pengeluaran harian."],
      funFacts: Array.isArray(rawParsed.funFacts) ? rawParsed.funFacts : [],
      burnRateEvaluation:
        rawParsed.burnRateEvaluation ||
        rawParsed.forecastAnalysis ||
        "Pengeluaran berada dalam batas aman menuju akhir siklus.",
    };

    return res.json({
      success: true,
      data: normalizedAnalysis,
      analysis: normalizedAnalysis,
    });
  } catch (error: any) {
    console.error("Error in AI analysis:", error);
    return res.status(500).json({ error: "Gagal menganalisa keuangan", details: error.message });
  }
});

// 4. Financial AI Chatbot API
app.post("/api/gemini/chat", async (req, res) => {
  try {
    const { message, history = [], financialContext } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    const ai = getGeminiClient();

    const systemInstruction = `Anda adalah 'KeluargaCerdas AI' - asisten keuangan pribadi khusus untuk pasangan dan keluarga rumah tangga.
Anda memiliki akses ke data ringkasan keuangan rumah tangga pengguna berikut ini:
${JSON.stringify(financialContext || {}, null, 2)}

Prinsip komunikasi Anda:
1. Ramah, empatik, praktis, mengerti budaya dan kebiasaan finansial keluarga Indonesia (misal: belanja pasar vs supermarket, arisan, cicilan, dana darurat, dompet digital, tgl gajian 26).
2. Jawaban ringkas, terstruktur, gunakan poin-poin jika menjelaskan langkah atau data.
3. Selalu sebut nominal dalam format Rupiah (misal Rp 150.000).
4. Jika ditanya tentang data spesifik (misal pengeluaran minggu ini, sisa saldo bank, atau tagihan), cari dan hitung dari konteks keuangan yang diberikan.
5. Beri dorongan motivasi keuangan yang positif tanpa menghakimi.`;

    const chatHistory = history.map((h: any) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.text || h.content || "" }],
    }));

    const chat = ai.chats.create({
      model: PREFERRED_MODEL,
      history: chatHistory,
      config: {
        systemInstruction,
      },
    });

    const result = await chat.sendMessage({ message });
    return res.json({ success: true, reply: result.text });
  } catch (error: any) {
    console.error("Error in AI chat:", error);
    return res.status(500).json({ error: "Chat error", details: error.message });
  }
});

// 5. Cloud Sync APIs (Pair Room Sharing)
const handleSyncPush = (req: any, res: any) => {
  const { roomCode, pinHash, payload, sender } = req.body || {};
  if (!roomCode || !payload) {
    return res.status(400).json({ success: false, error: "roomCode and payload are required" });
  }

  const cleanCode = String(roomCode).trim().toUpperCase();
  const existing = syncRooms[cleanCode];

  if (existing && existing.pinHash && pinHash && existing.pinHash !== pinHash) {
    return res.status(403).json({ success: false, error: "PIN sinkronisasi tidak cocok untuk ruangan ini" });
  }

  syncRooms[cleanCode] = {
    roomCode: cleanCode,
    pinHash: pinHash || existing?.pinHash,
    data: payload,
    updatedAt: Date.now(),
    lastUpdatedBy: sender || "Pasangan",
  };

  return res.json({
    success: true,
    message: "Data berhasil disinkronkan ke cloud bersama",
    updatedAt: syncRooms[cleanCode].updatedAt,
  });
};

const handleSyncPull = (req: any, res: any) => {
  const roomCodeParam = req.params.roomCode || req.query.roomCode || req.query.code;
  const roomCode = String(roomCodeParam || "").trim().toUpperCase();
  const pinHash = req.query.pinHash as string;
  const since = Number(req.query.since || 0);

  if (!roomCode) {
    return res.status(400).json({ success: false, error: "roomCode parameter is required" });
  }

  const room = syncRooms[roomCode];
  if (!room) {
    return res.json({ success: true, exists: false, data: null, message: "Ruangan belum ada data" });
  }

  if (room.pinHash && pinHash && room.pinHash !== pinHash) {
    return res.status(403).json({ success: false, error: "PIN akses ruangan salah" });
  }

  if (since > 0 && Number(room.updatedAt || 0) <= since) {
    return res.json({
      success: true,
      exists: true,
      unchanged: true,
      updatedAt: room.updatedAt,
      lastUpdatedBy: room.lastUpdatedBy,
    });
  }

  return res.json({
    success: true,
    exists: true,
    unchanged: false,
    data: room.data,
    updatedAt: room.updatedAt,
    lastUpdatedBy: room.lastUpdatedBy,
  });
};

app.post("/api/sync", handleSyncPush);
app.post("/api/sync/push", handleSyncPush);
app.get("/api/sync", handleSyncPull);
app.get("/api/sync/pull/:roomCode", handleSyncPull);

app.post("/api/sync/check-room", (req, res) => {
  const { roomCode } = req.body;
  if (!roomCode) {
    return res.status(400).json({ error: "Room code required" });
  }
  const cleanCode = String(roomCode).trim().toUpperCase();
  const room = syncRooms[cleanCode];
  return res.json({
    exists: !!room,
    hasPin: !!room?.pinHash,
    updatedAt: room?.updatedAt || null,
  });
});

// Vite middleware setup
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server Keuangan Rumah Tangga running on http://0.0.0.0:${PORT}`);
  });
}

if (process.env.VERCEL !== "1") {
  start();
}

export default app;
