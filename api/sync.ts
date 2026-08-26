type VercelRequest = any;
type VercelResponse = any;

// Global fallback in-memory store for serverless container lifecycle
interface StoredRoom {
  roomCode: string;
  pinHash?: string;
  data: any;
  updatedAt: number;
  lastUpdatedBy: string;
}

const g = global as any;
if (!g.__BRANKAS_SYNC_ROOMS__) {
  g.__BRANKAS_SYNC_ROOMS__ = {};
}
const globalSyncRooms: Record<string, StoredRoom> = g.__BRANKAS_SYNC_ROOMS__;

// Helper to interact with Upstash Redis / Vercel KV if configured in env
async function kvGet(key: string): Promise<any | null> {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  try {
    const res = await fetch(`${url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const json = await res.json();
      if (json.result) {
        return typeof json.result === 'string' ? JSON.parse(json.result) : json.result;
      }
    }
  } catch (err) {
    console.warn('KV get failed, falling back to local memory:', err);
  }
  return null;
}

async function kvSet(key: string, value: any): Promise<boolean> {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return false;

  try {
    const res = await fetch(`${url}/set/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(typeof value === 'string' ? value : JSON.stringify(value)),
    });
    return res.ok;
  } catch (err) {
    console.warn('KV set failed, falling back to local memory:', err);
    return false;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Always enforce CORS and JSON response
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    // 1. PULL / GET ROOM DATA
    if (req.method === 'GET') {
      let roomCodeParam = (req.query.roomCode || req.query.code || '') as string;
      if (!roomCodeParam && req.url) {
        const urlMatch = req.url.match(/pull\/([a-zA-Z0-9_-]+)/i);
        if (urlMatch) roomCodeParam = urlMatch[1];
      }
      const cleanCode = String(roomCodeParam).trim().toUpperCase();
      const pinHash = String(req.query.pinHash || '');

      if (!cleanCode) {
        return res.status(400).json({ success: false, error: 'Parameter roomCode diperlukan' });
      }

      // Try KV first, fallback to memory
      let room = await kvGet(`room_${cleanCode}`);
      if (!room) {
        room = globalSyncRooms[cleanCode];
      }

      if (!room) {
        return res.status(200).json({
          success: true,
          exists: false,
          data: null,
          message: 'Ruangan belum ada data di cloud. Anda dapat mengirimkan data pertama kali.',
        });
      }

      if (room.pinHash && pinHash && room.pinHash !== pinHash) {
        return res.status(403).json({ success: false, error: 'PIN akses ruangan tidak cocok.' });
      }

      return res.status(200).json({
        success: true,
        exists: true,
        data: room.data,
        updatedAt: room.updatedAt,
        lastUpdatedBy: room.lastUpdatedBy,
      });
    }

    // 2. PUSH / SAVE ROOM DATA
    if (req.method === 'POST') {
      const body = req.body || {};
      const roomCode = String(body.roomCode || body.code || '').trim().toUpperCase();
      const pinHash = String(body.pinHash || '');
      const payload = body.payload;
      const sender = String(body.sender || 'Pasangan').trim();

      if (!roomCode || !payload) {
        return res.status(400).json({ success: false, error: 'roomCode dan payload data wajib diisi' });
      }

      // Check existing PIN protection
      let existing = await kvGet(`room_${roomCode}`);
      if (!existing) {
        existing = globalSyncRooms[roomCode];
      }

      if (existing && existing.pinHash && pinHash && existing.pinHash !== pinHash) {
        return res.status(403).json({ success: false, error: 'PIN sinkronisasi tidak cocok untuk ruangan ini' });
      }

      const roomData: StoredRoom = {
        roomCode,
        pinHash: pinHash || existing?.pinHash,
        data: payload,
        updatedAt: Date.now(),
        lastUpdatedBy: sender || 'Pasangan',
      };

      // Save to KV if available
      await kvSet(`room_${roomCode}`, roomData);

      // Save to memory cache
      globalSyncRooms[roomCode] = roomData;

      return res.status(200).json({
        success: true,
        message: 'Data berhasil disinkronkan ke Cloud Pasangan!',
        updatedAt: roomData.updatedAt,
        lastUpdatedBy: roomData.lastUpdatedBy,
      });
    }

    return res.status(405).json({ success: false, error: `Method ${req.method} tidak didukung` });
  } catch (error: any) {
    console.error('Error in /api/sync handler:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Terjadi kesalahan pada server sinkronisasi',
    });
  }
}
