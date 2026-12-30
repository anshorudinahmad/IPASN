import React, { useEffect, useRef, useState } from 'react';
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
      accent: '#065F46',
      ring: '#E8C55A',
      softBg: '#ECFDF5',
      softBorder: '#A7F3D0',
    };
  }
  if (score >= 81) {
    return {
      label: 'Tinggi',
      accent: '#047857',
      ring: '#D4AF37',
      softBg: '#F0FDF4',
      softBorder: '#BBF7D0',
    };
  }
  if (score >= 71) {
    return {
      label: 'Sedang',
      accent: '#92400E',
      ring: '#D9A441',
      softBg: '#FFFBEB',
      softBorder: '#FDE68A',
    };
  }
  if (score >= 61) {
    return {
      label: 'Rendah',
      accent: '#9A3412',
      ring: '#D97706',
      softBg: '#FFF7ED',
      softBorder: '#FED7AA',
    };
  }
  return {
    label: 'Sangat Rendah',
    accent: '#9F1239',
    ring: '#E11D48',
    softBg: '#FFF1F2',
    softBorder: '#FECDD3',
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
  // Already looks like DD/MM/YYYY or Indonesian formatted string
  if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    return parsed.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'long',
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

  // Close on Escape and lock background scroll while open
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

  if (!isOpen || !record) return null;

  const totalScore = Math.max(0, Math.min(100, Number(record.totalIP) || 0));
  const kategori = getKategoriMeta(totalScore);
  const periodeLabel = 'Triwulan IV 2026';
  const periodeFileSuffix = 'Triwulan_IV_2026';
  const displayNip = formatDisplayNip(record.nip, showNip);
  const updatedText = formatDisplayDate(record.lastUpdated);

  const disiplinMax = Number(record.disiplin) > 5 ? 10 : 5;
  const components = [
    { label: 'Kinerja', desc: 'Hasil Penilaian Kinerja (SKP)', value: Number(record.kinerja) || 0, max: 30 },
    { label: 'Disiplin', desc: 'Riwayat Hukuman Disiplin', value: Number(record.disiplin) || 0, max: disiplinMax },
    { label: 'Kompetensi', desc: 'Pengembangan Kompetensi', value: Number(record.kompetensi) || 0, max: 40 },
    { label: 'Kualifikasi', desc: 'Kualifikasi Pendidikan', value: Number(record.kualifikasi) || 0, max: 25 },
  ];

  // SVG circular gauge geometry
  const gaugeRadius = 46;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCircumference * (1 - totalScore / 100);

  // Share text summary
  const summaryText = [
    `Hasil Indeks Profesionalitas ASN (IP-ASN) ${periodeLabel}`,
    `Kantor Kementerian Agama Kabupaten Gunungkidul`,
    ``,
    `Nama: ${record.nama}${record.golongan ? ` (${record.golongan})` : ''}`,
    showNip ? `NIP: ${displayNip}` : null,
    `Jabatan: ${record.jabatan}`,
    `Unit Kerja: ${record.unitKerja}`,
    ``,
    `Total Nilai IP-ASN: ${totalScore} / 100 (${kategori.label})`,
    `• Kinerja: ${Number(record.kinerja) || 0} / 30`,
    `• Disiplin: ${Number(record.disiplin) || 0} / ${disiplinMax}`,
    `• Kompetensi: ${Number(record.kompetensi) || 0} / 40`,
    `• Kualifikasi: ${Number(record.kualifikasi) || 0} / 25`,
    ``,
    `Status: Terverifikasi (Sudah Mengisi)`,
    updatedText ? `Diperbarui: ${updatedText}` : null,
  ]
    .filter((line) => line !== null)
    .join('\n');

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;

  const ensureLogoReady = async () => {
    const img = logoImgRef.current;
    if (!img) return;
    if (img.complete) return;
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
      // Fallback bila stylesheet Google Fonts terkena pembatasan CORS browser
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
      setActionSuccess('Gambar kartu berhasil diunduh.');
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

      // Buat halaman PDF landscape A4 proporsional dengan margin elegan
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 12;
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

      pdf.setFillColor(246, 249, 247);
      pdf.rect(0, 0, pageWidth, pageHeight, 'F');
      pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, renderW, renderH, undefined, 'FAST');

      pdf.save(`Kartu_IP_ASN_${sanitizeFileName(record.nama)}_${periodeFileSuffix}.pdf`);
      setActionSuccess('Dokumen PDF berhasil diunduh.');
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

      // Fallback ke salin ringkasan bila browser tidak mendukung Web Share API
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setActionSuccess('Ringkasan disalin — siap ditempel & dikirim.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setActionError('Fitur berbagi tidak tersedia di browser ini. Gunakan tombol WhatsApp atau Salin.');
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
      setActionSuccess('Ringkasan hasil berhasil disalin ke papan klip.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setActionError('Gagal menyalin teks. Silakan pilih tombol WhatsApp atau Unduh.');
    }
  };

  const isBusy = exportingType !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#011F14]/70 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Kartu Hasil IP ASN ${record.nama}`}
    >
      <div
        className="w-full max-w-[780px] my-auto bg-white rounded-3xl shadow-2xl border border-[#D4AF37]/40 overflow-hidden flex flex-col max-h-[95vh] animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar (tidak ikut tercetak ke gambar/PDF) */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 bg-[#012E1D] text-white border-b border-[#D4AF37]/40 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white truncate">
              Kartu Hasil Pengisian IP-ASN
            </h2>
            <p className="text-[11px] text-[#E6D49A] truncate">
              Pratinjau resmi — siap diunduh sebagai gambar, PDF, atau dibagikan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0 ml-3"
            aria-label="Tutup jendela hasil"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Certificate Preview Area */}
        <div className="overflow-y-auto p-3.5 sm:p-6 bg-[#EEF3F0]">
          {/* ====== AREA YANG DIEKSPOR KE PNG & PDF (full hex/rgba colors) ====== */}
          <div
            ref={cardRef}
            style={{
              background: 'linear-gradient(145deg, #00472C 0%, #012B1B 52%, #003E27 100%)',
              padding: '14px',
              borderRadius: '20px',
              boxShadow: '0 20px 50px rgba(1, 31, 20, 0.28)',
              fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif",
              color: '#0F172A',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Outer Subtle Champagne Gold Line */}
            <div
              style={{
                border: '1.5px solid #D4AF37',
                borderRadius: '14px',
                background: 'linear-gradient(180deg, #FFFFFF 0%, #FCFEFC 62%, #F5F9F6 100%)',
                padding: '24px 28px',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              {/* Delicate Inner Hairline Frame */}
              <div
                style={{
                  position: 'absolute',
                  inset: '7px',
                  border: '1px solid rgba(212, 175, 55, 0.36)',
                  borderRadius: '10px',
                  pointerEvents: 'none',
                }}
              />

              {/* Subtle Corner Ornaments */}
              {[
                { top: '7px', left: '7px', rotate: '0deg' },
                { top: '7px', right: '7px', rotate: '90deg' },
                { bottom: '7px', right: '7px', rotate: '180deg' },
                { bottom: '7px', left: '7px', rotate: '270deg' },
              ].map((corner, i) => (
                <svg
                  key={i}
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  style={{
                    position: 'absolute',
                    top: corner.top,
                    right: corner.right,
                    bottom: corner.bottom,
                    left: corner.left,
                    transform: `rotate(${corner.rotate})`,
                    pointerEvents: 'none',
                  }}
                >
                  <path d="M1 12V3C1 1.895 1.895 1 3 1H12" stroke="#C9A227" strokeWidth="1.5" />
                  <circle cx="5" cy="5" r="1.4" fill="#C9A227" />
                </svg>
              ))}

              {/* Subtle Geometric Watermark Emblem */}
              <svg
                width="260"
                height="260"
                viewBox="0 0 200 200"
                fill="none"
                style={{
                  position: 'absolute',
                  right: '-55px',
                  bottom: '-65px',
                  opacity: 0.045,
                  pointerEvents: 'none',
                }}
              >
                <polygon points="100,10 124,76 190,100 124,124 100,190 76,124 10,100 76,76" fill="#004D30" />
                <polygon points="100,28 118,82 172,100 118,118 100,172 82,118 28,100 82,82" stroke="#D4AF37" strokeWidth="2" />
                <circle cx="100" cy="100" r="24" stroke="#004D30" strokeWidth="2" />
              </svg>

              {/* Institutional Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                  paddingBottom: '16px',
                  borderBottom: '1px solid rgba(212, 175, 55, 0.45)',
                  position: 'relative',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                  <div
                    style={{
                      width: '54px',
                      height: '54px',
                      borderRadius: '14px',
                      backgroundColor: '#FFFFFF',
                      border: '1px solid rgba(212, 175, 55, 0.5)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '6px',
                      flexShrink: 0,
                      boxShadow: '0 4px 12px rgba(0, 77, 48, 0.08)',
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
                        fontSize: '10px',
                        fontWeight: 700,
                        letterSpacing: '0.16em',
                        textTransform: 'uppercase',
                        color: '#9A781A',
                        marginBottom: '2px',
                      }}
                    >
                      Kementerian Agama Republik Indonesia
                    </div>
                    <div
                      style={{
                        fontSize: '14px',
                        fontWeight: 800,
                        color: '#013220',
                        lineHeight: 1.25,
                      }}
                    >
                      Kantor Kementerian Agama Kabupaten Gunungkidul
                    </div>
                    <div
                      style={{
                        fontSize: '11px',
                        color: '#475569',
                        marginTop: '2px',
                      }}
                    >
                      Laporan Elektronik Indeks Profesionalitas ASN (IP-ASN)
                    </div>
                  </div>
                </div>

                {/* Period & Official Label */}
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div
                    style={{
                      fontSize: '9px',
                      fontWeight: 700,
                      letterSpacing: '0.15em',
                      textTransform: 'uppercase',
                      color: '#64748B',
                    }}
                  >
                    Periode Penilaian
                  </div>
                  <div
                    style={{
                      fontSize: '15px',
                      fontWeight: 800,
                      color: '#004D30',
                      fontVariantNumeric: 'tabular-nums',
                      lineHeight: 1.2,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {periodeLabel}
                  </div>
                  <div
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      color: '#047857',
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      marginTop: '2px',
                    }}
                  >
                    Terverifikasi
                  </div>
                </div>
              </div>

              {/* Employee Identity + Hero Score Medallion */}
              <div
                className="flex flex-col sm:flex-row"
                style={{
                  gap: '20px',
                  alignItems: 'stretch',
                  paddingTop: '18px',
                  paddingBottom: '18px',
                  borderBottom: '1px solid #E2E8F0',
                  position: 'relative',
                }}
              >
                {/* Left: Identity */}
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      letterSpacing: '0.14em',
                      textTransform: 'uppercase',
                      color: '#64748B',
                      marginBottom: '6px',
                    }}
                  >
                    Diberikan kepada Aparatur Sipil Negara
                  </div>
                  <div
                    style={{
                      fontSize: '21px',
                      fontWeight: 800,
                      color: '#0F172A',
                      lineHeight: 1.2,
                      letterSpacing: '-0.02em',
                      marginBottom: '12px',
                      wordBreak: 'break-word',
                    }}
                  >
                    {record.nama}
                  </div>

                  {/* Clean Hairline Metadata Grid */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: '10px',
                        paddingBottom: '5px',
                        borderBottom: '1px solid #F1F5F9',
                      }}
                    >
                      <span
                        style={{
                          width: '74px',
                          flexShrink: 0,
                          fontSize: '10px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          color: '#64748B',
                        }}
                      >
                        NIP
                      </span>
                      <span
                        style={{
                          fontSize: '12px',
                          fontWeight: 700,
                          color: '#1E293B',
                          fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
                        }}
                      >
                        {displayNip}
                      </span>
                      {record.golongan && (
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            color: '#92400E',
                            marginLeft: 'auto',
                            fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
                          }}
                        >
                          Gol. {record.golongan}
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: '10px',
                        paddingBottom: '5px',
                        borderBottom: '1px solid #F1F5F9',
                      }}
                    >
                      <span
                        style={{
                          width: '74px',
                          flexShrink: 0,
                          fontSize: '10px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          color: '#64748B',
                        }}
                      >
                        Jabatan
                      </span>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: '#334155', lineHeight: 1.35 }}>
                        {record.jabatan || '-'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
                      <span
                        style={{
                          width: '74px',
                          flexShrink: 0,
                          fontSize: '10px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          color: '#64748B',
                        }}
                      >
                        Unit Kerja
                      </span>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#004D30', lineHeight: 1.35 }}>
                        {record.unitKerja || '-'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Emerald & Gold Score Medallion */}
                <div
                  style={{
                    width: '196px',
                    flexShrink: 0,
                    alignSelf: 'center',
                    background: 'linear-gradient(155deg, #005436 0%, #012E1D 100%)',
                    borderRadius: '16px',
                    border: '1.5px solid #D4AF37',
                    padding: '16px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    boxShadow: '0 10px 24px rgba(1, 46, 29, 0.22)',
                  }}
                >
                  <div
                    style={{
                      fontSize: '9px',
                      fontWeight: 700,
                      letterSpacing: '0.16em',
                      textTransform: 'uppercase',
                      color: '#E9C968',
                      marginBottom: '6px',
                    }}
                  >
                    Skor Total IP-ASN
                  </div>

                  {/* Pure SVG Radial Score Ring */}
                  <div style={{ position: 'relative', width: '110px', height: '110px', marginBottom: '6px' }}>
                    <svg width="110" height="110" viewBox="0 0 110 110" style={{ transform: 'rotate(-90deg)' }}>
                      <circle
                        cx="55"
                        cy="55"
                        r={gaugeRadius}
                        fill="none"
                        stroke="rgba(255,255,255,0.14)"
                        strokeWidth="7"
                      />
                      <circle
                        cx="55"
                        cy="55"
                        r={gaugeRadius}
                        fill="none"
                        stroke={kategori.ring}
                        strokeWidth="7"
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
                          fontSize: '34px',
                          fontWeight: 800,
                          color: '#FFFFFF',
                          lineHeight: 1,
                          fontVariantNumeric: 'tabular-nums',
                          letterSpacing: '-0.03em',
                        }}
                      >
                        {totalScore}
                      </span>
                      <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.68)', marginTop: '2px' }}>
                        dari 100
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 800,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      color: '#012E1D',
                      backgroundColor: '#E9C968',
                      padding: '3px 12px',
                      borderRadius: '999px',
                    }}
                  >
                    {kategori.label}
                  </div>
                </div>
              </div>

              {/* 4 Komponen Penilaian Breakdown */}
              <div style={{ paddingTop: '16px', paddingBottom: '16px', position: 'relative' }}>
                <div
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    color: '#64748B',
                    marginBottom: '10px',
                  }}
                >
                  Rincian Komponen Penilaian
                </div>

                <div
                  className="grid grid-cols-1 sm:grid-cols-2"
                  style={{ gap: '10px' }}
                >
                  {components.map((comp) => {
                    const pct = Math.max(0, Math.min(100, (comp.value / comp.max) * 100));
                    return (
                      <div
                        key={comp.label}
                        style={{
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #E2E8F0',
                          borderRadius: '10px',
                          padding: '10px 13px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'baseline',
                            justifyContent: 'space-between',
                            gap: '8px',
                            marginBottom: '5px',
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '12px', fontWeight: 700, color: '#0F172A' }}>
                              {comp.label}
                            </div>
                            <div style={{ fontSize: '10px', color: '#64748B' }}>
                              {comp.desc}
                            </div>
                          </div>
                          <div
                            style={{
                              fontSize: '15px',
                              fontWeight: 800,
                              color: '#004D30',
                              fontVariantNumeric: 'tabular-nums',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {comp.value}
                            <span style={{ fontSize: '10.5px', fontWeight: 500, color: '#94A3B8' }}>
                              {' '}
                              / {comp.max}
                            </span>
                          </div>
                        </div>
                        <div
                          style={{
                            height: '5px',
                            width: '100%',
                            backgroundColor: '#EDF2F7',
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
              </div>

              {/* Footer Band */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  paddingTop: '12px',
                  borderTop: '1px solid rgba(212, 175, 55, 0.42)',
                  position: 'relative',
                }}
              >
                <div style={{ fontSize: '10.5px', color: '#475569' }}>
                  <span style={{ fontWeight: 700, color: '#004D30' }}>Status Pengisian:</span>{' '}
                  Sudah Mengisi
                  {updatedText && (
                    <>
                      <span style={{ margin: '0 6px', color: '#CBD5E1' }}>•</span>
                      <span>Diperbarui {updatedText}</span>
                    </>
                  )}
                </div>
                <div style={{ fontSize: '10px', color: '#64748B', fontStyle: 'italic' }}>
                  Sistem Pelaporan IP-ASN • Kankemenag Kab. Gunungkidul
                </div>
              </div>
            </div>
          </div>
          {/* ====== END AREA EKSPOR ====== */}

          {/* Status Feedback Banner */}
          {(actionError || actionSuccess) && (
            <div
              className={`mt-3 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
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

        {/* Action Toolbar (Download & Share) */}
        <div className="px-4 sm:px-6 py-4 bg-white border-t border-slate-200 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Primary Export Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={isBusy}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#004D30] hover:bg-[#003A24] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {exportingType === 'png' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 text-[#E9C968]" />
                )}
                <span>Unduh Gambar</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isBusy}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#6F530B] border border-[#D4AF37]/60 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {exportingType === 'pdf' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4 text-[#9A781A]" />
                )}
                <span>Unduh PDF</span>
              </button>
            </div>

            {/* Share Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleShare}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {exportingType === 'share' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Share2 className="w-3.5 h-3.5 text-slate-600" />
                )}
                <span>Bagikan</span>
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
                title="Kirim ringkasan melalui WhatsApp"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold transition-colors cursor-pointer"
                title="Salin ringkasan hasil"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500" />
                    <span>Salin</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Optional secondary links row */}
          {(record.link_bukti || (isAdmin && onEditAsAdmin)) && (
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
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
    </div>
  );
};
