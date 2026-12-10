export function NavigationSkeleton({ pathname = '/' }: { pathname?: string }) {
  const isWorkspace = pathname.startsWith('/dashboard') || pathname.startsWith('/admin')

  if (isWorkspace) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Memuat halaman ruang kerja"
        className="min-h-dvh bg-cloud text-navy"
      >
        <div className="h-1 w-full overflow-hidden bg-civic/15">
          <div className="h-full w-1/3 animate-pulse rounded-r-full bg-civic motion-reduce:animate-none" />
        </div>

        {/* Skeleton bar atas mobile */}
        <div className="border-b border-line/80 bg-white/95 px-4 py-3 dark:bg-slate-900/95 lg:hidden">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 animate-pulse motion-reduce:animate-none">
            <div className="flex items-center gap-2.5">
              <div className="size-8 rounded-lg bg-line/80" />
              <div className="h-5 w-24 rounded-md bg-line/80" />
            </div>
            <div className="flex items-center gap-2">
              <div className="size-10 rounded-xl bg-line/80" />
              <div className="h-10 w-24 rounded-xl bg-line/80" />
            </div>
          </div>
        </div>

        <div className="mx-auto grid max-w-[1440px] lg:grid-cols-[276px_minmax(0,1fr)]">
          {/* Skeleton navigasi kiri desktop */}
          <aside className="hidden lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-line lg:bg-white lg:p-4 dark:lg:bg-slate-900">
            <div className="animate-pulse space-y-6 motion-reduce:animate-none">
              <div className="flex items-center justify-between border-b border-line/80 pb-4">
                <div className="space-y-2">
                  <div className="h-6 w-28 rounded-md bg-line/80" />
                  <div className="h-3 w-36 rounded bg-line/60" />
                </div>
                <div className="size-9 rounded-xl bg-line/70" />
              </div>
              <div className="space-y-2.5">
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <div key={idx} className="h-12 w-full rounded-2xl bg-cloud dark:bg-slate-800/80" />
                ))}
              </div>
            </div>
          </aside>

          {/* Skeleton konten utama */}
          <div className="min-w-0 px-4 pt-6 pb-24 sm:px-6 lg:px-10 lg:py-8">
            <div className="animate-pulse space-y-6 motion-reduce:animate-none">
              <div className="space-y-3 border-b border-line/80 pb-5">
                <div className="h-5 w-44 rounded-md bg-line/70" />
                <div className="h-8 w-72 max-w-full rounded-lg bg-line/90" />
                <div className="h-4 w-96 max-w-full rounded bg-line/60" />
              </div>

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
            </div>
          </div>
        </div>

        {/* Skeleton navigasi bawah mobile */}
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-3 py-2 dark:bg-slate-900/95 lg:hidden">
          <div className="mx-auto grid max-w-lg grid-cols-5 gap-2 animate-pulse motion-reduce:animate-none">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-12 rounded-2xl bg-cloud dark:bg-slate-800" />
            ))}
          </div>
        </div>
        <span className="sr-only">Memuat tampilan LOKARA...</span>
      </div>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat halaman LOKARA"
      className="min-h-dvh bg-cloud text-navy"
    >
      <div className="h-1 w-full overflow-hidden bg-civic/15">
        <div className="h-full w-1/3 animate-pulse rounded-r-full bg-civic motion-reduce:animate-none" />
      </div>

      <div className="mx-auto max-w-6xl px-6 py-6 animate-pulse motion-reduce:animate-none">
        <div className="flex items-center justify-between gap-4 border-b border-line/80 pb-5">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-line/80" />
            <div className="h-6 w-28 rounded-md bg-line/80" />
          </div>
          <div className="hidden gap-3 sm:flex">
            <div className="h-9 w-20 rounded-xl bg-line/70" />
            <div className="h-9 w-20 rounded-xl bg-line/70" />
            <div className="h-9 w-24 rounded-xl bg-line/80" />
          </div>
        </div>

        <div className="mt-10 space-y-6">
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
