import { type Status } from '../data'

export type Report = {
  id: string; code: string; title: string; category: string; description: string
  status: Status; lat: number; lng: number; area: string; createdAt: string
  photo?: string; owner: string; demo?: boolean
  history: { status: Status; note: string; at: string }[]
}

const KEY = 'lokara.reports.v1'
const day = (n: number) => new Date(Date.now() - Math.max(n, 0) * 864e5).toISOString()
const chain: Status[] = ['Menunggu Verifikasi', 'Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan', 'Selesai']

function mk(n: number, title: string, category: string, status: Status, lat: number, lng: number, area: string, days: number): Report {
  const steps: Status[] = chain.includes(status) ? chain.slice(0, chain.indexOf(status) + 1) : ['Menunggu Verifikasi', status]
  return {
    id: `demo-${n}`, code: `LOK-${String(n).padStart(4, '0')}`, title, category, status, lat, lng, area,
    description: 'Contoh laporan simulasi untuk demonstrasi tampilan.', createdAt: day(days), owner: 'demo', demo: true,
    history: steps.map((s, k) => ({ status: s, at: day(days - k), note: k === 0 ? 'Laporan diterima sistem.' : 'Status diperbarui admin (data simulasi).' })),
  }
}

const seed: Report[] = [
  mk(42, 'Jalan berlubang di dekat Tugu', 'Jalan berlubang', 'Dalam Koordinasi', -7.7829, 110.3671, 'Kota Yogyakarta', 6),
  mk(45, 'Lampu jalan mati sepanjang Jl. Kaliurang', 'Lampu penerangan jalan tidak berfungsi', 'Menunggu Verifikasi', -7.75, 110.38, 'Sleman', 1),
  mk(31, 'Trotoar retak area Malioboro', 'Trotoar atau jalur pedestrian rusak', 'Selesai', -7.7932, 110.3657, 'Kota Yogyakarta', 20),
  mk(28, 'Drainase tersumbat Jl. Parangtritis', 'Drainase tersumbat atau rusak', 'Dalam Penanganan', -7.89, 110.328, 'Bantul', 9),
  mk(37, 'Retakan aspal Jl. Godean', 'Retakan atau kerusakan permukaan jalan', 'Terverifikasi', -7.78, 110.33, 'Sleman', 4),
  mk(19, 'Rambu lalu lintas miring di Wates', 'Rambu atau fasilitas lalu lintas rusak', 'Terverifikasi', -7.86, 110.16, 'Kulon Progo', 5),
  mk(23, 'Tumpukan sampah di tepi jalan Wonosari', 'Penumpukan sampah di area publik', 'Menunggu Verifikasi', -7.964, 110.6, 'Gunungkidul', 2),
  mk(12, 'Laporan ganda lubang Jl. Adisucipto', 'Jalan berlubang', 'Duplikat', -7.783, 110.393, 'Sleman', 12),
]

export function loadReports(): Report[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Report[]
    localStorage.setItem(KEY, JSON.stringify(seed))
  } catch { /* penyimpanan tidak tersedia */ }
  return seed
}

export function addReport(r: Omit<Report, 'id' | 'code' | 'status' | 'createdAt' | 'history' | 'demo'>): Report {
  const all = loadReports()
  const n = all.length + 100
  const now = new Date().toISOString()
  const rep: Report = {
    ...r, id: `r-${Date.now()}`, code: `LOK-${String(n).padStart(4, '0')}`, status: 'Menunggu Verifikasi', createdAt: now,
    history: [{ status: 'Menunggu Verifikasi', at: now, note: 'Laporan diterima sistem.' }],
  }
  try { localStorage.setItem(KEY, JSON.stringify([rep, ...all])) } catch { /* penuh */ }
  return rep
}

export const fmt = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
