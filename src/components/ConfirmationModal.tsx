import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ASNRecord } from '../types';
import { AlertTriangle, CheckCircle2, X, Link2, FileImage } from 'lucide-react';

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

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-emerald-950/60 backdrop-blur-sm animate-in fade-in duration-200"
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
        className="w-full max-w-lg max-h-[min(90dvh,740px)] flex flex-col rounded-2xl sm:rounded-3xl shadow-2xl border border-white/80 bg-white overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5 border-b border-slate-100 shrink-0 bg-white">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl ring-1 ring-amber-300 shrink-0">
              <AlertTriangle className="w-5 h-5 text-amber-700" />
            </div>
            <div className="min-w-0">
              <h3
                id="confirm-modal-title"
                className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug"
              >
                {isUpdate ? 'Konfirmasi Pembaruan Data IP ASN' : 'Konfirmasi Penyimpanan Data IP ASN'}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                Mohon periksa rincian nilai &amp; bukti dukung sebelum dikirim.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Tutup konfirmasi"
            className="p-2 -mr-1 -mt-1 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-3.5">
          {/* ASN Profile Summary Card */}
          <div className="p-3.5 sm:p-4 bg-gradient-to-br from-emerald-50/75 to-amber-50/60 rounded-2xl border border-emerald-900/10 space-y-3">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2.5">
              <div className="min-w-0 flex-1">
                <span className="inline-block text-[10px] sm:text-[11px] font-bold tracking-wide uppercase text-emerald-900 bg-emerald-100/90 px-2 py-0.5 rounded-md leading-snug break-words">
                  {record.unitKerja}
                </span>
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900 mt-1.5 leading-snug break-words">
                  {record.nama}
                </h4>
                <p className="text-xs font-mono text-slate-600 mt-0.5">NIP: {record.nip}</p>
              </div>
              <div className="flex sm:flex-col items-baseline sm:items-end justify-between sm:justify-start pt-2 sm:pt-0 border-t sm:border-t-0 border-emerald-900/10 shrink-0">
                <span className="text-[11px] text-slate-500 font-semibold uppercase tracking-wide">
                  Total Skor
                </span>
                <div className="text-2xl font-black text-[#006640] tabular-nums leading-tight">
                  {record.totalIP}
                  <span className="text-xs font-medium text-slate-500"> / 100</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 border-t border-emerald-900/10 text-center">
              <div className="p-2 bg-white/90 rounded-xl border border-slate-200">
                <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                  Kinerja
                </div>
                <div className="text-sm font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {record.kinerja}
                  <span className="text-[10px] font-medium text-slate-400"> / 30</span>
                </div>
              </div>
              <div className="p-2 bg-white/90 rounded-xl border border-slate-200">
                <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                  Disiplin
                </div>
                <div className="text-sm font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {record.disiplin}
                  <span className="text-[10px] font-medium text-slate-400"> / 5</span>
                </div>
              </div>
              <div className="p-2 bg-white/90 rounded-xl border border-slate-200">
                <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                  Kompetensi
                </div>
                <div className="text-sm font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {record.kompetensi}
                  <span className="text-[10px] font-medium text-slate-400"> / 40</span>
                </div>
              </div>
              <div className="p-2 bg-white/90 rounded-xl border border-slate-200">
                <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                  Kualifikasi
                </div>
                <div className="text-sm font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {record.kualifikasi}
                  <span className="text-[10px] font-medium text-slate-400"> / 25</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bukti Dukung Information */}
          {(linkBukti || selectedFile) && (
            <div className="p-3 bg-amber-50/75 border border-amber-200 rounded-xl text-xs space-y-1.5">
              <span className="font-bold text-amber-950 block">Bukti Dukung yang Dilampirkan:</span>
              {linkBukti && (
                <div className="flex items-start gap-1.5 text-slate-700 min-w-0">
                  <Link2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                  <span className="break-all font-mono text-[11px]">{linkBukti}</span>
                </div>
              )}
              {selectedFile && (
                <div className="flex items-center gap-1.5 text-slate-700 min-w-0">
                  <FileImage className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span className="font-medium text-[11px] truncate">{selectedFile.name}</span>
                  <span className="text-[10px] text-slate-500 font-mono shrink-0">
                    ({(selectedFile.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
              )}
            </div>
          )}

          {/* UI Loading Text saat mengunggah file ke server */}
          {isSaving && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex items-center gap-3">
              <span className="w-5 h-5 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin shrink-0"></span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-emerald-900">{uploadStatusText}</p>
                <p className="text-[11px] text-emerald-700">
                  Mohon tunggu, proses transmisi data sedang berlangsung.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Pinned Footer Buttons (mobile stacked full-width, desktop side-by-side) */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50/90 border-t border-slate-200/80 shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSaving}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] flex items-center justify-center gap-2 px-5 py-2 text-sm font-bold text-white bg-gradient-to-r from-[#006640] to-[#024B30] hover:from-[#005233] hover:to-[#013824] rounded-xl shadow-md shadow-emerald-950/20 ring-1 ring-amber-300/40 transition-all cursor-pointer disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0"></span>
                <span className="truncate">{uploadStatusText}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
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
