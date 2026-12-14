import { motion } from 'motion/react'
import { card } from './ui'

/** Ilustrasi vektor alur pelaporan hingga penyelesaian untuk kolom kiri seksi #alur. */
export default function FlowIllustration() {
  return (
    <div className={`${card} mt-6 overflow-hidden bg-[#f4f7fb] p-5 dark:bg-slate-900`}>
      <svg
        viewBox="0 0 420 320"
        width="420"
        height="320"
        role="img"
        aria-label="Ilustrasi alur laporan warga: dari foto kerusakan di jalan, verifikasi admin, hingga perbaikan selesai"
        className="h-auto w-full"
      >
        {/* Papan jalan kota */}
        <rect x="24" y="42" width="372" height="236" rx="22" className="fill-[#e8f0fe] dark:fill-slate-800" />
        <path
          d="M64 218 C126 218, 128 122, 210 122 C292 122, 294 206, 356 206"
          fill="none"
          stroke="#cbd5e1"
          strokeWidth="28"
          strokeLinecap="round"
        />
        <path
          d="M64 218 C126 218, 128 122, 210 122 C292 122, 294 206, 356 206"
          fill="none"
          stroke="#2563eb"
          strokeWidth="4"
          strokeDasharray="10 10"
          strokeLinecap="round"
        />

        {/* Titik 1 (Kiri bawah): Warga memfoto lubang jalan */}
        <g transform="translate(36, 178)">
          <rect x="0" y="0" width="76" height="62" rx="14" fill="#ffffff" stroke="#dbe4f0" strokeWidth="2" />
          <rect x="14" y="14" width="48" height="30" rx="7" fill="#172b4d" />
          <circle cx="38" cy="29" r="8" fill="#60a5fa" />
          <circle cx="38" cy="29" r="3.5" fill="#ffffff" />
          <rect x="28" y="9" width="20" height="6" rx="2.5" fill="#ea580c" />
        </g>

        {/* Titik 2 (Tengah atas): Verifikasi & Koordinasi Admin */}
        <motion.g
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <g transform="translate(164, 62)">
            <rect x="0" y="0" width="92" height="72" rx="16" fill="#2563eb" />
            <rect x="12" y="14" width="68" height="10" rx="5" fill="#ffffff" opacity="0.92" />
            <rect x="12" y="31" width="46" height="8" rx="4" fill="#93c5fd" />
            <rect x="12" y="45" width="54" height="8" rx="4" fill="#93c5fd" />
            <circle cx="76" cy="54" r="14" fill="#f59e0b" stroke="#ffffff" strokeWidth="3" />
            <path d="M76 47 L76 55" stroke="#172b4d" strokeWidth="3" strokeLinecap="round" />
            <circle cx="76" cy="60" r="1.8" fill="#172b4d" />
          </g>
        </motion.g>

        {/* Titik 3 (Kanan bawah): Perbaikan & Bukti Selesai */}
        <g transform="translate(300, 166)">
          <rect x="0" y="0" width="84" height="72" rx="16" fill="#ffffff" stroke="#dbe4f0" strokeWidth="2" />
          <circle cx="42" cy="30" r="18" fill="#10b981" />
          <path
            d="M34 30 L40 36 L51 24"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="18" y="55" width="48" height="6" rx="3" fill="#cbd5e1" />
        </g>

        {/* Pepohonan dekoratif konteks kota */}
        <circle cx="116" cy="96" r="16" fill="#35b779" />
        <rect x="114" y="110" width="4" height="12" fill="#855f3c" />
        <circle cx="318" cy="100" r="13" fill="#10b981" />
        <rect x="316" y="111" width="4" height="10" fill="#855f3c" />
      </svg>

      <div className="mt-3 flex items-center justify-between text-xs font-semibold text-muted">
        <span>1. Lapor &amp; Foto</span>
        <span>2. Verifikasi Admin</span>
        <span className="text-progress-deep">3. Bukti Selesai</span>
      </div>
    </div>
  )
}
