export type Tone = 'amber' | 'blue' | 'indigo' | 'green' | 'red' | 'slate'
export type Status =
  | 'Menunggu Verifikasi'
  | 'Terverifikasi'
  | 'Dalam Koordinasi'
  | 'Dalam Penanganan'
  | 'Selesai'
  | 'Ditolak'
  | 'Duplikat'

export type Priority = 'Rendah' | 'Sedang' | 'Tinggi'

export const toneClass: Record<Tone, string> = {
  amber: 'bg-amber-100 text-amber-950 border border-amber-300/70 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-700/60',
  blue: 'bg-blue-100 text-blue-950 border border-blue-300/70 dark:bg-blue-950/80 dark:text-blue-200 dark:border-blue-700/60',
  indigo: 'bg-indigo-100 text-indigo-950 border border-indigo-300/70 dark:bg-indigo-950/80 dark:text-indigo-200 dark:border-indigo-700/60',
  green: 'bg-emerald-100 text-emerald-950 border border-emerald-300/70 dark:bg-emerald-950/80 dark:text-emerald-200 dark:border-emerald-700/60',
  red: 'bg-red-100 text-red-950 border border-red-300/70 dark:bg-red-950/80 dark:text-red-200 dark:border-red-700/60',
  slate: 'bg-slate-200 text-slate-900 border border-slate-300/80 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
}

export const priorityMeta: Record<
  Priority,
  { label: string; desc: string; badgeCls: string; dot: string }
> = {
  Tinggi: {
    label: 'Prioritas Tinggi',
    desc: 'Berpotensi mengganggu akses utama dan perlu ditinjau lebih cepat.',
    badgeCls: 'bg-orange-100 text-orange-950 border border-orange-300/80 dark:bg-orange-950/80 dark:text-orange-200 dark:border-orange-700/60',
    dot: '#ea580c',
  },
  Sedang: {
    label: 'Prioritas Sedang',
    desc: 'Mengganggu kenyamanan warga atau kelancaran fasilitas sekitar.',
    badgeCls: 'bg-amber-100 text-amber-950 border border-amber-300/80 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-700/60',
    dot: '#d97706',
  },
  Rendah: {
    label: 'Prioritas Rendah',
    desc: 'Kerusakan ringan dan tidak menghambat aktivitas utama.',
    badgeCls: 'bg-slate-100 text-slate-800 border border-slate-300/80 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
    dot: '#64748b',
  },
}

// Tahapan utama sesuai FR-09 pada PRD.
export const flow: { name: Status; text: string; tone: Tone }[] = [
  { name: 'Menunggu Verifikasi', text: 'Laporanmu sudah masuk dan menunggu diperiksa admin.', tone: 'amber' },
  { name: 'Terverifikasi', text: 'Admin menilai informasi awal cukup untuk diproses.', tone: 'blue' },
  { name: 'Dalam Koordinasi', text: 'Admin sedang menghubungi pihak atau tim terkait.', tone: 'indigo' },
  { name: 'Dalam Penanganan', text: 'Pihak terkait sudah mengonfirmasi dan mulai bertindak.', tone: 'indigo' },
  { name: 'Selesai', text: 'Penyelesaian sudah diperiksa dan bukti yang memadai tersedia.', tone: 'green' },
]

export type CategoryItem = {
  id: string
  slug: string
  name: string
  shortName: string
  description: string
  ai: boolean
  unit: string
  accent: string
}

// Delapan kategori sesuai bagian 7 pada PRD; tiga pertama didukung rekomendasi awal AI (FR-03).
export const categories: CategoryItem[] = [
  {
    id: 'cat-pothole',
    slug: 'jalan-berlubang',
    name: 'Jalan berlubang',
    shortName: 'Jalan Berlubang',
    description: 'Lubang pada badan jalan aspal atau beton yang membahayakan pengendara.',
    ai: true,
    unit: 'Dinas PUPR Kota Palu (Bina Marga)',
    accent: '#ea580c',
  },
  {
    id: 'cat-crack',
    slug: 'retakan-jalan',
    name: 'Retakan atau kerusakan permukaan jalan',
    shortName: 'Retakan Jalan',
    description: 'Permukaan aspal mengelupas, bergelombang, atau retak memanjang.',
    ai: true,
    unit: 'Dinas PUPR Kota Palu (Bina Marga)',
    accent: '#d97706',
  },
  {
    id: 'cat-sidewalk',
    slug: 'trotoar-rusak',
    name: 'Trotoar atau jalur pedestrian rusak',
    shortName: 'Trotoar Rusak',
    description: 'Ubin trotoar pecah, guiding block terlepas, atau jalur pejalan kaki amblas.',
    ai: true,
    unit: 'Dinas PUPR & Dinas Penataan Ruang',
    accent: '#2563eb',
  },
  {
    id: 'cat-lamp',
    slug: 'lampu-jalan-mati',
    name: 'Lampu penerangan jalan tidak berfungsi',
    shortName: 'Lampu Jalan Mati',
    description: 'Lampu PJU padam pada malam hari, berkedip, atau tiang miring.',
    ai: false,
    unit: 'Dinas Perhubungan Kota Palu (Unit PJU)',
    accent: '#f59e0b',
  },
  {
    id: 'cat-drain',
    slug: 'drainase-tersumbat',
    name: 'Drainase tersumbat atau rusak',
    shortName: 'Drainase Tersumbat',
    description: 'Saluran air mampet endapan, penutup selokan pecah, atau meluap.',
    ai: false,
    unit: 'Dinas PUPR Kota Palu (Sumber Daya Air)',
    accent: '#0284c7',
  },
  {
    id: 'cat-sign',
    slug: 'rambu-rusak',
    name: 'Rambu atau fasilitas lalu lintas rusak',
    shortName: 'Rambu Lalu Lintas',
    description: 'Rambu jalan roboh, cermin tikungan pecah, atau marka pengaman rusak.',
    ai: false,
    unit: 'Dinas Perhubungan Kota Palu',
    accent: '#4f46e5',
  },
  {
    id: 'cat-trash',
    slug: 'penumpukan-sampah',
    name: 'Penumpukan sampah di area publik',
    shortName: 'Tumpukan Sampah',
    description: 'Tumpukan sampah liar di bahu jalan, taman kota, atau fasilitas umum.',
    ai: false,
    unit: 'Dinas Lingkungan Hidup (DLH) Kota Palu',
    accent: '#15803d',
  },
  {
    id: 'cat-other',
    slug: 'fasilitas-umum-lainnya',
    name: 'Kerusakan fasilitas umum lainnya',
    shortName: 'Fasilitas Umum Lain',
    description: 'Bangku taman kota, halte bus, pagar pengaman, atau fasilitas ruang publik lain.',
    ai: false,
    unit: 'Sekretariat Koordinasi Kecamatan Kota Palu',
    accent: '#475569',
  },
]

export const operationalUnits = [
  'Dinas PUPR Kota Palu (Bina Marga)',
  'Dinas PUPR Kota Palu (Sumber Daya Air)',
  'Dinas Perhubungan Kota Palu (Unit PJU & Rambu)',
  'Dinas Lingkungan Hidup (DLH) Kota Palu',
  'Dinas Penataan Ruang & Pertamanan Kota Palu',
  'Tim Kecamatan / Kelurahan Setempat',
]

export const statusTone: Record<Status, Tone> = {
  'Menunggu Verifikasi': 'amber',
  Terverifikasi: 'blue',
  'Dalam Koordinasi': 'indigo',
  'Dalam Penanganan': 'indigo',
  Selesai: 'green',
  Ditolak: 'red',
  Duplikat: 'slate',
}

export const statusHex: Record<Status, string> = {
  'Menunggu Verifikasi': '#f59e0b',
  Terverifikasi: '#2563eb',
  'Dalam Koordinasi': '#0284c7',
  'Dalam Penanganan': '#ea580c',
  Selesai: '#10b981',
  Ditolak: '#dc2626',
  Duplikat: '#64748b',
}

export const allStatuses = Object.keys(statusTone) as Status[]
export const allPriorities: Priority[] = ['Tinggi', 'Sedang', 'Rendah']

export const regions = [
  'Palu Timur',
  'Palu Barat',
  'Palu Selatan',
  'Palu Utara',
  'Mantikulore',
  'Tatanga',
  'Ulujadi',
  'Tawaeli',
]
