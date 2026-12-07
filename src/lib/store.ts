import { categories, type Priority, type Status } from '../data'

export type ReportHistoryEntry = {
  status: Status
  oldStatus?: Status
  actor?: string
  responsibleParty?: string
  note: string
  at: string
}

export type Report = {
  id: string
  code: string
  title: string
  category: string
  description: string
  status: Status
  priority?: Priority
  lat: number
  lng: number
  area: string
  visibility?: 'PUBLIC' | 'RESTRICTED'
  responsibleParty?: string
  confirmationSource?: string
  completionPhoto?: string
  duplicateOf?: string
  createdAt: string
  photo?: string
  owner: string
  demo?: boolean
  history: ReportHistoryEntry[]
}

export type InAppNotification = {
  id: string
  reportId: string
  reportCode: string
  reportTitle: string
  status: Status
  message: string
  at: string
  read: boolean
  demo?: boolean
}

const KEY = 'lokara.reports.v5'
const READ_NOTIF_KEY = 'lokara.notifs.read.v1'
const EVT = 'lokara:reports-updated'

const day = (n: number) => new Date(Date.now() - Math.max(n, 0) * 864e5).toISOString()
const chain: Status[] = ['Menunggu Verifikasi', 'Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan', 'Selesai']

function emitUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVT))
  }
}

function mk(
  n: number,
  title: string,
  category: string,
  status: Status,
  lat: number,
  lng: number,
  area: string,
  days: number,
  opts: {
    priority?: Priority
    description: string
    owner?: string
    responsibleParty?: string
    confirmationSource?: string
    duplicateOf?: string
  },
): Report {
  const steps: Status[] = chain.includes(status)
    ? chain.slice(0, chain.indexOf(status) + 1)
    : ['Menunggu Verifikasi', status]

  const history: ReportHistoryEntry[] = steps.map((s, k) => {
    const prev = k > 0 ? steps[k - 1] : undefined
    let note = 'Laporan diterima sistem (data simulasi).'
    if (s === 'Terverifikasi') note = 'Foto bukti dan koordinat lokasi dinyatakan lengkap oleh admin.'
    if (s === 'Dalam Koordinasi') note = `Admin meneruskan rincian titik ke ${opts.responsibleParty ?? 'unit terkait'}.`
    if (s === 'Dalam Penanganan') note = `Konfirmasi diterima dari ${opts.responsibleParty ?? 'tim lapangan'}; pemeriksaan dimulai.`
    if (s === 'Selesai') note = `Tindak lanjut selesai dan bukti lapangan telah diperiksa (${opts.confirmationSource ?? 'dokumentasi simulasi'}).`
    if (s === 'Duplikat') note = `Merujuk pada laporan ${opts.duplicateOf ?? 'LOK-0042'} di koridor yang sama.`
    if (s === 'Ditolak') note = ' Foto tidak menampilkan objek fasilitas publik yang dilaporkan.'
    return {
      status: s,
      oldStatus: prev,
      actor: k === 0 ? 'Sistem LOKARA' : 'Admin Kota Palu (Simulasi)',
      responsibleParty: k >= 2 ? opts.responsibleParty : undefined,
      note: note.trim(),
      at: day(Math.max(0, days - k)),
    }
  })

  return {
    id: `demo-${n}`,
    code: `LOK-${String(n).padStart(4, '0')}`,
    title,
    category,
    status,
    priority: opts.priority,
    lat,
    lng,
    area,
    visibility: 'PUBLIC',
    responsibleParty: opts.responsibleParty,
    confirmationSource: opts.confirmationSource,
    duplicateOf: opts.duplicateOf,
    description: opts.description,
    createdAt: day(days),
    owner: opts.owner ?? 'mock-publik',
    demo: true,
    history,
  }
}

const seed: Report[] = [
  mk(42, 'Jalan berlubang di Jl. Sam Ratulangi', 'Jalan berlubang', 'Dalam Koordinasi', -0.8965, 119.8765, 'Palu Timur', 6, {
    owner: 'warga@lokara.id',
    priority: 'Tinggi',
    responsibleParty: 'Dinas PUPR Kota Palu (Bina Marga)',
    description: 'Simulasi: lubang berdiameter sekitar 60 cm di lajur kiri dekat simpang lampu merah, rawan bagi pengendara roda dua.',
  }),
  mk(45, 'Lampu jalan mati sepanjang Jl. Moh. Hatta', 'Lampu penerangan jalan tidak berfungsi', 'Menunggu Verifikasi', -0.8925, 119.878, 'Palu Timur', 1, {
    owner: 'warga@lokara.id',
    description: 'Simulasi: empat titik lampu penerangan jalan padam sejak dua malam terakhir di dekat area taman.',
  }),
  mk(31, 'Trotoar retak area Taman Vatulemo', 'Trotoar atau jalur pedestrian rusak', 'Selesai', -0.8992, 119.8835, 'Mantikulore', 18, {
    owner: 'warga@lokara.id',
    priority: 'Sedang',
    responsibleParty: 'Dinas PUPR & Dinas Penataan Ruang',
    confirmationSource: 'Berita acara & foto lapangan simulasi',
    description: 'Simulasi: ubin jalur pejalan kaki dan guiding block terangkat akibat akar pohon sehingga menyulitkan pejalan kaki.',
  }),
  mk(28, 'Drainase tersumbat Jl. Diponegoro', 'Drainase tersumbat atau rusak', 'Dalam Penanganan', -0.8895, 119.858, 'Palu Barat', 9, {
    priority: 'Tinggi',
    responsibleParty: 'Dinas PUPR Kota Palu (Sumber Daya Air)',
    confirmationSource: 'Jadwal pengerukan sedimen diterima admin',
    description: 'Simulasi: saluran drainase tertutup sedimen pasir sehingga air menggenang ke badan jalan saat hujan.',
  }),
  mk(37, 'Retakan aspal Jl. Soekarno-Hatta', 'Retakan atau kerusakan permukaan jalan', 'Terverifikasi', -0.881, 119.892, 'Mantikulore', 4, {
    priority: 'Sedang',
    description: 'Simulasi: permukaan aspal retak memanjang sekitar empat meter di dekat jalur masuk kampus.',
  }),
  mk(19, 'Rambu lalu lintas miring dekat Jembatan Lalove', 'Rambu atau fasilitas lalu lintas rusak', 'Terverifikasi', -0.9125, 119.8715, 'Palu Selatan', 5, {
    priority: 'Sedang',
    responsibleParty: 'Dinas Perhubungan Kota Palu (Unit PJU & Rambu)',
    description: 'Simulasi: tiang rambu penunjuk arah miring ke arah bahu jalan dan tertutup dahan.',
  }),
  mk(23, 'Tumpukan sampah di tepi Jl. Trans Sulawesi', 'Penumpukan sampah di area publik', 'Menunggu Verifikasi', -0.785, 119.865, 'Palu Utara', 2, {
    description: 'Simulasi: tumpukan kantong sampah rumah tangga di ruang terbuka dekat halte pemberhentian.',
  }),
  mk(15, 'Bangku taman patah di koridor Pantai Talise', 'Kerusakan fasilitas umum lainnya', 'Menunggu Verifikasi', -0.876, 119.8725, 'Palu Timur', 0, {
    description: 'Simulasi: dudukan kayu pada dua bangku ruang publik lepas dan menyisakan rangka besi tajam.',
  }),
  mk(12, 'Laporan ganda lubang Jl. Sis Al Jufri', 'Jalan berlubang', 'Duplikat', -0.895, 119.862, 'Palu Barat', 12, {
    priority: 'Rendah',
    duplicateOf: 'LOK-0042',
    description: 'Simulasi: titik kerusakan merujuk pada laporan jalan berlubang yang telah masuk sebelumnya.',
  }),
]

export function loadReports(): Report[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Report[]
    localStorage.setItem(KEY, JSON.stringify(seed))
  } catch {
    /* penyimpanan tidak tersedia */
  }
  return seed
}

function saveReports(next: Report[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* penyimpanan penuh */
  }
  emitUpdate()
}

export function subscribeReports(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(EVT, cb)
  return () => window.removeEventListener(EVT, cb)
}

export function addReport(
  r: Omit<Report, 'id' | 'code' | 'status' | 'createdAt' | 'history' | 'demo'>,
): Report {
  const all = loadReports()
  const n = all.length + 100
  const now = new Date().toISOString()
  const rep: Report = {
    ...r,
    visibility: r.visibility ?? 'PUBLIC',
    id: `r-${Date.now()}`,
    code: `LOK-${String(n).padStart(4, '0')}`,
    status: 'Menunggu Verifikasi',
    createdAt: now,
    history: [
      {
        status: 'Menunggu Verifikasi',
        actor: 'Pelapor Warga',
        note: 'Laporan dikirim warga dan menunggu verifikasi awal admin.',
        at: now,
      },
    ],
  }
  saveReports([rep, ...all])
  return rep
}

export type AdminFollowUpInput = {
  id: string
  status: Status
  priority?: Priority
  category?: string
  responsibleParty?: string
  confirmationSource?: string
  completionPhoto?: string
  visibility?: 'PUBLIC' | 'RESTRICTED'
  duplicateOf?: string
  note: string
  actorName?: string
}

export function applyAdminFollowUp(input: AdminFollowUpInput): Report[] {
  const all = loadReports()
  const now = new Date().toISOString()
  const next = all.map((r) => {
    if (r.id !== input.id) return r
    const cleanNote =
      input.note.trim() ||
      (input.status !== r.status
        ? `Status diperbarui dari ${r.status} ke ${input.status}.`
        : 'Data tindak lanjut laporan diperbarui oleh admin.')
    const entry: ReportHistoryEntry = {
      status: input.status,
      oldStatus: r.status,
      actor: input.actorName ?? 'Admin Kota Palu',
      responsibleParty: input.responsibleParty?.trim() || r.responsibleParty,
      note: cleanNote,
      at: now,
    }
    return {
      ...r,
      status: input.status,
      priority: input.priority ?? r.priority,
      category: input.category ?? r.category,
      responsibleParty: input.responsibleParty !== undefined ? input.responsibleParty.trim() || undefined : r.responsibleParty,
      confirmationSource:
        input.confirmationSource !== undefined ? input.confirmationSource.trim() || undefined : r.confirmationSource,
      completionPhoto: input.completionPhoto ?? r.completionPhoto,
      visibility: input.visibility ?? r.visibility,
      duplicateOf: input.status === 'Duplikat' ? input.duplicateOf?.trim() || r.duplicateOf : undefined,
      history: [...r.history, entry],
    }
  })
  saveReports(next)
  return next
}

export function resetDemoReports(): Report[] {
  saveReports(seed)
  return seed
}

/** Deteksi kandidat laporan duplikat berdasarkan kecamatan, kategori, atau kedekatan koordinat (~450m) sesuai FR-03 & FR-08. */
export function findDuplicateCandidates(
  params: { id?: string; category?: string; area?: string; lat?: number | null; lng?: number | null },
  reports: Report[] = loadReports(),
): Report[] {
  return reports.filter((r) => {
    if (params.id && r.id === params.id) return false
    if (r.status === 'Ditolak' || r.status === 'Duplikat') return false
    const sameCat = params.category && r.category === params.category
    const sameArea = params.area && r.area === params.area
    let nearCoord = false
    if (params.lat != null && params.lng != null) {
      const dLat = (r.lat - params.lat) * 111_000
      const dLng = (r.lng - params.lng) * 111_000
      nearCoord = Math.hypot(dLat, dLng) < 480
    }
    return (sameCat && sameArea) || (sameCat && nearCoord) || nearCoord
  })
}

export type PhotoCheckResult = {
  brightness: number
  contrast: number
  qualityStatus: 'good' | 'dark' | 'low-contrast'
  qualityLabel: string
  suggestedCategories: { name: string; reason: string }[]
}

/** Pemeriksaan kualitas dasar foto (gelap/kontras rendah) + saran kategori awal untuk 3 kelas didukung AI (FR-03). */
export async function inspectReportPhoto(dataUrl: string, fileName = ''): Promise<PhotoCheckResult> {
  const img = new Image()
  img.src = dataUrl
  await new Promise<void>((res, rej) => {
    img.onload = () => res()
    img.onerror = () => rej(new Error('Gagal membaca gambar'))
  })

  const c = document.createElement('canvas')
  const w = 64
  const h = 64
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)

  let sum = 0
  let sumSq = 0
  const count = w * h
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
    sum += lum
    sumSq += lum * lum
  }
  const brightness = Math.round(sum / count)
  const variance = Math.max(0, sumSq / count - (sum / count) ** 2)
  const contrast = Math.round(Math.sqrt(variance))

  let qualityStatus: PhotoCheckResult['qualityStatus'] = 'good'
  let qualityLabel = 'Pencahayaan dan ketajaman dasar memadai untuk ditinjau admin.'
  if (brightness < 48) {
    qualityStatus = 'dark'
    qualityLabel = 'Foto terlihat cukup gelap. Pastikan kerusakan fasilitas tetap terlihat jelas atau ambil ulang dengan cahaya cukup.'
  } else if (contrast < 24) {
    qualityStatus = 'low-contrast'
    qualityLabel = 'Kontras foto rendah atau cenderung buram. Periksa kembali apakah objek kerusakan tampak tegas.'
  }

  const lower = fileName.toLowerCase()
  const aiSupported = categories.filter((cat) => cat.ai)
  const ordered = [...aiSupported].sort((a, b) => {
    const score = (name: string) => {
      if (lower.includes('trotoar') || lower.includes('pedestrian')) return name.includes('Trotoar') ? 2 : 0
      if (lower.includes('retak') || lower.includes('aspal')) return name.includes('Retakan') ? 2 : 0
      if (lower.includes('lubang') || lower.includes('jalan')) return name.includes('berlubang') ? 2 : 0
      return 0
    }
    return score(b.name) - score(a.name)
  })

  return {
    brightness,
    contrast,
    qualityStatus,
    qualityLabel,
    suggestedCategories: ordered.map((cat, idx) => ({
      name: cat.name,
      reason:
        idx === 0
          ? 'Kelas prioritas asisten visual MVP (silakan sesuaikan bila objek berbeda)'
          : 'Alternatif kelas permukaan jalan/pedestrian didukung asisten visual',
    })),
  }
}

function loadReadSet(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_NOTIF_KEY)
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set()
  }
}

export function markNotificationRead(id: string) {
  const s = loadReadSet()
  s.add(id)
  try {
    localStorage.setItem(READ_NOTIF_KEY, JSON.stringify([...s]))
  } catch {
    /* abaikan */
  }
  emitUpdate()
}

export function markAllNotificationsRead(ids: string[]) {
  const s = loadReadSet()
  ids.forEach((id) => s.add(id))
  try {
    localStorage.setItem(READ_NOTIF_KEY, JSON.stringify([...s]))
  } catch {
    /* abaikan */
  }
  emitUpdate()
}

/** Notifikasi dalam aplikasi (FR-12) berdasarkan riwayat status nyata atau data simulasi berlabel. */
export function getCitizenNotifications(userEmail?: string): InAppNotification[] {
  const all = loadReports()
  const mine = userEmail ? all.filter((r) => r.owner === userEmail) : []
  const source = mine.length > 0 ? mine : all.slice(0, 5)
  const readSet = loadReadSet()

  const items: InAppNotification[] = []
  source.forEach((r) => {
    const latest = r.history[r.history.length - 1]
    if (!latest) return
    const id = `${r.id}-${r.history.length}-${latest.status}`
    items.push({
      id,
      reportId: r.id,
      reportCode: r.code,
      reportTitle: r.title,
      status: latest.status,
      message: latest.note,
      at: latest.at,
      read: readSet.has(id),
      demo: r.demo,
    })
  })
  return items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
}

export const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
