import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_SPREADSHEET_ID = '17ltVdqxAOtSROFKI3BAv5b-fDEV20-R55aFhFcba788';
const DEFAULT_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbw8pSEuAuwCTNrhf-0K9jskoZmBeyo5JnTSVmIcE9kM-WCeQhmUsF9mxapm-AiKQBHT/exec';

const WEBHOOK_URL_REGEX = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
const SHEET_ID_REGEX = /^[A-Za-z0-9_-]{10,120}$/;

function resolveWebhookUrl(raw: unknown): string | null {
  const candidate = typeof raw === 'string' && raw.trim() ? raw.trim() : DEFAULT_WEBHOOK_URL;
  return WEBHOOK_URL_REGEX.test(candidate) ? candidate : null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Proxy GET ke Google Apps Script Webhook (menghindari kendala CORS / Failed to fetch di browser)
  app.get('/api/webhook', async (req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    const webhookUrl = resolveWebhookUrl(req.query.webhookUrl);
    if (!webhookUrl) {
      res.status(400).json({ sukses: false, pesan: 'URL Webhook Google Apps Script tidak valid.' });
      return;
    }

    const forwardParams = new URLSearchParams();
    for (const [key, value] of Object.entries(req.query)) {
      if (key === 'webhookUrl') continue;
      if (typeof value === 'string') {
        forwardParams.set(key, value);
      }
    }

    try {
      const targetUrl = `${webhookUrl}?${forwardParams.toString()}`;
      const upstream = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'follow',
      });
      const text = await upstream.text();
      res.status(upstream.status);
      try {
        res.json(JSON.parse(text));
      } catch {
        res.status(502).json({
          sukses: false,
          pesan: 'Respon webhook bukan JSON yang valid. Pastikan deployment Apps Script mengembalikan JSON.',
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi webhook';
      res.status(502).json({ sukses: false, pesan: msg });
    }
  });

  // Proxy POST ke Google Apps Script Webhook (menghindari CORS redirect 302 yang memicu Failed to fetch)
  app.post('/api/webhook', async (req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const webhookUrl = resolveWebhookUrl((body as { webhookUrl?: unknown }).webhookUrl);
    if (!webhookUrl) {
      res.status(400).json({ sukses: false, pesan: 'URL Webhook Google Apps Script tidak valid.' });
      return;
    }

    const payload =
      'payload' in body && body.payload && typeof body.payload === 'object' ? body.payload : body;

    try {
      const upstream = await fetch(webhookUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(payload),
      });
      const text = await upstream.text();
      res.status(upstream.status);
      try {
        res.json(JSON.parse(text));
      } catch {
        res.status(502).json({
          sukses: false,
          pesan: 'Respon webhook bukan JSON yang valid. Pastikan fungsi doPost Apps Script aktif.',
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim data ke webhook';
      res.status(502).json({ sukses: false, pesan: msg });
    }
  });

  // Proxy GET ke Google Sheets Visualization API (mencegah cache / kendala jaringan di iframe)
  app.get('/api/sheet', async (req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    const rawId = typeof req.query.id === 'string' && req.query.id.trim()
      ? req.query.id.trim()
      : DEFAULT_SPREADSHEET_ID;
    const sheetName = typeof req.query.sheet === 'string' ? req.query.sheet.trim() : '';

    if (!SHEET_ID_REGEX.test(rawId) || !sheetName) {
      res.status(400).json({ error: 'Parameter id atau sheet tidak valid.' });
      return;
    }

    try {
      const gvizUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
        rawId
      )}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}&_t=${Date.now()}`;
      const upstream = await fetch(gvizUrl, {
        method: 'GET',
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
      });
      const text = await upstream.text();
      res.status(upstream.status).type('text/plain; charset=utf-8').send(text);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca spreadsheet';
      res.status(502).json({ error: msg });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`SI-IPASN server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
