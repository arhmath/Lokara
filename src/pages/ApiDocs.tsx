import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ExternalLink, KeyRound, Loader2, Play, Search } from 'lucide-react'
import { Page, btnGhost, btnPrimary, card, inputCls } from '../components/ui'
import { getToken } from '../lib/api'

type ParamSpec = {
  name: string
  in: 'query' | 'path'
  required?: boolean
  description?: string
  schema?: { type?: string; default?: unknown; enum?: string[]; $ref?: string }
}

type OpSpec = {
  tags?: string[]
  summary?: string
  security?: unknown[]
  parameters?: ParamSpec[]
  requestBody?: {
    required?: boolean
    content?: Record<string, { schema?: { properties?: Record<string, Record<string, unknown>>; required?: string[] } }>
  }
  responses?: Record<string, { description?: string }>
}

type OpenAPISpec = {
  openapi: string
  info: { title: string; version: string; description?: string }
  tags?: { name: string; description?: string }[]
  components?: { schemas?: Record<string, { enum?: string[] }> }
  paths: Record<string, Record<string, OpSpec>>
}

type EndpointEntry = {
  id: string
  method: string
  path: string
  tag: string
  op: OpSpec
}

const METHOD_STYLE: Record<string, string> = {
  GET: 'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-800',
  POST: 'bg-emerald-100 text-emerald-950 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800',
  PATCH: 'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800',
  DELETE: 'bg-red-100 text-red-900 border-red-300 dark:bg-red-950/70 dark:text-red-200 dark:border-red-800',
}

function buildSampleBody(op: OpSpec, spec: OpenAPISpec): string {
  const schema = op.requestBody?.content?.['application/json']?.schema
  if (!schema?.properties) return ''
  const sample: Record<string, unknown> = {}
  for (const [key, prop] of Object.entries(schema.properties)) {
    if (prop.example !== undefined) sample[key] = prop.example
    else if (prop.default !== undefined) sample[key] = prop.default
    else if (Array.isArray(prop.enum)) sample[key] = prop.enum[0]
    else if (typeof prop.$ref === 'string') {
      const refName = prop.$ref.split('/').pop() ?? ''
      const refEnum = spec.components?.schemas?.[refName]?.enum
      sample[key] = refEnum?.[0] ?? ''
    } else if (prop.type === 'boolean') sample[key] = true
    else if (prop.type === 'integer' || prop.type === 'number') sample[key] = 0
    else sample[key] = ''
  }
  return JSON.stringify(sample, null, 2)
}

function EndpointCard({ entry, spec, token }: { entry: EndpointEntry; spec: OpenAPISpec; token: string }) {
  const [open, setOpen] = useState(false)
  const [params, setParams] = useState<Record<string, string>>({})
  const [body, setBody] = useState(() => buildSampleBody(entry.op, spec))
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<{ status: number; text: string } | null>(null)

  const needsAuth = Boolean(entry.op.security?.length)

  const execute = async () => {
    let url = entry.path
    const qs = new URLSearchParams()
    for (const p of entry.op.parameters ?? []) {
      const val = params[p.name] ?? ''
      if (p.in === 'path') {
        url = url.replace(`{${p.name}}`, encodeURIComponent(val || 'demo'))
      } else if (val.trim() !== '') {
        qs.set(p.name, val.trim())
      }
    }
    const queryStr = qs.toString()
    if (queryStr) url += `?${queryStr}`

    const headers: Record<string, string> = {}
    if (token.trim()) headers.Authorization = `Bearer ${token.trim()}`
    if (entry.op.requestBody && body.trim()) headers['Content-Type'] = 'application/json'

    setRunning(true)
    try {
      const res = await fetch(url, {
        method: entry.method,
        headers,
        body: entry.method !== 'GET' && entry.method !== 'DELETE' && body.trim() ? body : undefined,
      })
      const ctype = res.headers.get('content-type') ?? ''
      if (ctype.startsWith('image/')) {
        setResult({ status: res.status, text: `[Binary ${ctype}, ${res.headers.get('content-length') ?? '?'} bytes]` })
      } else {
        const raw = await res.text()
        try {
          setResult({ status: res.status, text: JSON.stringify(JSON.parse(raw), null, 2) })
        } catch {
          setResult({ status: res.status, text: raw })
        }
      }
    } catch (e) {
      setResult({ status: 0, text: e instanceof Error ? e.message : 'Network error' })
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft dark:bg-slate-900">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-cloud/60 dark:hover:bg-slate-800/60"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <span className={`w-16 rounded-lg border px-2 py-1 text-center font-mono text-xs font-extrabold ${METHOD_STYLE[entry.method] ?? 'bg-cloud text-navy'}`}>
            {entry.method}
          </span>
          <code className="break-all font-mono text-sm font-bold text-navy">{entry.path}</code>
          <span className="text-xs text-muted">{entry.op.summary}</span>
        </div>
        <div className="flex items-center gap-2">
          {needsAuth && (
            <span className="inline-flex items-center gap-1 rounded-full bg-haze px-2 py-0.5 text-[11px] font-bold text-civic dark:bg-blue-950/60 dark:text-blue-200">
              <KeyRound className="size-3" aria-hidden="true" />
              JWT
            </span>
          )}
          <ChevronDown className={`size-4 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </div>
      </button>

      {open && (
        <div className="space-y-4 border-t border-line bg-cloud/35 p-4 text-xs dark:bg-slate-950/40">
          {(entry.op.parameters ?? []).length > 0 && (
            <div className="space-y-2">
              <p className="font-bold text-navy">Parameters</p>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {entry.op.parameters!.map((p) => {
                  const pid = `${entry.id}-${p.in}-${p.name}`.replace(/[^a-zA-Z0-9_-]/g, '-')
                  return (
                    <div key={`${p.in}-${p.name}`}>
                      <label htmlFor={pid} className="mb-1 block font-mono text-[11px] font-bold text-navy">
                        {p.name} <span className="text-muted">({p.in}{p.required ? ', required' : ''})</span>
                      </label>
                      <input
                        id={pid}
                        value={params[p.name] ?? ''}
                        onChange={(e) => setParams((prev) => ({ ...prev, [p.name]: e.target.value }))}
                        placeholder={p.description ?? (p.schema?.default !== undefined ? String(p.schema.default) : p.name)}
                        className={`${inputCls} !min-h-11 !py-1.5 font-mono text-xs sm:!min-h-9`}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {entry.op.requestBody && (
            <div>
              <p className="mb-1 font-bold text-navy">Request Body (application/json)</p>
              <textarea
                rows={6}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className={`${inputCls} font-mono text-xs`}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {Object.entries(entry.op.responses ?? {}).map(([code, r]) => (
                <span key={code} className="rounded-lg border border-line bg-white px-2.5 py-1 font-mono text-[11px] dark:bg-slate-900">
                  <strong>{code}</strong>: {r.description}
                </span>
              ))}
            </div>
            <button
              type="button"
              disabled={running}
              onClick={() => void execute()}
              className={`${btnPrimary} !min-h-11 !px-4 !py-1.5 text-xs sm:!min-h-9`}
            >
              {running ? (
                <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <Play className="size-3.5" aria-hidden="true" />
              )}
              {running ? 'Mengirim...' : 'Try it out'}
            </button>
          </div>

          {result && (
            <div className="overflow-hidden rounded-xl border border-line bg-slate-950 text-slate-100">
              <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5 font-mono text-[11px]">
                <span>Response Status: {result.status || 'ERR'}</span>
              </div>
              <pre className="max-h-72 overflow-auto p-3 font-mono text-[11px] leading-relaxed">{result.text}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function ApiDocsPage() {
  const [spec, setSpec] = useState<OpenAPISpec | null>(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('ALL')
  const [token, setToken] = useState(() => getToken() ?? '')

  useEffect(() => {
    fetch('/openapi.json')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json() as Promise<OpenAPISpec>
      })
      .then(setSpec)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Gagal memuat openapi.json'))
  }, [])

  const endpoints = useMemo<EndpointEntry[]>(() => {
    if (!spec) return []
    const needle = q.trim().toLowerCase()
    const list: EndpointEntry[] = []
    for (const [path, methods] of Object.entries(spec.paths)) {
      for (const [method, op] of Object.entries(methods)) {
        const opTag = op.tags?.[0] ?? 'Other'
        if (tag !== 'ALL' && opTag !== tag) continue
        if (needle && !`${method} ${path} ${op.summary ?? ''}`.toLowerCase().includes(needle)) continue
        list.push({ id: `${method}:${path}`, method: method.toUpperCase(), path, tag: opTag, op })
      }
    }
    return list
  }, [spec, q, tag])

  const tags = spec?.tags?.map((t) => t.name) ?? []

  return (
    <Page
      wide
      title={spec?.info.title ?? 'Dokumentasi API LOKARA'}
      intro={spec?.info.description ?? 'Spesifikasi OpenAPI 3.0.3 interaktif dari /openapi.json.'}
    >
      {err ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm font-bold text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
          Gagal memuat `/openapi.json`: {err}
        </div>
      ) : !spec ? (
        <div role="status" className="space-y-3">
          {[1, 2, 3].map((n) => <div key={n} className="h-14 animate-pulse rounded-2xl bg-white dark:bg-slate-900" />)}
        </div>
      ) : (
        <div className="space-y-6">
          <div className={`${card} grid gap-4 p-4 lg:grid-cols-12`}>
            <div className="lg:col-span-4">
              <label htmlFor="api-q" className="mb-1 block text-xs font-bold text-muted">
                Cari endpoint
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  id="api-q"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Mis. /api/reports atau login"
                  className={`${inputCls} !min-h-11 pl-10 text-xs sm:!min-h-10`}
                />
              </div>
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="api-tag" className="mb-1 block text-xs font-bold text-muted">
                Kelompok Tag
              </label>
              <select
                id="api-tag"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                className={`${inputCls} !min-h-11 text-xs sm:!min-h-10`}
              >
                <option value="ALL">Semua Tag ({endpoints.length})</option>
                {tags.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-5">
              <label htmlFor="api-jwt" className="mb-1 block text-xs font-bold text-muted">
                Bearer JWT Token (otomatis terisi jika sudah login)
              </label>
              <div className="flex gap-2">
                <input
                  id="api-jwt"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Tempel token JWT atau login lewat /login"
                  className={`${inputCls} !min-h-11 font-mono text-xs sm:!min-h-10`}
                />
                <a
                  href="/openapi.json"
                  target="_blank"
                  rel="noreferrer"
                  className={`${btnGhost} !min-h-11 shrink-0 !px-3 !py-1.5 text-xs sm:!min-h-10`}
                >
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                  openapi.json
                </a>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {endpoints.map((entry) => (
              <EndpointCard key={entry.id} entry={entry} spec={spec} token={token} />
            ))}
          </div>
        </div>
      )}
    </Page>
  )
}
