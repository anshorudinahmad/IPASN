import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { jsPDF } from 'jspdf';
import {
  X,
  Printer,
  FileText,
  FileSpreadsheet,
  Search,
  Check,
  Building,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { ASNRecord, UnitKerjaRekap } from '../types';
import { isRecordSudah } from '../services/sheetsService';

export type RekapReportType = 'rekap' | 'sudah' | 'belum' | 'semua';

interface RekapExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  asnList: ASNRecord[];
  defaultReportType?: RekapReportType;
  isAdmin: boolean;
}

const normalizeUnit = (unit: string) => unit.replace(/\s+/g, ' ').trim();

const naturalCompare = (a: string, b: string) =>
  a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' });

const getKategoriLabel = (score: number) => {
  if (score >= 91) return 'Sangat Tinggi';
  if (score >= 81) return 'Tinggi';
  if (score >= 71) return 'Sedang';
  if (score >= 61) return 'Rendah';
  return 'Sangat Rendah';
};

const csvEscape = (val: string | number | undefined) => {
  const str = String(val ?? '');
  return `"${str.replace(/"/g, '""')}"`;
};

const escapeHtml = (val: string | number | undefined) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizeSlug = (raw: string) =>
  raw
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 42);

const OFFICIAL_LOGO_PATH = '/assets/aistudio/Kementerian_Agama_new_logo_f9b3eec1.png';

interface KategoriStyle {
  label: string;
  bg: [number, number, number];
  fg: [number, number, number];
  border: [number, number, number];
  bar: [number, number, number];
  hexBg: string;
  hexFg: string;
  hexBorder: string;
  hexBar: string;
}

const KATEGORI_STYLE_MAP: Record<string, KategoriStyle> = {
  'Sangat Tinggi': {
    label: 'Sangat Tinggi',
    bg: [220, 245, 241],
    fg: [0, 77, 64],
    border: [110, 200, 188],
    bar: [0, 118, 102],
    hexBg: '#dcf5f1',
    hexFg: '#004d40',
    hexBorder: '#6ec8bc',
    hexBar: '#007666',
  },
  Tinggi: {
    label: 'Tinggi',
    bg: [220, 252, 231],
    fg: [22, 101, 52],
    border: [134, 239, 172],
    bar: [21, 128, 61],
    hexBg: '#dcfce7',
    hexFg: '#166534',
    hexBorder: '#86efac',
    hexBar: '#15803d',
  },
  Sedang: {
    label: 'Sedang',
    bg: [254, 243, 199],
    fg: [146, 64, 14],
    border: [245, 198, 76],
    bar: [217, 119, 6],
    hexBg: '#fef3c7',
    hexFg: '#92400e',
    hexBorder: '#f5c64c',
    hexBar: '#d97706',
  },
  Rendah: {
    label: 'Rendah',
    bg: [255, 237, 213],
    fg: [154, 52, 18],
    border: [253, 186, 116],
    bar: [234, 88, 12],
    hexBg: '#ffedd5',
    hexFg: '#9a3412',
    hexBorder: '#fdba74',
    hexBar: '#ea580c',
  },
  'Sangat Rendah': {
    label: 'Sangat Rendah',
    bg: [255, 228, 230],
    fg: [159, 18, 57],
    border: [253, 164, 175],
    bar: [225, 29, 72],
    hexBg: '#ffe4e6',
    hexFg: '#9f1239',
    hexBorder: '#fda4af',
    hexBar: '#e11d48',
  },
};

const loadImageAsDataUrl = (src: string): Promise<{ dataUrl: string; width: number; height: number } | null> =>
  new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || 708;
          canvas.height = img.naturalHeight || 635;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0);
          resolve({
            dataUrl: canvas.toDataURL('image/png'),
            width: canvas.width,
            height: canvas.height,
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    } catch {
      resolve(null);
    }
  });

const createBannerBackgroundDataUrl = (widthPx = 1600, heightPx = 176): string | null => {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Deep luxury emerald-to-teal gradient
    const baseGrad = ctx.createLinearGradient(0, 0, widthPx, heightPx);
    baseGrad.addColorStop(0, '#012417');
    baseGrad.addColorStop(0.52, '#004A31');
    baseGrad.addColorStop(1, '#08675D');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, widthPx, heightPx);

    // Subtle soft radial halo behind logo zone on the left
    const logoHalo = ctx.createRadialGradient(92, heightPx / 2, 10, 92, heightPx / 2, 180);
    logoHalo.addColorStop(0, 'rgba(244, 217, 122, 0.22)');
    logoHalo.addColorStop(1, 'rgba(244, 217, 122, 0)');
    ctx.fillStyle = logoHalo;
    ctx.fillRect(0, 0, 320, heightPx);

    // Delicate geometric diamond lattice on the right half
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 1.2;
    const step = 42;
    for (let x = widthPx * 0.45; x < widthPx + step; x += step) {
      for (let y = -step; y < heightPx + step; y += step) {
        ctx.beginPath();
        ctx.moveTo(x, y - step / 2);
        ctx.lineTo(x + step / 2, y);
        ctx.lineTo(x, y + step / 2);
        ctx.lineTo(x - step / 2, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();

    // Sculpted layered translucent wave ribbons on the right
    ctx.beginPath();
    ctx.moveTo(widthPx * 0.56, 0);
    ctx.bezierCurveTo(widthPx * 0.68, heightPx * 0.55, widthPx * 0.80, heightPx * 0.14, widthPx, heightPx * 0.62);
    ctx.lineTo(widthPx, 0);
    ctx.closePath();
    const topWave = ctx.createLinearGradient(widthPx * 0.56, 0, widthPx, heightPx * 0.7);
    topWave.addColorStop(0, 'rgba(255,255,255,0.03)');
    topWave.addColorStop(1, 'rgba(130,224,196,0.12)');
    ctx.fillStyle = topWave;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(widthPx * 0.66, heightPx);
    ctx.bezierCurveTo(widthPx * 0.77, heightPx * 0.48, widthPx * 0.88, heightPx * 0.78, widthPx, heightPx * 0.24);
    ctx.lineTo(widthPx, heightPx);
    ctx.closePath();
    const goldWave = ctx.createLinearGradient(widthPx * 0.66, heightPx, widthPx, heightPx * 0.2);
    goldWave.addColorStop(0, 'rgba(212, 175, 55, 0.04)');
    goldWave.addColorStop(1, 'rgba(244, 217, 122, 0.19)');
    ctx.fillStyle = goldWave;
    ctx.fill();

    // Fine gold curve highlight line
    ctx.beginPath();
    ctx.moveTo(widthPx * 0.64, heightPx);
    ctx.bezierCurveTo(widthPx * 0.76, heightPx * 0.46, widthPx * 0.88, heightPx * 0.75, widthPx, heightPx * 0.22);
    ctx.strokeStyle = 'rgba(246, 224, 138, 0.34)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Corner subtle gold bevel frame line at top
    const topRule = ctx.createLinearGradient(0, 0, widthPx, 0);
    topRule.addColorStop(0, 'rgba(212, 175, 55, 0.55)');
    topRule.addColorStop(0.5, 'rgba(255, 240, 178, 0.28)');
    topRule.addColorStop(1, 'rgba(212, 175, 55, 0.55)');
    ctx.fillStyle = topRule;
    ctx.fillRect(0, 0, widthPx, 3);

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
};

const createMiniBannerDataUrl = (widthPx = 1600, heightPx = 56): string | null => {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const g = ctx.createLinearGradient(0, 0, widthPx, 0);
    g.addColorStop(0, '#012417');
    g.addColorStop(0.65, '#004A31');
    g.addColorStop(1, '#08675D');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, widthPx, heightPx);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
};

const drawRoundedRectClipped = (
  ctxCanvasUrl: string | null
): string | null => ctxCanvasUrl;


export const RekapExportModal: React.FC<RekapExportModalProps> = ({
  isOpen,
  onClose,
  asnList,
  defaultReportType = 'rekap',
  isAdmin,
}) => {
  const [reportType, setReportType] = useState<RekapReportType>(defaultReportType);
  const [scopeMode, setScopeMode] = useState<'all' | 'selected'>('all');
  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);
  const [unitSearch, setUnitSearch] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReportType(defaultReportType);
      setFeedback(null);
    }
  }, [isOpen, defaultReportType]);

  // Lock background scroll & close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Sorted list of all Unit Kerja from Master_Pegawai
  const allUnitsSorted = useMemo(() => {
    const unitSet = new Set<string>();
    asnList.forEach((a) => unitSet.add(normalizeUnit(a.unitKerja)));
    return Array.from(unitSet).sort(naturalCompare);
  }, [asnList]);

  const filteredUnitOptions = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    if (!q) return allUnitsSorted;
    return allUnitsSorted.filter((u) => u.toLowerCase().includes(q));
  }, [allUnitsSorted, unitSearch]);

  // Filter records by selected unit scope
  const scopedRecords = useMemo(() => {
    const selectedSet = new Set(selectedUnits);
    const list =
      scopeMode === 'all'
        ? asnList
        : asnList.filter((a) => selectedSet.has(normalizeUnit(a.unitKerja)));
    return [...list].sort((a, b) => {
      const unitCmp = naturalCompare(normalizeUnit(a.unitKerja), normalizeUnit(b.unitKerja));
      if (unitCmp !== 0) return unitCmp;
      return naturalCompare(a.nama, b.nama);
    });
  }, [asnList, scopeMode, selectedUnits]);

  // Rekap per Unit Kerja (sorted A-Z) lengkap dengan rata-rata 4 komponen IP-ASN
  const rekapRows = useMemo((): Array<
    UnitKerjaRekap & {
      avgKinerja: number;
      avgDisiplin: number;
      avgKompetensi: number;
      avgKualifikasi: number;
    }
  > => {
    const map = new Map<
      string,
      {
        total: number;
        sudah: number;
        belum: number;
        sumIP: number;
        sumKin: number;
        sumDis: number;
        sumKomp: number;
        sumKual: number;
      }
    >();
    scopedRecords.forEach((asn) => {
      const u = normalizeUnit(asn.unitKerja);
      const cur = map.get(u) || {
        total: 0,
        sudah: 0,
        belum: 0,
        sumIP: 0,
        sumKin: 0,
        sumDis: 0,
        sumKomp: 0,
        sumKual: 0,
      };
      cur.total += 1;
      if (isRecordSudah(asn)) {
        cur.sudah += 1;
        cur.sumIP += Number(asn.totalIP) || 0;
        cur.sumKin += Number(asn.kinerja) || 0;
        cur.sumDis += Number(asn.disiplin) || 0;
        cur.sumKomp += Number(asn.kompetensi) || 0;
        cur.sumKual += Number(asn.kualifikasi) || 0;
      } else {
        cur.belum += 1;
      }
      map.set(u, cur);
    });

    return Array.from(map.entries())
      .map(([unitKerja, s]) => ({
        unitKerja,
        total: s.total,
        sudah: s.sudah,
        belum: s.belum,
        persentase: s.total > 0 ? Math.round((s.sudah / s.total) * 100) : 0,
        rataRataIP: s.sudah > 0 ? Number((s.sumIP / s.sudah).toFixed(1)) : 0,
        avgKinerja: s.sudah > 0 ? Number((s.sumKin / s.sudah).toFixed(1)) : 0,
        avgDisiplin: s.sudah > 0 ? Number((s.sumDis / s.sudah).toFixed(1)) : 0,
        avgKompetensi: s.sudah > 0 ? Number((s.sumKomp / s.sudah).toFixed(1)) : 0,
        avgKualifikasi: s.sudah > 0 ? Number((s.sumKual / s.sudah).toFixed(1)) : 0,
      }))
      .sort((a, b) => {
        const hasA = a.sudah > 0 ? 1 : 0;
        const hasB = b.sudah > 0 ? 1 : 0;
        if (hasB !== hasA) return hasB - hasA;
        if (b.rataRataIP !== a.rataRataIP) return b.rataRataIP - a.rataRataIP;
        if (b.persentase !== a.persentase) return b.persentase - a.persentase;
        return naturalCompare(a.unitKerja, b.unitKerja);
      });
  }, [scopedRecords]);

  const employeeRows = useMemo(() => {
    if (reportType === 'sudah') {
      return scopedRecords
        .filter((a) => isRecordSudah(a))
        .sort((a, b) => {
          const diff = (Number(b.totalIP) || 0) - (Number(a.totalIP) || 0);
          if (diff !== 0) return diff;
          return naturalCompare(a.nama, b.nama);
        });
    }
    if (reportType === 'belum') {
      return scopedRecords.filter((a) => !isRecordSudah(a));
    }
    // semua: pegawai sudah mengisi diurutkan dari nilai IP tertinggi, lalu yang belum mengisi
    return [...scopedRecords].sort((a, b) => {
      const filledA = isRecordSudah(a) ? 1 : 0;
      const filledB = isRecordSudah(b) ? 1 : 0;
      if (filledB !== filledA) return filledB - filledA;
      if (filledA === 1) {
        const diff = (Number(b.totalIP) || 0) - (Number(a.totalIP) || 0);
        if (diff !== 0) return diff;
      }
      const unitCmp = naturalCompare(normalizeUnit(a.unitKerja), normalizeUnit(b.unitKerja));
      if (unitCmp !== 0) return unitCmp;
      return naturalCompare(a.nama, b.nama);
    });
  }, [scopedRecords, reportType]);

  const totals = useMemo(() => {
    const total = scopedRecords.length;
    const filled = scopedRecords.filter((a) => isRecordSudah(a));
    const sudah = filled.length;
    const belum = Math.max(0, total - sudah);
    const pct = total > 0 ? Math.round((sudah / total) * 100) : 0;
    const sumIP = filled.reduce((acc, a) => acc + (Number(a.totalIP) || 0), 0);
    const sumKin = filled.reduce((acc, a) => acc + (Number(a.kinerja) || 0), 0);
    const sumDis = filled.reduce((acc, a) => acc + (Number(a.disiplin) || 0), 0);
    const sumKomp = filled.reduce((acc, a) => acc + (Number(a.kompetensi) || 0), 0);
    const sumKual = filled.reduce((acc, a) => acc + (Number(a.kualifikasi) || 0), 0);
    return {
      total,
      sudah,
      belum,
      pct,
      avgIP: sudah > 0 ? Number((sumIP / sudah).toFixed(1)) : 0,
      avgKin: sudah > 0 ? Number((sumKin / sudah).toFixed(1)) : 0,
      avgDis: sudah > 0 ? Number((sumDis / sudah).toFixed(1)) : 0,
      avgKomp: sudah > 0 ? Number((sumKomp / sudah).toFixed(1)) : 0,
      avgKual: sudah > 0 ? Number((sumKual / sudah).toFixed(1)) : 0,
    };
  }, [scopedRecords]);

  const distribution = useMemo(() => {
    let st = 0;
    let t = 0;
    let s = 0;
    let r = 0;
    let sr = 0;
    let belum = 0;
    scopedRecords.forEach((a) => {
      if (!isRecordSudah(a)) {
        belum += 1;
        return;
      }
      const score = Number(a.totalIP) || 0;
      if (score >= 91) st += 1;
      else if (score >= 81) t += 1;
      else if (score >= 71) s += 1;
      else if (score >= 61) r += 1;
      else sr += 1;
    });
    return { st, t, s, r, sr, belum, total: scopedRecords.length };
  }, [scopedRecords]);

  const isSortedByIP = reportType !== 'belum';


  const hasSelection = scopeMode === 'all' || selectedUnits.length > 0;
  const activeRowCount = reportType === 'rekap' ? rekapRows.length : employeeRows.length;

  const reportTitleMap: Record<RekapReportType, string> = {
    rekap: 'Rekapitulasi Pengisian IP-ASN per Unit Kerja',
    sudah: 'Daftar Pegawai Sudah Mengisi IP-ASN',
    belum: 'Daftar Pegawai Belum Mengisi IP-ASN',
    semua: 'Data Lengkap Pengisian IP-ASN Pegawai',
  };

  const scopeSubtitle =
    scopeMode === 'all'
      ? 'Semua Unit Kerja'
      : selectedUnits.length === 1
      ? selectedUnits[0]
      : `${selectedUnits.length} Unit Kerja Terpilih`;

  const fileSuffix =
    scopeMode === 'all'
      ? 'Semua_Unit'
      : selectedUnits.length === 1
      ? sanitizeSlug(selectedUnits[0])
      : `${selectedUnits.length}_Unit`;

  const toggleUnit = (unit: string) => {
    setSelectedUnits((prev) =>
      prev.includes(unit) ? prev.filter((u) => u !== unit) : [...prev, unit]
    );
  };

  // Build tabular dataset shared by CSV, PDF, and Print (termasuk 4 komponen IP-ASN)
  const tableData = useMemo(() => {
    if (reportType === 'rekap') {
      return {
        headers: [
          'No',
          'Unit Kerja / Satuan Kerja',
          'Total',
          'Sudah',
          'Belum',
          'Capaian',
          'Kinerja',
          'Disiplin',
          'Komp.',
          'Kual.',
          'Rata-rata IP',
        ],
        compRange: [6, 9] as [number, number] | null,
        compGroupLabel: 'Rata-rata 4 Komponen IP-ASN',
        colWeights: [0.042, 0.333, 0.058, 0.058, 0.058, 0.073, 0.07, 0.066, 0.07, 0.07, 0.102],
        alignments: [
          'center',
          'left',
          'center',
          'center',
          'center',
          'center',
          'center',
          'center',
          'center',
          'center',
          'right',
        ] as Array<'left' | 'center' | 'right'>,
        rows: rekapRows.map((r, i) => [
          String(i + 1),
          r.unitKerja,
          String(r.total),
          String(r.sudah),
          String(r.belum),
          `${r.persentase}%`,
          r.sudah > 0 ? String(r.avgKinerja) : '-',
          r.sudah > 0 ? String(r.avgDisiplin) : '-',
          r.sudah > 0 ? String(r.avgKompetensi) : '-',
          r.sudah > 0 ? String(r.avgKualifikasi) : '-',
          r.rataRataIP > 0 ? String(r.rataRataIP) : '-',
        ]),
        footerRow: [
          'Σ',
          'TOTAL / RATA-RATA KESELURUHAN',
          String(totals.total),
          String(totals.sudah),
          String(totals.belum),
          `${totals.pct}%`,
          totals.sudah > 0 ? String(totals.avgKin) : '-',
          totals.sudah > 0 ? String(totals.avgDis) : '-',
          totals.sudah > 0 ? String(totals.avgKomp) : '-',
          totals.sudah > 0 ? String(totals.avgKual) : '-',
          totals.sudah > 0 ? String(totals.avgIP) : '-',
        ],
      };
    }

    if (reportType === 'sudah') {
      const headers = isAdmin
        ? ['No', 'NIP', 'Nama Pegawai', 'Gol', 'Unit Kerja', 'Kinerja', 'Disiplin', 'Komp.', 'Kual.', 'Total IP', 'Kategori']
        : ['No', 'Nama Pegawai', 'Gol', 'Jabatan', 'Unit Kerja', 'Kinerja', 'Disiplin', 'Komp.', 'Kual.', 'Total IP', 'Kategori'];
      const colWeights = isAdmin
        ? [0.038, 0.122, 0.168, 0.06, 0.214, 0.053, 0.053, 0.053, 0.053, 0.086, 0.1]
        : [0.038, 0.168, 0.06, 0.148, 0.188, 0.053, 0.053, 0.053, 0.053, 0.086, 0.1];
      const alignments: Array<'left' | 'center' | 'right'> = [
        'center', 'left', 'left', 'center', 'left', 'center', 'center', 'center', 'center', 'right', 'center',
      ];
      return {
        headers,
        compRange: [5, 8] as [number, number] | null,
        compGroupLabel: 'Nilai 4 Komponen IP-ASN',
        colWeights,
        alignments,
        rows: employeeRows.map((a, i) =>
          isAdmin
            ? [
                String(i + 1),
                a.nip,
                a.nama,
                a.golongan || '-',
                normalizeUnit(a.unitKerja),
                String(a.kinerja),
                String(a.disiplin),
                String(a.kompetensi),
                String(a.kualifikasi),
                String(a.totalIP),
                getKategoriLabel(a.totalIP),
              ]
            : [
                String(i + 1),
                a.nama,
                a.golongan || '-',
                a.jabatan || '-',
                normalizeUnit(a.unitKerja),
                String(a.kinerja),
                String(a.disiplin),
                String(a.kompetensi),
                String(a.kualifikasi),
                String(a.totalIP),
                getKategoriLabel(a.totalIP),
              ]
        ),
        footerRow: null,
      };
    }

    if (reportType === 'belum') {
      const headers = isAdmin
        ? ['No', 'NIP', 'Nama Pegawai', 'Gol', 'Jabatan', 'Unit Kerja']
        : ['No', 'Nama Pegawai', 'Gol', 'Jabatan', 'Unit Kerja'];
      const colWeights = isAdmin
        ? [0.05, 0.148, 0.218, 0.065, 0.22, 0.299]
        : [0.05, 0.248, 0.07, 0.272, 0.36];
      const alignments: Array<'left' | 'center' | 'right'> = isAdmin
        ? ['center', 'left', 'left', 'center', 'left', 'left']
        : ['center', 'left', 'center', 'left', 'left'];
      return {
        headers,
        compRange: null as [number, number] | null,
        compGroupLabel: '',
        colWeights,
        alignments,
        rows: employeeRows.map((a, i) =>
          isAdmin
            ? [String(i + 1), a.nip, a.nama, a.golongan || '-', a.jabatan || '-', normalizeUnit(a.unitKerja)]
            : [String(i + 1), a.nama, a.golongan || '-', a.jabatan || '-', normalizeUnit(a.unitKerja)]
        ),
        footerRow: null,
      };
    }

    // semua (Data Lengkap + 4 Komponen IP-ASN)
    const headers = isAdmin
      ? ['No', 'NIP', 'Nama Pegawai', 'Gol', 'Unit Kerja', 'Status', 'Kinerja', 'Disiplin', 'Komp.', 'Kual.', 'Total IP', 'Kategori']
      : ['No', 'Nama Pegawai', 'Gol', 'Jabatan', 'Unit Kerja', 'Status', 'Kinerja', 'Disiplin', 'Komp.', 'Kual.', 'Total IP', 'Kategori'];
    const colWeights = isAdmin
      ? [0.036, 0.114, 0.152, 0.06, 0.2, 0.062, 0.048, 0.048, 0.048, 0.048, 0.084, 0.1]
      : [0.036, 0.156, 0.06, 0.13, 0.18, 0.062, 0.048, 0.048, 0.048, 0.048, 0.084, 0.1];
    const alignments: Array<'left' | 'center' | 'right'> = [
      'center', 'left', 'left', 'center', 'left', 'center', 'center', 'center', 'center', 'center', 'right', 'center',
    ];
    return {
      headers,
      compRange: [6, 9] as [number, number] | null,
      compGroupLabel: 'Nilai 4 Komponen IP-ASN',
      colWeights,
      alignments,
      rows: employeeRows.map((a, i) => {
        const filled = isRecordSudah(a);
        return isAdmin
          ? [
              String(i + 1),
              a.nip,
              a.nama,
              a.golongan || '-',
              normalizeUnit(a.unitKerja),
              filled ? 'Sudah' : 'Belum',
              filled ? String(a.kinerja) : '-',
              filled ? String(a.disiplin) : '-',
              filled ? String(a.kompetensi) : '-',
              filled ? String(a.kualifikasi) : '-',
              filled ? String(a.totalIP) : '-',
              filled ? getKategoriLabel(a.totalIP) : '-',
            ]
          : [
              String(i + 1),
              a.nama,
              a.golongan || '-',
              a.jabatan || '-',
              normalizeUnit(a.unitKerja),
              filled ? 'Sudah' : 'Belum',
              filled ? String(a.kinerja) : '-',
              filled ? String(a.disiplin) : '-',
              filled ? String(a.kompetensi) : '-',
              filled ? String(a.kualifikasi) : '-',
              filled ? String(a.totalIP) : '-',
              filled ? getKategoriLabel(a.totalIP) : '-',
            ];
      }),
      footerRow: null,
    };
  }, [reportType, rekapRows, employeeRows, isAdmin, totals]);

  const handleDownloadCsv = () => {
    setFeedback(null);
    if (!hasSelection || activeRowCount === 0) {
      setFeedback({ type: 'error', text: 'Pilih minimal satu unit kerja yang memiliki data.' });
      return;
    }

    const lines: string[] = [];
    lines.push(tableData.headers.map(csvEscape).join(','));
    tableData.rows.forEach((row) => {
      const formatted = row.map((cell, colIdx) => {
        // Prefix NIP dengan tanda kutip tunggal agar Excel tidak memotong angka
        if (isAdmin && tableData.headers[colIdx] === 'NIP' && cell) {
          return csvEscape(`'${cell}`);
        }
        return csvEscape(cell);
      });
      lines.push(formatted.join(','));
    });
    if (tableData.footerRow) {
      lines.push(tableData.footerRow.map(csvEscape).join(','));
    }

    const csvContent = `\uFEFF${lines.join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Rekap_IP_ASN_${reportType}_${fileSuffix}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setFeedback({ type: 'success', text: 'File Excel (CSV) berhasil diunduh.' });
  };

  const handleDownloadPdf = async () => {
    setFeedback(null);
    if (!hasSelection || activeRowCount === 0) {
      setFeedback({ type: 'error', text: 'Pilih minimal satu unit kerja yang memiliki data.' });
      return;
    }

    setIsExportingPdf(true);
    try {
      const [logoAsset, bannerBgRaw, miniBannerRaw] = await Promise.all([
        loadImageAsDataUrl(OFFICIAL_LOGO_PATH),
        Promise.resolve(createBannerBackgroundDataUrl()),
        Promise.resolve(createMiniBannerDataUrl()),
      ]);
      const bannerBgUrl = drawRoundedRectClipped(bannerBgRaw);
      const miniBannerUrl = drawRoundedRectClipped(miniBannerRaw);

      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const marginX = 11.5;
      const marginTop = 10.5;
      const marginBottom = 14;
      const tableW = pageW - marginX * 2;
      const colWidths = tableData.colWeights.map((w) => w * tableW);

      const distItems = [
        { key: 'st', label: 'Sangat Tinggi', count: distribution.st, color: [0, 118, 102] as [number, number, number] },
        { key: 't', label: 'Tinggi', count: distribution.t, color: [21, 128, 61] as [number, number, number] },
        { key: 's', label: 'Sedang', count: distribution.s, color: [217, 119, 6] as [number, number, number] },
        { key: 'r', label: 'Rendah', count: distribution.r, color: [234, 88, 12] as [number, number, number] },
        { key: 'sr', label: 'Sangat Rendah', count: distribution.sr, color: [225, 29, 72] as [number, number, number] },
        { key: 'belum', label: 'Belum', count: distribution.belum, color: [203, 213, 225] as [number, number, number] },
      ];

      const drawHeaderBanner = () => {
        const bannerH = 25;

        // Soft drop shadow beneath banner
        pdf.setFillColor(226, 232, 240);
        pdf.roundedRect(marginX + 0.6, marginTop + 1.2, tableW, bannerH + 1.2, 2.5, 2.5, 'F');

        // Sculpted gradient banner background
        if (bannerBgUrl) {
          pdf.addImage(bannerBgUrl, 'PNG', marginX, marginTop, tableW, bannerH);
        } else {
          pdf.setFillColor(1, 44, 29);
          pdf.rect(marginX, marginTop, tableW, bannerH, 'F');
        }

        // Crisp metallic gold double accent bar with center diamond
        pdf.setFillColor(186, 138, 28);
        pdf.rect(marginX, marginTop + bannerH, tableW, 1.35, 'F');
        pdf.setFillColor(248, 224, 134);
        pdf.rect(marginX + tableW * 0.22, marginTop + bannerH, tableW * 0.56, 0.7, 'F');
        pdf.setFillColor(212, 175, 55);
        pdf.rect(marginX + tableW * 0.5 - 1.1, marginTop + bannerH - 0.5, 2.2, 2.2, 'F');

        // Official Kemenag logo (exact shape & aspect ratio preserved)
        let textStartX = marginX + 6;
        if (logoAsset && logoAsset.height > 0) {
          const logoH = 16.2;
          const logoW = logoH * (logoAsset.width / logoAsset.height);
          const logoX = marginX + 5.5;
          const logoY = marginTop + (bannerH - logoH) / 2;
          pdf.addImage(logoAsset.dataUrl, 'PNG', logoX, logoY, logoW, logoH);
          textStartX = logoX + logoW + 4.5;
        }

        // Eyebrow
        pdf.setTextColor(240, 212, 114);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.9);
        pdf.text('KEMENTERIAN AGAMA REPUBLIK INDONESIA  •  KANKEMENAG KAB. GUNUNGKIDUL', textStartX, marginTop + 7.2);

        // Main Title
        pdf.setTextColor(255, 255, 255);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(14.8);
        pdf.text(reportTitleMap[reportType], textStartX, marginTop + 14.3);

        // Scope + sort subtitle
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.6);
        pdf.setTextColor(215, 238, 228);
        const sortNote = isSortedByIP ? '  •  Diurutkan: Nilai IP Tertinggi' : '';
        pdf.text(`Cakupan: ${scopeSubtitle}  •  D.I. Yogyakarta${sortNote}`, textStartX, marginTop + 19.7);

        // Right period pill
        const pillW = 34;
        const pillH = 7.4;
        const pillX = marginX + tableW - pillW - 6;
        const pillY = marginTop + 6.4;
        pdf.setFillColor(12, 74, 54);
        pdf.setDrawColor(238, 206, 108);
        pdf.setLineWidth(0.45);
        pdf.roundedRect(pillX, pillY, pillW, pillH, 3.7, 3.7, 'FD');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8.2);
        pdf.setTextColor(252, 234, 164);
        pdf.text('Triwulan IV 2026', pillX + pillW / 2, pillY + 4.9, { align: 'center' });

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.2);
        pdf.setTextColor(192, 225, 212);
        pdf.text('LAPORAN RESMI IP-ASN', pillX + pillW / 2, pillY + 11.4, { align: 'center' });

        // Executive 5 KPI Summary Cards with colored top accent strips
        const kpiY = marginTop + bannerH + 4.8;
        const kpiH = 15.2;
        const kpiGap = 2.8;
        const avgKatLabel = totals.sudah > 0 ? getKategoriLabel(totals.avgIP) : null;
        const avgKatStyle = avgKatLabel ? KATEGORI_STYLE_MAP[avgKatLabel] : null;

        const kpis: Array<{
          label: string;
          val: string;
          sub: string;
          accent: [number, number, number];
          valColor: [number, number, number];
          bg: [number, number, number];
          border: [number, number, number];
          pctBar?: number;
          badge?: KategoriStyle | null;
        }> = [
          {
            label: 'TOTAL PEGAWAI',
            val: `${totals.total}`,
            sub: 'ASN terdaftar',
            accent: [30, 41, 59],
            valColor: [15, 23, 42],
            bg: [252, 253, 253],
            border: [220, 228, 233],
          },
          {
            label: 'SUDAH MENGISI',
            val: `${totals.sudah}`,
            sub: totals.total > 0 ? `${Math.round((totals.sudah / totals.total) * 100)}% terdata` : '0% terdata',
            accent: [5, 150, 105],
            valColor: [4, 120, 87],
            bg: [243, 251, 247],
            border: [184, 228, 208],
          },
          {
            label: 'BELUM MENGISI',
            val: `${totals.belum}`,
            sub: 'Menunggu pengisian',
            accent: [148, 163, 184],
            valColor: [71, 85, 105],
            bg: [248, 250, 252],
            border: [216, 224, 234],
          },
          {
            label: 'CAPAIAN PENGISIAN',
            val: `${totals.pct}%`,
            sub: '',
            accent: [0, 77, 48],
            valColor: [1, 56, 36],
            bg: [240, 249, 245],
            border: [164, 212, 192],
            pctBar: totals.pct,
          },
          {
            label: 'RATA-RATA IP-ASN',
            val: totals.sudah > 0 ? `${totals.avgIP}` : '-',
            sub: '',
            accent: [194, 146, 28],
            valColor: [140, 92, 12],
            bg: [255, 251, 239],
            border: [232, 205, 128],
            badge: avgKatStyle,
          },
        ];

        const kpiW = (tableW - kpiGap * (kpis.length - 1)) / kpis.length;
        kpis.forEach((k, idx) => {
          const kx = marginX + idx * (kpiW + kpiGap);
          // Subtle card shadow
          pdf.setFillColor(235, 240, 238);
          pdf.roundedRect(kx + 0.35, kpiY + 0.55, kpiW, kpiH, 1.8, 1.8, 'F');
          // Card body
          pdf.setFillColor(k.bg[0], k.bg[1], k.bg[2]);
          pdf.setDrawColor(k.border[0], k.border[1], k.border[2]);
          pdf.setLineWidth(0.25);
          pdf.roundedRect(kx, kpiY, kpiW, kpiH, 1.8, 1.8, 'FD');
          // Top colored accent strip
          pdf.setFillColor(k.accent[0], k.accent[1], k.accent[2]);
          pdf.rect(kx + 2.2, kpiY, kpiW - 4.4, 1.15, 'F');

          // Micro label
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(5.7);
          pdf.setTextColor(94, 113, 106);
          pdf.text(k.label, kx + 3.2, kpiY + 4.7);

          // Bold metric value
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(13.2);
          pdf.setTextColor(k.valColor[0], k.valColor[1], k.valColor[2]);
          pdf.text(k.val, kx + 3.2, kpiY + 10.6);

          // Extra contextual visual inside card
          if (typeof k.pctBar === 'number') {
            const bx = kx + 3.2;
            const by = kpiY + 12.1;
            const bw = kpiW - 6.4;
            pdf.setFillColor(213, 232, 223);
            pdf.roundedRect(bx, by, bw, 1.65, 0.8, 0.8, 'F');
            if (k.pctBar > 0) {
              const fw = Math.max(1.8, (Math.min(100, k.pctBar) / 100) * bw);
              pdf.setFillColor(0, 102, 64);
              pdf.roundedRect(bx, by, fw, 1.65, 0.8, 0.8, 'F');
            }
          } else if (k.badge) {
            const badgeText = k.badge.label;
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(5.4);
            const tw = pdf.getTextWidth(badgeText) + 4.2;
            const bx = kx + kpiW - tw - 2.8;
            const by = kpiY + 7.4;
            pdf.setFillColor(k.badge.bg[0], k.badge.bg[1], k.badge.bg[2]);
            pdf.setDrawColor(k.badge.border[0], k.badge.border[1], k.badge.border[2]);
            pdf.setLineWidth(0.2);
            pdf.roundedRect(bx, by, tw, 3.9, 1.9, 1.9, 'FD');
            pdf.setTextColor(k.badge.fg[0], k.badge.fg[1], k.badge.fg[2]);
            pdf.text(badgeText, bx + tw / 2, by + 2.7, { align: 'center' });
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(5.6);
            pdf.setTextColor(130, 114, 80);
            pdf.text('Skala maks. 100', kx + 3.2, kpiY + 13.7);
          } else if (k.sub) {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(5.6);
            pdf.setTextColor(100, 116, 139);
            pdf.text(k.sub, kx + 3.2, kpiY + 13.7);
          }
        });

        // Segmented Horizontal Category Distribution Strip
        const distY = kpiY + kpiH + 2.8;
        const distH = 9.2;
        pdf.setFillColor(248, 250, 249);
        pdf.setDrawColor(220, 230, 225);
        pdf.setLineWidth(0.22);
        pdf.roundedRect(marginX, distY, tableW, distH, 1.5, 1.5, 'FD');

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(5.6);
        pdf.setTextColor(71, 85, 105);
        pdf.text('SEBARAN PREDIKAT IP-ASN', marginX + 3.2, distY + 3.7);

        // Legend aligned to right on top row of strip
        let lx = marginX + tableW - 3.2;
        pdf.setFontSize(5.5);
        for (let i = distItems.length - 1; i >= 0; i--) {
          const item = distItems[i];
          const text = `${item.label}: ${item.count}`;
          pdf.setFont('helvetica', 'bold');
          const tw = pdf.getTextWidth(text);
          lx -= tw;
          pdf.setTextColor(51, 65, 85);
          pdf.text(text, lx, distY + 3.7);
          lx -= 2.8;
          pdf.setFillColor(item.color[0], item.color[1], item.color[2]);
          pdf.circle(lx + 0.9, distY + 3.0, 0.95, 'F');
          lx -= 3.8;
        }

        // Stacked segmented horizontal bar
        const barX = marginX + 3.2;
        const barY = distY + 5.1;
        const barW = tableW - 6.4;
        const barH = 2.4;
        pdf.setFillColor(226, 232, 240);
        pdf.roundedRect(barX, barY, barW, barH, 1.1, 1.1, 'F');
        if (distribution.total > 0) {
          let curX = barX;
          distItems.forEach((item) => {
            if (item.count <= 0) return;
            const segW = (item.count / distribution.total) * barW;
            pdf.setFillColor(item.color[0], item.color[1], item.color[2]);
            pdf.rect(curX, barY, segW, barH, 'F');
            curX += segW;
          });
        }

        return distY + distH + 3.2;
      };

      const drawContinuationHeader = () => {
        const mh = 8.4;
        if (miniBannerUrl) {
          pdf.addImage(miniBannerUrl, 'PNG', marginX, marginTop, tableW, mh);
        } else {
          pdf.setFillColor(1, 50, 32);
          pdf.rect(marginX, marginTop, tableW, mh, 'F');
        }
        pdf.setFillColor(212, 175, 55);
        pdf.rect(marginX, marginTop + mh, tableW, 0.7, 'F');

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.6);
        pdf.setTextColor(255, 255, 255);
        pdf.text(reportTitleMap[reportType], marginX + 3.5, marginTop + 5.4);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(6.6);
        pdf.setTextColor(246, 224, 138);
        pdf.text(`${scopeSubtitle}  •  Triwulan IV 2026`, marginX + tableW - 3.5, marginTop + 5.4, {
          align: 'right',
        });
        return marginTop + mh + 2.8;
      };

      const drawTableHeader = (y: number) => {
        const hasGroup = tableData.compRange !== null;
        const topRowH = hasGroup ? 4.8 : 0;
        const mainRowH = 7.6;

        if (hasGroup && tableData.compRange) {
          const [startIdx, endIdx] = tableData.compRange;
          let gx = marginX;
          for (let i = 0; i < startIdx; i++) gx += colWidths[i];
          let gw = 0;
          for (let i = startIdx; i <= endIdx; i++) gw += colWidths[i];

          pdf.setFillColor(1, 46, 30);
          pdf.rect(marginX, y, tableW, topRowH, 'F');
          pdf.setFillColor(180, 136, 28);
          pdf.rect(gx, y, gw, topRowH, 'F');
          pdf.setDrawColor(255, 255, 255);
          pdf.setLineWidth(0.2);
          pdf.line(gx, y + topRowH, gx + gw, y + topRowH);

          pdf.setTextColor(255, 255, 255);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(5.9);
          pdf.text(tableData.compGroupLabel.toUpperCase(), gx + gw / 2, y + 3.3, { align: 'center' });
        }

        const hy = y + topRowH;
        pdf.setFillColor(1, 66, 42);
        pdf.rect(marginX, hy, tableW, mainRowH, 'F');
        if (hasGroup && tableData.compRange) {
          const [startIdx, endIdx] = tableData.compRange;
          let gx = marginX;
          for (let i = 0; i < startIdx; i++) gx += colWidths[i];
          let gw = 0;
          for (let i = startIdx; i <= endIdx; i++) gw += colWidths[i];
          pdf.setFillColor(5, 84, 55);
          pdf.rect(gx, hy, gw, mainRowH, 'F');
        }
        // Subtle gold bottom accent border beneath table header
        pdf.setFillColor(212, 175, 55);
        pdf.rect(marginX, hy + mainRowH - 0.55, tableW, 0.55, 'F');

        const compMaxMap: Record<string, string> = {
          Kinerja: '(30)',
          Disiplin: '(5)',
          'Komp.': '(40)',
          'Kual.': '(25)',
        };

        let x = marginX;
        tableData.headers.forEach((h, idx) => {
          const cw = colWidths[idx];
          const align = tableData.alignments[idx];
          const tx = align === 'center' ? x + cw / 2 : align === 'right' ? x + cw - 1.8 : x + 1.8;
          const maxTag = compMaxMap[h];
          pdf.setTextColor(255, 255, 255);
          pdf.setFont('helvetica', 'bold');
          if (maxTag) {
            pdf.setFontSize(6.2);
            pdf.text(h, tx, hy + 3.3, { align });
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(5.0);
            pdf.setTextColor(214, 236, 224);
            pdf.text(maxTag, tx, hy + 5.9, { align });
          } else {
            pdf.setFontSize(6.5);
            pdf.text(h, tx, hy + 4.7, { align });
          }
          x += cw;
        });
        return hy + mainRowH;
      };

      const drawPill = (
        cx: number,
        cy: number,
        text: string,
        bg: [number, number, number],
        fg: [number, number, number],
        border: [number, number, number],
        maxW: number
      ) => {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(5.6);
        const padX = 2.8;
        const pw = Math.min(maxW - 1.8, pdf.getTextWidth(text) + padX * 2);
        const ph = 4.0;
        const px = cx - pw / 2;
        const py = cy - ph / 2;
        pdf.setFillColor(bg[0], bg[1], bg[2]);
        pdf.setDrawColor(border[0], border[1], border[2]);
        pdf.setLineWidth(0.2);
        pdf.roundedRect(px, py, pw, ph, ph / 2, ph / 2, 'FD');
        pdf.setTextColor(fg[0], fg[1], fg[2]);
        pdf.text(text, cx, cy + 1.05, { align: 'center' });
      };

      let cursorY = drawHeaderBanner();
      cursorY = drawTableHeader(cursorY);

      const lineHeight = 3.35;

      tableData.rows.forEach((row, rIdx) => {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(6.4);
        const cellLines = row.map((cell, cIdx) => {
          const h = tableData.headers[cIdx];
          if (h === 'Gol' || h === 'Status' || h === 'Kategori' || h === 'No') {
            return [String(cell || '')];
          }
          return pdf.splitTextToSize(String(cell || ''), Math.max(4, colWidths[cIdx] - 3.0));
        });
        const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
        const hasScoreBar =
          tableData.headers.includes('Total IP') || tableData.headers.includes('Rata-rata IP');
        const rowH = Math.max(hasScoreBar ? 7.2 : 6.0, maxLines * lineHeight + 2.8);

        if (cursorY + rowH > pageH - marginBottom) {
          pdf.addPage();
          cursorY = drawContinuationHeader();
          cursorY = drawTableHeader(cursorY);
        }

        // Row background alternating softly
        if (rIdx % 2 === 1) {
          pdf.setFillColor(246, 250, 248);
          pdf.rect(marginX, cursorY, tableW, rowH, 'F');
        } else {
          pdf.setFillColor(255, 255, 255);
          pdf.rect(marginX, cursorY, tableW, rowH, 'F');
        }

        // Subtle gold highlight tint on #1 rank row when sorted by IP
        const scoreHeaderIdx = tableData.headers.findIndex(
          (h) => h === 'Total IP' || h === 'Rata-rata IP'
        );
        const numericScore =
          scoreHeaderIdx >= 0 ? Number(row[scoreHeaderIdx]) || 0 : 0;
        const isTop3 = isSortedByIP && rIdx < 3 && numericScore > 0;
        if (isSortedByIP && rIdx === 0 && numericScore > 0) {
          pdf.setFillColor(255, 251, 235);
          pdf.rect(marginX, cursorY, tableW, rowH, 'F');
        }

        // Soft tint band behind 4 component score columns
        if (tableData.compRange) {
          const [startIdx, endIdx] = tableData.compRange;
          let gx = marginX;
          for (let i = 0; i < startIdx; i++) gx += colWidths[i];
          let gw = 0;
          for (let i = startIdx; i <= endIdx; i++) gw += colWidths[i];
          pdf.setFillColor(
            rIdx % 2 === 1 ? 236 : 243,
            rIdx % 2 === 1 ? 245 : 249,
            rIdx % 2 === 1 ? 240 : 246
          );
          pdf.rect(gx, cursorY, gw, rowH, 'F');
        }

        // Clean horizontal hairline divider
        pdf.setDrawColor(224, 232, 228);
        pdf.setLineWidth(0.16);
        pdf.line(marginX, cursorY + rowH, marginX + tableW, cursorY + rowH);

        // Soft outer left/right border
        pdf.setDrawColor(210, 222, 216);
        pdf.line(marginX, cursorY, marginX, cursorY + rowH);
        pdf.line(marginX + tableW, cursorY, marginX + tableW, cursorY + rowH);

        const midY = cursorY + rowH / 2;
        let x = marginX;
        cellLines.forEach((lines, cIdx) => {
          const cw = colWidths[cIdx];
          const align = tableData.alignments[cIdx];
          const headerName = tableData.headers[cIdx];
          const rawVal = String(row[cIdx] ?? '');
          const isComp =
            tableData.compRange !== null &&
            cIdx >= tableData.compRange[0] &&
            cIdx <= tableData.compRange[1];

          const tx = align === 'center' ? x + cw / 2 : align === 'right' ? x + cw - 2.0 : x + 2.0;

          if (headerName === 'No' && isTop3) {
            const medalBg: [number, number, number] =
              rIdx === 0 ? [217, 169, 32] : rIdx === 1 ? [148, 163, 184] : [184, 115, 51];
            pdf.setFillColor(medalBg[0], medalBg[1], medalBg[2]);
            pdf.circle(x + cw / 2, midY, 2.55, 'F');
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(6.2);
            pdf.setTextColor(255, 255, 255);
            pdf.text(rawVal, x + cw / 2, midY + 1.05, { align: 'center' });
          } else if (headerName === 'Status') {
            if (rawVal === 'Sudah') {
              drawPill(x + cw / 2, midY, 'Sudah', [220, 252, 231], [6, 95, 70], [134, 239, 172], cw);
            } else {
              drawPill(x + cw / 2, midY, 'Belum', [241, 245, 249], [100, 116, 139], [203, 213, 225], cw);
            }
          } else if (headerName === 'Kategori') {
            const style = KATEGORI_STYLE_MAP[rawVal];
            if (style) {
              drawPill(x + cw / 2, midY, style.label, style.bg, style.fg, style.border, cw);
            } else {
              pdf.setFont('helvetica', 'normal');
              pdf.setFontSize(6.4);
              pdf.setTextColor(148, 163, 184);
              pdf.text('-', x + cw / 2, midY + 1.0, { align: 'center' });
            }
          } else if (headerName === 'Total IP' || headerName === 'Rata-rata IP') {
            if (rawVal !== '-' && numericScore > 0) {
              const kat = KATEGORI_STYLE_MAP[getKategoriLabel(numericScore)];
              pdf.setFont('helvetica', 'bold');
              pdf.setFontSize(7.6);
              pdf.setTextColor(1, 50, 32);
              pdf.text(rawVal, x + cw - 2.0, midY - 0.1, { align: 'right' });

              // Inline mini progress bar scaled 0-100
              const bw = Math.max(10, cw - 4.0);
              const bx = x + 2.0;
              const by = midY + 1.15;
              pdf.setFillColor(222, 232, 227);
              pdf.roundedRect(bx, by, bw, 1.3, 0.65, 0.65, 'F');
              const fw = Math.max(1.4, (Math.min(100, numericScore) / 100) * bw);
              pdf.setFillColor(kat.bar[0], kat.bar[1], kat.bar[2]);
              pdf.roundedRect(bx, by, fw, 1.3, 0.65, 0.65, 'F');
            } else {
              pdf.setFont('helvetica', 'normal');
              pdf.setFontSize(6.5);
              pdf.setTextColor(148, 163, 184);
              pdf.text('-', x + cw - 2.0, midY + 1.0, { align: 'right' });
            }
          } else if (headerName === 'Capaian') {
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(6.6);
            pdf.setTextColor(4, 120, 87);
            pdf.text(rawVal, tx, midY + 1.0, { align });
          } else if (headerName === 'Gol') {
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(5.9);
            pdf.setTextColor(51, 65, 85);
            pdf.text(rawVal, x + cw / 2, midY + 0.95, { align: 'center' });
          } else if (headerName === 'NIP') {
            pdf.setFont('courier', 'normal');
            pdf.setFontSize(6.0);
            pdf.setTextColor(51, 65, 85);
            pdf.text(rawVal, tx, midY + 0.95, { align });
          } else if (headerName === 'Nama Pegawai' || headerName === 'Unit Kerja / Satuan Kerja') {
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(6.35);
            pdf.setTextColor(15, 23, 42);
            const blockStartY = midY - ((lines.length - 1) * lineHeight) / 2 + 1.0;
            lines.forEach((ln: string, li: number) => {
              pdf.text(ln, tx, blockStartY + li * lineHeight, { align });
            });
          } else if (isComp) {
            pdf.setFont('helvetica', rawVal === '-' ? 'normal' : 'bold');
            pdf.setFontSize(6.5);
            pdf.setTextColor(rawVal === '-' ? 148 : 6, rawVal === '-' ? 163 : 78, rawVal === '-' ? 184 : 59);
            pdf.text(rawVal, tx, midY + 1.0, { align });
          } else {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6.25);
            pdf.setTextColor(51, 65, 85);
            const blockStartY = midY - ((lines.length - 1) * lineHeight) / 2 + 1.0;
            lines.forEach((ln: string, li: number) => {
              pdf.text(ln, tx, blockStartY + li * lineHeight, { align });
            });
          }
          x += cw;
        });

        cursorY += rowH;
      });

      if (tableData.footerRow) {
        const rowH = 8.0;
        if (cursorY + rowH > pageH - marginBottom) {
          pdf.addPage();
          cursorY = drawContinuationHeader();
          cursorY = drawTableHeader(cursorY);
        }
        pdf.setFillColor(228, 243, 236);
        pdf.rect(marginX, cursorY, tableW, rowH, 'F');
        pdf.setDrawColor(1, 66, 42);
        pdf.setLineWidth(0.5);
        pdf.line(marginX, cursorY, marginX + tableW, cursorY);
        pdf.setDrawColor(212, 175, 55);
        pdf.setLineWidth(0.45);
        pdf.line(marginX, cursorY + rowH, marginX + tableW, cursorY + rowH);

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.8);
        pdf.setTextColor(1, 50, 32);
        let x = marginX;
        tableData.footerRow.forEach((cell, cIdx) => {
          const cw = colWidths[cIdx];
          const align = tableData.alignments[cIdx];
          const tx = align === 'center' ? x + cw / 2 : align === 'right' ? x + cw - 2.0 : x + 2.0;
          pdf.text(cell, tx, cursorY + 5.1, { align });
          x += cw;
        });
        cursorY += rowH;
      }

      // Elegant closing predikat scale legend card on final page
      if (reportType !== 'belum') {
        const scaleH = 9.0;
        if (cursorY + scaleH + 4 > pageH - marginBottom) {
          pdf.addPage();
          cursorY = drawContinuationHeader();
        }
        cursorY += 3.5;
        pdf.setFillColor(248, 250, 249);
        pdf.setDrawColor(220, 230, 225);
        pdf.setLineWidth(0.2);
        pdf.roundedRect(marginX, cursorY, tableW, scaleH, 1.5, 1.5, 'FD');

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(5.5);
        pdf.setTextColor(71, 85, 105);
        pdf.text('KETERANGAN PREDIKAT IP-ASN:', marginX + 3.2, cursorY + 5.4);

        const scales = [
          { label: 'Sangat Tinggi (91–100)', color: [0, 118, 102] as [number, number, number] },
          { label: 'Tinggi (81–90)', color: [21, 128, 61] as [number, number, number] },
          { label: 'Sedang (71–80)', color: [217, 119, 6] as [number, number, number] },
          { label: 'Rendah (61–70)', color: [234, 88, 12] as [number, number, number] },
          { label: 'Sangat Rendah (≤60)', color: [225, 29, 72] as [number, number, number] },
        ];
        let sx = marginX + 41;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(5.6);
        scales.forEach((sc) => {
          pdf.setFillColor(sc.color[0], sc.color[1], sc.color[2]);
          pdf.circle(sx, cursorY + 4.7, 0.95, 'F');
          pdf.setTextColor(51, 65, 85);
          pdf.text(sc.label, sx + 2.1, cursorY + 5.4);
          sx += pdf.getTextWidth(sc.label) + 7.2;
        });

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(5.5);
        pdf.setTextColor(1, 66, 42);
        pdf.text('Bobot Maks: Kin. 30 • Dis. 5 • Komp. 40 • Kual. 25', marginX + tableW - 3.2, cursorY + 5.4, {
          align: 'right',
        });
      }

      // Page numbers & refined footer on every page
      const pageCount = pdf.getNumberOfPages();
      const printedAt = new Date().toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      for (let p = 1; p <= pageCount; p++) {
        pdf.setPage(p);
        pdf.setDrawColor(212, 175, 55);
        pdf.setLineWidth(0.35);
        pdf.line(marginX, pageH - 10.2, marginX + tableW, pageH - 10.2);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(6.2);
        pdf.setTextColor(100, 116, 139);
        const sortLabel = isSortedByIP ? '  •  Diurutkan: Nilai IP Tertinggi' : '';
        pdf.text(
          `Dicetak: ${printedAt}${sortLabel}  •  Kankemenag Kab. Gunungkidul`,
          marginX,
          pageH - 6.2
        );

        // Rounded page badge on right
        const pgText = `Halaman ${p} / ${pageCount}`;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.0);
        const pgW = pdf.getTextWidth(pgText) + 5.4;
        const pgX = pageW - marginX - pgW;
        const pgY = pageH - 8.7;
        pdf.setFillColor(240, 248, 244);
        pdf.setDrawColor(186, 218, 204);
        pdf.setLineWidth(0.2);
        pdf.roundedRect(pgX, pgY, pgW, 3.8, 1.9, 1.9, 'FD');
        pdf.setTextColor(1, 66, 42);
        pdf.text(pgText, pgX + pgW / 2, pgY + 2.65, { align: 'center' });
      }

      pdf.save(`Rekap_IP_ASN_${reportType}_${fileSuffix}.pdf`);
      setFeedback({ type: 'success', text: 'Dokumen PDF berhasil diunduh.' });
    } catch {
      setFeedback({ type: 'error', text: 'Gagal membuat file PDF. Silakan coba lagi.' });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = () => {
    setFeedback(null);
    if (!hasSelection || activeRowCount === 0) {
      setFeedback({ type: 'error', text: 'Pilih minimal satu unit kerja yang memiliki data.' });
      return;
    }

    try {
      const existingFrame = document.getElementById('rekap-ipasn-print-frame');
      if (existingFrame) existingFrame.remove();

      const printedAt = new Date().toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      const logoUrl = `${window.location.origin}${OFFICIAL_LOGO_PATH}`;

      const compMaxLabelMap: Record<string, string> = {
        Kinerja: '30',
        Disiplin: '5',
        'Komp.': '40',
        'Kual.': '25',
      };

      const renderColGroup = tableData.colWeights
        .map((w) => `<col style="width:${(w * 100).toFixed(2)}%;" />`)
        .join('');

      let theadHtml = '';
      if (tableData.compRange) {
        const [startIdx, endIdx] = tableData.compRange;
        const span = endIdx - startIdx + 1;
        const topRow = tableData.headers
          .map((h, i) => {
            if (i === startIdx) {
              return `<th colspan="${span}" class="th-group">${escapeHtml(tableData.compGroupLabel)}</th>`;
            }
            if (i > startIdx && i <= endIdx) return '';
            return `<th rowspan="2" style="text-align:${tableData.alignments[i]};">${escapeHtml(h)}</th>`;
          })
          .join('');
        const subRow = tableData.headers
          .slice(startIdx, endIdx + 1)
          .map((h, offset) => {
            const ci = startIdx + offset;
            const maxVal = compMaxLabelMap[h];
            return `<th class="th-sub" style="text-align:${tableData.alignments[ci]};">${escapeHtml(h)}${maxVal ? `<span class="th-max">(${maxVal})</span>` : ''}</th>`;
          })
          .join('');
        theadHtml = `<tr>${topRow}</tr><tr>${subRow}</tr>`;
      } else {
        theadHtml = `<tr>${tableData.headers
          .map((h, i) => `<th style="text-align:${tableData.alignments[i]};">${escapeHtml(h)}</th>`)
          .join('')}</tr>`;
      }

      const getKategoriClass = (label: string) => {
        switch (label) {
          case 'Sangat Tinggi':
            return 'pill-kat-st';
          case 'Tinggi':
            return 'pill-kat-t';
          case 'Sedang':
            return 'pill-kat-s';
          case 'Rendah':
            return 'pill-kat-r';
          case 'Sangat Rendah':
            return 'pill-kat-sr';
          default:
            return '';
        }
      };

      const scoreIdx = tableData.headers.findIndex((h) => h === 'Total IP' || h === 'Rata-rata IP');

      const bodyRows = tableData.rows
        .map((row, ri) => {
          const rowScore = scoreIdx >= 0 ? Number(row[scoreIdx]) || 0 : 0;
          const isTop3 = isSortedByIP && ri < 3 && rowScore > 0;
          const isRank1 = isSortedByIP && ri === 0 && rowScore > 0;

          const cells = row
            .map((cell, ci) => {
              const headerName = tableData.headers[ci];
              const isComp =
                tableData.compRange !== null &&
                ci >= tableData.compRange[0] &&
                ci <= tableData.compRange[1];
              const classes: string[] = [];
              if (isComp) classes.push('td-comp');

              let inner = escapeHtml(cell);

              if (headerName === 'No') {
                classes.push('td-num');
                if (isTop3) {
                  const medalCls = ri === 0 ? 'rank-1' : ri === 1 ? 'rank-2' : 'rank-3';
                  inner = `<span class="rank-badge ${medalCls}">${escapeHtml(cell)}</span>`;
                }
              } else if (headerName === 'Gol') {
                classes.push('td-gol');
              } else if (headerName === 'NIP') {
                classes.push('td-mono');
              } else if (headerName === 'Nama Pegawai' || headerName === 'Unit Kerja / Satuan Kerja') {
                classes.push('td-strong');
              } else if (headerName === 'Status') {
                inner =
                  cell === 'Sudah'
                    ? `<span class="pill pill-sudah">Sudah</span>`
                    : `<span class="pill pill-belum">Belum</span>`;
              } else if (headerName === 'Kategori' && cell !== '-') {
                inner = `<span class="pill ${getKategoriClass(cell)}">${escapeHtml(cell)}</span>`;
              } else if (headerName === 'Total IP' || headerName === 'Rata-rata IP') {
                classes.push('td-score');
                const num = Number(cell);
                if (cell !== '-' && !Number.isNaN(num) && num > 0) {
                  const kat = KATEGORI_STYLE_MAP[getKategoriLabel(num)];
                  inner = `<div class="score-cell"><span class="score-num">${escapeHtml(cell)}</span><div class="score-track"><div class="score-fill" style="width:${Math.min(100, Math.max(2, num))}%;background:${kat.hexBar};"></div></div></div>`;
                } else {
                  inner = `<span class="td-muted">-</span>`;
                }
              } else if (headerName === 'Capaian') {
                classes.push('td-pct');
              } else if (isComp && cell === '-') {
                classes.push('td-muted');
              } else if (isComp) {
                classes.push('td-comp-val');
              }

              return `<td class="${classes.join(' ')}" style="text-align:${tableData.alignments[ci]};">${inner}</td>`;
            })
            .join('');
          const rowCls = [ri % 2 === 1 ? 'zebra' : '', isRank1 ? 'rank-top' : ''].filter(Boolean).join(' ');
          return `<tr class="${rowCls}">${cells}</tr>`;
        })
        .join('');

      const footerHtml = tableData.footerRow
        ? `<tfoot><tr>${tableData.footerRow
            .map(
              (cell, ci) =>
                `<td style="text-align:${tableData.alignments[ci]};">${escapeHtml(cell)}</td>`
            )
            .join('')}</tr></tfoot>`
        : '';

      const avgKatLabel = totals.sudah > 0 ? getKategoriLabel(totals.avgIP) : null;
      const avgKatStyle = avgKatLabel ? KATEGORI_STYLE_MAP[avgKatLabel] : null;

      const distSegments = [
        { label: 'Sangat Tinggi', count: distribution.st, color: '#007666' },
        { label: 'Tinggi', count: distribution.t, color: '#15803d' },
        { label: 'Sedang', count: distribution.s, color: '#d97706' },
        { label: 'Rendah', count: distribution.r, color: '#ea580c' },
        { label: 'Sangat Rendah', count: distribution.sr, color: '#e11d48' },
        { label: 'Belum', count: distribution.belum, color: '#cbd5e1' },
      ];
      const distBarHtml =
        distribution.total > 0
          ? distSegments
              .filter((d) => d.count > 0)
              .map(
                (d) =>
                  `<div style="width:${((d.count / distribution.total) * 100).toFixed(2)}%;background:${d.color};height:100%;"></div>`
              )
              .join('')
          : '';
      const distLegendHtml = distSegments
        .map(
          (d) =>
            `<span class="dist-item"><span class="dist-dot" style="background:${d.color};"></span>${escapeHtml(d.label)}: <strong>${d.count}</strong></span>`
        )
        .join('');

      const htmlDoc = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(reportTitleMap[reportType])} - ${escapeHtml(scopeSubtitle)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm 11mm 11mm 11mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Inter", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
    }

    /* Official Luxury Letterhead Banner */
    .banner {
      position: relative;
      overflow: hidden;
      background: linear-gradient(125deg, #012417 0%, #004a31 54%, #08675d 100%);
      color: #ffffff;
      padding: 15px 20px;
      border-radius: 12px 12px 0 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      border-top: 2px solid rgba(244, 217, 122, 0.55);
    }
    .banner-deco {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    .banner-left {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 0;
    }
    .logo-wrap {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
    }
    .logo-wrap::before {
      content: "";
      position: absolute;
      inset: -8px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(244,217,122,0.22) 0%, rgba(244,217,122,0) 70%);
      pointer-events: none;
    }
    .logo-wrap img {
      position: relative;
      height: 48px;
      width: auto;
      display: block;
      filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.35));
    }
    .eyebrow {
      font-size: 7.8px;
      font-weight: 800;
      letter-spacing: 0.13em;
      color: #f0d472;
      text-transform: uppercase;
    }
    .title {
      font-size: 17.5px;
      font-weight: 800;
      letter-spacing: -0.02em;
      line-height: 1.18;
      margin-top: 2px;
    }
    .scope-line {
      font-size: 8.7px;
      color: #d6ede4;
      margin-top: 3px;
    }
    .scope-line strong { color: #ffffff; }
    .sort-chip {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 7px;
      border-radius: 999px;
      background: rgba(244, 217, 122, 0.14);
      border: 1px solid rgba(244, 217, 122, 0.42);
      color: #fae9a6;
      font-size: 7.4px;
      font-weight: 700;
      vertical-align: middle;
    }
    .banner-right {
      position: relative;
      z-index: 1;
      text-align: right;
      flex-shrink: 0;
    }
    .period-pill {
      display: inline-block;
      font-size: 10.5px;
      font-weight: 800;
      color: #fbeaa2;
      white-space: nowrap;
      padding: 5.5px 14px;
      border: 1px solid rgba(244, 217, 122, 0.65);
      background: rgba(12, 74, 54, 0.72);
      border-radius: 999px;
      letter-spacing: 0.03em;
    }
    .period-sub {
      font-size: 7.1px;
      color: #c0e1d4;
      margin-top: 4px;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      font-weight: 700;
    }
    .gold-rule {
      position: relative;
      height: 3.5px;
      background: linear-gradient(90deg, #a87b16 0%, #f8e086 50%, #a87b16 100%);
      margin-bottom: 10px;
      border-radius: 0 0 2px 2px;
    }
    .gold-rule::after {
      content: "";
      position: absolute;
      left: 50%;
      top: 50%;
      width: 7px;
      height: 7px;
      background: #e6c14d;
      border: 1px solid #fff6d2;
      transform: translate(-50%, -50%) rotate(45deg);
    }

    /* Executive KPI Summary Cards */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 8px;
      margin-bottom: 8px;
    }
    .kpi-card {
      position: relative;
      overflow: hidden;
      background: #fcfdfd;
      border: 1px solid #dce5e0;
      border-top: 3px solid #1e293b;
      border-radius: 9px;
      padding: 8px 11px 7px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
    }
    .kpi-card.ok {
      background: #f3fbf7;
      border-color: #b8e4d0;
      border-top-color: #059669;
    }
    .kpi-card.muted {
      background: #f8fafc;
      border-color: #d8e0ea;
      border-top-color: #94a3b8;
    }
    .kpi-card.accent {
      background: linear-gradient(135deg, #f0f9f5 0%, #e4f3ef 100%);
      border-color: #a4d4c0;
      border-top-color: #004d30;
    }
    .kpi-card.gold {
      background: linear-gradient(135deg, #fffdf4 0%, #fbf3dc 100%);
      border-color: #e8cd80;
      border-top-color: #c2921c;
    }
    .kpi-label {
      font-size: 6.7px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #5b7168;
      margin-bottom: 2px;
    }
    .kpi-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .kpi-val {
      font-size: 16px;
      font-weight: 800;
      line-height: 1.08;
      font-variant-numeric: tabular-nums;
      color: #0f172a;
    }
    .kpi-val.green { color: #047857; }
    .kpi-val.slate { color: #475569; }
    .kpi-val.deep { color: #013824; }
    .kpi-val.amber { color: #8c5c0c; }
    .kpi-sub {
      font-size: 6.8px;
      color: #64748b;
      margin-top: 3px;
    }
    .kpi-bar {
      height: 3.5px;
      background: #d5e8df;
      border-radius: 999px;
      overflow: hidden;
      margin-top: 5px;
    }
    .kpi-bar-fill {
      height: 100%;
      background: linear-gradient(90deg, #006640 0%, #d4af37 100%);
      border-radius: 999px;
    }

    /* Segmented Category Distribution Strip */
    .dist-card {
      background: #f8faf9;
      border: 1px solid #dce6e1;
      border-radius: 8px;
      padding: 6px 11px 7px;
      margin-bottom: 9px;
    }
    .dist-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 4.5px;
    }
    .dist-title {
      font-size: 6.6px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #475569;
    }
    .dist-legend {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      font-size: 6.8px;
      color: #334155;
    }
    .dist-item {
      display: inline-flex;
      align-items: center;
      gap: 3.5px;
      white-space: nowrap;
    }
    .dist-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      display: inline-block;
    }
    .dist-track {
      height: 6px;
      background: #e2e8f0;
      border-radius: 999px;
      overflow: hidden;
      display: flex;
    }

    /* Modern Clean Table (avoid overflow:hidden so thead repeats on every printed page) */
    .table-shell {
      border: none;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 8px;
      border: 1px solid #d2ded8;
    }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    th {
      background: #01422a;
      color: #ffffff;
      padding: 6px 4.5px;
      border-right: 1px solid rgba(255, 255, 255, 0.14);
      border-bottom: 2px solid #d4af37;
      font-weight: 700;
      font-size: 7.6px;
      letter-spacing: 0.02em;
      vertical-align: middle;
    }
    th:last-child { border-right: none; }
    th.th-group {
      background: linear-gradient(90deg, #9b7416 0%, #c89f2f 50%, #9b7416 100%);
      color: #ffffff;
      font-size: 7px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      padding: 3.5px 4px;
      text-align: center;
      border-bottom: 1px solid rgba(255, 255, 255, 0.35);
    }
    th.th-sub {
      background: #055437;
      font-size: 7.2px;
      padding: 4.5px 3px;
    }
    .th-max {
      display: block;
      font-size: 6.2px;
      font-weight: 600;
      color: #d6ece0;
      margin-top: 1px;
    }
    td {
      padding: 5px 4.5px;
      border-bottom: 1px solid #e0e8e4;
      vertical-align: middle;
      word-wrap: break-word;
      overflow-wrap: break-word;
      line-height: 1.28;
    }
    tr.zebra td { background: #f6faf8; }
    tr.rank-top td { background: #fffbeb; }
    td.td-comp {
      background: #f3f9f6;
    }
    tr.zebra td.td-comp {
      background: #ecf5f0;
    }
    td.td-comp-val {
      font-weight: 700;
      color: #064e3b;
      font-variant-numeric: tabular-nums;
    }
    td.td-muted { color: #94a3b8; }
    td.td-num {
      color: #64748b;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    td.td-gol {
      white-space: nowrap;
      font-weight: 700;
      font-size: 7.1px;
      color: #334155;
    }
    td.td-mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 7.3px;
      color: #334155;
      letter-spacing: -0.015em;
    }
    td.td-strong {
      font-weight: 700;
      color: #0f172a;
    }
    td.td-score {
      font-weight: 800;
      color: #013220;
      font-variant-numeric: tabular-nums;
    }
    .score-cell {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 2.5px;
    }
    .score-num {
      font-size: 8.8px;
      font-weight: 800;
      line-height: 1;
      color: #013220;
    }
    .score-track {
      width: 100%;
      height: 3px;
      background: #dee8e3;
      border-radius: 999px;
      overflow: hidden;
    }
    .score-fill {
      height: 100%;
      border-radius: 999px;
    }
    td.td-pct {
      font-weight: 700;
      color: #047857;
      font-variant-numeric: tabular-nums;
    }

    /* Top 3 Rank Badges */
    .rank-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      color: #ffffff;
      font-size: 7.5px;
      font-weight: 800;
      line-height: 1;
    }
    .rank-1 { background: linear-gradient(135deg, #e5b73b 0%, #b88416 100%); box-shadow: 0 1px 3px rgba(184,132,22,0.4); }
    .rank-2 { background: linear-gradient(135deg, #a8b5c4 0%, #64748b 100%); }
    .rank-3 { background: linear-gradient(135deg, #d18b4f 0%, #9a5b25 100%); }

    /* Semantic Pills */
    .pill {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 6.7px;
      font-weight: 700;
      white-space: nowrap;
      line-height: 1.25;
      border: 1px solid transparent;
    }
    .pill-sudah { background: #dcfce7; color: #065f46; border-color: #86efac; }
    .pill-belum { background: #f1f5f9; color: #64748b; border-color: #cbd5e1; }
    .pill-kat-st { background: #dcf5f1; color: #004d40; border-color: #6ec8bc; }
    .pill-kat-t { background: #dcfce7; color: #166534; border-color: #86efac; }
    .pill-kat-s { background: #fef3c7; color: #92400e; border-color: #f5c64c; }
    .pill-kat-r { background: #ffedd5; color: #9a3412; border-color: #fdba74; }
    .pill-kat-sr { background: #ffe4e6; color: #9f1239; border-color: #fda4af; }

    tfoot td {
      background: #e4f3ec;
      color: #013220;
      font-weight: 800;
      border-top: 2px solid #01422a;
      border-bottom: 2px solid #d4af37;
      padding: 6.5px 4.5px;
      font-variant-numeric: tabular-nums;
    }

    /* Predikat Scale & Attribution Footer */
    .scale-box {
      margin-top: 8px;
      padding: 6px 11px;
      background: #f8faf9;
      border: 1px solid #dce6e1;
      border-radius: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 6.8px;
      color: #334155;
    }
    .scale-items {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 9px;
    }
    .scale-title {
      font-weight: 800;
      color: #475569;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      font-size: 6.5px;
    }
    .foot-note {
      margin-top: 7px;
      padding-top: 5px;
      border-top: 1px solid #d4af37;
      font-size: 7.2px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .legend {
      color: #334155;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <div class="banner">
    <svg class="banner-deco" viewBox="0 0 900 110" preserveAspectRatio="none" aria-hidden="true">
      <path d="M 540 0 C 655 58, 768 15, 900 74 L 900 0 Z" fill="rgba(130,224,196,0.1)" />
      <path d="M 630 110 C 735 52, 815 84, 900 26 L 900 110 Z" fill="rgba(244,217,122,0.14)" />
      <path d="M 615 110 C 725 50, 812 81, 900 24" fill="none" stroke="rgba(246,224,138,0.34)" stroke-width="1.4" />
    </svg>
    <div class="banner-left">
      <div class="logo-wrap">
        <img src="${logoUrl}" alt="Logo Kementerian Agama" />
      </div>
      <div>
        <div class="eyebrow">Kementerian Agama Republik Indonesia • Kankemenag Kab. Gunungkidul</div>
        <div class="title">${escapeHtml(reportTitleMap[reportType])}</div>
        <div class="scope-line">
          Cakupan: <strong>${escapeHtml(scopeSubtitle)}</strong> &nbsp;•&nbsp; D.I. Yogyakarta
          ${isSortedByIP ? `<span class="sort-chip">Diurutkan: Nilai IP Tertinggi</span>` : ''}
        </div>
      </div>
    </div>
    <div class="banner-right">
      <div class="period-pill">Triwulan IV 2026</div>
      <div class="period-sub">Laporan Resmi IP-ASN</div>
    </div>
  </div>
  <div class="gold-rule"></div>

  <div class="kpi-grid">
    <div class="kpi-card">
      <div class="kpi-label">Total Pegawai</div>
      <div class="kpi-val">${totals.total}</div>
      <div class="kpi-sub">ASN terdaftar</div>
    </div>
    <div class="kpi-card ok">
      <div class="kpi-label">Sudah Mengisi</div>
      <div class="kpi-val green">${totals.sudah}</div>
      <div class="kpi-sub">${totals.total > 0 ? Math.round((totals.sudah / totals.total) * 100) : 0}% terdata</div>
    </div>
    <div class="kpi-card muted">
      <div class="kpi-label">Belum Mengisi</div>
      <div class="kpi-val slate">${totals.belum}</div>
      <div class="kpi-sub">Menunggu pengisian</div>
    </div>
    <div class="kpi-card accent">
      <div class="kpi-label">Capaian Pengisian</div>
      <div class="kpi-val deep">${totals.pct}%</div>
      <div class="kpi-bar"><div class="kpi-bar-fill" style="width:${Math.min(100, Math.max(0, totals.pct))}%;"></div></div>
    </div>
    <div class="kpi-card gold">
      <div class="kpi-label">Rata-rata IP-ASN</div>
      <div class="kpi-row">
        <span class="kpi-val amber">${totals.sudah > 0 ? totals.avgIP : '-'}</span>
        ${avgKatStyle ? `<span class="pill" style="background:${avgKatStyle.hexBg};color:${avgKatStyle.hexFg};border-color:${avgKatStyle.hexBorder};">${escapeHtml(avgKatStyle.label)}</span>` : ''}
      </div>
      <div class="kpi-sub">Skala maks. 100</div>
    </div>
  </div>

  <div class="dist-card">
    <div class="dist-head">
      <span class="dist-title">Sebaran Predikat IP-ASN</span>
      <div class="dist-legend">${distLegendHtml}</div>
    </div>
    <div class="dist-track">${distBarHtml}</div>
  </div>

  <div class="table-shell">
    <table>
      <colgroup>${renderColGroup}</colgroup>
      <thead>${theadHtml}</thead>
      <tbody>${bodyRows}</tbody>
      ${footerHtml}
    </table>
  </div>

  ${
    reportType !== 'belum'
      ? `<div class="scale-box">
          <div class="scale-items">
            <span class="scale-title">Predikat IP-ASN:</span>
            <span class="dist-item"><span class="dist-dot" style="background:#007666;"></span>Sangat Tinggi (91–100)</span>
            <span class="dist-item"><span class="dist-dot" style="background:#15803d;"></span>Tinggi (81–90)</span>
            <span class="dist-item"><span class="dist-dot" style="background:#d97706;"></span>Sedang (71–80)</span>
            <span class="dist-item"><span class="dist-dot" style="background:#ea580c;"></span>Rendah (61–70)</span>
            <span class="dist-item"><span class="dist-dot" style="background:#e11d48;"></span>Sangat Rendah (≤60)</span>
          </div>
          <span class="legend">Bobot Maks: Kinerja (30) • Disiplin (5) • Komp. (40) • Kual. (25)</span>
        </div>`
      : ''
  }

  <div class="foot-note">
    <span class="legend">Dicetak: ${escapeHtml(printedAt)}${isSortedByIP ? ' &nbsp;•&nbsp; Diurutkan berdasarkan Nilai IP Tertinggi' : ''}</span>
    <span>Sistem Informasi IP-ASN • Kankemenag Kab. Gunungkidul</span>
  </div>
</body>
</html>`;

      const iframe = document.createElement('iframe');
      iframe.id = 'rekap-ipasn-print-frame';
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.opacity = '0';
      iframe.style.pointerEvents = 'none';
      document.body.appendChild(iframe);

      const frameWin = iframe.contentWindow;
      const frameDoc = iframe.contentDocument || frameWin?.document;
      if (!frameWin || !frameDoc) {
        iframe.remove();
        setFeedback({
          type: 'error',
          text: 'Cetak langsung tidak tersedia di browser ini. Silakan gunakan tombol Unduh PDF.',
        });
        return;
      }

      frameDoc.open();
      frameDoc.write(htmlDoc);
      frameDoc.close();

      setFeedback({ type: 'success', text: 'Menyiapkan pratinjau cetak...' });

      const triggerPrint = () => {
        try {
          frameWin.focus();
          frameWin.print();
        } catch {
          setFeedback({
            type: 'error',
            text: 'Browser membatasi cetak langsung. Silakan klik Unduh PDF lalu cetak file tersebut.',
          });
        }
      };

      const logoEl = frameDoc.querySelector('img');
      let printed = false;
      const safePrint = () => {
        if (printed) return;
        printed = true;
        triggerPrint();
      };

      if (logoEl && !logoEl.complete) {
        logoEl.addEventListener('load', safePrint, { once: true });
        logoEl.addEventListener('error', safePrint, { once: true });
        setTimeout(safePrint, 700);
      } else {
        setTimeout(safePrint, 250);
      }
    } catch {
      setFeedback({
        type: 'error',
        text: 'Gagal menyiapkan halaman cetak. Silakan gunakan tombol Unduh PDF.',
      });
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const reportTypeOptions: { id: RekapReportType; label: string; count: string }[] = [
    { id: 'rekap', label: 'Rekap per Unit Kerja', count: `${rekapRows.length} unit` },
    { id: 'sudah', label: 'Sudah Mengisi', count: `${totals.sudah} ASN` },
    { id: 'belum', label: 'Belum Mengisi', count: `${totals.belum} ASN` },
    { id: 'semua', label: 'Semua Pegawai', count: `${totals.total} ASN` },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-5 bg-[#011D12]/70 backdrop-blur-sm animate-in fade-in duration-200"
      style={{
        height: '100dvh',
        paddingTop: 'max(0.625rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))',
      }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Cetak dan Unduh Data Rekapitulasi"
    >
      <div
        className="w-full max-w-2xl max-h-[min(92dvh,800px)] bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-[#D4AF37]/30 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-[#012E1D] text-white border-b border-[#D4AF37]/40 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
              Cetak &amp; Unduh Data Rekapitulasi
            </h2>
            <p className="text-[11px] text-[#E6D49A] truncate">
              Pilih jenis laporan dan unit kerja yang diinginkan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-1 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-5">
          {/* Step 1: Report Type */}
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
              1. Jenis Laporan
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {reportTypeOptions.map((opt) => {
                const active = reportType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setReportType(opt.id);
                      setFeedback(null);
                    }}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-50 border-[#006640] text-[#013220] ring-1 ring-[#006640]/20'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-xs font-bold">{opt.label}</span>
                    <span
                      className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md ${
                        active ? 'bg-[#004D30] text-amber-200' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {opt.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Unit Kerja Selection */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-[#006640]" />
                <span>2. Pilih Unit Kerja</span>
              </label>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setScopeMode('all');
                    setFeedback(null);
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    scopeMode === 'all'
                      ? 'bg-white text-[#004D30] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semua Unit ({allUnitsSorted.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScopeMode('selected');
                    setFeedback(null);
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    scopeMode === 'selected'
                      ? 'bg-white text-[#004D30] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pilih Unit ({selectedUnits.length})
                </button>
              </div>
            </div>

            {scopeMode === 'selected' && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={unitSearch}
                      onChange={(e) => setUnitSearch(e.target.value)}
                      placeholder="Cari nama unit kerja..."
                      className="w-full h-9 pl-8.5 pr-8 bg-white border border-slate-200 focus:border-[#006640] focus:ring-2 focus:ring-emerald-600/15 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden"
                    />
                    {unitSearch && (
                      <button
                        type="button"
                        onClick={() => setUnitSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedUnits(filteredUnitOptions)}
                      className="px-2.5 h-9 rounded-xl bg-white border border-slate-200 hover:bg-emerald-50 text-[11px] font-bold text-[#004D30] cursor-pointer"
                    >
                      Pilih Tampil
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedUnits([])}
                      className="px-2.5 h-9 rounded-xl bg-white border border-slate-200 hover:bg-rose-50 text-[11px] font-bold text-slate-600 hover:text-rose-700 cursor-pointer"
                    >
                      Kosongkan
                    </button>
                  </div>
                </div>

                <div className="max-h-56 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                  {filteredUnitOptions.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      Unit kerja tidak ditemukan.
                    </div>
                  ) : (
                    filteredUnitOptions.map((unit) => {
                      const checked = selectedUnits.includes(unit);
                      return (
                        <label
                          key={unit}
                          className={`flex items-start gap-2.5 px-3 py-2 text-xs cursor-pointer transition-colors ${
                            checked ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleUnit(unit)}
                            className="mt-0.5 rounded border-slate-300 text-[#006640] focus:ring-[#006640]"
                          />
                          <span
                            className={`leading-snug ${
                              checked ? 'font-bold text-[#013220]' : 'font-medium text-slate-700'
                            }`}
                          >
                            {unit}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Live Selection Summary */}
          <div className="px-4 py-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-semibold text-[#013220] truncate max-w-full">
              Cakupan: <span className="font-extrabold">{scopeSubtitle}</span>
            </div>
            <div className="font-mono font-bold text-[#006640]">
              {totals.total} ASN • Sudah {totals.sudah} • Belum {totals.belum} ({totals.pct}%)
            </div>
          </div>

          {feedback && (
            <div
              className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                feedback.type === 'error'
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </div>

        {/* Pinned Action Buttons */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 shrink-0 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handlePrint}
            disabled={!hasSelection || activeRowCount === 0}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Printer className="w-4 h-4 text-slate-600" />
            <span>Cetak</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isExportingPdf || !hasSelection || activeRowCount === 0}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#004D30] hover:bg-[#003A24] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isExportingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileText className="w-4 h-4 text-[#E9C968]" />
            )}
            <span>Unduh PDF</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={!hasSelection || activeRowCount === 0}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#6F530B] border border-[#D4AF37]/60 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#9A781A]" />
            <span>Unduh Excel (CSV)</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
