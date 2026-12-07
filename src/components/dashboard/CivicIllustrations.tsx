import { categories } from '../../data'

/** Ilustrasi SVG yang jelas dan langsung dikenali untuk 8 kategori fasilitas publik (ukuran eksplisit mencegah CLS, R-40). */
export function CategoryIsoArt({
  categoryName,
  className = 'h-16 w-20',
}: {
  categoryName: string
  className?: string
}) {
  const cat = categories.find((c) => c.name === categoryName) ?? categories[0]
  const id = cat.id

  return (
    <svg
      viewBox="0 0 120 96"
      width="120"
      height="96"
      aria-hidden="true"
      className={className}
    >
      {/* Latar ubin bulat lembut */}
      <rect x="8" y="8" width="104" height="80" rx="16" fill="#eff6ff" />

      {id === 'cat-pothole' && (
        <>
          {/* Jalan aspal perspektif + marka putih */}
          <polygon points="26,82 44,20 76,20 94,82" fill="#334155" />
          <line x1="60" y1="24" x2="60" y2="36" stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" />
          <line x1="60" y1="68" x2="60" y2="78" stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" />
          {/* Lubang aspal bergerigi */}
          <polygon points="45,52 54,44 68,46 74,55 64,62 49,60" fill="#0f172a" stroke="#ea580c" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Kerucut lalu lintas oranye-putih */}
          <polygon points="84,66 90,42 96,66" fill="#ea580c" />
          <polygon points="86,58 94,58 95,62 85,62" fill="#ffffff" />
          <rect x="81" y="65" width="18" height="4" rx="1.5" fill="#c2410c" />
        </>
      )}

      {id === 'cat-crack' && (
        <>
          {/* Permukaan jalan aspal */}
          <polygon points="22,82 40,20 80,20 98,82" fill="#475569" />
          <line x1="31" y1="78" x2="45" y2="24" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="89" y1="78" x2="75" y2="24" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" />
          {/* Retakan aspal bercabang */}
          <path
            d="M58 26 L52 40 L63 49 L54 62 L62 76 M52 40 L42 46 M63 49 L74 54"
            fill="none"
            stroke="#0f172a"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M58 26 L52 40 L63 49 L54 62 L62 76"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {id === 'cat-sidewalk' && (
        <>
          {/* Trotoar berubin & jalur pemandu kuning */}
          <polygon points="18,68 38,32 102,32 86,68" fill="#cbd5e1" />
          <polygon points="18,68 86,68 86,76 18,76" fill="#94a3b8" />
          <polygon points="86,68 102,32 102,40 86,76" fill="#64748b" />
          {/* Jalur pemandu kuning */}
          <polygon points="30,58 42,38 56,38 44,58" fill="#f59e0b" />
          {/* Ubin trotoar pecah / terangkat */}
          <polygon points="56,56 64,42 84,44 74,60" fill="#2563eb" stroke="#1e293b" strokeWidth="1.5" />
          <path d="M62 46 L72 55" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        </>
      )}

      {id === 'cat-lamp' && (
        <>
          {/* Tanah & trotoar */}
          <rect x="20" y="74" width="80" height="6" rx="3" fill="#cbd5e1" />
          {/* Tiang lampu jalan melengkung */}
          <path
            d="M44 74 L44 28 Q44 20 54 20 L74 20"
            fill="none"
            stroke="#172b4d"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Kepala lampu mati */}
          <rect x="68" y="20" width="16" height="7" rx="3.5" fill="#475569" />
          <path d="M72 27 L80 27 L78 31 L74 31 Z" fill="#94a3b8" />
          {/* Tanda silang lampu tidak menyala */}
          <circle cx="76" cy="42" r="9" fill="#fef3c7" stroke="#d97706" strokeWidth="1.8" />
          <path d="M72.5 38.5 L79.5 45.5 M79.5 38.5 L72.5 45.5" stroke="#c2410c" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}

      {id === 'cat-drain' && (
        <>
          {/* Tepi jalan & saluran drainase */}
          <rect x="20" y="34" width="80" height="40" rx="8" fill="#64748b" />
          <rect x="28" y="42" width="64" height="24" rx="4" fill="#1e293b" />
          {/* Kisi-kisi besi selokan */}
          {[36, 46, 56, 66, 76, 84].map((x) => (
            <line key={x} x1={x} y1="44" x2={x} y2="64" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
          ))}
          {/* Genangan air biru meluap */}
          <path
            d="M24 68 Q36 62 48 68 T72 68 T96 68 L96 76 L24 76 Z"
            fill="#2563eb"
            opacity="0.88"
          />
          <path d="M32 71 Q40 68 48 71 M66 71 Q74 68 82 71" fill="none" stroke="#dbeafe" strokeWidth="2" strokeLinecap="round" />
        </>
      )}

      {id === 'cat-sign' && (
        <>
          {/* Alas trotoar */}
          <rect x="24" y="74" width="72" height="6" rx="3" fill="#cbd5e1" />
          {/* Tiang rambu miring */}
          <g transform="rotate(-12 60 72)">
            <rect x="57.5" y="38" width="5" height="36" rx="2" fill="#334155" />
            {/* Papan rambu belah ketupat */}
            <polygon points="60,14 80,34 60,54 40,34" fill="#f59e0b" stroke="#172b4d" strokeWidth="2.5" strokeLinejoin="round" />
            <rect x="58" y="24" width="4" height="12" rx="2" fill="#172b4d" />
            <circle cx="60" cy="41" r="2.3" fill="#172b4d" />
          </g>
        </>
      )}

      {id === 'cat-trash' && (
        <>
          {/* Alas */}
          <rect x="20" y="74" width="80" height="6" rx="3" fill="#cbd5e1" />
          {/* Tong sampah hijau */}
          <rect x="30" y="34" width="28" height="40" rx="4" fill="#10b981" />
          <rect x="27" y="29" width="34" height="6" rx="2.5" fill="#047857" />
          <line x1="38" y1="42" x2="38" y2="66" stroke="#a7f3d0" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="50" y1="42" x2="50" y2="66" stroke="#a7f3d0" strokeWidth="2.5" strokeLinecap="round" />
          {/* Kantong sampah menumpuk di samping */}
          <ellipse cx="73" cy="64" rx="14" ry="11" fill="#334155" />
          <polygon points="69,54 73,48 77,54" fill="#334155" />
          <ellipse cx="83" cy="68" rx="11" ry="8" fill="#ea580c" />
        </>
      )}

      {id === 'cat-other' && (
        <>
          {/* Alas taman */}
          <rect x="20" y="74" width="80" height="6" rx="3" fill="#cbd5e1" />
          {/* Bangku taman publik */}
          <rect x="30" y="54" width="6" height="20" rx="2" fill="#172b4d" />
          <rect x="84" y="54" width="6" height="20" rx="2" fill="#172b4d" />
          <rect x="26" y="48" width="68" height="8" rx="2.5" fill="#2563eb" />
          {/* Sandaran bangku miring / rusak */}
          <rect x="28" y="32" width="64" height="8" rx="2.5" fill="#ea580c" transform="rotate(-6 60 36)" />
        </>
      )}
    </svg>
  )
}

export function EmptyCityArt({ className = 'mx-auto h-28 w-40' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 140"
      width="200"
      height="140"
      aria-hidden="true"
      className={className}
    >
      <rect x="20" y="24" width="160" height="96" rx="20" fill="#eaf1ff" />
      <path d="M36 96 L84 52 L116 80 L164 46" fill="none" stroke="#93c5fd" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M100 30 C84 30 72 42 72 58 C72 78 100 104 100 104 C100 104 128 78 128 58 C128 42 116 30 100 30 Z" fill="#2563eb" />
      <circle cx="100" cy="57" r="10" fill="#ffffff" />
      <circle cx="146" cy="86" r="12" fill="#10b981" />
      <path d="M141 86 L144.5 89.5 L151.5 82.5" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Membuat gambar kanvas berlabel [SIMULASI] secara jujur agar pengguna demo bisa menguji unggah foto (R-23, R-38). */
export function makeSimulatedPhotoDataUrl(preset: 'pothole' | 'crack' | 'sidewalk' | 'after'): string {
  const c = document.createElement('canvas')
  c.width = 640
  c.height = 400
  const ctx = c.getContext('2d')!

  ctx.fillStyle = preset === 'after' ? '#dcfce7' : '#dbeafe'
  ctx.fillRect(0, 0, 640, 180)
  ctx.fillStyle = '#475569'
  ctx.fillRect(0, 180, 640, 220)

  ctx.fillStyle = preset === 'sidewalk' ? '#94a3b8' : '#334155'
  ctx.beginPath()
  ctx.moveTo(110, 180)
  ctx.lineTo(530, 180)
  ctx.lineTo(640, 400)
  ctx.lineTo(0, 400)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = '#f8fafc'
  ctx.lineWidth = 6
  ctx.setLineDash([22, 16])
  ctx.beginPath()
  ctx.moveTo(320, 190)
  ctx.lineTo(320, 390)
  ctx.stroke()
  ctx.setLineDash([])

  if (preset === 'pothole') {
    ctx.fillStyle = '#0f172a'
    ctx.beginPath()
    ctx.ellipse(320, 295, 92, 42, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#ea580c'
    ctx.lineWidth = 5
    ctx.stroke()
  } else if (preset === 'crack') {
    ctx.strokeStyle = '#0f172a'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.moveTo(200, 235)
    ctx.lineTo(285, 275)
    ctx.lineTo(255, 315)
    ctx.lineTo(395, 350)
    ctx.stroke()
  } else if (preset === 'sidewalk') {
    ctx.fillStyle = '#fbbf24'
    ctx.fillRect(250, 220, 140, 130)
    ctx.fillStyle = '#1e293b'
    ctx.beginPath()
    ctx.moveTo(260, 265)
    ctx.lineTo(380, 310)
    ctx.lineTo(330, 340)
    ctx.closePath()
    ctx.fill()
  } else {
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(225, 255, 190, 84)
    ctx.strokeStyle = '#10b981'
    ctx.lineWidth = 5
    ctx.strokeRect(225, 255, 190, 84)
  }

  ctx.fillStyle = 'rgba(23, 43, 77, 0.88)'
  ctx.fillRect(18, 18, 340, 40)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 16px sans-serif'
  const label =
    preset === 'after'
      ? 'FOTO SIMULASI: BUKTI TINDAK LANJUT'
      : `FOTO SIMULASI: ${preset.toUpperCase()}`
  ctx.fillText(label, 32, 43)

  return c.toDataURL('image/jpeg', 0.84)
}
