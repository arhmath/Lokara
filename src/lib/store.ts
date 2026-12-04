import { type Status } from '../data'

export type Report = {
  id: string; code: string; title: string; category: string; description: string
  status: Status; lat: number; lng: number; area: string; createdAt: string
  photo?: string; owner: string; demo?: boolean
  history: { status: Status; note: string; at: string }[]
}

const KEY = 'lokara.reports.v3'
const day = (n: number) => new Date(Date.now() - Math.max(n, 0) * 864e5).toISOString()
const chain: Status[] = ['Menunggu Verifikasi', 'Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan', 'Selesai']

function mk(n: number, title: string, category: string, status: Status, lat: number, lng: number, area: string, days: number): Report {
  const steps: Status[] = chain.includes(status) ? chain.slice(0, chain.indexOf(status) + 1) : ['Menunggu Verifikasi', status]
  return {
    id: `demo-${n}`, code: `LOK-${String(n).padStart(4, '0')}`, title, category, status, lat, lng, area,
    description: 'Contoh laporan simulasi wilayah Kota Palu, Sulawesi Tengah untuk demonstrasi tampilan.', createdAt: day(days), owner: 'demo', demo: true,
    history: steps.map((s, k) => ({ status: s, at: day(days - k), note: k === 0 ? 'Laporan diterima sistem.' : 'Status diperbarui admin (data simulasi).' })),
  }
}

const seed: Report[] = [
  mk(42, 'Jalan berlubang di Jl. Sam Ratulangi', 'Jalan berlubang', 'Dalam Koordinasi', -0.8965, 119.8765, 'Palu Timur', 6),
  mk(45, 'Lampu jalan mati sepanjang Jl. Moh. Hatta', 'Lampu penerangan jalan tidak berfungsi', 'Menunggu Verifikasi', -0.8925, 119.8780, 'Palu Timur', 1),
  mk(31, 'Trotoar retak area Taman Vatulemo', 'Trotoar atau jalur pedestrian rusak', 'Selesai', -0.8992, 119.8835, 'Mantikulore', 20),
  mk(28, 'Drainase tersumbat Jl. Diponegoro', 'Drainase tersumbat atau rusak', 'Dalam Penanganan', -0.8895, 119.8580, 'Palu Barat', 9),
  mk(37, 'Retakan aspal Jl. Soekarno-Hatta', 'Retakan atau kerusakan permukaan jalan', 'Terverifikasi', -0.8810, 119.8920, 'Mantikulore', 4),
  mk(19, 'Rambu lalu lintas miring dekat Jembatan Lalove', 'Rambu atau fasilitas lalu lintas rusak', 'Terverifikasi', -0.9125, 119.8715, 'Palu Selatan', 5),
  mk(23, 'Tumpukan sampah di tepi Jl. Trans Sulawesi', 'Penumpukan sampah di area publik', 'Menunggu Verifikasi', -0.7850, 119.8650, 'Palu Utara', 2),
  mk(12, 'Laporan ganda lubang Jl. Sis Al Jufri', 'Jalan berlubang', 'Duplikat', -0.8950, 119.8620, 'Palu Barat', 12),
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

export function updateReportStatus(id: string, status: Status, note: string): Report[] {
  const all = loadReports()
  const now = new Date().toISOString()
  const cleanNote = note.trim() || `Status diubah menjadi ${status} oleh admin.`
  const next = all.map((r) =>
    r.id === id
      ? { ...r, status, history: [...r.history, { status, note: cleanNote, at: now }] }
      : r,
  )
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* penuh */ }
  return next
}

export function resetDemoReports(): Report[] {
  try { localStorage.setItem(KEY, JSON.stringify(seed)) } catch { /* penuh */ }
  return seed
}

export const fmt = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
