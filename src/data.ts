export type Tone = 'amber' | 'blue' | 'indigo' | 'green' | 'red' | 'slate'
export type Status = 'Menunggu Verifikasi' | 'Terverifikasi' | 'Dalam Koordinasi' | 'Dalam Penanganan' | 'Selesai' | 'Ditolak' | 'Duplikat'

export const toneClass: Record<Tone, string> = {
  amber: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300',
  blue: 'bg-blue-100 text-blue-900 dark:bg-blue-950/70 dark:text-blue-300',
  indigo: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950/70 dark:text-indigo-300',
  green: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300',
  red: 'bg-red-100 text-red-900 dark:bg-red-950/70 dark:text-red-300',
  slate: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
}

// Status mengikuti FR-09 pada PRD.
export const flow: { name: Status; text: string; tone: Tone }[] = [
  { name: 'Menunggu Verifikasi', text: 'Laporanmu sudah masuk dan menunggu diperiksa admin.', tone: 'amber' },
  { name: 'Terverifikasi', text: 'Admin menilai informasi awal cukup untuk diproses.', tone: 'blue' },
  { name: 'Dalam Koordinasi', text: 'Admin sedang menghubungi pihak atau tim terkait.', tone: 'indigo' },
  { name: 'Dalam Penanganan', text: 'Pihak terkait sudah mengonfirmasi dan mulai bertindak.', tone: 'indigo' },
  { name: 'Selesai', text: 'Penyelesaian sudah diperiksa dan bukti yang memadai tersedia.', tone: 'green' },
]

// Kategori mengikuti bagian 7 pada PRD; tiga pertama didukung rekomendasi AI.
export const categories: { name: string; ai: boolean }[] = [
  { name: 'Jalan berlubang', ai: true },
  { name: 'Retakan atau kerusakan permukaan jalan', ai: true },
  { name: 'Trotoar atau jalur pedestrian rusak', ai: true },
  { name: 'Lampu penerangan jalan tidak berfungsi', ai: false },
  { name: 'Drainase tersumbat atau rusak', ai: false },
  { name: 'Rambu atau fasilitas lalu lintas rusak', ai: false },
  { name: 'Penumpukan sampah di area publik', ai: false },
  { name: 'Kerusakan fasilitas umum lainnya', ai: false },
]

export const statusTone: Record<Status, Tone> = {
  'Menunggu Verifikasi': 'amber', Terverifikasi: 'blue', 'Dalam Koordinasi': 'indigo',
  'Dalam Penanganan': 'indigo', Selesai: 'green', Ditolak: 'red', Duplikat: 'slate',
}
export const statusHex: Record<Status, string> = {
  'Menunggu Verifikasi': '#f59e0b', Terverifikasi: '#2563eb', 'Dalam Koordinasi': '#6366f1',
  'Dalam Penanganan': '#6366f1', Selesai: '#35b779', Ditolak: '#dc2626', Duplikat: '#64748b',
}
export const allStatuses = Object.keys(statusTone) as Status[]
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
