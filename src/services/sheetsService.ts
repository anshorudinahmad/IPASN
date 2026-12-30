import { ASNRecord, SubmitIPASNPayload } from '../types';
import { INITIAL_ASN_DATA } from './seedData';

export const SPREADSHEET_ID = '17ltVdqxAOtSROFKI3BAv5b-fDEV20-R55aFhFcba788';
export const MASTER_SHEET_NAME = 'Master_Pegawai';
export const SHEET_NAME = 'DATA_ASN';
export const DEFAULT_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbw8pSEuAuwCTNrhf-0K9jskoZmBeyo5JnTSVmIcE9kM-WCeQhmUsF9mxapm-AiKQBHT/exec';

const DEPRECATED_WEBHOOK_URLS = new Set([
  'https://script.google.com/macros/s/AKfycbyPdNgNzp5KVfy9X1-tRWmTS-9PDQU83OD3tSe6AsaOcTaDt5NFlnd_OS-S8PIN4B-V/exec',
  'https://script.google.com/macros/s/AKfycbxLNXYBFVRlpZwcjd3j8qQC-fEOzg6fsoClXKx0put0X3UVStvIdX9ucCDwUpsJl71x/exec',
]);

const STORAGE_KEY = 'si_ipasn_kankemenag_gk_data';
const SYNC_TIME_KEY = 'si_ipasn_last_sync_time';
const WEBHOOK_KEY = 'si_ipasn_webhook_url';
const DELETED_NIPS_KEY = 'si_ipasn_deleted_nips';

/** Normalisasi NIP agar pencocokan konsisten (hapus spasi & tanda petik awal) */
export const normalizeNip = (raw: unknown): string => {
  return String(raw ?? '')
    .trim()
    .replace(/^'+/, '')
    .replace(/\s+/g, '');
};

/** Status konsisten di seluruh aplikasi: dianggap Sudah jika status 'Sudah' dan totalIP > 0 */
export const isRecordSudah = (record: Pick<ASNRecord, 'status' | 'totalIP'>): boolean => {
  return record.status === 'Sudah' && (Number(record.totalIP) || 0) > 0;
};

const parseNumber = (raw: unknown): number => {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  const str = String(raw ?? '')
    .trim()
    .replace(',', '.');
  if (!str) return 0;
  const num = Number(str);
  return Number.isFinite(num) ? num : 0;
};

const clampScore = (val: number, max: number): number => {
  if (!Number.isFinite(val)) return 0;
  return Math.min(max, Math.max(0, val));
};

const getCellText = (cell: any): string => {
  if (!cell) return '';
  if (cell.f !== undefined && cell.f !== null && String(cell.f).trim() !== '') {
    return String(cell.f).trim();
  }
  if (cell.v !== undefined && cell.v !== null) {
    return String(cell.v).trim();
  }
  return '';
};

const getCellNumber = (cell: any): number => {
  if (!cell) return 0;
  if (typeof cell.v === 'number') return Number.isFinite(cell.v) ? cell.v : 0;
  if (cell.v !== undefined && cell.v !== null) return parseNumber(cell.v);
  if (cell.f !== undefined && cell.f !== null) return parseNumber(cell.f);
  return 0;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Menyimpan sementara baris yang BARU terverifikasi langsung via Apps Script (real-time)
// agar tidak hilang tertimpa jeda cache gviz saat membuka tab Rekapitulasi Pengisian.
const RECENTLY_VERIFIED_TTL_MS = 2 * 60 * 1000;
const recentlyVerifiedMap = new Map<string, { record: ASNRecord; verifiedAt: number }>();

const markRecentlyVerified = (record: ASNRecord) => {
  recentlyVerifiedMap.set(normalizeNip(record.nip), {
    record,
    verifiedAt: Date.now(),
  });
};

const applyRecentlyVerified = (records: ASNRecord[]): ASNRecord[] => {
  const now = Date.now();
  let next = records;

  recentlyVerifiedMap.forEach((entry, nip) => {
    if (now - entry.verifiedAt > RECENTLY_VERIFIED_TTL_MS) {
      recentlyVerifiedMap.delete(nip);
      return;
    }
    const existing = next.find((item) => normalizeNip(item.nip) === nip);
    if (scoresMatch(existing, entry.record)) {
      // gviz sudah sinkron dengan nilai terverifikasi terbaru
      recentlyVerifiedMap.delete(nip);
      return;
    }
    next = mergeVerifiedRecord(next, entry.record);
  });

  return next;
};

const getDeletedNips = (): Set<string> => {
  try {
    const raw = localStorage.getItem(DELETED_NIPS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set(parsed.map((n) => normalizeNip(n)));
    }
  } catch {}
  return new Set();
};

const saveDeletedNips = (set: Set<string>): void => {
  try {
    localStorage.setItem(DELETED_NIPS_KEY, JSON.stringify(Array.from(set)));
  } catch {}
};

export interface SyncStatus {
  connected: boolean;
  lastSynced: string | null;
  sheetFound: boolean;
  error?: string;
  rowCount: number;
  mode: 'webhook' | 'local';
}

export const getWebhookUrl = (): string => {
  const saved = (localStorage.getItem(WEBHOOK_KEY) || '').trim();
  if (!saved || DEPRECATED_WEBHOOK_URLS.has(saved)) {
    if (saved) {
      localStorage.removeItem(WEBHOOK_KEY);
    }
    return DEFAULT_WEBHOOK_URL;
  }
  return saved;
};

export const setWebhookUrl = (url: string): void => {
  localStorage.setItem(WEBHOOK_KEY, url);
};

export const getLocalData = (): ASNRecord[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Gagal membaca local storage data, gunakan seed data:', e);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_ASN_DATA));
  return [...INITIAL_ASN_DATA];
};

export const saveLocalData = (data: ASNRecord[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('Gagal menyimpan ke local storage:', e);
  }
};

export const getLastSyncTime = (): string | null => {
  return localStorage.getItem(SYNC_TIME_KEY);
};

export const setLastSyncTime = (time: string): void => {
  localStorage.setItem(SYNC_TIME_KEY, time);
};

const isHtmlResponse = (contentType: string | null, text: string): boolean => {
  const ct = (contentType || '').toLowerCase();
  if (ct.includes('text/html')) return true;
  const trimmed = text.trimStart().toLowerCase();
  return trimmed.startsWith('<!doctype html') || trimmed.startsWith('<html');
};

const fetchWebhookGet = async (
  webhookUrl: string,
  params: Record<string, string>
): Promise<{ ok: boolean; status: number; json?: any; text: string }> => {
  const qs = new URLSearchParams({ ...params, _t: String(Date.now()) });
  const proxyUrl = `/api/webhook?${new URLSearchParams({ webhookUrl, ...params, _t: String(Date.now()) }).toString()}`;
  try {
    const proxyRes = await fetch(proxyUrl, { method: 'GET', cache: 'no-store' });
    const proxyText = await proxyRes.text();
    if (proxyRes.status !== 404 && !isHtmlResponse(proxyRes.headers.get('content-type'), proxyText)) {
      let json: any;
      try {
        json = JSON.parse(proxyText);
      } catch {}
      return { ok: proxyRes.ok, status: proxyRes.status, json, text: proxyText };
    }
  } catch {
    // Fallback langsung jika backend proxy tidak tersedia
  }

  const directRes = await fetch(`${webhookUrl}?${qs.toString()}`, {
    method: 'GET',
    cache: 'no-store',
  });
  const directText = await directRes.text();
  let json: any;
  try {
    json = JSON.parse(directText);
  } catch {}
  return { ok: directRes.ok, status: directRes.status, json, text: directText };
};

const fetchWebhookPost = async (
  webhookUrl: string,
  payload: unknown
): Promise<{ ok: boolean; status: number; json?: any; text: string; viaProxy: boolean }> => {
  try {
    const proxyRes = await fetch('/api/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ webhookUrl, payload }),
    });
    const proxyText = await proxyRes.text();
    if (proxyRes.status !== 404 && !isHtmlResponse(proxyRes.headers.get('content-type'), proxyText)) {
      let json: any;
      try {
        json = JSON.parse(proxyText);
      } catch {}
      return { ok: proxyRes.ok, status: proxyRes.status, json, text: proxyText, viaProxy: true };
    }
  } catch {
    // Fallback langsung jika backend proxy tidak tersedia
  }

  const directRes = await fetch(webhookUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const directText = await directRes.text();
  let json: any;
  try {
    json = JSON.parse(directText);
  } catch {}
  return { ok: directRes.ok, status: directRes.status, json, text: directText, viaProxy: false };
};

/**
 * Mencari data ASN berdasarkan NIP melalui Apps Script Webhook (via proxy server).
 * Tidak mencampur data lokal saat server berhasil merespons agar status tetap akurat.
 */
export const cariNIP = async (
  nip: string
): Promise<{ success: boolean; data?: ASNRecord; message?: string; fromServer?: boolean }> => {
  const API_URL = getWebhookUrl();
  const cleanNip = normalizeNip(nip);

  const localList = getLocalData();
  const localFound = localList.find((item) => normalizeNip(item.nip) === cleanNip);

  try {
    const response = await fetchWebhookGet(API_URL, {
      action: 'cari_nip',
      nip: cleanNip,
    });

    if (response.ok && response.json) {
      const result = response.json;
      if (result) {
        // Hormati status kegagalan eksplisit dari Google Apps Script (sukses / success)
        if (result.sukses === false || result.success === false) {
          return {
            success: false,
            message:
              result.message ||
              result.pesan ||
              result.error ||
              `Data ASN dengan NIP ${cleanNip} tidak ditemukan pada server.`,
            fromServer: true,
          };
        }

        const recordData = result.data || result;
        if (recordData && (recordData.nip || recordData.nama)) {
          const scoreSource =
            result.nilaiLama ||
            result.nilai ||
            result.scores ||
            recordData.nilaiLama ||
            recordData.nilai ||
            {};

          const kualifikasi = parseNumber(scoreSource.kualifikasi ?? recordData.kualifikasi);
          const kompetensi = parseNumber(scoreSource.kompetensi ?? recordData.kompetensi);
          const kinerja = parseNumber(scoreSource.kinerja ?? recordData.kinerja);
          const disiplin = parseNumber(scoreSource.disiplin ?? recordData.disiplin);

          const calculatedTotal = kualifikasi + kompetensi + kinerja + disiplin;
          const totalIP =
            parseNumber(
              result.totalIP ?? result.total ?? recordData.totalIP ?? recordData.total
            ) || calculatedTotal;

          const isSudahFromApi =
            result.sudahIsi === true ||
            result.sudah_isi === true ||
            recordData.sudahIsi === true ||
            recordData.sudah_isi === true ||
            String(recordData.status || '').toLowerCase().includes('sudah') ||
            String(result.status || '').toLowerCase().includes('sudah');

          const isSudah = (isSudahFromApi || totalIP > 0) && totalIP > 0;

          const link_bukti =
            scoreSource.link_bukti ||
            scoreSource.linkBukti ||
            scoreSource.link ||
            recordData.link_bukti ||
            recordData.linkBukti ||
            result.link_bukti ||
            result.linkBukti ||
            result.link ||
            '';

          const file_name =
            scoreSource.file_name ||
            scoreSource.fileName ||
            recordData.file_name ||
            recordData.fileName ||
            result.file_name ||
            result.fileName ||
            '';

          const formattedRecord: ASNRecord = {
            nip: normalizeNip(recordData.nip || cleanNip),
            nama: String(recordData.nama || localFound?.nama || 'Pegawai ASN').trim(),
            unitKerja: String(
              recordData.unitKerja ||
                recordData.unit_kerja ||
                localFound?.unitKerja ||
                'Kankemenag Kab. Gunungkidul'
            ).trim(),
            jabatan: String(recordData.jabatan || localFound?.jabatan || 'Pegawai ASN').trim(),
            golongan: String(recordData.golongan || localFound?.golongan || '').trim(),
            kualifikasi,
            kompetensi,
            kinerja,
            disiplin,
            totalIP,
            status: isSudah ? 'Sudah' : 'Belum',
            link_bukti: String(link_bukti || '').trim(),
            file_name: String(file_name || '').trim(),
            periode: String(recordData.periode || localFound?.periode || 'Triwulan IV 2026').trim(),
            lastUpdated:
              recordData.lastUpdated || recordData.timestamp || undefined,
          };

          return {
            success: true,
            data: formattedRecord,
            fromServer: true,
          };
        }
      }
    }
  } catch (err) {
    console.warn('Panggilan cariNIP via remote Apps Script gagal, beralih ke cache data lokal:', err);
  }

  // Fallback hanya saat koneksi webhook gagal
  if (localFound) {
    return {
      success: true,
      data: localFound,
      fromServer: false,
    };
  }

  return {
    success: false,
    message: `Data ASN dengan NIP ${cleanNip} tidak ditemukan dalam database.`,
    fromServer: false,
  };
};

/**
 * Helper: Membaca file gambar dengan FileReader dan mengubahnya menjadi string Base64 Data URL
 */
export const readFileAsBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar sebagai Base64'));
      }
    };
    reader.onerror = (error) => {
      reject(error);
    };
    reader.readAsDataURL(file);
  });
};

/**
 * Mengompresi gambar berukuran besar (> 120KB) agar upload ke Apps Script cepat dan tidak gagal / timeout
 */
const prepareImagePayload = async (
  file: File
): Promise<{ base64: string; name: string; mime: string }> => {
  const MAX_RAW_BYTES = 120 * 1024;
  if (file.size <= MAX_RAW_BYTES) {
    const base64 = await readFileAsBase64(file);
    return { base64, name: file.name, mime: file.type || 'image/png' };
  }

  const originalDataUrl = await readFileAsBase64(file);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const MAX_DIM = 1000;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ base64: originalDataUrl, name: file.name, mime: file.type || 'image/png' });
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.68);
        const baseName = file.name.replace(/\.[^.]+$/, '') || 'bukti_ipasn';
        resolve({
          base64: compressed,
          name: `${baseName}.jpg`,
          mime: 'image/jpeg',
        });
      } catch {
        resolve({ base64: originalDataUrl, name: file.name, mime: file.type || 'image/png' });
      }
    };
    img.onerror = () => {
      resolve({ base64: originalDataUrl, name: file.name, mime: file.type || 'image/png' });
    };
    img.src = originalDataUrl;
  });
};

const scoresMatch = (
  row: ASNRecord | undefined,
  expected: { kualifikasi: number; kompetensi: number; kinerja: number; disiplin: number }
): boolean => {
  if (!row) return false;
  return (
    Math.abs(row.kualifikasi - expected.kualifikasi) < 0.01 &&
    Math.abs(row.kompetensi - expected.kompetensi) < 0.01 &&
    Math.abs(row.kinerja - expected.kinerja) < 0.01 &&
    Math.abs(row.disiplin - expected.disiplin) < 0.01
  );
};

/**
 * Cek langsung ke Apps Script (tanpa jeda cache gviz) apakah nilai NIP di DATA_ASN sudah sesuai.
 */
const checkRecordLiveViaWebhook = async (
  nip: string,
  expected: { kualifikasi: number; kompetensi: number; kinerja: number; disiplin: number }
): Promise<{ matched: boolean; record?: ASNRecord; reachable: boolean }> => {
  const cleanNip = normalizeNip(nip);
  const res = await cariNIP(cleanNip);
  if (!res.fromServer || !res.success || !res.data) {
    return { matched: false, reachable: Boolean(res.fromServer) };
  }
  return {
    matched: scoresMatch(res.data, expected),
    record: res.data,
    reachable: true,
  };
};

const mergeVerifiedRecord = (list: ASNRecord[], verified: ASNRecord): ASNRecord[] => {
  const cleanNip = normalizeNip(verified.nip);
  const idx = list.findIndex((item) => normalizeNip(item.nip) === cleanNip);
  const isFilled = verified.totalIP > 0;
  if (idx >= 0) {
    const next = [...list];
    next[idx] = {
      ...next[idx],
      kualifikasi: verified.kualifikasi,
      kompetensi: verified.kompetensi,
      kinerja: verified.kinerja,
      disiplin: verified.disiplin,
      totalIP: verified.totalIP,
      status: isFilled ? 'Sudah' : 'Belum',
      lastUpdated: verified.lastUpdated ?? (isFilled ? next[idx].lastUpdated : undefined),
      link_bukti: verified.link_bukti || (isFilled ? next[idx].link_bukti : ''),
    };
    return next;
  }
  return isFilled ? [verified, ...list] : list;
};

/**
 * Verifikasi ulang isi spreadsheet DATA_ASN setelah kirim/hapus ke webhook.
 * Mengecek langsung via Apps Script (real-time tanpa jeda cache gviz) lalu menyegarkan tabel gviz.
 */
const verifyRecordInSheet = async (
  nip: string,
  expected: { kualifikasi: number; kompetensi: number; kinerja: number; disiplin: number },
  onProgressMessage?: (msg: string) => void
): Promise<{ verified: boolean; fresh: { data: ASNRecord[]; status: SyncStatus } }> => {
  const cleanNip = normalizeNip(nip);

  for (let attempt = 0; attempt < 2; attempt++) {
    if (onProgressMessage) {
      onProgressMessage(
        attempt === 0
          ? 'Memverifikasi penyimpanan di spreadsheet...'
          : 'Memastikan sinkronisasi ulang spreadsheet...'
      );
    }
    if (attempt > 0) {
      await wait(1200);
    }

    const [liveCheck, fresh] = await Promise.all([
      checkRecordLiveViaWebhook(cleanNip, expected),
      fetchSpreadsheetData(),
    ]);

    if (liveCheck.matched && liveCheck.record) {
      markRecentlyVerified(liveCheck.record);
      const merged = mergeVerifiedRecord(fresh.data, liveCheck.record);
      saveLocalData(merged);
      return {
        verified: true,
        fresh: {
          data: merged,
          status: fresh.status,
        },
      };
    }

    if (fresh.status.connected) {
      const row = fresh.data.find((item) => normalizeNip(item.nip) === cleanNip);
      if (scoresMatch(row, expected)) {
        return { verified: true, fresh };
      }
    }
  }

  const finalFresh = await fetchSpreadsheetData();
  const finalRow = finalFresh.data.find((item) => normalizeNip(item.nip) === cleanNip);
  return { verified: scoresMatch(finalRow, expected), fresh: finalFresh };
};

/**
 * Menyimpan atau memperbarui data IP ASN ke spreadsheet melalui Webhook Apps Script
 * dan memverifikasi hasilnya langsung dari spreadsheet DATA_ASN.
 */
export const submitData = async (
  record: ASNRecord,
  file?: File | null,
  linkBukti?: string,
  onProgressMessage?: (msg: string) => void
): Promise<{ success: boolean; message: string; updatedData: ASNRecord[] }> => {
  const API_URL = getWebhookUrl();
  const currentData = getLocalData();
  const cleanNip = normalizeNip(record.nip);

  const kualifikasi = clampScore(parseNumber(record.kualifikasi), 25);
  const kompetensi = clampScore(parseNumber(record.kompetensi), 40);
  const kinerja = clampScore(parseNumber(record.kinerja), 30);
  const disiplin = clampScore(parseNumber(record.disiplin), 5);
  const totalScore = Math.min(100, Math.max(0, kualifikasi + kompetensi + kinerja + disiplin));

  let file_base64 = '';
  let file_name = '';
  let file_mime = '';

  if (file) {
    if (onProgressMessage) {
      onProgressMessage('Memproses file bukti dukung...');
    }
    try {
      const prepared = await prepareImagePayload(file);
      file_base64 = prepared.base64;
      file_name = prepared.name;
      file_mime = prepared.mime;
    } catch (err) {
      console.error('Gagal mengonversi file gambar ke Base64:', err);
      return {
        success: false,
        message: 'Gagal membaca file gambar bukti dukung. Silakan pilih ulang file.',
        updatedData: currentData,
      };
    }
  }

  if (onProgressMessage) {
    onProgressMessage('Menyimpan data ke spreadsheet...');
  }

  const effectiveLinkBukti =
    linkBukti !== undefined ? linkBukti.trim() : (record.link_bukti || '').trim();

  const payload: SubmitIPASNPayload = {
    action: 'simpan_atau_update',
    nip: cleanNip,
    kualifikasi,
    kompetensi,
    kinerja,
    disiplin,
    file_base64: file_base64 || undefined,
    file_name: file_name || undefined,
    file_mime: file_mime || undefined,
    link_bukti: effectiveLinkBukti || undefined,
  };

  const expected = { kualifikasi, kompetensi, kinerja, disiplin };

  const nowStr = new Date().toLocaleString('id-ID', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  let webhookAccepted = false;
  let serverMessage = `Data ${record.nama} berhasil disimpan dan diperbarui di spreadsheet.`;
  let networkErrDetail = '';

  const requestBody = JSON.stringify(payload);

  try {
    const res = await fetchWebhookPost(API_URL, payload);

    if (!res.ok) {
      return {
        success: false,
        message:
          res.json?.pesan ||
          res.json?.message ||
          `Gagal menyimpan ke spreadsheet (HTTP ${res.status}). Silakan coba lagi.`,
        updatedData: currentData,
      };
    }

    if (res.json) {
      const jsonRes = res.json;
      if (
        jsonRes.sukses === false ||
        jsonRes.success === false ||
        String(jsonRes.status || '').toLowerCase() === 'error'
      ) {
        return {
          success: false,
          message:
            jsonRes.message ||
            jsonRes.pesan ||
            jsonRes.error ||
            'Server spreadsheet menolak penyimpanan data.',
          updatedData: currentData,
        };
      }
      if (jsonRes.message || jsonRes.pesan) {
        serverMessage = String(jsonRes.message || jsonRes.pesan);
      }
      webhookAccepted = true;
    } else {
      // Beberapa response GAS sukses tidak mengembalikan JSON murni; lanjut verifikasi ke sheet
      webhookAccepted = true;
    }
  } catch (err: any) {
    networkErrDetail = err?.message ? String(err.message) : 'Kendala jaringan/CORS';
    console.warn('POST mengalami kendala jaringan/CORS, memeriksa apakah data sudah masuk:', err);

    // Cek dulu apakah POST pertama sebenarnya sudah masuk ke spreadsheet agar tidak dobel kirim
    const preCheck = await checkRecordLiveViaWebhook(cleanNip, expected);
    if (!preCheck.matched) {
      try {
        await fetch(API_URL, {
          method: 'POST',
          mode: 'no-cors',
          redirect: 'follow',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8',
          },
          body: requestBody,
        });
      } catch (backupErr) {
        console.error('Pengiriman cadangan ke webhook juga gagal:', backupErr);
        return {
          success: false,
          message: 'Tidak dapat terhubung ke server spreadsheet. Periksa koneksi internet Anda lalu coba lagi.',
          updatedData: currentData,
        };
      }
    } else {
      webhookAccepted = true;
    }
  }

  // Verifikasi langsung ke sheet DATA_ASN (via Apps Script live + refresh gviz)
  const verification = await verifyRecordInSheet(cleanNip, expected, onProgressMessage);

  if (verification.verified) {
    const deletedSet = getDeletedNips();
    if (deletedSet.has(cleanNip)) {
      deletedSet.delete(cleanNip);
      saveDeletedNips(deletedSet);
    }
    setLastSyncTime(nowStr);
    return {
      success: true,
      message: serverMessage,
      updatedData: verification.fresh.data,
    };
  }

  // Jika DATA_ASN bisa dibaca tapi nilai baru TIDAK muncul, jangan palsukan sukses
  if (verification.fresh.status.connected) {
    return {
      success: false,
      message: webhookAccepted
        ? 'Permintaan terkirim ke webhook, tetapi perubahan belum terlihat di spreadsheet DATA_ASN. Pastikan URL Webhook mengarah ke spreadsheet DATA_ASN yang benar.'
        : `Data belum terkonfirmasi masuk ke spreadsheet DATA_ASN${
            networkErrDetail ? ` (${networkErrDetail})` : ''
          }. Silakan periksa URL Webhook atau ulangi pengisian.`,
      updatedData: verification.fresh.data,
    };
  }

  // Jika webhook menerima secara eksplisit namun gviz sedang tidak bisa diakses
  if (webhookAccepted) {
    const updatedRecord: ASNRecord = {
      ...record,
      nip: cleanNip,
      kualifikasi,
      kompetensi,
      kinerja,
      disiplin,
      totalIP: totalScore,
      status: totalScore > 0 ? 'Sudah' : 'Belum',
      lastUpdated: nowStr,
      periode: record.periode || 'Triwulan IV 2026',
      link_bukti: effectiveLinkBukti || record.link_bukti,
      file_name: file_name || record.file_name,
      file_mime: file_mime || record.file_mime,
    };

    const existingIdx = currentData.findIndex((item) => normalizeNip(item.nip) === cleanNip);
    const nextData =
      existingIdx >= 0
        ? currentData.map((item, idx) =>
            idx === existingIdx ? { ...item, ...updatedRecord } : item
          )
        : [updatedRecord, ...currentData];
    saveLocalData(nextData);
    setLastSyncTime(nowStr);

    return {
      success: true,
      message: `${serverMessage} (Verifikasi ulang tertunda karena sheet belum dapat diakses).`,
      updatedData: nextData,
    };
  }

  return {
    success: false,
    message: 'Gagal menyimpan dan memverifikasi data di spreadsheet. Silakan coba beberapa saat lagi.',
    updatedData: currentData,
  };
};

/**
 * Wrapper backwards-compatible untuk fungsi saveOrUpdateRecordViaWebhook
 */
export const saveOrUpdateRecordViaWebhook = async (
  record: ASNRecord,
  file?: File | null,
  linkBukti?: string,
  onProgressMessage?: (msg: string) => void
): Promise<{ success: boolean; message: string; updatedData: ASNRecord[] }> => {
  return submitData(record, file, linkBukti, onProgressMessage);
};

export const deleteIPASNRecord = async (
  record: ASNRecord
): Promise<{ success: boolean; message: string; updatedData: ASNRecord[] }> => {
  const API_URL = getWebhookUrl();
  const currentData = getLocalData();
  const cleanNip = normalizeNip(record.nip);

  const payload = {
    action: 'hapus_data',
    nip: cleanNip,
  };

  let webhookAccepted = false;

  try {
    const res = await fetchWebhookPost(API_URL, payload);

    if (!res.ok) {
      return {
        success: false,
        message:
          res.json?.pesan ||
          res.json?.message ||
          `Gagal menghapus data di spreadsheet (HTTP ${res.status}).`,
        updatedData: currentData,
      };
    }

    if (res.json) {
      const jsonRes = res.json;
      if (
        jsonRes.sukses === false ||
        jsonRes.success === false ||
        String(jsonRes.status || '').toLowerCase() === 'error'
      ) {
        return {
          success: false,
          message:
            jsonRes.message ||
            jsonRes.pesan ||
            jsonRes.error ||
            'Server spreadsheet gagal menghapus data.',
          updatedData: currentData,
        };
      }
      webhookAccepted = true;
    } else {
      webhookAccepted = true;
    }
  } catch {
    try {
      await fetch(API_URL, {
        method: 'POST',
        mode: 'no-cors',
        redirect: 'follow',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(payload),
      });
    } catch {
      return {
        success: false,
        message: 'Tidak dapat terhubung ke server spreadsheet untuk menghapus data.',
        updatedData: currentData,
      };
    }
  }

  // Verifikasi penghapusan di sheet DATA_ASN
  const verification = await verifyRecordInSheet(cleanNip, {
    kualifikasi: 0,
    kompetensi: 0,
    kinerja: 0,
    disiplin: 0,
  });

  if (verification.verified) {
    const deletedSet = getDeletedNips();
    deletedSet.delete(cleanNip);
    saveDeletedNips(deletedSet);
    return {
      success: true,
      message: `Data IP ASN milik ${record.nama} berhasil dihapus dari spreadsheet.`,
      updatedData: verification.fresh.data,
    };
  }

  if (verification.fresh.status.connected) {
    return {
      success: false,
      message: webhookAccepted
        ? 'Perintah hapus terkirim, tetapi data masih tercatat di spreadsheet DATA_ASN. Pastikan URL Webhook sesuai.'
        : 'Gagal memastikan data telah terhapus dari spreadsheet DATA_ASN.',
      updatedData: verification.fresh.data,
    };
  }

  if (webhookAccepted) {
    const nextData = currentData.map((item) => {
      if (normalizeNip(item.nip) === cleanNip) {
        return {
          ...item,
          kualifikasi: 0,
          kompetensi: 0,
          kinerja: 0,
          disiplin: 0,
          totalIP: 0,
          status: 'Belum' as const,
          link_bukti: '',
          file_name: '',
          file_mime: '',
          kualifikasiDetail: undefined,
          kompetensiDetail: undefined,
          kinerjaDetail: undefined,
          disiplinDetail: undefined,
          lastUpdated: undefined,
        };
      }
      return item;
    });
    saveLocalData(nextData);
    return {
      success: true,
      message: `Data IP ASN milik ${record.nama} berhasil dihapus.`,
      updatedData: nextData,
    };
  }

  return {
    success: false,
    message: 'Gagal menghapus data IP ASN dari spreadsheet.',
    updatedData: currentData,
  };
};

interface MasterColumnMap {
  nip: number;
  nama: number;
  golongan: number;
  jabatan: number;
  unitKerja: number;
  kualifikasi: number;
  kompetensi: number;
  kinerja: number;
  disiplin: number;
  totalIP: number;
  periode: number;
  timestamp: number;
  linkBukti: number;
}

const resolveMasterColumnMap = (labels: string[]): MasterColumnMap => {
  const findIdx = (patterns: RegExp[], fallback: number): number => {
    const idx = labels.findIndex((raw) => {
      const text = raw.trim().toLowerCase();
      return patterns.some((re) => re.test(text));
    });
    return idx >= 0 ? idx : fallback;
  };

  return {
    nip: findIdx([/\bnip\b/], 0),
    nama: findIdx([/\bnama\b/], 1),
    golongan: findIdx([/\bgolongan\b/, /\bpangkat\b/], 2),
    jabatan: findIdx([/\bjabatan\b/], 3),
    unitKerja: findIdx([/^unit\s*kerja$/, /unit\s*kerja/, /satker/, /\bunit\b/], 4),
    kualifikasi: findIdx([/kualifikasi/], 5),
    kompetensi: findIdx([/kompetensi/], 6),
    kinerja: findIdx([/kinerja/], 7),
    disiplin: findIdx([/disiplin/], 8),
    totalIP: findIdx([/total\s*ip/, /otal\s*ip/, /\btotal\b/], 9),
    periode: findIdx([/periode/], 10),
    timestamp: findIdx([/timestamp/, /diupdate/, /updated/], 11),
    linkBukti: findIdx([/link[_\s]*bukti/, /\bbukti\b/], -1),
  };
};

interface ScoreColumnMap {
  timestamp: number;
  nip: number;
  kualifikasi: number;
  kompetensi: number;
  kinerja: number;
  disiplin: number;
  totalIP: number;
  status: number;
  linkBukti: number;
}

const resolveScoreColumnMap = (labels: string[]): ScoreColumnMap => {
  const findIdx = (patterns: RegExp[], fallback: number): number => {
    const idx = labels.findIndex((raw) => {
      const text = raw.trim().toLowerCase();
      return patterns.some((re) => re.test(text));
    });
    return idx >= 0 ? idx : fallback;
  };

  return {
    timestamp: findIdx([/timestamp/, /waktu/, /tanggal/, /diupdate/, /updated/], 0),
    nip: findIdx([/\bnip\b/], 1),
    kualifikasi: findIdx([/kualifikasi/], 2),
    kompetensi: findIdx([/kompetensi/], 3),
    kinerja: findIdx([/kinerja/], 4),
    disiplin: findIdx([/disiplin/], 5),
    totalIP: findIdx([/total\s*ip/, /otal\s*ip/, /\btotal\b/], 6),
    status: findIdx([/status/], 7),
    linkBukti: findIdx([/link[_\s]*bukti/, /\bbukti\b/], -1),
  };
};

interface SheetGvizTable {
  cols: any[];
  rows: any[];
}

const fetchGvizSheet = async (sheetName: string): Promise<SheetGvizTable> => {
  let text = '';
  let loadedFromProxy = false;

  try {
    const proxyUrl = `/api/sheet?id=${encodeURIComponent(SPREADSHEET_ID)}&sheet=${encodeURIComponent(
      sheetName
    )}&_t=${Date.now()}`;
    const proxyRes = await fetch(proxyUrl, { cache: 'no-store' });
    const proxyText = await proxyRes.text();
    if (proxyRes.ok && !isHtmlResponse(proxyRes.headers.get('content-type'), proxyText)) {
      text = proxyText;
      loadedFromProxy = true;
    }
  } catch {
    // Fallback langsung jika backend proxy tidak tersedia
  }

  if (!loadedFromProxy) {
    const gvizUrl = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(
      sheetName
    )}&_t=${Date.now()}`;
    const res = await fetch(gvizUrl, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Gagal membaca sheet ${sheetName} (${res.status})`);
    }
    text = await res.text();
  }

  const jsonStart = text.indexOf('{');
  const jsonEnd = text.lastIndexOf('}');
  if (jsonStart === -1 || jsonEnd === -1) {
    throw new Error(`Format respon Google Sheets (${sheetName}) tidak valid`);
  }

  const parsed = JSON.parse(text.substring(jsonStart, jsonEnd + 1));
  return {
    cols: parsed.table?.cols || [],
    rows: parsed.table?.rows || [],
  };
};

const extractRowsAndLabels = (table: SheetGvizTable) => {
  const firstRowValues =
    table.rows[0]?.c?.map((cell: any) => getCellText(cell).toLowerCase()) || [];

  const isHeaderRow = firstRowValues.some(
    (v: string) =>
      v.includes('nip') || v.includes('nama') || v.includes('kualifikasi') || v.includes('timestamp')
  );

  const colLabels = isHeaderRow
    ? firstRowValues
    : table.cols.map((c: any) => String(c?.label || ''));
  const dataRows = isHeaderRow ? table.rows.slice(1) : table.rows;
  return { colLabels, dataRows };
};

interface ScoreEntry {
  kualifikasi: number;
  kompetensi: number;
  kinerja: number;
  disiplin: number;
  totalIP: number;
  status: 'Sudah' | 'Belum';
  timestamp?: string;
  link_bukti?: string;
}

/**
 * Membaca data langsung dari spreadsheet utama:
 * - Tab `Master_Pegawai` untuk daftar lengkap identitas 1.062 ASN
 * - Tab `DATA_ASN` untuk nilai isian IP ASN terbaru
 * DATA_ASN selalu menjadi sumber kebenaran tunggal untuk status Sudah/Belum dan nilai.
 */
export const fetchSpreadsheetData = async (): Promise<{
  data: ASNRecord[];
  status: SyncStatus;
}> => {
  const localSaved = getLocalData();

  try {
    const [masterTable, scoreTable] = await Promise.all([
      fetchGvizSheet(MASTER_SHEET_NAME),
      fetchGvizSheet(SHEET_NAME),
    ]);

    const { colLabels: scoreLabels, dataRows: scoreRows } = extractRowsAndLabels(scoreTable);
    const scoreMapCols = resolveScoreColumnMap(scoreLabels);
    const scoresByNip = new Map<string, ScoreEntry>();

    scoreRows.forEach((r) => {
      const c = r.c || [];
      const nip = normalizeNip(getCellText(c[scoreMapCols.nip]));
      if (!nip) return;

      const rawKual = getCellNumber(c[scoreMapCols.kualifikasi]);
      const rawKomp = getCellNumber(c[scoreMapCols.kompetensi]);
      const rawKin = getCellNumber(c[scoreMapCols.kinerja]);
      const rawDis = getCellNumber(c[scoreMapCols.disiplin]);
      const rawTotal = getCellNumber(c[scoreMapCols.totalIP]);
      const sumScore = rawKual + rawKomp + rawKin + rawDis;
      const totalIP = rawTotal > 0 ? rawTotal : sumScore;
      const rawStatus =
        scoreMapCols.status >= 0 ? getCellText(c[scoreMapCols.status]).toLowerCase() : '';
      const hasScore = totalIP > 0 || (rawStatus.includes('sudah') && sumScore > 0);
      const timestamp = getCellText(c[scoreMapCols.timestamp]) || undefined;
      const link_bukti =
        scoreMapCols.linkBukti >= 0
          ? getCellText(c[scoreMapCols.linkBukti]) || undefined
          : undefined;

      // Simpan entri terbaru bila satu NIP muncul lebih dari sekali
      scoresByNip.set(nip, {
        kualifikasi: rawKual,
        kompetensi: rawKomp,
        kinerja: rawKin,
        disiplin: rawDis,
        totalIP,
        status: hasScore ? 'Sudah' : 'Belum',
        timestamp,
        link_bukti,
      });
    });

    const { colLabels: masterLabels, dataRows: masterRows } = extractRowsAndLabels(masterTable);
    const masterMapCols = resolveMasterColumnMap(masterLabels);

    const parsedRecords: ASNRecord[] = [];
    const seenNips = new Set<string>();
    const deletedSet = getDeletedNips();
    let deletedChanged = false;

    masterRows.forEach((r, idx) => {
      const c = r.c || [];
      const nip = normalizeNip(getCellText(c[masterMapCols.nip]));
      if (!nip || seenNips.has(nip)) return;
      seenNips.add(nip);

      const nama = getCellText(c[masterMapCols.nama]) || 'Pegawai ASN';
      const golongan = getCellText(c[masterMapCols.golongan]) || undefined;
      const jabatan = getCellText(c[masterMapCols.jabatan]) || 'Pegawai ASN';
      const unitKerja =
        getCellText(c[masterMapCols.unitKerja]).replace(/\s+/g, ' ').trim() ||
        'Kankemenag Kab. Gunungkidul';
      const periode = getCellText(c[masterMapCols.periode]) || 'Triwulan IV 2026';

      const scoreEntry = scoresByNip.get(nip);
      const rawKual = scoreEntry ? scoreEntry.kualifikasi : getCellNumber(c[masterMapCols.kualifikasi]);
      const rawKomp = scoreEntry ? scoreEntry.kompetensi : getCellNumber(c[masterMapCols.kompetensi]);
      const rawKin = scoreEntry ? scoreEntry.kinerja : getCellNumber(c[masterMapCols.kinerja]);
      const rawDis = scoreEntry ? scoreEntry.disiplin : getCellNumber(c[masterMapCols.disiplin]);
      const sumScore = rawKual + rawKomp + rawKin + rawDis;
      const rawTotal = scoreEntry ? scoreEntry.totalIP : getCellNumber(c[masterMapCols.totalIP]);
      const totalIP = rawTotal > 0 ? rawTotal : sumScore;
      const hasScore = scoreEntry ? scoreEntry.status === 'Sudah' && totalIP > 0 : totalIP > 0;
      const timestamp =
        scoreEntry?.timestamp || getCellText(c[masterMapCols.timestamp]) || undefined;
      const link_bukti =
        scoreEntry?.link_bukti ||
        (masterMapCols.linkBukti >= 0
          ? getCellText(c[masterMapCols.linkBukti]) || undefined
          : undefined);

      if (!hasScore && deletedSet.has(nip)) {
        deletedSet.delete(nip);
        deletedChanged = true;
      }

      parsedRecords.push({
        nip,
        nama,
        golongan,
        jabatan,
        unitKerja,
        kualifikasi: rawKual,
        kompetensi: rawKomp,
        kinerja: rawKin,
        disiplin: rawDis,
        totalIP,
        status: hasScore ? 'Sudah' : 'Belum',
        periode,
        lastUpdated: timestamp,
        link_bukti,
        rowIndex: idx + 2,
      });
    });

    // Pastikan jika ada NIP di DATA_ASN yang belum tercatat di Master_Pegawai tetap tampil
    scoresByNip.forEach((scoreEntry, nip) => {
      if (seenNips.has(nip) || scoreEntry.status !== 'Sudah' || scoreEntry.totalIP <= 0) return;
      const fallbackInfo = localSaved.find((item) => normalizeNip(item.nip) === nip);
      parsedRecords.push({
        nip,
        nama: fallbackInfo?.nama || `ASN (${nip})`,
        golongan: fallbackInfo?.golongan,
        jabatan: fallbackInfo?.jabatan || 'Pegawai ASN',
        unitKerja: fallbackInfo?.unitKerja || 'Kankemenag Kab. Gunungkidul',
        kualifikasi: scoreEntry.kualifikasi,
        kompetensi: scoreEntry.kompetensi,
        kinerja: scoreEntry.kinerja,
        disiplin: scoreEntry.disiplin,
        totalIP: scoreEntry.totalIP,
        status: 'Sudah',
        periode: fallbackInfo?.periode || 'Triwulan IV 2026',
        lastUpdated: scoreEntry.timestamp,
        link_bukti: scoreEntry.link_bukti,
      });
    });

    if (deletedChanged) {
      saveDeletedNips(deletedSet);
    }

    if (parsedRecords.length > 0) {
      const reconciled = applyRecentlyVerified(parsedRecords);
      saveLocalData(reconciled);
      const now = new Date().toLocaleString('id-ID');
      setLastSyncTime(now);
      return {
        data: reconciled,
        status: {
          connected: true,
          lastSynced: now,
          sheetFound: true,
          rowCount: reconciled.length,
          mode: 'webhook',
        },
      };
    }

    return {
      data: localSaved,
      status: {
        connected: true,
        lastSynced: getLastSyncTime(),
        sheetFound: true,
        rowCount: localSaved.length,
        mode: 'webhook',
      },
    };
  } catch (err: any) {
    console.warn('Gagal membaca online gviz, menggunakan cache data lokal:', err);
    return {
      data: localSaved,
      status: {
        connected: false,
        lastSynced: getLastSyncTime(),
        sheetFound: false,
        error: err.message,
        rowCount: localSaved.length,
        mode: 'local',
      },
    };
  }
};
