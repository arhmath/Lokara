import json, time, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image, ImageOps
from lokara.storage import compute_dhash, hamming_distance_hex

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; LokaraGoldenTest/1.0)"}
QUERIES = {
    "golden_test/jalan-rusak": [
        "pothole road asphalt",
        "cracked asphalt road",
        "damaged road pothole",
    ],
    "golden_test/trotoar-rusak": [
        "broken sidewalk",
        "cracked sidewalk",
        "damaged sidewalk",
        "uneven sidewalk",
        "tree root sidewalk",
        "cracked concrete sidewalk",
        "broken pavement",
        "sidewalk repair",
        "broken walkway",
        "damaged footpath",
    ],
    "golden_test/penumpukan-sampah": [
        "garbage pile street",
        "illegal dumping trash",
        "roadside trash pile",
    ],
    "golden_ood": [
        "street lamp pole",
        "storm drain gutter",
        "road traffic sign",
    ],
}
TARGETS = {
    "golden_test/jalan-rusak": 25,
    "golden_test/trotoar-rusak": 25,
    "golden_test/penumpukan-sampah": 25,
    "golden_ood": 12,
}

# 1. Kumpulkan dHash dataset lama agar tidak ada foto bocor
seen_hashes = []
for sp in ("train", "test"):
    root = Path("datasets") / sp
    if not root.is_dir():
        continue
    for p in root.rglob("*"):
        if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
            try:
                with Image.open(p) as im:
                    im.draft("RGB", (128, 128))
                    seen_hashes.append(compute_dhash(im.convert("RGB")))
            except Exception:
                pass
print(f"Indexed {len(seen_hashes)} existing dataset hashes.")

def search_openverse(query: str, page_size: int = 20, page: int = 1) -> list[str]:
    params = urllib.parse.urlencode({
        "q": query,
        "page_size": page_size,
        "page": page,
        "category": "photograph",
        "mature": "false",
    })
    req = urllib.request.Request(f"https://api.openverse.org/v1/images/?{params}", headers=HEADERS)
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    urls = []
    for item in data.get("results") or []:
        u = item.get("thumbnail") or item.get("url")
        if u and "wikimedia.org" not in u:
            urls.append(u)
    return urls

# 2. Unduh, verifikasi, & deduplikasi dHash <= 8 (lanjutkan folder yang belum penuh)
for rel_dir, target in TARGETS.items():
    out = Path("datasets") / rel_dir
    out.mkdir(parents=True, exist_ok=True)
    existing = sorted(out.glob("*.jpg"))
    for p in existing:
        try:
            with Image.open(p) as im:
                seen_hashes.append(compute_dhash(im.convert("RGB")))
        except Exception:
            pass
    saved = len(existing)
    if saved >= target:
        print(f"{out}: already {saved}/{target}, skipped")
        continue
    tried = set()
    errs = 0
    for q in QUERIES[rel_dir]:
        for page in (1, 2):
            if saved >= target:
                break
            try:
                urls = search_openverse(q, page=page)
            except Exception as e:
                print(f"Query failed ({q} p{page}): {e}")
                time.sleep(1.5)
                break
            if not urls:
                break
            for u in urls:
                if saved >= target or u in tried:
                    continue
                tried.add(u)
                dst = out / f"new_{saved:03d}.jpg"
                try:
                    req = urllib.request.Request(u, headers=HEADERS)
                    with urllib.request.urlopen(req, timeout=15) as resp:
                        raw = resp.read()
                    dst.write_bytes(raw)
                    with Image.open(dst) as im:
                        im = ImageOps.exif_transpose(im).convert("RGB")
                        if min(im.size) < 200:
                            dst.unlink(missing_ok=True)
                            continue
                        h = compute_dhash(im)
                        if any(hamming_distance_hex(h, prev) <= 8 for prev in seen_hashes):
                            dst.unlink(missing_ok=True)
                            continue
                        im.save(dst, format="JPEG", quality=88)
                        seen_hashes.append(h)
                        saved += 1
                except Exception as e:
                    dst.unlink(missing_ok=True)
                    if errs < 3:
                        print(f"  dl err ({rel_dir}): {e}")
                        errs += 1
                time.sleep(0.2)
            time.sleep(0.8)
    print(f"{out}: saved {saved}/{target}")