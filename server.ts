import express from "express";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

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
const FALLBACK_MODEL = "gemini-3.7-flash";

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

    const promptText = `Anda adalah asisten AI akuntansi rumah tangga Indonesia yang sangat teliti membaca foto struk / nota belanja fisik maupun digital (Alfamart, Indomaret, Superindo, Hypermart, SPBU, PLN, apotek, restoran, warung, toko obat, dsb).

Tugas Anda: Analisis foto struk/nota ini dan ekstrak informasi toko serta RINCIAN SETIAP ITEM BARANG/JASA yang dibeli secara terpisah dalam format JSON murni.

Daftar Kategori Pengeluaran yang tersedia di aplikasi:
${existingCategories.join(", ") || "Belanja Dapur & Makan, Tagihan & Utilitas, Transportasi & Bensin, Cicilan & Tempat Tinggal, Anak & Pendidikan, Kesehatan & Skincare, Jajan & Hiburan, Sedekah & Zakat, Perbaikan & Darurat, Lain-lain"}.

Instruksi Ekstraksi Akurat:
1. "merchant": Nama toko/merchant (misal: "Alfamart SPBU Sukoraharjo", "Indomaret", "Apotek Kimia Farma", "Restoran Sederhana").
2. "date": Tanggal transaksi format YYYY-MM-DD (misal jika di struk tertulis "03-08-2026", ubah ke "2026-08-03"). Jika tahun tidak ada, asumsikan tahun 2026.
3. "totalAmount": Total akhir belanja yang harus dibayar (angka murni, setelah potongan diskon).
4. "suggestedCategory": Kategori umum untuk struk ini jika dirangkum secara global.
5. "notes": Catatan penting seperti metode pembayaran tunai/qris, kasir, atau nomor bon.
6. "items": DAFTAR LENGKAP SEMUA BARANG/PRODUK YANG DIBELI (PENTING! Pisahkan setiap baris barang secara individual):
   - "name": Nama barang yang jelas dan rapi (misal: "Lip Ice Strawberry 2", "Bedak My Baby Lovely 100g", "Minyak Goreng Sania 2L", "Pertalite").
   - "qty": Jumlah kuantitas barang (angka, default 1).
   - "price": Nominal harga akhir untuk item ini dalam Rupiah (angka murni). PENTING: Jika ada diskon khusus pada item tersebut (misal Lip Ice 31.300 diskon 8.400 = 22.900), masukkan HARGA BERSIH setelah diskon (22900) agar total semua item pas dengan total belanja akhir.
   - "originalPrice": Harga sebelum diskon jika ada (opsional, misal 31300).
   - "discount": Nilai potongan diskon untuk item ini jika ada (opsional, misal 8400).
   - "category": Kategori pengeluaran yang PALING COCOK KHUSUS UNTUK ITEM INI dipilih dari daftar kategori di atas!
     Contoh pencocokan kategori per item:
     * Lip balm, sabun cuci muka, shampoo, obat, vitamin -> "Kesehatan & Skincare"
     * Bedak bayi, popok, buku, pensil, susu anak -> "Anak & Pendidikan" (atau "Kesehatan & Skincare")
     * Telur, beras, sayur, daging, bumbu dapur, mie instan -> "Belanja Dapur & Makan"
     * Kopi botol, es krim, snack, biskuit, camilan -> "Jajan & Hiburan" (atau "Belanja Dapur & Makan")
     * Bensin, pertalite, pertamax, oli -> "Transportasi & Bensin"
     * Token listrik, pulsa, air PDAM -> "Tagihan & Utilitas"
   - "notes": Keterangan tambahan item jika ada (misal: "Diskon Promo Rp 8.400").`;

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
              totalAmount: { type: Type.NUMBER, description: "Total akhir pembayaran dalam Rupiah (setelah diskon)" },
              suggestedCategory: { type: Type.STRING, description: "Kategori pengeluaran umum" },
              notes: { type: Type.STRING, description: "Catatan penting dari struk" },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING, description: "Nama barang yang dibeli" },
                    qty: { type: Type.NUMBER, description: "Jumlah kuantitas" },
                    price: { type: Type.NUMBER, description: "Harga total bersih item setelah diskon" },
                    originalPrice: { type: Type.NUMBER, description: "Harga sebelum diskon jika ada" },
                    discount: { type: Type.NUMBER, description: "Nominal potongan diskon pada item" },
                    category: { type: Type.STRING, description: "Kategori khusus untuk item ini dari daftar kategori" },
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

    // Normalize keys to prevent any undefined reading errors on frontend
    const merchantName =
      rawParsed.merchant ||
      rawParsed.merchantName ||
      rawParsed.store ||
      rawParsed.shopName ||
      "Belanja Nota / Struk";

    const totalAmount = Number(
      rawParsed.totalAmount ?? rawParsed.total ?? rawParsed.amount ?? rawParsed.grandTotal ?? 0
    );

    const dateVal =
      rawParsed.date ||
      (rawParsed.transactionDate ? String(rawParsed.transactionDate) : new Date().toISOString().split("T")[0]);

    const suggestedCategory =
      rawParsed.suggestedCategory || rawParsed.category || "Belanja Dapur & Makan";

    // Clean and normalize items
    let items = Array.isArray(rawParsed.items) ? rawParsed.items : [];
    
    // If no items extracted but totalAmount exists, create 1 default item
    if (items.length === 0 && totalAmount > 0) {
      items = [
        {
          name: merchantName,
          qty: 1,
          price: totalAmount,
          category: suggestedCategory,
          notes: rawParsed.notes || "",
        },
      ];
    } else {
      items = items.map((it: any) => {
        const itemPrice = Number(it.price ?? it.amount ?? it.subtotal ?? 0);
        const itemQty = Number(it.qty ?? it.quantity ?? 1);
        const itemOrig = it.originalPrice ? Number(it.originalPrice) : undefined;
        const itemDisc = it.discount ? Number(it.discount) : undefined;
        return {
          name: String(it.name || "Item Belanja").trim(),
          qty: itemQty > 0 ? itemQty : 1,
          price: itemPrice > 0 ? itemPrice : (totalAmount > 0 ? totalAmount : 0),
          originalPrice: itemOrig,
          discount: itemDisc,
          category: it.category || it.suggestedCategory || suggestedCategory,
          notes: it.notes || (itemDisc ? `Diskon Rp ${itemDisc.toLocaleString('id-ID')}` : ""),
        };
      });
    }

    const notes = rawParsed.notes || "";

    const normalizedData = {
      merchant: merchantName,
      merchantName: merchantName,
      totalAmount: totalAmount,
      amount: totalAmount,
      date: dateVal,
      suggestedCategory: suggestedCategory,
      category: suggestedCategory,
      notes: notes,
      items: items,
    };

    return res.json({
      success: true,
      data: normalizedData,
      receiptData: normalizedData,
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
app.post("/api/sync/push", (req, res) => {
  const { roomCode, pinHash, payload, sender } = req.body;
  if (!roomCode || !payload) {
    return res.status(400).json({ error: "roomCode and payload are required" });
  }

  const cleanCode = String(roomCode).trim().toUpperCase();
  const existing = syncRooms[cleanCode];

  if (existing && existing.pinHash && existing.pinHash !== pinHash) {
    return res.status(403).json({ error: "PIN sinkronisasi tidak cocok untuk ruangan ini" });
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
});

app.get("/api/sync/pull/:roomCode", (req, res) => {
  const roomCode = String(req.params.roomCode).trim().toUpperCase();
  const pinHash = req.query.pinHash as string;

  const room = syncRooms[roomCode];
  if (!room) {
    return res.status(404).json({ error: "Ruangan sinkronisasi belum ditemukan atau belum ada data" });
  }

  if (room.pinHash && room.pinHash !== pinHash) {
    return res.status(403).json({ error: "PIN akses ruangan salah" });
  }

  return res.json({
    success: true,
    data: room.data,
    updatedAt: room.updatedAt,
    lastUpdatedBy: room.lastUpdatedBy,
  });
});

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
    const vite = await createViteServer({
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
