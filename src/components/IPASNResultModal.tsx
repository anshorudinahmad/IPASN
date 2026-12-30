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
  Sun,
  Moon,
} from 'lucide-react';
import { ASNRecord } from '../types';

type CardTheme = 'light' | 'dark';

const CARD_THEME_STORAGE_KEY = 'ipasn_card_theme';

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
      accent: '#006E79',
      ring: '#007C88',
      badgeBg: '#E6F5F6',
      badgeBorder: '#9AD4DA',
      badgeText: '#005660',
    };
  }
  if (score >= 81) {
    return {
      label: 'Tinggi',
      accent: '#047857',
      ring: '#0E8A7D',
      badgeBg: '#EAF7F5',
      badgeBorder: '#A3DDD4',
      badgeText: '#065F56',
    };
  }
  if (score >= 71) {
    return {
      label: 'Sedang',
      accent: '#92400E',
      ring: '#C9971F',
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

const getDarkKategoriMeta = (score: number) => {
  if (score >= 91) {
    return {
      label: 'Sangat Tinggi',
      ringStart: '#F5DA7F',
      ringEnd: '#2AD0BD',
      badgeBg: 'rgba(20, 83, 68, 0.72)',
      badgeBorder: 'rgba(233, 202, 108, 0.58)',
      badgeText: '#F8E7A2',
    };
  }
  if (score >= 81) {
    return {
      label: 'Tinggi',
      ringStart: '#3CE0C4',
      ringEnd: '#9CE7A8',
      badgeBg: 'rgba(13, 78, 70, 0.72)',
      badgeBorder: 'rgba(122, 224, 195, 0.5)',
      badgeText: '#B7F5DC',
    };
  }
  if (score >= 71) {
    return {
      label: 'Sedang',
      ringStart: '#F5D06A',
      ringEnd: '#E59F24',
      badgeBg: 'rgba(92, 62, 12, 0.65)',
      badgeBorder: 'rgba(245, 208, 106, 0.5)',
      badgeText: '#FDE69A',
    };
  }
  if (score >= 61) {
    return {
      label: 'Rendah',
      ringStart: '#FDBA74',
      ringEnd: '#EA580C',
      badgeBg: 'rgba(96, 42, 14, 0.65)',
      badgeBorder: 'rgba(253, 186, 116, 0.5)',
      badgeText: '#FED7AA',
    };
  }
  return {
    label: 'Sangat Rendah',
    ringStart: '#FDA4AF',
    ringEnd: '#E11D48',
    badgeBg: 'rgba(92, 18, 36, 0.7)',
    badgeBorder: 'rgba(253, 164, 175, 0.5)',
    badgeText: '#FECDD3',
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

// Reusable minimal inline SVG gear path for subtle corner motif
const GearOutline: React.FC<{
  cx: number;
  cy: number;
  rOuter: number;
  rInner: number;
  rHole: number;
  teeth: number;
  rotation?: number;
}> = ({ cx, cy, rOuter, rInner, rHole, teeth, rotation = 0 }) => {
  const points: string[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const base = i * step + (rotation * Math.PI) / 180;
    const a1 = base;
    const a2 = base + step * 0.22;
    const a3 = base + step * 0.42;
    const a4 = base + step * 0.68;
    const p1x = cx + rInner * Math.cos(a1);
    const p1y = cy + rInner * Math.sin(a1);
    const p2x = cx + rOuter * Math.cos(a2);
    const p2y = cy + rOuter * Math.sin(a2);
    const p3x = cx + rOuter * Math.cos(a3);
    const p3y = cy + rOuter * Math.sin(a3);
    const p4x = cx + rInner * Math.cos(a4);
    const p4y = cy + rInner * Math.sin(a4);
    points.push(`${i === 0 ? 'M' : 'L'}${p1x.toFixed(1)},${p1y.toFixed(1)}`);
    points.push(`L${p2x.toFixed(1)},${p2y.toFixed(1)}`);
    points.push(`L${p3x.toFixed(1)},${p3y.toFixed(1)}`);
    points.push(`L${p4x.toFixed(1)},${p4y.toFixed(1)}`);
  }
  points.push('Z');
  return (
    <g>
      <path
        d={points.join(' ')}
        fill="rgba(255,255,255,0.12)"
        stroke="rgba(255,255,255,0.68)"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <circle
        cx={cx}
        cy={cy}
        r={rHole}
        fill="rgba(255,255,255,0.08)"
        stroke="rgba(255,255,255,0.68)"
        strokeWidth="1.25"
      />
      <circle
        cx={cx}
        cy={cy}
        r={rHole + (rInner - rHole) * 0.45}
        fill="none"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="0.9"
      />
    </g>
  );
};

// Pure inline SVG backdrop echoing the dark emerald & metallic gold Kemenag ID card
const DarkCardBackdrop: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 420 620"
    preserveAspectRatio="none"
    style={{
      position: 'absolute',
      inset: 0,
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
    }}
  >
    <defs>
      <linearGradient id="ipasn-dk-base" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0C352B" />
        <stop offset="45%" stopColor="#082423" />
        <stop offset="100%" stopColor="#03171B" />
      </linearGradient>

      <linearGradient id="ipasn-dk-midband" x1="0%" y1="20%" x2="100%" y2="80%">
        <stop offset="0%" stopColor="#0F5A54" />
        <stop offset="48%" stopColor="#14736C" />
        <stop offset="100%" stopColor="#0B3B3E" />
      </linearGradient>

      <linearGradient id="ipasn-dk-gold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F9E8A5" />
        <stop offset="32%" stopColor="#D6AE3C" />
        <stop offset="68%" stopColor="#9E7618" />
        <stop offset="100%" stopColor="#F2D679" />
      </linearGradient>

      <linearGradient id="ipasn-dk-gold-soft" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#C99E2C" />
        <stop offset="50%" stopColor="#F9E9A6" />
        <stop offset="100%" stopColor="#B88B1E" />
      </linearGradient>

      <linearGradient id="ipasn-dk-chip" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F5DC87" />
        <stop offset="45%" stopColor="#CFA53A" />
        <stop offset="100%" stopColor="#A97F1F" />
      </linearGradient>

      <radialGradient id="ipasn-dk-glow-l" cx="22%" cy="88%" r="34%">
        <stop offset="0%" stopColor="#3EF2CE" stopOpacity="0.42" />
        <stop offset="60%" stopColor="#18A39B" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#03171B" stopOpacity="0" />
      </radialGradient>

      <radialGradient id="ipasn-dk-glow-r" cx="84%" cy="82%" r="32%">
        <stop offset="0%" stopColor="#9AD9FF" stopOpacity="0.34" />
        <stop offset="60%" stopColor="#1E7B8C" stopOpacity="0.1" />
        <stop offset="100%" stopColor="#03171B" stopOpacity="0" />
      </radialGradient>

      <radialGradient id="ipasn-dk-center-halo" cx="50%" cy="44%" r="38%">
        <stop offset="0%" stopColor="#26B9AA" stopOpacity="0.24" />
        <stop offset="100%" stopColor="#082423" stopOpacity="0" />
      </radialGradient>

      <pattern
        id="ipasn-dk-lattice"
        width="44"
        height="44"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect x="0" y="0" width="44" height="44" fill="none" stroke="#3B8E70" strokeWidth="0.9" strokeOpacity="0.28" />
        <path d="M 22 0 L 22 44 M 0 22 L 44 22" stroke="#3B8E70" strokeWidth="0.65" strokeOpacity="0.2" />
        <rect x="11" y="11" width="22" height="22" fill="none" stroke="#62B593" strokeWidth="0.8" strokeOpacity="0.22" />
        <circle cx="22" cy="22" r="4.5" fill="none" stroke="#62B593" strokeWidth="0.7" strokeOpacity="0.22" />
      </pattern>

      <linearGradient id="ipasn-dk-lattice-fade" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
        <stop offset="68%" stopColor="#FFFFFF" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
      </linearGradient>

      <mask id="ipasn-dk-lattice-mask">
        <rect x="0" y="0" width="420" height="270" fill="url(#ipasn-dk-lattice-fade)" />
      </mask>
    </defs>

    {/* Base Dark Emerald-Teal Background */}
    <rect x="0" y="0" width="420" height="620" fill="url(#ipasn-dk-base)" />

    {/* Top Subtle Islamic Geometric Lattice */}
    <rect
      x="0"
      y="0"
      width="420"
      height="270"
      fill="url(#ipasn-dk-lattice)"
      mask="url(#ipasn-dk-lattice-mask)"
    />

    {/* Sweeping Curved Teal Mid Band */}
    <path
      d="M -10 218 C 110 182, 235 230, 430 120 L 430 492 C 295 548, 120 498, -10 538 Z"
      fill="url(#ipasn-dk-midband)"
      fillOpacity="0.86"
    />

    {/* Subtle lower deep vignette for sharp white text & glowing wave mesh */}
    <path
      d="M -10 405 C 125 450, 295 430, 430 355 L 430 630 L -10 630 Z"
      fill="#031C21"
      fillOpacity="0.72"
    />

    {/* Sweeping Diagonal Metallic Gold Ribbon (separating top lattice from mid band) */}
    <path
      d="M -14 214 C 108 178, 236 225, 434 114 L 434 128 C 236 239, 108 192, -14 228 Z"
      fill="url(#ipasn-dk-gold-soft)"
    />
    <path
      d="M -14 226 C 108 190, 236 237, 434 126 L 434 132 C 236 243, 108 196, -14 232 Z"
      fill="#041918"
      fillOpacity="0.55"
    />

    {/* Center ambient glow behind score ring */}
    <rect x="0" y="120" width="420" height="320" fill="url(#ipasn-dk-center-halo)" />

    {/* Top-left glossy metallic gold corner accent */}
    <path
      d="M -10 -10 L 122 -10 C 78 18, 36 62, -10 126 Z"
      fill="url(#ipasn-dk-gold)"
    />
    <path
      d="M -10 122 C 36 60, 78 16, 120 -10 L 128 -10 C 84 20, 42 66, -10 134 Z"
      fill="#06221D"
      fillOpacity="0.45"
    />

    {/* Subtle gold PCB circuit traces on right mid edge */}
    <g fill="none" stroke="#DFC163" strokeWidth="0.9" strokeOpacity="0.46" strokeLinecap="round">
      <path d="M 424 272 L 386 272 L 372 286 L 352 286" />
      <path d="M 424 282 L 392 282 L 378 296 L 352 296" />
      <path d="M 424 294 L 382 294 L 368 308 L 356 308" />
      <path d="M 424 316 L 386 316 L 372 330 L 358 330" />
      <path d="M 424 328 L 394 328 L 380 342 L 364 342" />
      <circle cx="349" cy="286" r="2.2" fill="#0C4241" />
      <circle cx="349" cy="296" r="2.2" fill="#0C4241" />
      <circle cx="353" cy="308" r="2.2" fill="#0C4241" />
      <circle cx="355" cy="330" r="2.2" fill="#0C4241" />
      <circle cx="361" cy="342" r="2.2" fill="#0C4241" />
    </g>

    {/* Subtle compact gold smart-chip emblem on right margin */}
    <g opacity="0.82">
      <rect
        x="375"
        y="296"
        width="32"
        height="24"
        rx="5"
        fill="url(#ipasn-dk-chip)"
        stroke="#6B4D10"
        strokeWidth="0.7"
      />
      <path
        d="M 375 304 L 385 304 M 375 312 L 385 312 M 397 304 L 407 304 M 397 312 L 407 312 M 387 296 L 387 301 C 387 303, 385 304, 385 308 C 385 312, 387 313, 387 315 L 387 320 M 395 296 L 395 301 C 395 303, 397 304, 397 308 C 397 312, 395 313, 395 315 L 395 320"
        fill="none"
        stroke="#6B4D10"
        strokeWidth="0.8"
        strokeOpacity="0.72"
      />
    </g>

    {/* Bottom ambient luminous glows */}
    <rect x="0" y="420" width="420" height="200" fill="url(#ipasn-dk-glow-l)" />
    <rect x="0" y="420" width="420" height="200" fill="url(#ipasn-dk-glow-r)" />

    {/* Signature Bottom Luminous Flowing Mesh Waves (left-to-right arc) */}
    <g fill="none" strokeLinecap="round">
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((i) => (
        <path
          key={`dk-wave-a-${i}`}
          d={`M -16 ${492 + i * 5.2} C ${76 + i * 3} ${602 - i * 1.4}, ${212 - i * 2} ${590 + i * 2.2}, 434 ${468 + i * 5.6}`}
          stroke={i % 2 === 0 ? '#7EE8DF' : '#C5F3FA'}
          strokeWidth="0.72"
          strokeOpacity={Math.max(0.14, 0.56 - i * 0.028)}
        />
      ))}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
        <path
          key={`dk-wave-b-${i}`}
          d={`M -16 ${554 + i * 4} C ${95 - i * 2} ${618 - i * 3.8}, ${245 + i * 3} ${538 + i * 3.4}, 434 ${498 + i * 4.5}`}
          stroke={i % 2 === 0 ? '#A5D8FF' : '#57E0C4'}
          strokeWidth="0.65"
          strokeOpacity={Math.max(0.12, 0.44 - i * 0.024)}
        />
      ))}
    </g>
  </svg>
);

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

  const [cardTheme, setCardTheme] = useState<CardTheme>(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      const saved = window.localStorage.getItem(CARD_THEME_STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [exportingType, setExportingType] = useState<'png' | 'pdf' | 'share' | null>(null);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const handleChangeTheme = (nextTheme: CardTheme) => {
    setCardTheme(nextTheme);
    try {
      window.localStorage.setItem(CARD_THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage quota/privacy restrictions
    }
  };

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

  const isDark = cardTheme === 'dark';
  const totalScore = Math.max(0, Math.min(100, Number(record.totalIP) || 0));
  const kategori = getKategoriMeta(totalScore);
  const darkKategori = getDarkKategoriMeta(totalScore);
  const periodeLabel = 'Triwulan IV 2026';
  const periodeFileSuffix = isDark ? 'Triwulan_IV_2026_Gelap' : 'Triwulan_IV_2026';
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
  const gaugeRadius = 56;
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
      backgroundColor: isDark ? '#051E22' : '#FFFFFF',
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
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 18;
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

      if (isDark) {
        pdf.setFillColor(5, 29, 34);
      } else {
        pdf.setFillColor(238, 246, 250);
      }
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
      className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-5 bg-[#052930]/65 backdrop-blur-sm animate-in fade-in duration-200"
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
        className="w-full max-w-[520px] max-h-[min(94dvh,880px)] bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Modal Header with Motif Terang / Gelap Switcher */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-white border-b border-slate-100 shrink-0">
          <h2 className="text-sm font-extrabold tracking-tight text-slate-900 truncate">
            Kartu Hasil IP-ASN
          </h2>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200/80"
              role="group"
              aria-label="Pilih motif kartu"
            >
              <button
                type="button"
                onClick={() => handleChangeTheme('light')}
                aria-pressed={!isDark}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  !isDark
                    ? 'bg-white text-[#006E79] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Sun className="w-3.5 h-3.5 shrink-0" />
                <span>Terang</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeTheme('dark')}
                aria-pressed={isDark}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  isDark
                    ? 'bg-[#09322B] text-[#F5DA7F] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Moon className="w-3.5 h-3.5 shrink-0" />
                <span>Gelap</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 -mr-1 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Tutup jendela"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Vertical Card Preview */}
        <div
          className={`flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5 transition-colors duration-200 ${
            isDark ? 'bg-[#081F23]' : 'bg-[#EAF2F6]'
          }`}
        >
          {/* ====== AREA EKSPOR PNG & PDF (full hex/rgba colors, NO oklch) ====== */}
          <div
            ref={cardRef}
            className="w-full max-w-[420px] mx-auto"
            style={
              isDark
                ? {
                    position: 'relative',
                    backgroundColor: '#072222',
                    borderRadius: '20px',
                    overflow: 'hidden',
                    border: '1px solid rgba(223, 193, 99, 0.38)',
                    boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
                    fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif",
                    color: '#FFFFFF',
                  }
                : {
                    position: 'relative',
                    backgroundColor: '#FFFFFF',
                    backgroundImage:
                      'radial-gradient(circle at 92% 94%, #A5D6EF 0%, rgba(165, 214, 239, 0) 56%), radial-gradient(circle at 6% 74%, #D7ECF7 0%, rgba(215, 236, 247, 0) 50%), radial-gradient(circle at 86% 24%, #ECF5FA 0%, rgba(236, 245, 250, 0) 44%), linear-gradient(180deg, #FFFFFF 0%, #FDFCF9 26%, #F1F8FC 55%, #D3E9F6 84%, #B7DEF2 100%)',
                    borderRadius: '20px',
                    overflow: 'hidden',
                    border: '1px solid #D3E3EC',
                    boxShadow: '0 22px 54px rgba(0, 74, 86, 0.16)',
                    fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif",
                    color: '#0A343B',
                  }
            }
          >
            {isDark ? (
              <>
                <DarkCardBackdrop />

                {/* Dark Theme Vertical ID-Card Foreground Content */}
                <div
                  className="px-5 pt-5 pb-6 sm:px-7 sm:pt-6 sm:pb-6"
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                  }}
                >
                  {/* Top Institutional Header (Official Logo + Exact 3-Line Gold Text) */}
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      marginBottom: '18px',
                    }}
                  >
                    <img
                      ref={logoImgRef}
                      src="/assets/aistudio/Kementerian_Agama_new_logo_f9b3eec1.png"
                      alt="Logo Kementerian Agama"
                      style={{
                        height: '50px',
                        width: 'auto',
                        objectFit: 'contain',
                        flexShrink: 0,
                        display: 'block',
                        filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.42))',
                      }}
                      crossOrigin="anonymous"
                    />
                    <div
                      style={{
                        textAlign: 'left',
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '15px',
                          fontWeight: 900,
                          letterSpacing: '0.03em',
                          color: '#E9CA6C',
                          lineHeight: 1.15,
                          textShadow: '0 1px 6px rgba(0,0,0,0.35)',
                        }}
                      >
                        KEMENTERIAN AGAMA
                      </div>
                      <div
                        style={{
                          fontSize: '10.2px',
                          fontWeight: 800,
                          letterSpacing: '0.025em',
                          color: '#F5E4AE',
                          lineHeight: 1.22,
                          marginTop: '2px',
                        }}
                      >
                        KANKEMENAG KAB. GUNUNGKIDUL
                      </div>
                      <div
                        style={{
                          height: '1px',
                          width: '100%',
                          background:
                            'linear-gradient(90deg, rgba(233,202,108,0.72) 0%, rgba(233,202,108,0.14) 100%)',
                          margin: '4px 0 3px',
                        }}
                      />
                      <div
                        style={{
                          fontSize: '9.5px',
                          fontWeight: 600,
                          letterSpacing: '0.03em',
                          color: '#D8CFA9',
                          lineHeight: 1.2,
                        }}
                      >
                        D.I. Yogyakarta
                      </div>
                    </div>
                  </div>

                  {/* Gold-Bordered Title Pill + Period */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      marginBottom: '18px',
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: 'rgba(6, 40, 34, 0.72)',
                        border: '1px solid rgba(233, 202, 108, 0.52)',
                        color: '#F8E7A2',
                        padding: '6px 18px',
                        borderRadius: '999px',
                        fontSize: '11.5px',
                        fontWeight: 800,
                        letterSpacing: '0.05em',
                        boxShadow: '0 6px 18px rgba(0, 0, 0, 0.25)',
                      }}
                    >
                      Indeks Profesionalisme ASN
                    </div>
                    <div
                      style={{
                        marginTop: '6px',
                        fontSize: '9.5px',
                        fontWeight: 700,
                        letterSpacing: '0.14em',
                        textTransform: 'uppercase',
                        color: '#E9CA6C',
                      }}
                    >
                      {periodeLabel}
                    </div>
                  </div>

                  {/* Centered Gold-Framed Circular Score Ring */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      marginBottom: '20px',
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        width: '150px',
                        height: '150px',
                        borderRadius: '999px',
                        background:
                          'radial-gradient(circle at 50% 35%, rgba(16, 78, 72, 0.88) 0%, rgba(4, 28, 30, 0.92) 100%)',
                        boxShadow:
                          '0 0 0 2px rgba(233, 202, 108, 0.55), 0 16px 36px rgba(0, 0, 0, 0.38)',
                      }}
                    >
                      <svg
                        width="150"
                        height="150"
                        viewBox="0 0 150 150"
                        style={{ transform: 'rotate(-90deg)' }}
                      >
                        <defs>
                          <linearGradient id="ipasn-dk-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor={darkKategori.ringStart} />
                            <stop offset="100%" stopColor={darkKategori.ringEnd} />
                          </linearGradient>
                        </defs>
                        {/* Track */}
                        <circle
                          cx="75"
                          cy="75"
                          r={gaugeRadius}
                          fill="none"
                          stroke="rgba(255, 255, 255, 0.12)"
                          strokeWidth="9"
                        />
                        {/* Progress Arc */}
                        <circle
                          cx="75"
                          cy="75"
                          r={gaugeRadius}
                          fill="none"
                          stroke="url(#ipasn-dk-ring-grad)"
                          strokeWidth="9"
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
                            fontSize: '45px',
                            fontWeight: 800,
                            color: '#FFFFFF',
                            lineHeight: 1,
                            fontVariantNumeric: 'tabular-nums',
                            letterSpacing: '-0.04em',
                            textShadow: '0 2px 12px rgba(0,0,0,0.35)',
                          }}
                        >
                          {totalScore}
                        </span>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 600,
                            color: '#D8C78A',
                            marginTop: '4px',
                            letterSpacing: '0.05em',
                          }}
                        >
                          / 100
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        marginTop: '12px',
                        fontSize: '10.5px',
                        fontWeight: 800,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        color: darkKategori.badgeText,
                        backgroundColor: darkKategori.badgeBg,
                        border: `1px solid ${darkKategori.badgeBorder}`,
                        padding: '4px 14px',
                        borderRadius: '999px',
                      }}
                    >
                      {darkKategori.label}
                    </div>
                  </div>

                  {/* Employee Identity (Bold White + Gold Hairline + Mint Unit) */}
                  <div style={{ width: '100%', marginBottom: '18px', padding: '0 6px' }}>
                    <div
                      className="text-[20px] sm:text-[22px]"
                      style={{
                        fontWeight: 800,
                        color: '#FFFFFF',
                        lineHeight: 1.22,
                        letterSpacing: '-0.015em',
                        wordBreak: 'break-word',
                        textShadow: '0 2px 10px rgba(0,0,0,0.38)',
                      }}
                    >
                      {record.nama}
                    </div>

                    {/* Gleaming gold hairline beneath name */}
                    <div
                      style={{
                        height: '1.5px',
                        width: '72%',
                        margin: '9px auto 8px',
                        background:
                          'linear-gradient(90deg, rgba(233,202,108,0) 0%, rgba(244,218,132,0.85) 50%, rgba(233,202,108,0) 100%)',
                      }}
                    />

                    <div
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 800,
                        color: '#9BE8B0',
                        lineHeight: 1.35,
                        letterSpacing: '0.01em',
                      }}
                    >
                      {record.unitKerja}
                    </div>

                    {record.jabatan && (
                      <div
                        style={{
                          fontSize: '11px',
                          color: '#CFE8E3',
                          lineHeight: 1.35,
                          marginTop: '3px',
                        }}
                      >
                        {record.jabatan}
                      </div>
                    )}

                    <div
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 600,
                        color: '#E0EBEE',
                        fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
                        marginTop: '6px',
                      }}
                    >
                      {displayNip}
                      {record.golongan ? (
                        <span style={{ color: 'rgba(233,202,108,0.55)', fontWeight: 500 }}>
                          {'  '}·{'  '}
                          <span style={{ color: '#F5DA7F', fontWeight: 700 }}>{record.golongan}</span>
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Clean 2x2 Dark Glass Component Grid */}
                  <div
                    className="w-full grid grid-cols-2 gap-2.5 sm:gap-3"
                    style={{ marginBottom: '22px' }}
                  >
                    {components.map((comp) => {
                      const pct = Math.max(0, Math.min(100, (comp.value / comp.max) * 100));
                      return (
                        <div
                          key={comp.label}
                          style={{
                            backgroundColor: 'rgba(4, 28, 30, 0.62)',
                            border: '1px solid rgba(223, 193, 99, 0.28)',
                            borderRadius: '13px',
                            padding: '10px 13px',
                            textAlign: 'left',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'baseline',
                              justifyContent: 'space-between',
                              marginBottom: '6px',
                              gap: '6px',
                            }}
                          >
                            <span
                              style={{
                                fontSize: '10.5px',
                                fontWeight: 700,
                                color: '#B7DBD6',
                                letterSpacing: '0.02em',
                              }}
                            >
                              {comp.label}
                            </span>
                            <span
                              style={{
                                fontSize: '14.5px',
                                fontWeight: 800,
                                color: '#FFFFFF',
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {comp.value}
                              <span
                                style={{
                                  fontSize: '10px',
                                  fontWeight: 500,
                                  color: '#D8C78A',
                                }}
                              >
                                /{comp.max}
                              </span>
                            </span>
                          </div>
                          <div
                            style={{
                              height: '4px',
                              width: '100%',
                              backgroundColor: 'rgba(255, 255, 255, 0.12)',
                              borderRadius: '999px',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                height: '100%',
                                width: `${pct}%`,
                                background: 'linear-gradient(90deg, #2AD0BD 0%, #F2D675 100%)',
                                borderRadius: '999px',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Quiet Minimal Dark Footer */}
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      paddingTop: '10px',
                      borderTop: '1px solid rgba(255, 255, 255, 0.14)',
                      fontSize: '9.5px',
                      fontWeight: 600,
                      color: '#C8ECE9',
                    }}
                  >
                    <span>{updatedText || 'Tercatat'}</span>
                    <span
                      style={{
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        fontWeight: 800,
                        color: '#F2D675',
                      }}
                    >
                      IP-ASN · Gunungkidul
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Background SVG Motifs: flowing wave lines, dot grids, faint gear outlines */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 420 600"
                  preserveAspectRatio="none"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    pointerEvents: 'none',
                  }}
                >
                  {/* Top flowing warm beige-sand wave lines */}
                  <g fill="none" stroke="#E2D5B8" strokeLinecap="round">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                      <path
                        key={`top-wave-${i}`}
                        d={`M -20 ${10 + i * 6.5} C 75 ${34 + i * 5}, 155 ${-12 + i * 6}, 248 ${16 + i * 5.2} C 325 ${38 + i * 4.2}, 375 ${4 + i * 5.2}, 445 ${22 + i * 4.8}`}
                        strokeWidth="0.95"
                        strokeOpacity={Math.max(0.28, 0.72 - i * 0.045)}
                      />
                    ))}
                  </g>

                  {/* Right-upper flowing sky-blue/teal contour waves */}
                  <g fill="none" stroke="#A7CEE0" strokeLinecap="round">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
                      <path
                        key={`right-wave-${i}`}
                        d={`M ${435 - i * 4.2} ${105 - i * 2} C ${392 - i * 4.8} ${135 + i * 1.8}, ${370 - i * 3.8} ${192 + i * 2.4}, ${398 - i * 2.6} ${245 + i * 3.2} C ${414 - i * 1.5} ${275 + i * 2.5}, ${428} ${295 + i * 2}, ${442} ${312 + i * 2}`}
                        strokeWidth="0.85"
                        strokeOpacity={Math.max(0.22, 0.62 - i * 0.036)}
                      />
                    ))}
                  </g>

                  {/* Bottom-left flowing sky-blue/teal contour waves */}
                  <g fill="none" stroke="#9AC6DC" strokeLinecap="round">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
                      <path
                        key={`left-wave-${i}`}
                        d={`M -25 ${365 + i * 4.2} C ${22 + i * 3.2} ${382 + i * 3.5}, ${54 + i * 4.5} ${432 + i * 3.2}, ${42 + i * 3.4} ${498 + i * 3.6} C ${34 + i * 2.8} ${540 + i * 2.5}, ${50 + i * 3.5} ${575 + i * 2}, ${85 + i * 4.5} 620`}
                        strokeWidth="0.9"
                        strokeOpacity={Math.max(0.22, 0.64 - i * 0.035)}
                      />
                    ))}
                  </g>

                  {/* Left margin subtle dot grid */}
                  <g fill="#A8CBDC" fillOpacity="0.72">
                    {[0, 1, 2].map((col) =>
                      [0, 1, 2, 3, 4].map((row) => (
                        <circle
                          key={`dot-l-${col}-${row}`}
                          cx={18 + col * 11}
                          cy={186 + row * 11}
                          r="1.8"
                        />
                      ))
                    )}
                  </g>

                  {/* Right margin subtle dot grid */}
                  <g fill="#9AC2D5" fillOpacity="0.62">
                    {[0, 1, 2].map((col) =>
                      [0, 1, 2, 3, 4].map((row) => (
                        <circle
                          key={`dot-r-${col}-${row}`}
                          cx={372 + col * 11}
                          cy={296 + row * 11}
                          r="1.8"
                        />
                      ))
                    )}
                  </g>

                  {/* Bottom-right subtle white gear outlines */}
                  <g opacity="0.68">
                    <GearOutline cx={396} cy={556} rOuter={36} rInner={28} rHole={13} teeth={10} rotation={12} />
                    <GearOutline cx={344} cy={584} rOuter={23} rInner={17.5} rHole={7.5} teeth={8} rotation={24} />
                    <GearOutline cx={408} cy={498} rOuter={19} rInner={14.5} rHole={6} teeth={8} rotation={8} />
                  </g>
                </svg>

                {/* Light Theme Vertical Card Foreground Content */}
                <div
                  className="px-5 pt-5 pb-6 sm:px-7 sm:pt-6 sm:pb-7"
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                  }}
                >
                  {/* Top Institutional Header (Official Logo + Exact 3-Line Text) */}
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      marginBottom: '18px',
                    }}
                  >
                    <img
                      ref={logoImgRef}
                      src="/assets/aistudio/Kementerian_Agama_new_logo_f9b3eec1.png"
                      alt="Logo Kementerian Agama"
                      style={{
                        height: '48px',
                        width: 'auto',
                        objectFit: 'contain',
                        flexShrink: 0,
                        display: 'block',
                      }}
                      crossOrigin="anonymous"
                    />
                    <div
                      style={{
                        textAlign: 'left',
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '14.2px',
                          fontWeight: 900,
                          letterSpacing: '0.03em',
                          color: '#0A343B',
                          lineHeight: 1.15,
                        }}
                      >
                        KEMENTERIAN AGAMA
                      </div>
                      <div
                        style={{
                          fontSize: '9.8px',
                          fontWeight: 800,
                          letterSpacing: '0.02em',
                          color: '#006B75',
                          lineHeight: 1.22,
                          marginTop: '2px',
                        }}
                      >
                        KANKEMENAG KAB. GUNUNGKIDUL
                      </div>
                      <div
                        style={{
                          height: '1px',
                          width: '100%',
                          background:
                            'linear-gradient(90deg, rgba(0,115,127,0.42) 0%, rgba(0,115,127,0.08) 100%)',
                          margin: '4px 0 3px',
                        }}
                      />
                      <div
                        style={{
                          fontSize: '9.2px',
                          fontWeight: 600,
                          letterSpacing: '0.025em',
                          color: '#466770',
                          lineHeight: 1.2,
                        }}
                      >
                        D.I. Yogyakarta
                      </div>
                    </div>
                  </div>

                  {/* Teal Pill Title Badge + Period */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      marginBottom: '20px',
                      maxWidth: '100%',
                    }}
                  >
                    <div
                      style={{
                        background: 'linear-gradient(135deg, #00828E 0%, #006B75 100%)',
                        color: '#FFFFFF',
                        padding: '8px 22px',
                        borderRadius: '999px',
                        fontSize: '12.5px',
                        fontWeight: 800,
                        letterSpacing: '0.04em',
                        boxShadow: '0 8px 20px rgba(0, 110, 121, 0.24)',
                        maxWidth: '100%',
                      }}
                    >
                      Indeks Profesionalisme ASN
                    </div>
                    <div
                      style={{
                        marginTop: '7px',
                        fontSize: '9.5px',
                        fontWeight: 700,
                        letterSpacing: '0.13em',
                        textTransform: 'uppercase',
                        color: '#006570',
                      }}
                    >
                      {periodeLabel}
                    </div>
                  </div>

                  {/* Employee Identity */}
                  <div style={{ width: '100%', marginBottom: '22px', padding: '0 6px' }}>
                    <div
                      className="text-[20px] sm:text-[22px]"
                      style={{
                        fontWeight: 800,
                        color: '#0B353C',
                        lineHeight: 1.24,
                        letterSpacing: '-0.02em',
                        wordBreak: 'break-word',
                        marginBottom: '6px',
                      }}
                    >
                      {record.nama}
                    </div>

                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#3B5C64',
                        fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
                        marginBottom: '6px',
                      }}
                    >
                      {displayNip}
                      {record.golongan ? (
                        <span style={{ color: '#84A3AD', fontWeight: 500 }}>
                          {'  '}·{'  '}
                          <span style={{ color: '#006E79', fontWeight: 700 }}>{record.golongan}</span>
                        </span>
                      ) : null}
                    </div>

                    <div
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 700,
                        color: '#006B75',
                        lineHeight: 1.38,
                      }}
                    >
                      {record.unitKerja}
                    </div>

                    {record.jabatan && (
                      <div
                        style={{
                          fontSize: '11.5px',
                          color: '#466770',
                          lineHeight: 1.35,
                          marginTop: '3px',
                        }}
                      >
                        {record.jabatan}
                      </div>
                    )}
                  </div>

                  {/* Centered Circular Score Ring */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      marginBottom: '22px',
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        width: '148px',
                        height: '148px',
                        borderRadius: '999px',
                        backgroundColor: 'rgba(255, 255, 255, 0.72)',
                        boxShadow: '0 10px 30px rgba(0, 106, 117, 0.12)',
                      }}
                    >
                      <svg
                        width="148"
                        height="148"
                        viewBox="0 0 148 148"
                        style={{ transform: 'rotate(-90deg)' }}
                      >
                        {/* Delicate outer teal hairline */}
                        <circle
                          cx="74"
                          cy="74"
                          r="68"
                          fill="none"
                          stroke="rgba(0, 124, 136, 0.18)"
                          strokeWidth="1"
                        />
                        {/* Track */}
                        <circle
                          cx="74"
                          cy="74"
                          r={gaugeRadius}
                          fill="none"
                          stroke="#DFEEF5"
                          strokeWidth="9"
                        />
                        {/* Progress Arc */}
                        <circle
                          cx="74"
                          cy="74"
                          r={gaugeRadius}
                          fill="none"
                          stroke={kategori.ring}
                          strokeWidth="9"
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
                            fontSize: '44px',
                            fontWeight: 800,
                            color: '#0A343B',
                            lineHeight: 1,
                            fontVariantNumeric: 'tabular-nums',
                            letterSpacing: '-0.04em',
                          }}
                        >
                          {totalScore}
                        </span>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 600,
                            color: '#5C7D86',
                            marginTop: '4px',
                            letterSpacing: '0.04em',
                          }}
                        >
                          / 100
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        marginTop: '12px',
                        fontSize: '10.5px',
                        fontWeight: 800,
                        letterSpacing: '0.09em',
                        textTransform: 'uppercase',
                        color: kategori.badgeText,
                        backgroundColor: kategori.badgeBg,
                        border: `1px solid ${kategori.badgeBorder}`,
                        padding: '4px 14px',
                        borderRadius: '999px',
                      }}
                    >
                      {kategori.label}
                    </div>
                  </div>

                  {/* Clean 2x2 Frosted Component Grid */}
                  <div
                    className="w-full grid grid-cols-2 gap-2.5 sm:gap-3"
                    style={{ marginBottom: '22px' }}
                  >
                    {components.map((comp) => {
                      const pct = Math.max(0, Math.min(100, (comp.value / comp.max) * 100));
                      return (
                        <div
                          key={comp.label}
                          style={{
                            backgroundColor: 'rgba(255, 255, 255, 0.72)',
                            border: '1px solid rgba(0, 115, 127, 0.14)',
                            borderRadius: '14px',
                            padding: '10px 13px',
                            textAlign: 'left',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'baseline',
                              justifyContent: 'space-between',
                              marginBottom: '6px',
                              gap: '6px',
                            }}
                          >
                            <span
                              style={{
                                fontSize: '10.5px',
                                fontWeight: 700,
                                color: '#466872',
                                letterSpacing: '0.01em',
                              }}
                            >
                              {comp.label}
                            </span>
                            <span
                              style={{
                                fontSize: '14.5px',
                                fontWeight: 800,
                                color: '#0A343B',
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {comp.value}
                              <span style={{ fontSize: '10px', fontWeight: 500, color: '#6E8F98' }}>
                                /{comp.max}
                              </span>
                            </span>
                          </div>
                          <div
                            style={{
                              height: '4px',
                              width: '100%',
                              backgroundColor: '#DDECF3',
                              borderRadius: '999px',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                height: '100%',
                                width: `${pct}%`,
                                background: 'linear-gradient(90deg, #006E79 0%, #48B2BF 100%)',
                                borderRadius: '999px',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Footer Timestamp & Teal Pill Bar (echoing reference poster) */}
                  <div
                    style={{
                      fontSize: '10px',
                      fontWeight: 600,
                      color: '#3F6570',
                      marginBottom: '10px',
                    }}
                  >
                    {updatedText || 'Tercatat'}
                  </div>

                  <div
                    style={{
                      width: '100%',
                      background: 'linear-gradient(135deg, #007F8B 0%, #00616B 100%)',
                      color: '#FFFFFF',
                      padding: '9px 18px',
                      borderRadius: '999px',
                      fontSize: '11px',
                      fontWeight: 800,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      boxShadow: '0 6px 16px rgba(0, 97, 107, 0.22)',
                    }}
                  >
                    Kankemenag Kab. Gunungkidul
                  </div>
                </div>
              </>
            )}
          </div>
          {/* ====== END AREA EKSPOR ====== */}

          {/* Status Feedback */}
          {(actionError || actionSuccess) && (
            <div
              className={`mt-3 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                actionError
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : 'bg-teal-50 text-teal-900 border-teal-200'
              }`}
            >
              {actionError ? (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <Check className="w-4 h-4 text-teal-600 shrink-0" />
              )}
              <span>{actionError || actionSuccess}</span>
            </div>
          )}
        </div>

        {/* Action Toolbar */}
        <div className="px-3.5 sm:px-5 py-3 bg-white border-t border-slate-100 shrink-0">
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={isBusy}
                className={`min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  isDark
                    ? 'bg-[#0C3B31] hover:bg-[#082B24]'
                    : 'bg-[#006E79] hover:bg-[#005861]'
                }`}
              >
                {exportingType === 'png' ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Download
                    className={`w-4 h-4 shrink-0 ${isDark ? 'text-[#F2D675]' : 'text-[#B7E7EC]'}`}
                  />
                )}
                <span>Unduh Gambar</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isBusy}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-[#EAF5F7] hover:bg-[#D8EDF1] text-[#005660] border border-[#007C88]/30 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {exportingType === 'pdf' ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-[#006E79] shrink-0" />
                )}
                <span>Unduh PDF</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleShare}
                disabled={isBusy}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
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
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleCopySummary}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span className="text-teal-700">Tersalin</span>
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

          {isAdmin && (record.link_bukti || onEditAsAdmin) && (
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

              {onEditAsAdmin && (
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
