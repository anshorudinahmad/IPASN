import React, { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ASNRecord } from '../types';
import {
  ShieldCheck,
  CheckCircle2,
  X,
  Link2,
  FileImage,
  Building2,
  TrendingUp,
  Clock,
  Award,
  GraduationCap,
  Paperclip,
  Fingerprint,
} from 'lucide-react';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  record: ASNRecord;
  isUpdate: boolean;
  isSaving: boolean;
  uploadStatusText?: string;
  selectedFile?: File | null;
  linkBukti?: string;
}

const getKategoriMeta = (score: number) => {
  if (score >= 91) {
    return {
      label: 'Sangat Tinggi',
      pill: 'bg-teal-50 text-teal-900 border-teal-300',
      stroke: '#007666',
      dot: 'bg-teal-600',
    };
  }
  if (score >= 81) {
    return {
      label: 'Tinggi',
      pill: 'bg-emerald-50 text-emerald-900 border-emerald-300',
      stroke: '#059669',
      dot: 'bg-emerald-600',
    };
  }
  if (score >= 71) {
    return {
      label: 'Sedang',
      pill: 'bg-amber-50 text-amber-900 border-amber-300',
      stroke: '#d97706',
      dot: 'bg-amber-500',
    };
  }
  if (score >= 61) {
    return {
      label: 'Rendah',
      pill: 'bg-orange-50 text-orange-900 border-orange-300',
      stroke: '#ea580c',
      dot: 'bg-orange-500',
    };
  }
  return {
    label: 'Sangat Rendah',
    pill: 'bg-rose-50 text-rose-900 border-rose-300',
    stroke: '#e11d48',
    dot: 'bg-rose-500',
  };
};

const formatFileSize = (bytes: number) => {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
};

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  record,
  isUpdate,
  isSaving,
  uploadStatusText = 'Mengunggah file ke server...',
  selectedFile,
  linkBukti,
}) => {
  // Safe preview URL for attached image evidence
  const previewUrl = useMemo(() => {
    if (!selectedFile || !selectedFile.type.startsWith('image/')) return null;
    try {
      return URL.createObjectURL(selectedFile);
    } catch {
      return null;
    }
  }, [selectedFile]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Lock background scroll and allow Escape to close (unless currently saving)
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isSaving, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const clampedTotal = Math.max(0, Math.min(100, Number(record.totalIP) || 0));
  const kat = getKategoriMeta(clampedTotal);

  // Circular SVG score gauge metrics
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clampedTotal / 100);

  const components = [
    {
      label: 'Kinerja',
      value: Number(record.kinerja) || 0,
      max: 30,
      icon: TrendingUp,
      accentBar: 'bg-emerald-600',
      topBorder: 'border-t-emerald-600',
      iconColor: 'text-emerald-700',
    },
    {
      label: 'Disiplin',
      value: Number(record.disiplin) || 0,
      max: 5,
      icon: Clock,
      accentBar: 'bg-teal-600',
      topBorder: 'border-t-teal-600',
      iconColor: 'text-teal-700',
    },
    {
      label: 'Kompetensi',
      value: Number(record.kompetensi) || 0,
      max: 40,
      icon: Award,
      accentBar: 'bg-amber-500',
      topBorder: 'border-t-amber-500',
      iconColor: 'text-amber-600',
    },
    {
      label: 'Kualifikasi',
      value: Number(record.kualifikasi) || 0,
      max: 25,
      icon: GraduationCap,
      accentBar: 'bg-sky-600',
      topBorder: 'border-t-sky-600',
      iconColor: 'text-sky-700',
    },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-[#011D12]/70 backdrop-blur-sm animate-in fade-in duration-200"
      style={{
        height: '100dvh',
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
      onClick={() => {
        if (!isSaving) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div
        className="w-full max-w-[540px] max-h-[min(92dvh,760px)] flex flex-col rounded-2xl sm:rounded-3xl shadow-[0_24px_70px_-15px_rgba(1,36,23,0.55)] border border-[#D4AF37]/35 bg-white overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sculpted Emerald–Gold Gradient Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#012417] via-[#004A31] to-[#08675D] px-4 sm:px-6 py-4 sm:py-5 shrink-0">
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox="0 0 540 110"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M 330 0 C 400 58, 465 18, 540 72 L 540 0 Z"
              fill="rgba(130,224,196,0.10)"
            />
            <path
              d="M 380 110 C 445 55, 495 82, 540 28 L 540 110 Z"
              fill="rgba(244,217,122,0.14)"
            />
            <path
              d="M 372 110 C 440 53, 492 80, 540 26"
              fill="none"
              stroke="rgba(246,224,138,0.34)"
              strokeWidth="1.25"
            />
          </svg>

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white/10 border border-[#F4D97A]/50 flex items-center justify-center shadow-inner shrink-0 backdrop-blur-xs">
                <ShieldCheck className="w-6 h-6 text-[#F6DF8D]" />
              </div>
              <div className="min-w-0">
                <span className="inline-block text-[10px] font-bold tracking-[0.14em] uppercase text-[#F0D472] mb-0.5">
                  Verifikasi Sebelum Simpan
                </span>
                <h3
                  id="confirm-modal-title"
                  className="text-base sm:text-[18px] font-extrabold text-white leading-snug tracking-tight"
                >
                  {isUpdate
                    ? 'Konfirmasi Pembaruan Data IP ASN'
                    : 'Konfirmasi Penyimpanan Data IP ASN'}
                </h3>
                <p className="text-[11.5px] sm:text-xs text-emerald-100/90 mt-0.5 leading-relaxed">
                  Mohon periksa kembali rincian nilai dan bukti dukung sebelum dikirim.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              aria-label="Tutup konfirmasi"
              className="p-2 -mr-1 -mt-1 text-emerald-100/80 hover:text-white rounded-xl hover:bg-white/12 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Metallic Gold Accent Bar */}
        <div className="h-[3px] bg-gradient-to-r from-[#A87B16] via-[#F8E086] to-[#A87B16] shrink-0" />

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 sm:py-5 space-y-4 bg-gradient-to-b from-[#F8FBFA] to-white">
          {/* ASN Profile + Circular Score Gauge Card */}
          <div className="relative rounded-2xl border border-emerald-900/12 bg-white shadow-[0_6px_24px_-10px_rgba(1,66,42,0.14)] overflow-hidden">
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
              {/* Left: Identity */}
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <h4 className="text-base sm:text-[17px] font-extrabold text-slate-900 leading-snug break-words tracking-tight">
                    {record.nama}
                  </h4>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-slate-600 bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 rounded-full">
                      <Fingerprint className="w-3 h-3 text-slate-400 shrink-0" />
                      {record.nip}
                    </span>
                    {record.golongan && (
                      <span className="inline-flex items-center text-[10.5px] font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        Gol. {record.golongan}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2 pt-2 border-t border-slate-100">
                  <Building2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                  <p className="text-[11.5px] font-medium text-slate-600 leading-relaxed break-words">
                    {record.unitKerja}
                  </p>
                </div>
              </div>

              {/* Right: Circular Total Score Gauge */}
              <div className="flex sm:flex-col items-center justify-between sm:justify-center gap-2 pt-3 sm:pt-0 border-t sm:border-t-0 sm:border-l border-slate-100 sm:pl-5 shrink-0">
                <div className="relative w-[84px] h-[84px] flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                    <circle
                      cx="40"
                      cy="40"
                      r={radius}
                      fill="none"
                      stroke="#E5EFEA"
                      strokeWidth="7"
                    />
                    <circle
                      cx="40"
                      cy="40"
                      r={radius}
                      fill="none"
                      stroke={kat.stroke}
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      className="transition-all duration-500 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                    <span className="text-2xl font-black text-[#013824] tabular-nums">
                      {clampedTotal}
                    </span>
                    <span className="text-[9.5px] font-semibold text-slate-400 mt-0.5">/ 100</span>
                  </div>
                </div>

                <div className="flex flex-col items-end sm:items-center gap-1">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                    Total Skor IP
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10.5px] font-bold whitespace-nowrap ${kat.pill}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${kat.dot}`} />
                    {kat.label}
                  </span>
                </div>
              </div>
            </div>

            {/* 4 Component Score Breakdown */}
            <div className="px-4 sm:px-5 pb-4 pt-3 bg-[#F6FAF8] border-t border-emerald-900/8">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {components.map((comp) => {
                  const Icon = comp.icon;
                  const pct = Math.max(0, Math.min(100, (comp.value / comp.max) * 100));
                  return (
                    <div
                      key={comp.label}
                      className={`p-2.5 bg-white rounded-xl border border-slate-200/85 border-t-2 ${comp.topBorder} shadow-xs flex flex-col gap-1.5`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[9.5px] font-extrabold text-slate-500 uppercase tracking-wider truncate">
                          {comp.label}
                        </span>
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${comp.iconColor}`} />
                      </div>
                      <div className="flex items-baseline gap-0.5 tabular-nums">
                        <span className="text-base font-black text-slate-900 leading-none">
                          {comp.value}
                        </span>
                        <span className="text-[10.5px] font-semibold text-slate-400">
                          / {comp.max}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${comp.accentBar} transition-all duration-500`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bukti Dukung Card */}
          {(linkBukti || selectedFile) && (
            <div className="rounded-2xl bg-gradient-to-br from-amber-50/85 to-[#FFFDF7] border border-amber-200/90 border-l-4 border-l-[#C89B2B] p-3.5 sm:p-4 space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
                  <Paperclip className="w-3.5 h-3.5 text-[#A87B16]" />
                  Bukti Dukung yang Dilampirkan
                </span>
                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100/90 border border-emerald-200 px-2 py-0.5 rounded-full whitespace-nowrap">
                  Siap Dikirim
                </span>
              </div>

              {selectedFile && (
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/95 border border-amber-200/70 min-w-0">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={selectedFile.name}
                      className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-lg bg-amber-100/80 border border-amber-200 flex items-center justify-center shrink-0">
                      <FileImage className="w-5 h-5 text-amber-700" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-800 truncate">{selectedFile.name}</p>
                    <p className="text-[10.5px] font-mono text-slate-500 mt-0.5">
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>
                </div>
              )}

              {linkBukti && (
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/95 border border-amber-200/70 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                    <Link2 className="w-4 h-4 text-emerald-700" />
                  </div>
                  <span className="break-all font-mono text-[11px] text-slate-700 leading-relaxed pt-1">
                    {linkBukti}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Upload Progress Banner */}
          {isSaving && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300/80 text-emerald-950 flex items-center gap-3 shadow-xs">
              <span className="w-5 h-5 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-emerald-900">{uploadStatusText}</p>
                <p className="text-[11px] text-emerald-700">
                  Mohon tunggu, proses pengiriman data sedang berlangsung.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Pinned Footer Buttons */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#F4F8F6] border-t border-slate-200/80 shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[42px] px-5 py-2 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300/80 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSaving}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[42px] flex items-center justify-center gap-2 px-6 py-2 text-sm font-bold text-white bg-gradient-to-r from-[#006640] via-[#015234] to-[#023D27] hover:from-[#005535] hover:to-[#012F1E] rounded-xl shadow-lg shadow-emerald-950/25 ring-1 ring-[#F4D97A]/45 transition-all cursor-pointer disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                <span className="truncate">{uploadStatusText}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#F6DF8D] shrink-0" />
                <span>{isUpdate ? 'Ya, Perbarui Data' : 'Ya, Kirim & Simpan'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
