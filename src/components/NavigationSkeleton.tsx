import { Header } from './ui'

export function WorkspaceContentSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat konten halaman"
      className="animate-pulse space-y-6 motion-reduce:animate-none"
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 rounded-2xl border border-line bg-white p-5 shadow-soft dark:bg-slate-900"
          >
            <div className="h-3.5 w-24 rounded bg-line/70" />
            <div className="mt-4 h-7 w-16 rounded-md bg-line/90" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="h-72 rounded-2xl border border-line bg-white p-5 shadow-soft xl:col-span-7 dark:bg-slate-900">
          <div className="h-5 w-48 rounded bg-line/80" />
          <div className="mt-4 space-y-3">
            <div className="h-12 w-full rounded-xl bg-cloud dark:bg-slate-800/70" />
            <div className="h-12 w-full rounded-xl bg-cloud dark:bg-slate-800/70" />
            <div className="h-12 w-5/6 rounded-xl bg-cloud dark:bg-slate-800/70" />
          </div>
        </div>
        <div className="h-72 rounded-2xl border border-line bg-white p-5 shadow-soft xl:col-span-5 dark:bg-slate-900">
          <div className="h-5 w-40 rounded bg-line/80" />
          <div className="mt-4 h-44 w-full rounded-xl bg-cloud dark:bg-slate-800/70" />
        </div>
      </div>
      <span className="sr-only">Memuat konten halaman...</span>
    </div>
  )
}

export function NavigationSkeleton({ pathname = '/' }: { pathname?: string }) {
  const isAuth = pathname === '/login' || pathname === '/register' || pathname === '/forget'

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat halaman LOKARA"
      className="min-h-dvh bg-cloud text-navy"
    >
      {!isAuth && <Header />}

      <div className="mx-auto max-w-6xl px-6 py-8 animate-pulse motion-reduce:animate-none">
        <div className="space-y-6">
          <div className="h-10 w-80 max-w-full rounded-xl bg-line/80" />
          <div className="h-5 w-[32rem] max-w-full rounded-lg bg-line/60" />
          <div className="grid gap-6 pt-4 md:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="h-44 rounded-2xl border border-line bg-white p-5 shadow-soft dark:bg-slate-900">
                <div className="h-5 w-32 rounded bg-line/80" />
                <div className="mt-4 h-4 w-full rounded bg-line/60" />
                <div className="mt-2 h-4 w-4/5 rounded bg-line/60" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <span className="sr-only">Memuat tampilan LOKARA...</span>
    </div>
  )
}
