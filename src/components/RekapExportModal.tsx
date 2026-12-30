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

  // Rekap per Unit Kerja (sorted A-Z)
  const rekapRows = useMemo((): UnitKerjaRekap[] => {
    const map = new Map<string, { total: number; sudah: number; belum: number; sumIP: number }>();
    scopedRecords.forEach((asn) => {
      const u = normalizeUnit(asn.unitKerja);
      const cur = map.get(u) || { total: 0, sudah: 0, belum: 0, sumIP: 0 };
      cur.total += 1;
      if (isRecordSudah(asn)) {
        cur.sudah += 1;
        cur.sumIP += asn.totalIP;
      } else {
        cur.belum += 1;
      }
      map.set(u, cur);
    });

    return Array.from(map.entries())
      .sort(([a], [b]) => naturalCompare(a, b))
      .map(([unitKerja, s]) => ({
        unitKerja,
        total: s.total,
        sudah: s.sudah,
        belum: s.belum,
        persentase: s.total > 0 ? Math.round((s.sudah / s.total) * 100) : 0,
        rataRataIP: s.sudah > 0 ? Number((s.sumIP / s.sudah).toFixed(1)) : 0,
      }));
  }, [scopedRecords]);

  const employeeRows = useMemo(() => {
    if (reportType === 'sudah') return scopedRecords.filter((a) => isRecordSudah(a));
    if (reportType === 'belum') return scopedRecords.filter((a) => !isRecordSudah(a));
    return scopedRecords;
  }, [scopedRecords, reportType]);

  const totals = useMemo(() => {
    const total = scopedRecords.length;
    const sudah = scopedRecords.filter((a) => isRecordSudah(a)).length;
    const belum = Math.max(0, total - sudah);
    const pct = total > 0 ? Math.round((sudah / total) * 100) : 0;
    return { total, sudah, belum, pct };
  }, [scopedRecords]);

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

  // Build tabular dataset shared by CSV, PDF, and Print
  const tableData = useMemo(() => {
    if (reportType === 'rekap') {
      return {
        headers: ['No', 'Unit Kerja / Satuan Kerja', 'Total', 'Sudah', 'Belum', 'Capaian', 'Rata-rata IP'],
        colWeights: [0.06, 0.46, 0.09, 0.09, 0.09, 0.1, 0.11],
        alignments: ['center', 'left', 'center', 'center', 'center', 'center', 'right'] as Array<'left' | 'center' | 'right'>,
        rows: rekapRows.map((r, i) => [
          String(i + 1),
          r.unitKerja,
          String(r.total),
          String(r.sudah),
          String(r.belum),
          `${r.persentase}%`,
          r.rataRataIP > 0 ? String(r.rataRataIP) : '-',
        ]),
        footerRow: [
          'Σ',
          'TOTAL KESELURUHAN',
          String(totals.total),
          String(totals.sudah),
          String(totals.belum),
          `${totals.pct}%`,
          '',
        ],
      };
    }

    if (reportType === 'sudah') {
      const headers = isAdmin
        ? ['No', 'NIP', 'Nama', 'Gol', 'Unit Kerja', 'Kin', 'Dis', 'Komp', 'Kual', 'Total IP', 'Kategori']
        : ['No', 'Nama', 'Gol', 'Jabatan', 'Unit Kerja', 'Kin', 'Dis', 'Komp', 'Kual', 'Total IP', 'Kategori'];
      const colWeights = isAdmin
        ? [0.04, 0.13, 0.18, 0.05, 0.23, 0.045, 0.045, 0.05, 0.05, 0.075, 0.105]
        : [0.04, 0.18, 0.055, 0.175, 0.21, 0.045, 0.045, 0.05, 0.05, 0.07, 0.08];
      const alignments: Array<'left' | 'center' | 'right'> = [
        'center', 'left', 'left', 'center', 'left', 'center', 'center', 'center', 'center', 'right', 'center',
      ];
      return {
        headers,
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
        ? [0.05, 0.15, 0.22, 0.06, 0.22, 0.3]
        : [0.05, 0.25, 0.07, 0.27, 0.36];
      const alignments: Array<'left' | 'center' | 'right'> = isAdmin
        ? ['center', 'left', 'left', 'center', 'left', 'left']
        : ['center', 'left', 'center', 'left', 'left'];
      return {
        headers,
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

    // semua
    const headers = isAdmin
      ? ['No', 'NIP', 'Nama Pegawai', 'Gol', 'Unit Kerja', 'Status', 'Total IP', 'Kategori']
      : ['No', 'Nama Pegawai', 'Gol', 'Jabatan', 'Unit Kerja', 'Status', 'Total IP', 'Kategori'];
    const colWeights = isAdmin
      ? [0.04, 0.14, 0.21, 0.05, 0.29, 0.08, 0.08, 0.11]
      : [0.04, 0.21, 0.055, 0.185, 0.25, 0.08, 0.075, 0.105];
    const alignments: Array<'left' | 'center' | 'right'> = [
      'center', 'left', 'left', 'center', 'left', 'center', 'right', 'center',
    ];
    return {
      headers,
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

  const handleDownloadPdf = () => {
    setFeedback(null);
    if (!hasSelection || activeRowCount === 0) {
      setFeedback({ type: 'error', text: 'Pilih minimal satu unit kerja yang memiliki data.' });
      return;
    }

    setIsExportingPdf(true);
    try {
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const marginX = 12;
      const marginTop = 12;
      const marginBottom = 14;
      const tableW = pageW - marginX * 2;
      const colWidths = tableData.colWeights.map((w) => w * tableW);

      const drawHeaderBanner = () => {
        pdf.setFillColor(1, 50, 32);
        pdf.rect(marginX, marginTop, tableW, 18, 'F');
        pdf.setFillColor(212, 175, 55);
        pdf.rect(marginX, marginTop + 18, tableW, 0.9, 'F');

        pdf.setTextColor(233, 201, 104);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.5);
        pdf.text('KEMENTERIAN AGAMA REPUBLIK INDONESIA  •  KANKEMENAG KAB. GUNUNGKIDUL', marginX + 4, marginTop + 6);

        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(12);
        pdf.text(reportTitleMap[reportType], marginX + 4, marginTop + 12.2);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(220, 238, 229);
        const rightMeta = 'Triwulan IV 2026';
        pdf.text(rightMeta, marginX + tableW - 4, marginTop + 12, { align: 'right' });

        const subLine = `Unit Kerja: ${scopeSubtitle}   •   Total: ${totals.total} ASN (Sudah: ${totals.sudah}, Belum: ${totals.belum}, Capaian: ${totals.pct}%)`;
        pdf.setTextColor(51, 65, 85);
        pdf.setFontSize(8);
        const wrappedSub = pdf.splitTextToSize(subLine, tableW);
        pdf.text(wrappedSub[0] || subLine, marginX, marginTop + 23.5);
        return marginTop + 27;
      };

      const drawTableHeader = (y: number) => {
        pdf.setFillColor(0, 77, 48);
        pdf.rect(marginX, y, tableW, 7.5, 'F');
        pdf.setTextColor(255, 255, 255);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.5);

        let x = marginX;
        tableData.headers.forEach((h, idx) => {
          const cw = colWidths[idx];
          const align = tableData.alignments[idx];
          const tx = align === 'center' ? x + cw / 2 : align === 'right' ? x + cw - 1.8 : x + 1.8;
          pdf.text(h, tx, y + 5, { align });
          x += cw;
        });
        return y + 7.5;
      };

      let cursorY = drawHeaderBanner();
      cursorY = drawTableHeader(cursorY);

      pdf.setFont('helvetica', 'normal');
      const lineHeight = 3.6;

      tableData.rows.forEach((row, rIdx) => {
        pdf.setFontSize(7.2);
        const cellLines = row.map((cell, cIdx) =>
          pdf.splitTextToSize(String(cell || ''), Math.max(4, colWidths[cIdx] - 3))
        );
        const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
        const rowH = Math.max(6.2, maxLines * lineHeight + 2.4);

        if (cursorY + rowH > pageH - marginBottom) {
          pdf.addPage();
          cursorY = drawTableHeader(marginTop);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.2);
        }

        if (rIdx % 2 === 1) {
          pdf.setFillColor(246, 250, 248);
          pdf.rect(marginX, cursorY, tableW, rowH, 'F');
        }

        pdf.setDrawColor(226, 232, 240);
        pdf.setLineWidth(0.15);
        pdf.line(marginX, cursorY + rowH, marginX + tableW, cursorY + rowH);

        pdf.setTextColor(15, 23, 42);
        let x = marginX;
        cellLines.forEach((lines, cIdx) => {
          const cw = colWidths[cIdx];
          const align = tableData.alignments[cIdx];
          const tx = align === 'center' ? x + cw / 2 : align === 'right' ? x + cw - 1.8 : x + 1.8;
          lines.forEach((ln: string, li: number) => {
            pdf.text(ln, tx, cursorY + 3.8 + li * lineHeight, { align });
          });
          x += cw;
        });

        cursorY += rowH;
      });

      if (tableData.footerRow) {
        const rowH = 7.5;
        if (cursorY + rowH > pageH - marginBottom) {
          pdf.addPage();
          cursorY = drawTableHeader(marginTop);
        }
        pdf.setFillColor(232, 244, 238);
        pdf.rect(marginX, cursorY, tableW, rowH, 'F');
        pdf.setDrawColor(0, 77, 48);
        pdf.setLineWidth(0.4);
        pdf.line(marginX, cursorY, marginX + tableW, cursorY);

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.8);
        pdf.setTextColor(1, 50, 32);
        let x = marginX;
        tableData.footerRow.forEach((cell, cIdx) => {
          const cw = colWidths[cIdx];
          const align = tableData.alignments[cIdx];
          const tx = align === 'center' ? x + cw / 2 : align === 'right' ? x + cw - 1.8 : x + 1.8;
          pdf.text(cell, tx, cursorY + 5, { align });
          x += cw;
        });
      }

      // Page numbers & print date footer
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
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7);
        pdf.setTextColor(100, 116, 139);
        pdf.text(`Dicetak: ${printedAt}  •  IP-ASN Kankemenag Kab. Gunungkidul`, marginX, pageH - 6.5);
        pdf.text(`Halaman ${p} dari ${pageCount}`, pageW - marginX, pageH - 6.5, { align: 'right' });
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

      const headerCells = tableData.headers
        .map(
          (h, i) =>
            `<th style="text-align:${tableData.alignments[i]};width:${(tableData.colWeights[i] * 100).toFixed(2)}%;">${escapeHtml(h)}</th>`
        )
        .join('');

      const bodyRows = tableData.rows
        .map(
          (row, ri) =>
            `<tr class="${ri % 2 === 1 ? 'zebra' : ''}">${row
              .map(
                (cell, ci) =>
                  `<td style="text-align:${tableData.alignments[ci]};">${escapeHtml(cell)}</td>`
              )
              .join('')}</tr>`
        )
        .join('');

      const footerHtml = tableData.footerRow
        ? `<tfoot><tr>${tableData.footerRow
            .map(
              (cell, ci) =>
                `<td style="text-align:${tableData.alignments[ci]};">${escapeHtml(cell)}</td>`
            )
            .join('')}</tr></tfoot>`
        : '';

      const htmlDoc = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(reportTitleMap[reportType])} - ${escapeHtml(scopeSubtitle)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
    }
    .banner {
      background: #013220;
      color: #ffffff;
      padding: 12px 16px;
      border-bottom: 3px solid #d4af37;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }
    .eyebrow {
      font-size: 8.5px;
      font-weight: 700;
      letter-spacing: 0.12em;
      color: #e9c968;
      text-transform: uppercase;
    }
    .title {
      font-size: 15px;
      font-weight: 800;
      margin-top: 2px;
    }
    .period {
      font-size: 11px;
      font-weight: 700;
      color: #f5e7b2;
      white-space: nowrap;
      padding: 4px 10px;
      border: 1px solid rgba(233, 201, 104, 0.45);
      border-radius: 999px;
    }
    .meta {
      font-size: 10px;
      color: #334155;
      margin-bottom: 8px;
      line-height: 1.4;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 9px;
    }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    th {
      background: #004d30;
      color: #ffffff;
      padding: 6px 5px;
      border: 1px solid #003a24;
      font-weight: 700;
      font-size: 8.5px;
    }
    td {
      padding: 4.5px 5px;
      border: 1px solid #cbd5e1;
      vertical-align: middle;
      word-wrap: break-word;
      overflow-wrap: break-word;
    }
    tr.zebra td { background: #f6faf8; }
    tfoot td {
      background: #e8f4ee;
      color: #013220;
      font-weight: 800;
      border-top: 2px solid #004d30;
      padding: 6px 5px;
    }
    .foot-note {
      margin-top: 8px;
      font-size: 8px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="banner">
    <div>
      <div class="eyebrow">Kementerian Agama Republik Indonesia • Kankemenag Kab. Gunungkidul</div>
      <div class="title">${escapeHtml(reportTitleMap[reportType])}</div>
    </div>
    <div class="period">Triwulan IV 2026</div>
  </div>
  <div class="meta">
    <strong>Unit Kerja:</strong> ${escapeHtml(scopeSubtitle)} &nbsp;•&nbsp;
    <strong>Total:</strong> ${totals.total} ASN (Sudah: ${totals.sudah}, Belum: ${totals.belum}, Capaian: ${totals.pct}%)
  </div>
  <table>
    <thead><tr>${headerCells}</tr></thead>
    <tbody>${bodyRows}</tbody>
    ${footerHtml}
  </table>
  <div class="foot-note">
    <span>Dicetak: ${escapeHtml(printedAt)}</span>
    <span>Sistem IP-ASN Kankemenag Kab. Gunungkidul</span>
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

      setFeedback({ type: 'success', text: 'Menyiapkan jendela cetak...' });

      setTimeout(() => {
        try {
          frameWin.focus();
          frameWin.print();
        } catch {
          setFeedback({
            type: 'error',
            text: 'Browser membatasi cetak langsung. Silakan klik Unduh PDF lalu cetak file tersebut.',
          });
        }
      }, 250);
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
