import { Suspense, lazy, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { motion } from 'motion/react'
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  FilePlus2,
  MapPin,
  RefreshCw,
} from 'lucide-react'
import { DashboardShell } from '../components/dashboard/DashboardShell'
import { Panel } from '../components/dashboard/Panel'
import { CategoryIsoArt, EmptyCityArt } from '../components/dashboard/CivicIllustrations'
import { CountUp } from '../components/fx'
import { AuthImg, StatusBadge, btnGhost, btnPrimary } from '../components/ui'
import { flow, statusHex, type Status } from '../data'
import { useAuth } from '../lib/auth'
import {
  fmt,
  fmtDateTime,
  markAllNotificationsRead,
  markNotificationRead,
  useNotificationsFeed,
  useReportsFeed,
} from '../lib/store'

const CivicBeacon3D = lazy(() =>
  import('../components/dashboard/CivicBeacon3D').then((m) => ({ default: m.CivicBeacon3D })),
)

const PROSES_LIST: Status[] = ['Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan']
type StatusBucket = 'ALL' | 'PENDING' | 'ACTIVE' | 'DONE'

export default function Dashboard() {
  const { user } = useAuth()
  const rootRef = useRef<HTMLDivElement>(null)
  const [bucket, setBucket] = useState<StatusBucket>('ALL')
  const [focusedReportId, setFocusedReportId] = useState<string | null>(null)
  const { reports: myReports, loading: myLoading, error: myError, reload: reloadMy } = useReportsFeed('my', Boolean(user))
  const { reports: publicReports, loading: pubLoading, error: pubError, reload: reloadPublic } = useReportsFeed('public', true)
  const { items: notifications, reload: reloadNotifs } = useNotificationsFeed(Boolean(user))

  useLayoutEffect(() => {
    if (!rootRef.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap.from('.dash-stagger', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })
    }, rootRef)
    return () => ctx.revert()
  }, [])

  const sim = !myLoading && myReports.length === 0
  const items = sim ? publicReports : myReports
  const uiState =
    items.length === 0 && (myError || pubError)
      ? 'error'
      : myLoading || (sim && pubLoading && items.length === 0)
        ? 'loading'
        : 'ready'

  const pendingCount = items.filter((r) => r.status === 'Menunggu Verifikasi').length
  const activeCount = items.filter((r) => PROSES_LIST.includes(r.status)).length
  const doneCount = items.filter((r) => r.status === 'Selesai').length
  const total = items.length
  const donePct = total ? Math.round((doneCount / total) * 100) : 0

  const filteredItems = useMemo(() => {
    if (bucket === 'PENDING') return items.filter((r) => r.status === 'Menunggu Verifikasi')
    if (bucket === 'ACTIVE') return items.filter((r) => PROSES_LIST.includes(r.status))
    if (bucket === 'DONE') return items.filter((r) => r.status === 'Selesai')
    return items
  }, [items, bucket])

  const featured =
    filteredItems.find((r) => r.id === focusedReportId) ?? filteredItems[0] ?? items[0] ?? null
  const beaconColor = featured ? statusHex[featured.status] : '#2563eb'
  const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id)

  const triggerReload = () => {
    void Promise.all([reloadMy(), reloadPublic(), reloadNotifs()])
  }

  return (
    <DashboardShell
      role="citizen"
      title={`Halo, ${user?.name?.split(' ')[0] || 'Warga'}`}
      subtitle="Pantau perkembangan laporanmu dengan ringkas dan laporkan kerusakan fasilitas di sekitarmu."
      headerActions={
        <>
          <Link to="/dashboard/map" className={`${btnGhost} !px-4 !py-2.5 text-sm`}>
            <MapPin className="size-4 text-civic" aria-hidden="true" />
            Peta Sekitar
          </Link>
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
            <Link to="/dashboard/reports/create" className={`${btnPrimary} !px-5 !py-2.5 text-sm`}>
              <FilePlus2 className="size-4" aria-hidden="true" />
              Buat Laporan
            </Link>
          </motion.div>
        </>
      }
    >
      <div ref={rootRef} className="space-y-8">
        {sim && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/90 px-5 py-3.5 text-xs font-semibold text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200"
          >
            <p>
              Kamu belum memiliki laporan pribadi ({myReports.length}). Kartu di bawah menampilkan{' '}
              <strong className="font-extrabold">{publicReports.length} laporan publik Kota Palu</strong>.
            </p>
            <Link
              to="/dashboard/reports/create"
              className="inline-flex min-h-11 items-center font-bold text-civic underline underline-offset-4 sm:min-h-0"
            >
              Kirim laporan pertama
            </Link>
          </motion.div>
        )}

        {/* Bagian 1: Sorotan Ringkas & Maket Kota Isometrik 3D */}
        <section
          aria-label="Ringkasan status dan maket kota isometrik 3D"
          className="dash-stagger grid items-stretch gap-6 rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex min-w-0 flex-col justify-between gap-6 lg:col-span-6">
            <div className="space-y-3">
              <span className="inline-flex items-center rounded-lg bg-haze px-3 py-1 text-xs font-bold text-civic dark:bg-blue-950/70 dark:text-blue-200">
                {sim ? 'Pratinjau Simulasi Kota Palu' : 'Ringkasan Laporanmu'}
              </span>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
                {doneCount} dari {total} laporan telah selesai ditindaklanjuti.
              </h2>
              <p className="max-w-lg text-sm leading-relaxed text-muted">
                Geser maket kota isometrik di samping atau klik pin fasilitas untuk meninjau titik laporan, lalu saring daftar pantauan melalui kartu status di bawah.
              </p>
            </div>

            {featured && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-cloud/65 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-800/60">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-civic tabular-nums">{featured.code}</span>
                    <StatusBadge status={featured.status} />
                    <span className="text-muted">{featured.area}</span>
                  </div>
                  <p className="mt-1 truncate font-display text-sm font-bold text-navy">{featured.title}</p>
                </div>
                <Link
                  to={`/dashboard/reports/${featured.id}`}
                  className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3.5 py-1.5 text-xs font-bold text-civic transition-colors hover:border-civic hover:bg-civic hover:text-white sm:min-h-9 dark:border-slate-700 dark:bg-slate-900"
                >
                  Rincian
                </Link>
              </div>
            )}

            {/* Bilah Progres Keseluruhan */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-navy">
                <span>Tingkat Penyelesaian</span>
                <span className="tabular-nums text-civic">{donePct}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-cloud dark:bg-slate-800">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${donePct}%` }}
                  transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full bg-progress"
                />
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <Suspense
              fallback={
                <div role="status" aria-label="Memuat maket kota isometrik 3D" className="flex h-72 flex-col justify-between rounded-2xl border border-line bg-haze/70 p-5 sm:h-80 lg:h-full lg:min-h-[300px] dark:bg-slate-800/70">
                  <div className="h-4 w-44 animate-pulse rounded-full bg-white/70 dark:bg-slate-700" />
                  <div className="mx-auto h-36 w-52 animate-pulse rounded-2xl bg-white/60 dark:bg-slate-700" />
                  <div className="flex gap-2">
                    <div className="h-8 w-20 animate-pulse rounded-xl bg-white/70 dark:bg-slate-700" />
                    <div className="h-8 w-20 animate-pulse rounded-xl bg-white/70 dark:bg-slate-700" />
                  </div>
                </div>
              }
            >
              <CivicBeacon3D
                mode="citizen"
                accentColor={beaconColor}
                reports={filteredItems.length > 0 ? filteredItems : items}
                selectedReportId={featured?.id ?? null}
                onSelectReport={(r) => setFocusedReportId(r.id)}
                caption={featured ? `Maket Kota & Teluk Palu · ${featured.code}` : 'Maket Isometrik Kota & Teluk Palu'}
                className="h-72 w-full sm:h-80 lg:h-full lg:min-h-[300px]"
              />
            </Suspense>
          </div>
        </section>

        {/* Bagian 2: Empat Kartu Filter Status yang Lapang & Jelas */}
        <section aria-label="Filter ringkas status laporan" className="dash-stagger grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {[
            {
              key: 'ALL' as const,
              label: 'Semua Laporan',
              val: total,
              hint: 'Total tercatat',
              icon: null,
              activeCls: 'border-civic bg-haze/75 dark:bg-blue-950/50',
              numCls: 'text-navy',
            },
            {
              key: 'PENDING' as const,
              label: 'Menunggu',
              val: pendingCount,
              hint: 'Perlu verifikasi',
              icon: Clock,
              activeCls: 'border-amber-500 bg-amber-50 dark:bg-amber-950/45',
              numCls: 'text-amber-900 dark:text-amber-200',
            },
            {
              key: 'ACTIVE' as const,
              label: 'Diproses',
              val: activeCount,
              hint: 'Koordinasi & lapangan',
              icon: RefreshCw,
              activeCls: 'border-sky-500 bg-sky-50 dark:bg-sky-950/45',
              numCls: 'text-sky-900 dark:text-sky-200',
            },
            {
              key: 'DONE' as const,
              label: 'Selesai',
              val: doneCount,
              hint: 'Bukti terverifikasi',
              icon: CheckCircle2,
              activeCls: 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/45',
              numCls: 'text-progress-deep',
            },
          ].map((cardItem) => {
            const Icon = cardItem.icon
            const isActive = bucket === cardItem.key
            return (
              <motion.button
                key={cardItem.key}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setBucket(cardItem.key)}
                aria-pressed={isActive}
                className={`rounded-2xl border border-b-2 p-5 text-left transition-all ${
                  isActive
                    ? `${cardItem.activeCls} shadow-lift`
                    : 'border-line border-b-slate-300/90 bg-white shadow-soft hover:border-civic/45 hover:shadow-lift dark:border-slate-800 dark:border-b-slate-950 dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-muted">
                  <span>{cardItem.label}</span>
                  {Icon && <Icon className="size-4" aria-hidden="true" />}
                </div>
                {uiState === 'loading' ? (
                  <span className="mt-2 block h-9 w-16 animate-pulse rounded-xl bg-line dark:bg-slate-800" />
                ) : (
                  <CountUp
                    to={cardItem.val}
                    className={`mt-2 block font-display text-3xl font-extrabold tabular-nums sm:text-4xl ${cardItem.numCls}`}
                  />
                )}
                <span className="mt-1 block text-xs text-muted">{cardItem.hint}</span>
              </motion.button>
            )
          })}
        </section>

        {/* Bagian 3: Daftar Pelacakan Lapang + Kotak Masuk Notifikasi */}
        <div className="dash-stagger grid gap-6 xl:grid-cols-12">
          <Panel
            title="Pantauan Laporan Aktif"
            subtitle="Klik judul laporan untuk melihat rincian foto dan riwayat langkah"
            accentTop="civic"
            className="min-w-0 xl:col-span-7"
            aside={
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={triggerReload}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1 text-xs font-bold text-navy hover:border-civic hover:text-civic sm:min-h-9 dark:bg-slate-800"
                >
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  Segarkan
                </button>
                <Link to="/dashboard/reports" className="inline-flex min-h-11 items-center text-xs font-bold text-civic hover:underline sm:min-h-9">
                  Lihat semua
                </Link>
              </div>
            }
          >
            {uiState === 'loading' ? (
              <div role="status" className="space-y-3 py-2">
                <p className="text-xs font-semibold text-muted">Memuat pembaruan laporan...</p>
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-24 animate-pulse rounded-2xl bg-cloud dark:bg-slate-800" />
                ))}
              </div>
            ) : uiState === 'error' ? (
              <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
                <p className="flex items-center gap-2 font-bold">
                  <AlertCircle className="size-4" aria-hidden="true" />
                  Gagal memuat daftar laporan
                </p>
                <button type="button" onClick={triggerReload} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-red-800 px-3.5 py-2 text-xs font-bold text-white sm:min-h-9">
                  Muat Ulang
                </button>
              </div>
            ) : (
              <div className="min-h-[220px]">
                {filteredItems.length > 0 ? (
                  <ul className="space-y-4">
                    {filteredItems.slice(0, 4).map((r, idx) => {
                      const stepIdx = flow.findIndex((f) => f.name === r.status)
                      return (
                        <motion.li
                          key={r.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.03, duration: 0.22 }}
                          whileHover={{ y: -2 }}
                          className="rounded-2xl border border-line bg-cloud/35 p-4 transition-colors hover:border-civic/45 hover:bg-white dark:bg-slate-800/45 dark:hover:bg-slate-800"
                        >
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                            {r.photo ? (
                              <AuthImg
                                src={r.photo}
                                alt={`Foto ${r.title}`}
                                width={96}
                                height={72}
                                loading="lazy"
                                className="h-[72px] w-24 shrink-0 rounded-xl border border-line object-cover"
                              />
                            ) : (
                              <div className="grid h-[72px] w-24 shrink-0 place-items-center rounded-xl border border-line bg-white dark:bg-slate-900">
                                <CategoryIsoArt categoryName={r.category} className="h-14 w-20" />
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-extrabold text-civic tabular-nums">{r.code}</span>
                                <StatusBadge status={r.status} />
                              </div>
                              <Link
                                to={`/dashboard/reports/${r.id}`}
                                className="mt-1.5 block truncate font-display text-base font-bold text-navy hover:text-civic"
                              >
                                {r.title}
                              </Link>
                              <p className="mt-0.5 text-xs text-muted">
                                {r.area} · {fmt(r.createdAt)}
                              </p>

                              {stepIdx >= 0 && (
                                <div className="mt-3 flex items-center gap-1.5" aria-label={`Tahap ${stepIdx + 1} dari ${flow.length}`}>
                                  {flow.map((step, sIdx) => (
                                    <span
                                      key={step.name}
                                      title={step.name}
                                      className={`h-1.5 flex-1 rounded-full ${
                                        sIdx <= stepIdx
                                          ? stepIdx === flow.length - 1
                                            ? 'bg-progress'
                                            : 'bg-civic'
                                          : 'bg-line'
                                      }`}
                                    />
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </motion.li>
                      )
                    })}
                  </ul>
                ) : (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-6 text-center">
                    <EmptyCityArt />
                    <p className="mt-3 font-display text-base font-bold text-navy">
                      Belum ada laporan pada status ini
                    </p>
                    <button
                      type="button"
                      onClick={() => setBucket('ALL')}
                      className={`${btnGhost} mt-4 !px-4 !py-2 text-xs`}
                    >
                      Tampilkan Semua Laporan
                    </button>
                  </motion.div>
                )}
              </div>
            )}
          </Panel>

          <Panel
            title="Pembaruan Terbaru"
            subtitle="Catatan status dari admin"
            accentTop="amber"
            className="min-w-0 xl:col-span-5"
            aside={
              unreadIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead()}
                  className="inline-flex min-h-11 items-center text-xs font-bold text-civic hover:underline sm:min-h-9"
                >
                  Tandai dibaca ({unreadIds.length})
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
                  <Bell className="size-3.5" aria-hidden="true" />
                  Terkini
                </span>
              )
            }
          >
            {notifications.length > 0 ? (
              <ul className="divide-y divide-line">
                {notifications.slice(0, 4).map((notif) => (
                  <li key={notif.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-1.5 size-2.5 shrink-0 rounded-full ${!notif.read ? 'bg-coral' : 'bg-line'}`}
                        aria-label={!notif.read ? 'Belum dibaca' : undefined}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-extrabold text-civic tabular-nums">{notif.title}</span>
                          <span className="text-muted tabular-nums">{fmtDateTime(notif.at)}</span>
                        </div>
                        <Link
                          to={notif.reportId ? `/dashboard/reports/${notif.reportId}` : '/dashboard/notifications'}
                          onClick={() => void markNotificationRead(notif.id)}
                          className="mt-1 block truncate font-display text-sm font-bold text-navy hover:text-civic"
                        >
                          {notif.message}
                        </Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-8 text-center text-sm text-muted">Belum ada pembaruan status.</p>
            )}
          </Panel>
        </div>
      </div>
    </DashboardShell>
  )
}
