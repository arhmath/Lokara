"""Domain constants matching PRD_Civic_Issue_Reporting_Monitoring_v2.md."""

ROLES = ("CITIZEN", "ADMIN")

PALU_REGIONS = (
    "Palu Timur",
    "Palu Barat",
    "Palu Selatan",
    "Palu Utara",
    "Mantikulore",
    "Tatanga",
    "Ulujadi",
    "Tawaeli",
)

# PRD Section 7 initial categories
INITIAL_CATEGORIES = (
    ("jalan-berlubang", "Jalan berlubang", "Lubang pada badan jalan yang mengganggu atau membahayakan pengguna.", True),
    ("retakan-jalan", "Retakan atau kerusakan permukaan jalan", "Permukaan jalan retak, mengelupas, atau bergelombang.", True),
    ("trotoar-rusak", "Trotoar atau jalur pedestrian rusak", "Kerusakan ubin, pembatas, atau permukaan jalur pejalan kaki.", True),
    ("lampu-jalan-mati", "Lampu penerangan jalan tidak berfungsi", "Lampu jalan padam, berkedip, atau tiang rusak.", False),
    ("drainase-tersumbat", "Drainase tersumbat atau rusak", "Saluran air tersumbat sampah, meluap, atau rusak.", False),
    ("rambu-rusak", "Rambu atau fasilitas lalu lintas rusak", "Rambu miring, pudar, roboh, atau marka tidak jelas.", False),
    ("penumpukan-sampah", "Penumpukan sampah di area publik", "Tumpukan sampah liar di ruang publik atau pinggir jalan.", False),
    ("fasilitas-umum-lainnya", "Kerusakan fasilitas umum lainnya", "Kerusakan fasilitas publik lain di luar kategori utama.", False),
)

REPORT_STATUSES = (
    "MENUNGGU_VERIFIKASI",
    "TERVERIFIKASI",
    "DALAM_KOORDINASI",
    "DALAM_PENANGANAN",
    "SELESAI",
    "DITOLAK",
    "DUPLIKAT",
)

ACTIVE_OR_VERIFIED_STATUSES = (
    "TERVERIFIKASI",
    "DALAM_KOORDINASI",
    "DALAM_PENANGANAN",
    "SELESAI",
)

PRIORITIES = ("LOW", "MEDIUM", "HIGH")

VISIBILITIES = ("PUBLIC", "GENERALIZED", "RESTRICTED")

IMAGE_TYPES = ("INITIAL", "PROGRESS", "COMPLETION")
MODERATION_STATUSES = ("PENDING", "APPROVED", "REJECTED")

ALLOWED_IMAGE_MIMES = frozenset({"image/jpeg", "image/png", "image/webp"})
