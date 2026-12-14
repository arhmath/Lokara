import { useCallback, useEffect, useState } from 'react'
import { categories as staticCategories, type Priority, type Status } from '../data'
import { ApiError, apiFetch, getToken } from './api'

export type Visibility = 'PUBLIC' | 'GENERALIZED' | 'RESTRICTED'

export type ReportHistoryEntry = {
  status: Status
  oldStatus?: Status
  actor?: string
  responsibleParty?: string
  note: string
  at: string
}

export type ReportImageItem = {
  id: string
  storageKey: string
  url: string
  imageType: 'INITIAL' | 'PROGRESS' | 'COMPLETION'
  moderationStatus: 'PENDING' | 'APPROVED' | 'REJECTED'
  createdAt: string
}

export type FollowUpItem = {
  id: string
  responsibleParty: string
  coordinationStatus: string
  description: string
  evidenceReference?: string | null
  confirmationSource?: string | null
  isPublic: boolean
  createdAt: string
}

export type AIAnalysisInfo = {
  suggestedCategory?: string | null
  confidence?: number | null
  imageQualityResult?: {
    status?: string
    issues?: string[]
    metrics?: Record<string, number>
  }
  duplicateCandidates?: {
    report_id: string
    report_code: string
    title: string
    score: number
    distance_meters: number | null
    reasons: string[]
  }[]
  modelVersion: string
  status: string
  createdAt?: string
}

export type Report = {
  id: string
  code: string
  title: string
  category: string
  categoryId?: string
  description: string
  status: Status
  priority?: Priority
  lat: number | null
  lng: number | null
  locationGeneralized?: boolean
  area: string
  publicLocationLabel?: string
  visibility: Visibility
  responsibleParty?: string
  confirmationSource?: string
  completionPhoto?: string
  duplicateOf?: string
  createdAt: string
  updatedAt?: string
  photo?: string
  owner?: string
  demo?: boolean
  images?: ReportImageItem[]
  followUps?: FollowUpItem[]
  aiAnalysis?: AIAnalysisInfo | null
  historyCount?: number
  history: ReportHistoryEntry[]
}

export type InAppNotification = {
  id: string
  reportId: string | null
  reportCode?: string
  reportTitle?: string
  type: string
  title: string
  message: string
  at: string
  read: boolean
}

export type CategoryRecord = {
  id: string
  slug: string
  name: string
  description: string
  isAiSupported: boolean
  isActive: boolean
}

export type StatsBlock = {
  total_received: number
  total_verified: number
  total_completed: number
  total_rejected_or_duplicate: number
  by_status: Record<string, number>
  by_category: { category: string; count: number }[]
  by_region: { region: string; count: number }[]
  trend: { date: string; count: number }[]
}

export type PublicStatisticsResponse = {
  data_scope: string
  real_reports: StatsBlock
  demo_reports_summary: {
    is_demo: boolean
    label: string
    total_demo_reports: number
  }
  combined_with_demo?: StatsBlock
}

export type PhotoAnalysisResult = {
  available: boolean
  suggestedCategory?: string | null
  confidence?: number | null
  isSupported?: boolean
  modelVersion?: string
  disclaimer?: string
  qualityStatus: 'good' | 'warn' | 'unavailable'
  qualityIssues: string[]
  qualityLabel: string
  brightness?: number
  error?: string
}

export const STATUS_FROM_API: Record<string, Status> = {
  MENUNGGU_VERIFIKASI: 'Menunggu Verifikasi',
  TERVERIFIKASI: 'Terverifikasi',
  DALAM_KOORDINASI: 'Dalam Koordinasi',
  DALAM_PENANGANAN: 'Dalam Penanganan',
  SELESAI: 'Selesai',
  DITOLAK: 'Ditolak',
  DUPLIKAT: 'Duplikat',
}

export const STATUS_TO_API: Record<Status, string> = {
  'Menunggu Verifikasi': 'MENUNGGU_VERIFIKASI',
  Terverifikasi: 'TERVERIFIKASI',
  'Dalam Koordinasi': 'DALAM_KOORDINASI',
  'Dalam Penanganan': 'DALAM_PENANGANAN',
  Selesai: 'SELESAI',
  Ditolak: 'DITOLAK',
  Duplikat: 'DUPLIKAT',
}

const PRIORITY_FROM_API: Record<string, Priority> = {
  LOW: 'Rendah',
  MEDIUM: 'Sedang',
  HIGH: 'Tinggi',
}

export const PRIORITY_TO_API: Record<Priority, string> = {
  Rendah: 'LOW',
  Sedang: 'MEDIUM',
  Tinggi: 'HIGH',
}

type BackendImage = {
  id: string
  storage_key: string
  url: string
  image_type: 'INITIAL' | 'PROGRESS' | 'COMPLETION'
  moderation_status: 'PENDING' | 'APPROVED' | 'REJECTED'
  created_at: string
}

type BackendHistory = {
  id: string
  old_status: string | null
  new_status: string
  note: string
  actor_role?: string
  created_at: string
}

type BackendFollowUp = {
  id: string
  responsible_party: string
  coordination_status: string
  description: string
  evidence_reference?: string | null
  confirmation_source?: string | null
  is_public: boolean
  created_at: string
}

type BackendAI = {
  suggested_category?: string | null
  confidence?: number | null
  image_quality_result?: { status?: string; issues?: string[]; metrics?: Record<string, number> }
  duplicate_candidates?: AIAnalysisInfo['duplicateCandidates']
  model_version: string
  status: string
  created_at?: string
}

type BackendReport = {
  id: string
  report_code: string
  title: string
  category_id: string
  category_name: string
  description?: string
  status: string
  priority?: string | null
  latitude: number | null
  longitude: number | null
  location_generalized?: boolean
  region: string
  public_location_label?: string
  visibility: Visibility
  duplicate_of_report_id?: string | null
  is_demo?: boolean
  created_at: string
  updated_at?: string
  user_id?: string
  reporter?: { id: string; name: string; email: string }
  thumbnail_url?: string | null
  history_count?: number
  responsible_party?: string | null
  images?: BackendImage[]
  status_history?: BackendHistory[]
  follow_ups?: BackendFollowUp[]
  ai_analysis?: BackendAI | null
}

function mapReport(raw: BackendReport): Report {
  const images: ReportImageItem[] | undefined = raw.images?.map((img) => ({
    id: img.id,
    storageKey: img.storage_key,
    url: img.url,
    imageType: img.image_type,
    moderationStatus: img.moderation_status,
    createdAt: img.created_at,
  }))
  const followUps: FollowUpItem[] | undefined = raw.follow_ups?.map((f) => ({
    id: f.id,
    responsibleParty: f.responsible_party,
    coordinationStatus: f.coordination_status,
    description: f.description,
    evidenceReference: f.evidence_reference,
    confirmationSource: f.confirmation_source,
    isPublic: f.is_public,
    createdAt: f.created_at,
  }))
  const latestFu = followUps?.[followUps.length - 1]
  const initialImg = images?.find((i) => i.imageType === 'INITIAL') ?? images?.[0]
  const completionImg = [...(images ?? [])].reverse().find((i) => i.imageType === 'COMPLETION')
  const history: ReportHistoryEntry[] = (raw.status_history ?? []).map((h) => ({
    status: STATUS_FROM_API[h.new_status] ?? 'Menunggu Verifikasi',
    oldStatus: h.old_status ? STATUS_FROM_API[h.old_status] : undefined,
    actor: h.actor_role === 'ADMIN' ? 'Admin Kota Palu' : h.actor_role === 'CITIZEN' ? 'Pelapor' : 'Sistem LOKARA',
    note: h.note,
    at: h.created_at,
  }))

  return {
    id: raw.id,
    code: raw.report_code,
    title: raw.title,
    category: raw.category_name,
    categoryId: raw.category_id,
    description: raw.description ?? raw.public_location_label ?? '',
    status: STATUS_FROM_API[raw.status] ?? 'Menunggu Verifikasi',
    priority: raw.priority ? PRIORITY_FROM_API[raw.priority] : undefined,
    lat: raw.latitude,
    lng: raw.longitude,
    locationGeneralized: raw.location_generalized,
    area: raw.region,
    publicLocationLabel: raw.public_location_label,
    visibility: raw.visibility ?? 'PUBLIC',
    responsibleParty: latestFu?.responsibleParty ?? raw.responsible_party ?? undefined,
    confirmationSource: latestFu?.confirmationSource ?? undefined,
    completionPhoto: completionImg?.url,
    duplicateOf: raw.duplicate_of_report_id ?? undefined,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    photo: initialImg?.url ?? raw.thumbnail_url ?? undefined,
    owner: raw.reporter?.email ?? raw.user_id,
    demo: Boolean(raw.is_demo),
    images,
    followUps,
    historyCount: raw.history_count ?? history.length,
    aiAnalysis: raw.ai_analysis
      ? {
          suggestedCategory: raw.ai_analysis.suggested_category,
          confidence: raw.ai_analysis.confidence,
          imageQualityResult: raw.ai_analysis.image_quality_result,
          duplicateCandidates: raw.ai_analysis.duplicate_candidates,
          modelVersion: raw.ai_analysis.model_version,
          status: raw.ai_analysis.status,
          createdAt: raw.ai_analysis.created_at,
        }
      : undefined,
    history,
  }
}

const EVT = 'lokara:reports-updated'

type FeedScope = 'public' | 'my' | 'admin'
const caches: Record<FeedScope, Report[]> = { public: [], my: [], admin: [] }
const inFlightReports: Partial<Record<FeedScope, Promise<Report[]>>> = {}
let notifCache: { unreadCount: number; items: InAppNotification[] } = { unreadCount: 0, items: [] }
let inFlightNotifs: Promise<{ unreadCount: number; items: InAppNotification[] }> | null = null

export function emitReportsUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVT))
  }
}

export function subscribeReports(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(EVT, cb)
  return () => window.removeEventListener(EVT, cb)
}

export function loadReports(scope: FeedScope = 'public'): Report[] {
  return caches[scope]
}

export async function refreshReports(scope: FeedScope = 'public'): Promise<Report[]> {
  if (scope !== 'public' && !getToken()) {
    caches[scope] = []
    emitReportsUpdate()
    return []
  }
  const existing = inFlightReports[scope]
  if (existing) return existing

  const endpoint =
    scope === 'admin'
      ? '/api/admin/reports?limit=100'
      : scope === 'my'
        ? '/api/my/reports?limit=100'
        : '/api/reports?limit=100'
  const req = apiFetch<{ items: BackendReport[] }>(endpoint)
    .then((res) => {
      caches[scope] = res.items.map(mapReport)
      emitReportsUpdate()
      return caches[scope]
    })
    .finally(() => {
      delete inFlightReports[scope]
    })
  inFlightReports[scope] = req
  return req
}

export function useReportsFeed(scope: FeedScope, enabled = true) {
  const [reports, setReports] = useState<Report[]>(() => caches[scope])
  const [loading, setLoading] = useState<boolean>(enabled && caches[scope].length === 0)
  const [error, setError] = useState<string>('')

  const reload = useCallback(async () => {
    if (!enabled) {
      setReports([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const next = await refreshReports(scope)
      setReports(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat laporan.')
    } finally {
      setLoading(false)
    }
  }, [scope, enabled])

  useEffect(() => {
    void reload()
    return subscribeReports(() => setReports(caches[scope]))
  }, [reload, scope])

  return { reports, setReports, loading, error, reload }
}

export async function fetchReportDetailApi(
  idOrCode: string,
  scope: FeedScope,
): Promise<Report> {
  const encoded = encodeURIComponent(idOrCode)
  if (scope === 'my') {
    try {
      const raw = await apiFetch<BackendReport>(`/api/my/reports/${encoded}`)
      return mapReport(raw)
    } catch (err) {
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
        const pubRaw = await apiFetch<BackendReport>(`/api/reports/${encoded}`)
        return mapReport(pubRaw)
      }
      throw err
    }
  }
  const endpoint = scope === 'admin' ? `/api/admin/reports/${encoded}` : `/api/reports/${encoded}`
  const raw = await apiFetch<BackendReport>(endpoint)
  return mapReport(raw)
}

export async function createReportApi(input: {
  title: string
  description: string
  categoryNameOrId: string
  region: string
  publicLocationLabel: string
  latitude?: number | null
  longitude?: number | null
  visibility: Visibility
  imageBlob?: Blob | null
}): Promise<Report> {
  const catSlug =
    staticCategories.find((c) => c.name === input.categoryNameOrId || c.id === input.categoryNameOrId)?.slug ??
    input.categoryNameOrId
  const form = new FormData()
  form.append('title', input.title.trim())
  form.append('description', input.description.trim())
  form.append('category_id', catSlug)
  form.append('region', input.region)
  form.append('public_location_label', input.publicLocationLabel.trim())
  form.append('visibility', input.visibility)
  if (input.latitude != null && input.longitude != null) {
    form.append('latitude', String(input.latitude))
    form.append('longitude', String(input.longitude))
  }
  if (input.imageBlob) {
    form.append('image', input.imageBlob, 'evidence.jpg')
  }
  const raw = await apiFetch<BackendReport>('/api/reports', { method: 'POST', body: form })
  const mapped = mapReport(raw)
  await Promise.allSettled([refreshReports('my'), refreshReports('public'), refreshNotifications()])
  return mapped
}

export async function deleteMyReportApi(idOrCode: string): Promise<void> {
  await apiFetch(`/api/my/reports/${encodeURIComponent(idOrCode)}`, { method: 'DELETE' })
  await Promise.allSettled([refreshReports('my'), refreshReports('public')])
}

const QUALITY_ISSUE_TEXT: Record<string, string> = {
  LOW_RESOLUTION: 'Resolusi foto terlalu rendah (<200px).',
  TOO_DARK: 'Foto terlihat terlalu gelap.',
  OVEREXPOSED: 'Foto terlalu terang / overexposed.',
  BLURRY: 'Foto tampak buram.',
  BLANK_OR_IRRELEVANT: 'Foto terlalu polos atau kurang kontras.',
}

export async function analyzePhotoApi(imageBlob: Blob): Promise<PhotoAnalysisResult> {
  const form = new FormData()
  form.append('image', imageBlob, 'preview.jpg')
  try {
    const res = await apiFetch<{
      available: boolean
      suggested_category?: string | null
      confidence?: number | null
      is_supported?: boolean
      model_version?: string
      disclaimer?: string
      error?: string
      image_quality_result?: {
        status?: string
        issues?: string[]
        metrics?: Record<string, number>
      }
    }>('/api/ai/analyze', { method: 'POST', body: form })

    if (!res.available) {
      return {
        available: false,
        qualityStatus: 'unavailable',
        qualityIssues: [],
        qualityLabel: 'Layanan AI sedang tidak tersedia. Kamu tetap dapat memilih kategori secara manual.',
        error: res.error,
      }
    }

    const issues = res.image_quality_result?.issues ?? []
    const brightness = res.image_quality_result?.metrics?.brightness
    const qualityLabel = issues.length
      ? issues.map((code) => QUALITY_ISSUE_TEXT[code] ?? code).join(' ')
      : 'Pencahayaan dan ketajaman dasar memadai untuk ditinjau admin.'

    return {
      available: true,
      suggestedCategory: res.suggested_category ?? null,
      confidence: res.confidence ?? null,
      isSupported: res.is_supported,
      modelVersion: res.model_version,
      disclaimer: res.disclaimer,
      qualityStatus: issues.length ? 'warn' : 'good',
      qualityIssues: issues,
      qualityLabel,
      brightness: brightness !== undefined ? Math.round(brightness) : undefined,
    }
  } catch {
    return {
      available: false,
      qualityStatus: 'unavailable',
      qualityIssues: [],
      qualityLabel: 'Pemeriksaan AI tidak dapat dijangkau saat ini. Pilih kategori secara manual.',
    }
  }
}

export type AdminFollowUpInput = {
  report: Report
  status: Status
  priority?: Priority | ''
  categoryName: string
  responsibleParty: string
  confirmationSource: string
  visibility: Visibility
  duplicateOf?: string
  note: string
  evidenceBlob?: Blob | null
}

export async function submitAdminDecisionApi(input: AdminFollowUpInput): Promise<Report> {
  const reportId = input.report.id
  const catSlug =
    staticCategories.find((c) => c.name === input.categoryName || c.id === input.categoryName)?.slug ??
    input.categoryName

  const metaPatch: Record<string, unknown> = {}
  if (input.categoryName && input.categoryName !== input.report.category) metaPatch.category_id = catSlug
  if (input.priority) metaPatch.priority = PRIORITY_TO_API[input.priority]
  if (input.visibility !== input.report.visibility) metaPatch.visibility = input.visibility
  if (Object.keys(metaPatch).length > 0) {
    await apiFetch(`/api/admin/reports/${encodeURIComponent(reportId)}`, {
      method: 'PATCH',
      body: JSON.stringify(metaPatch),
    })
  }

  if (input.evidenceBlob) {
    const form = new FormData()
    form.append('image_type', input.status === 'Selesai' ? 'COMPLETION' : 'PROGRESS')
    form.append('moderation_status', 'APPROVED')
    form.append('image', input.evidenceBlob, 'admin-evidence.jpg')
    await apiFetch(`/api/admin/reports/${encodeURIComponent(reportId)}/images`, {
      method: 'POST',
      body: form,
    })
  }

  if (input.responsibleParty.trim() || input.confirmationSource.trim()) {
    await apiFetch(`/api/admin/reports/${encodeURIComponent(reportId)}/follow-ups`, {
      method: 'POST',
      body: JSON.stringify({
        responsible_party: input.responsibleParty.trim() || 'Admin Kota Palu',
        coordination_status: STATUS_TO_API[input.status],
        description: input.note.trim() || `Koordinasi diperbarui pada tahap ${input.status}.`,
        confirmation_source: input.confirmationSource.trim() || undefined,
        is_public: true,
      }),
    })
  }

  let duplicateTargetId = input.duplicateOf?.trim() || undefined
  if (input.status === 'Duplikat' && duplicateTargetId) {
    const match = caches.admin.find(
      (r) => r.id === duplicateTargetId || r.code.toLowerCase() === duplicateTargetId!.toLowerCase(),
    )
    if (match) duplicateTargetId = match.id
  }

  let latestRaw: BackendReport
  if (input.status !== input.report.status || input.note.trim()) {
    latestRaw = await apiFetch<BackendReport>(`/api/admin/reports/${encodeURIComponent(reportId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: STATUS_TO_API[input.status],
        note: input.note.trim() || `Status diperbarui menjadi ${input.status}.`,
        duplicate_of_report_id: duplicateTargetId,
      }),
    })
  } else {
    latestRaw = await apiFetch<BackendReport>(`/api/admin/reports/${encodeURIComponent(reportId)}`)
  }

  await refreshReports('admin')
  return mapReport(latestRaw)
}

export async function moderateImageApi(
  imageId: string,
  moderationStatus: 'APPROVED' | 'REJECTED' | 'PENDING',
): Promise<void> {
  await apiFetch(`/api/admin/images/${encodeURIComponent(imageId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ moderation_status: moderationStatus }),
  })
  await refreshReports('admin')
}

export function findDuplicateCandidates(
  params: { id?: string; category?: string; area?: string; lat?: number | null; lng?: number | null },
  reports: Report[] = caches.public,
): Report[] {
  return reports.filter((r) => {
    if (params.id && r.id === params.id) return false
    if (r.status === 'Ditolak' || r.status === 'Duplikat') return false
    const sameCat = params.category && r.category === params.category
    const sameArea = params.area && r.area === params.area
    let nearCoord = false
    if (params.lat != null && params.lng != null && r.lat != null && r.lng != null) {
      const dLat = (r.lat - params.lat) * 111_000
      const dLng = (r.lng - params.lng) * 111_000
      nearCoord = Math.hypot(dLat, dLng) < 480
    }
    return (sameCat && sameArea) || (sameCat && nearCoord) || nearCoord
  })
}

export async function refreshNotifications(): Promise<{ unreadCount: number; items: InAppNotification[] }> {
  if (!getToken()) {
    notifCache = { unreadCount: 0, items: [] }
    emitReportsUpdate()
    return notifCache
  }
  if (inFlightNotifs) return inFlightNotifs
  const req = apiFetch<{
    unread_count: number
    items: {
      id: string
      report_id: string | null
      type: string
      title: string
      message: string
      is_read: boolean
      created_at: string
    }[]
  }>('/api/notifications')
    .then((res) => {
      notifCache = {
        unreadCount: res.unread_count,
        items: res.items.map((n) => ({
          id: n.id,
          reportId: n.report_id,
          type: n.type,
          title: n.title,
          message: n.message,
          at: n.created_at,
          read: n.is_read,
        })),
      }
      emitReportsUpdate()
      return notifCache
    })
    .finally(() => {
      inFlightNotifs = null
    })
  inFlightNotifs = req
  return req
}

export function useNotificationsFeed(enabled: boolean) {
  const [state, setState] = useState(notifCache)

  const reload = useCallback(async () => {
    if (!enabled) {
      setState({ unreadCount: 0, items: [] })
      return
    }
    try {
      const next = await refreshNotifications()
      setState(next)
    } catch {
      /* keep prior state on transient error */
    }
  }, [enabled])

  useEffect(() => {
    void reload()
    return subscribeReports(() => setState(notifCache))
  }, [reload])

  return { ...state, reload }
}

export function getCitizenNotifications(): InAppNotification[] {
  return notifCache.items
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiFetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' })
  await refreshNotifications()
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiFetch('/api/notifications/read-all', { method: 'POST' })
  await refreshNotifications()
}

export async function fetchCategoriesApi(admin = false): Promise<CategoryRecord[]> {
  const res = await apiFetch<{
    items: {
      id: string
      slug: string
      name: string
      description: string
      is_ai_supported: boolean
      is_active: boolean
    }[]
  }>(admin ? '/api/admin/categories' : '/api/categories')
  return res.items.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    isAiSupported: c.is_ai_supported,
    isActive: c.is_active,
  }))
}

export async function updateCategoryApi(
  id: string,
  patch: { is_ai_supported?: boolean; is_active?: boolean },
): Promise<CategoryRecord> {
  const c = await apiFetch<{
    id: string
    slug: string
    name: string
    description: string
    is_ai_supported: boolean
    is_active: boolean
  }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    isAiSupported: c.is_ai_supported,
    isActive: c.is_active,
  }
}

export async function fetchSettingsApi(): Promise<Record<string, string>> {
  return apiFetch<Record<string, string>>('/api/admin/settings')
}

export async function updateSettingsApi(patch: Record<string, string>): Promise<Record<string, string>> {
  return apiFetch<Record<string, string>>('/api/admin/settings', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export async function runRetentionCleanupApi(retentionDays?: number): Promise<{
  deleted_reports: number
  deleted_files: number
  purged_tokens: number
}> {
  return apiFetch('/api/admin/maintenance/retention', {
    method: 'POST',
    body: JSON.stringify(retentionDays ? { retention_days: retentionDays } : {}),
  })
}

export async function fetchPublicStatisticsApi(includeDemo = true): Promise<PublicStatisticsResponse> {
  return apiFetch<PublicStatisticsResponse>(`/api/statistics?include_demo=${includeDemo ? 'true' : 'false'}`)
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
