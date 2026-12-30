import React, { useState, useMemo } from 'react';
import { ASNRecord } from '../types';
import { isRecordSudah } from '../services/sheetsService';
import { Menu3Daftar } from './Menu3Daftar';
import { Menu4RekapBelum } from './Menu4RekapBelum';
import { ClipboardList, Building, Clock, CheckCircle2 } from 'lucide-react';

interface RekapitulasiPengisianProps {
  asnList: ASNRecord[];
  onEditInInput: (nip: string) => void;
  onDeleteRecord: (record: ASNRecord) => Promise<boolean>;
  isAdmin: boolean;
  onAdminLogin: (password: string) => boolean;
  onAdminLogout: () => void;
}

type SubTab = 'sudah' | 'rekap' | 'belum';

export const RekapitulasiPengisian: React.FC<RekapitulasiPengisianProps> = ({
  asnList,
  onEditInInput,
  onDeleteRecord,
  isAdmin,
  onAdminLogin,
  onAdminLogout,
}) => {
  const [activeTab, setActiveTab] = useState<SubTab>('sudah');

  const stats = useMemo(() => {
    const totalASN = asnList.length;
    const totalSudah = asnList.filter((a) => isRecordSudah(a)).length;
    const totalBelum = Math.max(0, totalASN - totalSudah);
    const totalUnit = new Set(asnList.map((a) => a.unitKerja)).size;
    const persentase = totalASN > 0 ? Math.round((totalSudah / totalASN) * 100) : 0;
    return { totalASN, totalSudah, totalBelum, totalUnit, persentase };
  }, [asnList]);

  const tabs: {
    id: SubTab;
    label: string;
    icon: React.ReactNode;
    badge: number;
    inactiveBadgeClass: string;
  }[] = [
    {
      id: 'sudah',
      label: 'Sudah Mengisi',
      icon: <CheckCircle2 className="w-4 h-4 shrink-0" />,
      badge: stats.totalSudah,
      inactiveBadgeClass: 'bg-emerald-100 text-emerald-800',
    },
    {
      id: 'rekap',
      label: 'Rekap Unit Kerja',
      icon: <Building className="w-4 h-4 shrink-0" />,
      badge: stats.totalUnit,
      inactiveBadgeClass: 'bg-amber-100 text-amber-900',
    },
    {
      id: 'belum',
      label: 'Belum Mengisi',
      icon: <Clock className="w-4 h-4 shrink-0" />,
      badge: stats.totalBelum,
      inactiveBadgeClass: 'bg-rose-100 text-rose-800',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Unified Header Banner (Matches SI–IPASN Gunungkidul HeroBanner palette) */}
      <div className="relative overflow-hidden rounded-[28px] border border-white/80 bg-gradient-to-r from-sky-50/80 via-emerald-50/60 to-amber-100/75 p-6 sm:p-8 shadow-xl shadow-emerald-950/5 backdrop-blur-xl">
        <div className="absolute top-0 right-1/4 w-80 h-80 bg-amber-200/30 rounded-full blur-3xl pointer-events-none -z-0"></div>
        <div className="absolute -bottom-10 left-10 w-64 h-64 bg-emerald-200/30 rounded-full blur-3xl pointer-events-none -z-0"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-3xl">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#004d30] text-emerald-100 text-[11px] font-bold mb-3 shadow-xs">
              <ClipboardList className="w-3.5 h-3.5 text-emerald-300" />
              <span>Rekapitulasi Data & Partisipasi IP-ASN 2026</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
              Rekapitulasi <span className="text-[#006640]">Pengisian</span>
            </h2>
            <p className="mt-1.5 text-sm font-medium text-slate-700 leading-relaxed">
              Pantau daftar pegawai yang sudah mengisi, rekapitulasi capaian per unit kerja, serta daftar pegawai yang belum mengisi dalam satu bagian terpadu.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-4 py-3 rounded-2xl bg-white/75 backdrop-blur-md border border-emerald-900/10 shadow-sm text-center min-w-[116px]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                Capaian Total
              </div>
              <div className="text-2xl font-black text-[#006640] font-mono leading-tight mt-0.5">
                {stats.persentase}%
              </div>
              <div className="text-[11px] font-semibold text-slate-600 font-mono">
                {stats.totalSudah} / {stats.totalASN} ASN
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Sub-Tabs */}
      <div
        role="tablist"
        aria-label="Navigasi Rekapitulasi Pengisian"
        className="glass-card rounded-2xl p-1.5 border border-white/80 shadow-md flex items-center gap-1.5 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 sm:flex-none flex items-center justify-center space-x-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#006640] to-[#014d31] text-white shadow-md shadow-emerald-950/20 ring-1 ring-amber-300/40'
                  : 'text-slate-600 hover:text-emerald-900 hover:bg-emerald-500/10'
              }`}
            >
              <span className={isActive ? 'text-amber-300' : 'text-slate-500'}>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-bold font-mono ${
                  isActive ? 'bg-amber-400 text-emerald-950' : tab.inactiveBadgeClass
                }`}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div role="tabpanel" className="w-full">
        {activeTab === 'sudah' && (
          <Menu3Daftar
            asnList={asnList}
            onEditInInput={onEditInInput}
            onDeleteRecord={onDeleteRecord}
            isAdmin={isAdmin}
            onAdminLogin={onAdminLogin}
            onAdminLogout={onAdminLogout}
            embedded
          />
        )}

        {(activeTab === 'rekap' || activeTab === 'belum') && (
          <Menu4RekapBelum
            asnList={asnList}
            onNavigateToInputWithNip={onEditInInput}
            embedded
            externalTab={activeTab}
          />
        )}
      </div>
    </div>
  );
};
