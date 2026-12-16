const TOKEN_KEY = 'lokara.token.v1'

export class ApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* storage unavailable */
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers)
  const token = getToken()
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let res: Response
  try {
    res = await fetch(path, { ...init, headers })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Tidak dapat terhubung ke server backend LOKARA.')
  }

  const text = await res.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (!res.ok) {
    const errObj = (data as { error?: { code?: string; message?: string } } | null)?.error
    throw new ApiError(
      res.status,
      errObj?.code ?? 'HTTP_ERROR',
      errObj?.message ?? `Permintaan gagal (${res.status}).`,
    )
  }

  return data as T
}

export async function fetchAuthorizedBlobUrl(
  path: string,
  signal?: AbortSignal,
  onProgress?: (pct: number, previewUrl?: string) => void,
): Promise<string> {
  const token = getToken()
  const needsAuth = path.startsWith('/api/')
  const headers: Record<string, string> = needsAuth && token ? { Authorization: `Bearer ${token}` } : {}
  const res = await fetch(path, { headers, signal })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`)
  }

  const ctype = res.headers.get('content-type') || 'image/jpeg'
  const total = Number(res.headers.get('content-length') || '0')
  if (!res.body) {
    const blob = await res.blob()
    onProgress?.(100)
    return URL.createObjectURL(blob)
  }

  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let loaded = 0
  let lastEmitPct = -15
  let lastPreviewUrl = ''

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue
      chunks.push(value)
      loaded += value.byteLength
      const pct = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : Math.min(92, Math.max(8, Math.round((loaded / 65536) * 18)))
      if (pct - lastEmitPct >= 8) {
        lastEmitPct = pct
        const nextPreview = URL.createObjectURL(new Blob(chunks as BlobPart[], { type: ctype }))
        if (lastPreviewUrl) URL.revokeObjectURL(lastPreviewUrl)
        lastPreviewUrl = nextPreview
        onProgress?.(pct, nextPreview)
      }
    }
    if (lastPreviewUrl) URL.revokeObjectURL(lastPreviewUrl)
    onProgress?.(100)
    return URL.createObjectURL(new Blob(chunks as BlobPart[], { type: ctype }))
  } catch (err) {
    if (lastPreviewUrl) URL.revokeObjectURL(lastPreviewUrl)
    throw err
  }
}
