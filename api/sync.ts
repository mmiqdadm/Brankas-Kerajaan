import fs from 'fs';
import path from 'path';

type VercelRequest = any;
type VercelResponse = any;

interface StoredRoom {
  roomCode: string;
  pinHash?: string;
  data: any;
  updatedAt: number;
  lastUpdatedBy: string;
}

// Layer 1: In-memory store (active serverless instance)
const g = global as any;
if (!g.__BRANKAS_SYNC_ROOMS__) {
  g.__BRANKAS_SYNC_ROOMS__ = {};
}
const globalSyncRooms: Record<string, StoredRoom> = g.__BRANKAS_SYNC_ROOMS__;

// Layer 2: File-based local cache in /tmp (survives warm restarts on serverless)
function getTmpFilePath(cleanCode: string): string {
  const tmpDir = process.env.TMPDIR || process.env.TEMP || '/tmp';
  return path.join(tmpDir, `brankas_room_${cleanCode}.json`);
}

function readTmpRoom(cleanCode: string): StoredRoom | null {
  try {
    const file = getTmpFilePath(cleanCode);
    if (fs.existsSync(file)) {
      const content = fs.readFileSync(file, 'utf8');
      return JSON.parse(content);
    }
  } catch (err) {
    // Ignore tmp read errors
  }
  return null;
}

function writeTmpRoom(cleanCode: string, room: StoredRoom): void {
  try {
    const file = getTmpFilePath(cleanCode);
    fs.writeFileSync(file, JSON.stringify(room), 'utf8');
  } catch (err) {
    // Ignore tmp write errors
  }
}

// Layer 3: Cloud Redis / Vercel KV if configured in env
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
    // 1. PULL / GET ROOM DATA (Server as Single Source of Truth)
    if (req.method === 'GET') {
      let roomCodeParam = (req.query.roomCode || req.query.code || '') as string;
      if (!roomCodeParam && req.url) {
        const urlMatch = req.url.match(/pull\/([a-zA-Z0-9_-]+)/i);
        if (urlMatch) roomCodeParam = urlMatch[1];
      }
      const cleanCode = String(roomCodeParam).trim().toUpperCase();
      const pinHash = String(req.query.pinHash || '');
      const since = Number(req.query.since || 0);

      if (!cleanCode) {
        return res.status(400).json({ success: false, error: 'Parameter roomCode diperlukan' });
      }

      // Check Layer 3 (Redis/KV) -> Layer 1 (Memory) -> Layer 2 (Disk /tmp)
      let room: StoredRoom | null = await kvGet(`room_${cleanCode}`);
      if (!room) {
        room = globalSyncRooms[cleanCode] || null;
      }
      if (!room) {
        room = readTmpRoom(cleanCode);
        if (room) {
          globalSyncRooms[cleanCode] = room; // re-hydrate memory
        }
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

      // Conditional sync: if client already has the latest version, return tiny response without payload
      if (since > 0 && Number(room.updatedAt || 0) <= since) {
        return res.status(200).json({
          success: true,
          exists: true,
          unchanged: true,
          updatedAt: room.updatedAt,
          lastUpdatedBy: room.lastUpdatedBy,
        });
      }

      return res.status(200).json({
        success: true,
        exists: true,
        unchanged: false,
        data: room.data,
        updatedAt: room.updatedAt,
        lastUpdatedBy: room.lastUpdatedBy,
      });
    }

    // 2. PUSH / SAVE ROOM DATA (Authoritative Mutation Push)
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
      let existing: StoredRoom | null = await kvGet(`room_${roomCode}`);
      if (!existing) {
        existing = globalSyncRooms[roomCode] || readTmpRoom(roomCode);
      }

      if (existing && existing.pinHash && pinHash && existing.pinHash !== pinHash) {
        return res.status(403).json({ success: false, error: 'PIN sinkronisasi tidak cocok untuk ruangan ini' });
      }

      const now = Date.now();
      const roomData: StoredRoom = {
        roomCode,
        pinHash: pinHash || existing?.pinHash,
        data: payload,
        updatedAt: now,
        lastUpdatedBy: sender || 'Pasangan',
      };

      // 1. Save to KV if available
      await kvSet(`room_${roomCode}`, roomData);

      // 2. Save to memory cache
      globalSyncRooms[roomCode] = roomData;

      // 3. Save to disk cache (/tmp)
      writeTmpRoom(roomCode, roomData);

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
