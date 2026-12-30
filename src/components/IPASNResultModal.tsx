import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  X,
  Download,
  FileText,
  Share2,
  Copy,
  Check,
  Loader2,
  Edit3,
  MessageCircle,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { ASNRecord } from '../types';

interface IPASNResultModalProps {
  isOpen: boolean;
  record: ASNRecord | null;
  onClose: () => void;
  showNip?: boolean;
  isAdmin?: boolean;
  onEditAsAdmin?: () => void;
}

const getKategoriMeta = (score: number) => {
  if (score >= 91) {
    return {
      label: 'Sangat Tinggi',
      accent: '#004D30',
      ring: '#006640',
      badgeBg: '#ECFDF5',
      badgeBorder: '#A7F3D0',
      badgeText: '#065F46',
    };
  }
  if (score >= 81) {
    return {
      label: 'Tinggi',
      accent: '#047857',
      ring: '#047857',
      badgeBg: '#F0FDF4',
      badgeBorder: '#BBF7D0',
      badgeText: '#065F46',
    };
  }
  if (score >= 71) {
    return {
      label: 'Sedang',
      accent: '#92400E',
      ring: '#C9A227',
      badgeBg: '#FFFBEB',
      badgeBorder: '#FDE68A',
      badgeText: '#92400E',
    };
  }
  if (score >= 61) {
    return {
      label: 'Rendah',
      accent: '#9A3412',
      ring: '#D97706',
      badgeBg: '#FFF7ED',
      badgeBorder: '#FED7AA',
      badgeText: '#9A3412',
    };
  }
  return {
    label: 'Sangat Rendah',
    accent: '#9F1239',
    ring: '#E11D48',
    badgeBg: '#FFF1F2',
    badgeBorder: '#FECDD3',
    badgeText: '#9F1239',
  };
};

const formatDisplayNip = (nip: string, showFull: boolean): string => {
  const digits = String(nip || '').replace(/\D/g, '');
  if (!digits) return '-';
  if (showFull) return digits;
  if (digits.length >= 12) {
    return `${digits.slice(0, 8)}••••••••${digits.slice(-2)}`;
  }
  return `${digits.slice(0, 4)}••••`;
};

const sanitizeFileName = (raw: string): string => {
  return (raw || 'Pegawai')
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 50);
};

const formatDisplayDate = (value?: string): string => {
  if (!value) return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    return parsed.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return trimmed;
};

export const IPASNResultModal: React.FC<IPASNResultModalProps> = ({
  isOpen,
  record,
  onClose,
  showNip = true,
  isAdmin = false,
  onEditAsAdmin,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  const [exportingType, setExportingType] = useState<'png' | 'pdf' | 'share' | null>(null);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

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

  useEffect(() => {
    if (isOpen) {
      setActionError(null);
      setActionSuccess(null);
      setCopied(false);
    }
  }, [isOpen, record?.nip]);

  if (!isOpen || !record || typeof document === 'undefined') return null;

  const totalScore = Math.max(0, Math.min(100, Number(record.totalIP) || 0));
  const kategori = getKategoriMeta(totalScore);
  const periodeLabel = 'Triwulan IV 2026';
  const periodeFileSuffix = 'Triwulan_IV_2026';
  const displayNip = formatDisplayNip(record.nip, showNip);
  const updatedText = formatDisplayDate(record.lastUpdated);

  const disiplinMax = Number(record.disiplin) > 5 ? 10 : 5;
  const components = [
    { label: 'Kinerja', value: Number(record.kinerja) || 0, max: 30 },
    { label: 'Disiplin', value: Number(record.disiplin) || 0, max: disiplinMax },
    { label: 'Kompetensi', value: Number(record.kompetensi) || 0, max: 40 },
    { label: 'Kualifikasi', value: Number(record.kualifikasi) || 0, max: 25 },
  ];

  // Clean SVG circular score ring geometry
  const gaugeRadius = 48;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCircumference * (1 - totalScore / 100);

  const summaryText = [
    `Hasil IP-ASN ${periodeLabel}`,
    `Kankemenag Kab. Gunungkidul`,
    ``,
    `Nama: ${record.nama}${record.golongan ? ` (${record.golongan})` : ''}`,
    showNip ? `NIP: ${displayNip}` : null,
    `Unit Kerja: ${record.unitKerja}`,
    ``,
    `Total Skor: ${totalScore} / 100 (${kategori.label})`,
    `• Kinerja: ${Number(record.kinerja) || 0}/${30}`,
    `• Disiplin: ${Number(record.disiplin) || 0}/${disiplinMax}`,
    `• Kompetensi: ${Number(record.kompetensi) || 0}/${40}`,
    `• Kualifikasi: ${Number(record.kualifikasi) || 0}/${25}`,
  ]
    .filter((line) => line !== null)
    .join('\n');

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;

  const ensureLogoReady = async () => {
    const img = logoImgRef.current;
    if (!img || img.complete) return;
    await new Promise<void>((resolve) => {
      img.onload = () => resolve();
      img.onerror = () => resolve();
      setTimeout(resolve, 1200);
    });
  };

  const captureCardPng = async (): Promise<string> => {
    if (!cardRef.current) throw new Error('Elemen kartu tidak ditemukan.');
    await ensureLogoReady();

    const baseOptions = {
      pixelRatio: 2.5,
      cacheBust: true,
      backgroundColor: '#FFFFFF',
    };

    try {
      return await toPng(cardRef.current, baseOptions);
    } catch {
      return await toPng(cardRef.current, { ...baseOptions, skipFonts: true });
    }
  };

  const handleDownloadPng = async () => {
    setActionError(null);
    setActionSuccess(null);
    setExportingType('png');
    try {
      const dataUrl = await captureCardPng();
      const link = document.createElement('a');
      link.download = `Kartu_IP_ASN_${sanitizeFileName(record.nama)}_${periodeFileSuffix}.png`;
      link.href = dataUrl;
      link.click();
      setActionSuccess('Gambar berhasil diunduh.');
    } catch {
      setActionError('Gagal membuat gambar kartu. Silakan coba lagi.');
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadPdf = async () => {
    setActionError(null);
    setActionSuccess(null);
    setExportingType('pdf');
    try {
      const dataUrl = await captureCardPng();
      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Gagal memuat pratinjau kartu.'));
      });

      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 16;
      const maxW = pageWidth - margin * 2;
      const maxH = pageHeight - margin * 2;

      const aspect = img.naturalWidth / img.naturalHeight;
      let renderW = maxW;
      let renderH = renderW / aspect;
      if (renderH > maxH) {
        renderH = maxH;
        renderW = renderH * aspect;
      }

      const offsetX = (pageWidth - renderW) / 2;
      const offsetY = (pageHeight - renderH) / 2;

      pdf.setFillColor(246, 248, 247);
      pdf.rect(0, 0, pageWidth, pageHeight, 'F');
      pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, renderW, renderH, undefined, 'FAST');

      pdf.save(`Kartu_IP_ASN_${sanitizeFileName(record.nama)}_${periodeFileSuffix}.pdf`);
      setActionSuccess('PDF berhasil diunduh.');
    } catch {
      setActionError('Gagal membuat dokumen PDF. Silakan coba lagi.');
    } finally {
      setExportingType(null);
    }
  };

  const handleShare = async () => {
    setActionError(null);
    setActionSuccess(null);
    setExportingType('share');
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          const dataUrl = await captureCardPng();
          const response = await fetch(dataUrl);
          const blob = await response.blob();
          const fileName = `Kartu_IP_ASN_${sanitizeFileName(record.nama)}_${periodeFileSuffix}.png`;
          const file = new File([blob], fileName, { type: 'image/png' });

          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `Hasil IP-ASN ${record.nama}`,
              text: summaryText,
              files: [file],
            });
            setActionSuccess('Kartu berhasil dibagikan.');
            return;
          }
        } catch (err: any) {
          if (err?.name === 'AbortError') return;
        }

        try {
          await navigator.share({
            title: `Hasil IP-ASN ${record.nama}`,
            text: summaryText,
          });
          setActionSuccess('Ringkasan berhasil dibagikan.');
          return;
        } catch (err: any) {
          if (err?.name === 'AbortError') return;
        }
      }

      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setActionSuccess('Ringkasan disalin.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setActionError('Gunakan tombol WhatsApp atau Salin untuk membagikan.');
    } finally {
      setExportingType(null);
    }
  };

  const handleCopySummary = async () => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setActionSuccess('Ringkasan berhasil disalin.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setActionError('Gagal menyalin ringkasan.');
    }
  };

  const isBusy = exportingType !== null;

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
      aria-label={`Kartu Hasil IP-ASN ${record.nama}`}
    >
      <div
        className="w-full max-w-[700px] max-h-[min(92dvh,840px)] bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 bg-white border-b border-slate-100 shrink-0">
          <h2 className="text-sm font-extrabold tracking-tight text-slate-900">
            Kartu Hasil IP-ASN
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 -mr-1 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Tutup jendela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Card Preview */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-6 bg-[#F2F5F3]">
          {/* ====== AREA EKSPOR PNG & PDF (full hex/rgba colors) ====== */}
          <div
            ref={cardRef}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              overflow: 'hidden',
              border: '1px solid #DCE5DF',
              boxShadow: '0 24px 60px rgba(1, 38, 24, 0.14)',
              fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif",
              color: '#0F172A',
            }}
          >
            {/* Elegant Minimal Emerald Header Band */}
            <div
              className="px-5 py-4 sm:px-8 sm:py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4"
              style={{
                background: 'linear-gradient(135deg, #004D30 0%, #012B1B 100%)',
                borderBottom: '2.5px solid #D4AF37',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '11px',
                    backgroundColor: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '5px',
                    flexShrink: 0,
                  }}
                >
                  <img
                    ref={logoImgRef}
                    src="/logo-kemenag.svg"
                    alt="Logo Kementerian Agama"
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    crossOrigin="anonymous"
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '9px',
                      fontWeight: 700,
                      letterSpacing: '0.16em',
                      textTransform: 'uppercase',
                      color: '#E9C968',
                      marginBottom: '1px',
                    }}
                  >
                    Kementerian Agama RI
                  </div>
                  <div
                    style={{
                      fontSize: '13.5px',
                      fontWeight: 700,
                      color: '#FFFFFF',
                      lineHeight: 1.25,
                    }}
                  >
                    Kankemenag Kab. Gunungkidul
                  </div>
                </div>
              </div>

              <div
                className="self-start sm:self-auto"
                style={{
                  fontSize: '11.5px',
                  fontWeight: 700,
                  letterSpacing: '0.02em',
                  color: '#F5E7B2',
                  whiteSpace: 'nowrap',
                  padding: '4px 12px',
                  borderRadius: '999px',
                  border: '1px solid rgba(233, 201, 104, 0.42)',
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                }}
              >
                {periodeLabel}
              </div>
            </div>

            {/* Crisp Airy Identity & Score Body */}
            <div
              className="px-5 py-6 sm:px-8 sm:py-8 flex flex-col sm:flex-row sm:items-center gap-6 sm:gap-8"
              style={{ backgroundColor: '#FFFFFF' }}
            >
              {/* Left: Employee Identity */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.15em',
                    textTransform: 'uppercase',
                    color: '#9A781A',
                    marginBottom: '8px',
                  }}
                >
                  Indeks Profesionalisme ASN
                </div>

                <div
                  className="text-[20px] sm:text-[23px]"
                  style={{
                    fontWeight: 800,
                    color: '#0F172A',
                    lineHeight: 1.2,
                    letterSpacing: '-0.02em',
                    wordBreak: 'break-word',
                    marginBottom: '10px',
                  }}
                >
                  {record.nama}
                </div>

                <div
                  style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#475569',
                    fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
                    marginBottom: '10px',
                  }}
                >
                  {displayNip}
                  {record.golongan ? (
                    <span style={{ color: '#94A3B8', fontWeight: 500 }}>
                      {'  '}·{'  '}
                      <span style={{ color: '#92400E', fontWeight: 700 }}>{record.golongan}</span>
                    </span>
                  ) : null}
                </div>

                <div
                  style={{
                    fontSize: '12.5px',
                    fontWeight: 600,
                    color: '#004D30',
                    lineHeight: 1.4,
                  }}
                >
                  {record.unitKerja}
                </div>

                {record.jabatan && (
                  <div
                    style={{
                      fontSize: '11.5px',
                      color: '#64748B',
                      lineHeight: 1.4,
                      marginTop: '3px',
                    }}
                  >
                    {record.jabatan}
                  </div>
                )}
              </div>

              {/* Right: Sculptural Modern Score Ring */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  paddingTop: '4px',
                }}
              >
                <div style={{ position: 'relative', width: '126px', height: '126px' }}>
                  <svg
                    width="126"
                    height="126"
                    viewBox="0 0 126 126"
                    style={{ transform: 'rotate(-90deg)' }}
                  >
                    {/* Delicate Gold Outer Hairline */}
                    <circle
                      cx="63"
                      cy="63"
                      r="58"
                      fill="none"
                      stroke="rgba(212, 175, 55, 0.28)"
                      strokeWidth="1"
                    />
                    {/* Track */}
                    <circle
                      cx="63"
                      cy="63"
                      r={gaugeRadius}
                      fill="none"
                      stroke="#ECF1EE"
                      strokeWidth="7.5"
                    />
                    {/* Progress Arc */}
                    <circle
                      cx="63"
                      cy="63"
                      r={gaugeRadius}
                      fill="none"
                      stroke={kategori.ring}
                      strokeWidth="7.5"
                      strokeLinecap="round"
                      strokeDasharray={gaugeCircumference}
                      strokeDashoffset={gaugeOffset}
                    />
                  </svg>
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '38px',
                        fontWeight: 800,
                        color: '#013220',
                        lineHeight: 1,
                        fontVariantNumeric: 'tabular-nums',
                        letterSpacing: '-0.04em',
                      }}
                    >
                      {totalScore}
                    </span>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 600,
                        color: '#94A3B8',
                        marginTop: '3px',
                        letterSpacing: '0.04em',
                      }}
                    >
                      / 100
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: '10px',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: kategori.badgeText,
                    backgroundColor: kategori.badgeBg,
                    border: `1px solid ${kategori.badgeBorder}`,
                    padding: '3px 12px',
                    borderRadius: '999px',
                  }}
                >
                  {kategori.label}
                </div>
              </div>
            </div>

            {/* Minimal 4-Component Score Strip */}
            <div
              className="grid grid-cols-2 sm:grid-cols-4 px-5 py-4 sm:px-8 sm:py-5 gap-4 sm:gap-5"
              style={{
                backgroundColor: '#F8FAF9',
                borderTop: '1px solid #E5ECE8',
              }}
            >
              {components.map((comp) => {
                const pct = Math.max(0, Math.min(100, (comp.value / comp.max) * 100));
                return (
                  <div key={comp.label}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        justifyContent: 'space-between',
                        marginBottom: '6px',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 600,
                          color: '#64748B',
                          letterSpacing: '0.02em',
                        }}
                      >
                        {comp.label}
                      </span>
                      <span
                        style={{
                          fontSize: '14px',
                          fontWeight: 800,
                          color: '#013220',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {comp.value}
                        <span style={{ fontSize: '10px', fontWeight: 500, color: '#94A3B8' }}>
                          /{comp.max}
                        </span>
                      </span>
                    </div>
                    <div
                      style={{
                        height: '3.5px',
                        width: '100%',
                        backgroundColor: '#E2E8F0',
                        borderRadius: '999px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${pct}%`,
                          background: 'linear-gradient(90deg, #006640 0%, #C9A227 100%)',
                          borderRadius: '999px',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quiet Minimal Footer */}
            <div
              className="px-5 py-3 sm:px-8 flex items-center justify-between gap-2"
              style={{
                backgroundColor: '#FFFFFF',
                borderTop: '1px solid #EEF2F0',
                fontSize: '10px',
                color: '#94A3B8',
              }}
            >
              <span>{updatedText || 'Tercatat'}</span>
              <span style={{ letterSpacing: '0.06em', textTransform: 'uppercase', fontWeight: 600 }}>
                IP-ASN · Gunungkidul
              </span>
            </div>
          </div>
          {/* ====== END AREA EKSPOR ====== */}

          {/* Status Feedback */}
          {(actionError || actionSuccess) && (
            <div
              className={`mt-3 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                actionError
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200'
              }`}
            >
              {actionError ? (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{actionError || actionSuccess}</span>
            </div>
          )}
        </div>

        {/* Action Toolbar */}
        <div className="px-3.5 sm:px-6 py-3 sm:py-3.5 bg-white border-t border-slate-100 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={isBusy}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-[#004D30] hover:bg-[#003A24] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {exportingType === 'png' ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Download className="w-4 h-4 text-[#E9C968] shrink-0" />
                )}
                <span>Unduh Gambar</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isBusy}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#6F530B] border border-[#D4AF37]/60 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {exportingType === 'pdf' ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-[#9A781A] shrink-0" />
                )}
                <span>Unduh PDF</span>
              </button>
            </div>

            <div className="grid grid-cols-3 sm:flex sm:items-center gap-2">
              <button
                type="button"
                onClick={handleShare}
                disabled={isBusy}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {exportingType === 'share' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <Share2 className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                )}
                <span>Bagikan</span>
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleCopySummary}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="text-emerald-700">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span>Salin</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {(record.link_bukti || (isAdmin && onEditAsAdmin)) && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              {record.link_bukti ? (
                <a
                  href={record.link_bukti}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-sky-700 hover:text-sky-900 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka Bukti Dukung</span>
                </a>
              ) : (
                <span />
              )}

              {isAdmin && onEditAsAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditAsAdmin();
                  }}
                  className="inline-flex items-center gap-1.5 font-semibold text-amber-800 hover:text-amber-950 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Ubah Data Ini (Admin)</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
