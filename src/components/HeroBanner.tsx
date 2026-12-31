import React from 'react';
import { KemenagLogo } from './KemenagLogo';
import { ChevronRight, Lock, CheckCircle2 } from 'lucide-react';

interface HeroBannerProps {
  currentStep: 1 | 2 | 3;
  onSelectStep: (step: 1 | 2 | 3) => void;
  hasSearchedASN: boolean;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  currentStep,
  onSelectStep,
  hasSearchedASN,
}) => {
  return (
    <div className="space-y-4">
      {/* Main Hero Card (Matches and elevates the reference design) */}
      <div className="relative overflow-hidden rounded-[28px] border border-white/80 bg-gradient-to-r from-sky-50/80 via-emerald-50/60 to-amber-100/75 p-6 sm:p-8 shadow-xl shadow-emerald-950/5 backdrop-blur-xl">
        {/* Ambient glowing radial lights */}
        <div className="absolute top-0 right-1/4 w-80 h-80 bg-amber-200/30 rounded-full blur-3xl pointer-events-none -z-0"></div>
        <div className="absolute -bottom-10 left-10 w-64 h-64 bg-emerald-200/30 rounded-full blur-3xl pointer-events-none -z-0"></div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Left section: Logo + Headings */}
          <div className="flex items-start sm:items-center gap-5 sm:gap-6">
            {/* Official Kemenag Logo */}
            <div className="shrink-0 p-1.5 bg-white/70 rounded-2xl shadow-sm border border-emerald-900/10">
              <KemenagLogo size={82} />
            </div>

            {/* Content text */}
            <div className="space-y-2">
              {/* Badges Row */}
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                {/* Badge 1: Kemenag RI */}
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#004d30] text-emerald-100 shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  Kementerian Agama Republik Indonesia
                </span>

                {/* Badge 2: Kankemenag Kab. Gunungkidul */}
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-sky-100/90 text-sky-900 border border-sky-200 shadow-xs">
                  Kankemenag Kab. Gunungkidul
                </span>
              </div>

              {/* Huge Title */}
              <div>
                <h1 className="text-3xl sm:text-4xl md:text-[42px] font-black tracking-tight text-slate-900 leading-none">
                  SI–IPASN <span className="text-[#006640]">Gunungkidul</span>
                </h1>
                <p className="mt-1.5 text-sm sm:text-base font-bold text-slate-700 flex items-center gap-1.5">
                  Sistem Informasi Indeks Profesionalitas ASN
                  <span className="w-2 h-2 rounded-full bg-orange-500 inline-block"></span>
                </p>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Guided 2-Stage Progress Cards (Interactive Stepper) */}
      <div className="rounded-[24px] border border-white/80 bg-white/70 p-3 sm:p-4 shadow-lg shadow-emerald-950/5 backdrop-blur-md">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* TAHAP 1 */}
          <button
            type="button"
            onClick={() => onSelectStep(1)}
            className={`flex items-center justify-between p-3.5 sm:p-4 rounded-2xl transition-all cursor-pointer text-left ${
              currentStep === 1
                ? 'bg-white border-2 border-emerald-500 shadow-md ring-2 ring-emerald-500/10'
                : 'bg-white/80 border border-emerald-200/80 hover:bg-white hover:border-emerald-300'
            }`}
          >
            <div className="flex items-center space-x-3.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-base shadow-xs ${
                  currentStep === 1
                    ? 'bg-[#006640] text-white'
                    : hasSearchedASN
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {hasSearchedASN && currentStep !== 1 ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  '1'
                )}
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                    TAHAP 1
                  </span>
                  {currentStep === 1 ? (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      Aktif
                    </span>
                  ) : hasSearchedASN ? (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Selesai
                    </span>
                  ) : null}
                </div>
                <div className="text-sm font-extrabold text-slate-900">
                  Isikan NIP
                </div>
                <div className="text-[11px] text-slate-500 font-medium">
                  Verifikasi 18 digit
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-emerald-600 shrink-0" />
          </button>

          {/* TAHAP 2 */}
          <button
            type="button"
            disabled={!hasSearchedASN}
            aria-disabled={!hasSearchedASN}
            title={!hasSearchedASN ? 'Selesaikan Tahap 1 (Isikan NIP) terlebih dahulu' : undefined}
            onClick={() => {
              if (hasSearchedASN) onSelectStep(2);
            }}
            className={`flex items-center justify-between p-3.5 sm:p-4 rounded-2xl transition-all text-left ${
              !hasSearchedASN
                ? 'bg-slate-100/75 border border-dashed border-slate-300 opacity-60 cursor-not-allowed select-none'
                : currentStep === 2
                ? 'bg-white border-2 border-emerald-500 shadow-md ring-2 ring-emerald-500/10 cursor-pointer'
                : 'bg-white/75 border border-slate-200 hover:bg-white hover:border-emerald-300 cursor-pointer'
            }`}
          >
            <div className="flex items-center space-x-3.5 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-base shrink-0 ${
                  !hasSearchedASN
                    ? 'bg-slate-200/90 text-slate-400'
                    : currentStep === 2
                    ? 'bg-[#006640] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 shadow-xs'
                }`}
              >
                2
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider ${
                      !hasSearchedASN ? 'text-slate-400' : 'text-emerald-800'
                    }`}
                  >
                    TAHAP 2
                  </span>
                  {!hasSearchedASN ? (
                    <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-200/90 text-slate-500">
                      <Lock className="w-2.5 h-2.5" />
                      Terkunci
                    </span>
                  ) : currentStep === 2 ? (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      Aktif
                    </span>
                  ) : null}
                </div>
                <div
                  className={`text-sm font-extrabold ${
                    !hasSearchedASN ? 'text-slate-500' : 'text-slate-900'
                  }`}
                >
                  Pengisian IP ASN
                </div>
                <div
                  className={`text-[11px] font-medium ${
                    !hasSearchedASN ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {!hasSearchedASN ? 'Selesaikan Tahap 1 dahulu' : 'Input 4 dimensi IP'}
                </div>
              </div>
            </div>
            {!hasSearchedASN ? (
              <Lock className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
