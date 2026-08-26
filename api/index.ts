type VercelRequest = any;
type VercelResponse = any;
import app from '../server';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Health check route
  if (req.url === '/api/health' || req.url === '/health') {
    return res.status(200).json({ status: 'ok', timestamp: Date.now() });
  }

  // Pass to Express app safely wrapped with error catching
  try {
    return app(req, res);
  } catch (err: any) {
    console.error('API index error:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Server error',
    });
  }
}
