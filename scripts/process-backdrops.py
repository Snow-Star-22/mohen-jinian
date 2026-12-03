#!/usr/bin/env python3
"""
Download, clean-crop, dual-tone grade, and compress all 30 Chinese ink-wash
backdrops into unified 1600x900 WebP assets + 24x14 Base64 WebP LQIPs,
emit src/data/backdrop-manifest.ts, and produce light/dark visual contact sheets.
"""

from __future__ import annotations

import base64
import concurrent.futures
import io
import json
import sys
import urllib.request
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageOps

PROJECT_ROOT = Path("/home/antigravity/poetry-exhibition")
ARTIFACT_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/ac93d29e-2c90-44f0-a0b6-edee3e99c1d6"
)
SOURCES_PATH = PROJECT_ROOT / "scripts" / "backdrop-sources.json"
CMA_CACHE_JSON = Path("/tmp/cma_chinese_paintings.json")
RAW_CACHE_DIR = Path("/tmp/backdrop_raw_cache")
OUT_DIR = PROJECT_ROOT / "public" / "assets" / "backdrops"
MANIFEST_OUT = PROJECT_ROOT / "src" / "data" / "backdrop-manifest.ts"

LIGHT_XUAN_TINTS: dict[str, tuple[int, int, int]] = {
    "warm-xuan": (245, 240, 230),
    "mist-celadon": (232, 237, 233),
    "ochre-autumn": (240, 233, 221),
    "dusk-ink": (231, 233, 235),
    "snow-ash": (237, 239, 236),
}

# Restrained Song nocturnal ink-wash colorize ramps (black, mid, white)
DARK_RAMPS: dict[str, tuple[str, str, str]] = {
    "warm-xuan": ("#0C1117", "#1D2833", "#495B6B"),
    "mist-celadon": ("#0B1215", "#19292E", "#425C61"),
    "ochre-autumn": ("#120F0D", "#27211C", "#574B40"),
    "dusk-ink": ("#0D1016", "#1D232E", "#485261"),
    "snow-ash": ("#0C1116", "#1E2832", "#4E5F6E"),
}


def avg_luminance(img: Image.Image) -> float:
    small = img.resize((64, 36), Image.Resampling.BILINEAR).convert("RGB")
    pixels = list(small.get_flattened_data())
    return sum((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255.0 for r, g, b in pixels) / len(pixels)


def dominant_hex(img: Image.Image) -> str:
    small = img.resize((32, 18), Image.Resampling.BILINEAR).convert("RGB")
    pixels = list(small.get_flattened_data())
    r = round(sum(p[0] for p in pixels) / len(pixels))
    g = round(sum(p[1] for p in pixels) / len(pixels))
    b = round(sum(p[2] for p in pixels) / len(pixels))
    return f"#{r:02X}{g:02X}{b:02X}"


def download_url(url: str, dest: Path) -> Path:
    if dest.exists() and dest.stat().st_size > 10_000:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "PoetryExhibitionCurator/1.0 (https://example.org; educational)"
        },
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        dest.write_bytes(resp.read())
    return dest


def resolve_raw_path(spec: dict, cma_map: dict[int, str]) -> Path:
    stype = spec["sourceType"]
    slug = spec["key"].replace("/", "__")

    if stype == "artifact":
        prefix = spec["prefix"]
        matches = sorted(ARTIFACT_DIR.glob(f"{prefix}*.*"))
        if not matches:
            raise FileNotFoundError(f"Missing artifact for {prefix}")
        return matches[-1]

    if stype == "cma":
        cid = int(spec["cmaId"])
        url = cma_map.get(cid)
        if not url:
            raise KeyError(f"CMA ID {cid} not found in {CMA_CACHE_JSON}")
        return download_url(url, RAW_CACHE_DIR / f"cma_{cid}.jpg")

    if stype == "url":
        return download_url(spec["url"], RAW_CACHE_DIR / f"{slug}.jpg")

    raise ValueError(f"Unknown sourceType: {stype}")


def grade_image(img: Image.Image, surface_tone: str, mood: str, is_bespoke_dark: bool) -> Image.Image:
    rgb = img.convert("RGB")
    lum = avg_luminance(rgb)

    if surface_tone == "light":
        # Soft desaturation so museum paintings harmonize into one Song-paper palette
        rgb = ImageEnhance.Color(rgb).enhance(0.42)
        rgb = ImageEnhance.Contrast(rgb).enhance(0.95)
        tint = Image.new("RGB", rgb.size, LIGHT_XUAN_TINTS[mood])
        # Push bright/airy Xuan wash into [0.74, 0.85] average luminance
        alpha = 0.28
        if lum < 0.72:
            alpha = min(0.58, 0.28 + (0.72 - lum) * 0.95)
        elif lum > 0.88:
            alpha = 0.16
        rgb = Image.blend(rgb, tint, alpha)
        return rgb

    # Dark surfaceTone
    if is_bespoke_dark:
        rgb = ImageEnhance.Color(rgb).enhance(0.85)
        base = Image.new("RGB", rgb.size, (14, 19, 25))
        if lum > 0.27:
            rgb = Image.blend(rgb, base, min(0.45, (lum - 0.25) * 1.1))
        return rgb

    # Museum paintings on silk/paper -> nocturnal Song moonlit ink colorization
    gray = ImageOps.grayscale(rgb)
    gray = ImageOps.autocontrast(gray, cutoff=2)
    black, mid, white = DARK_RAMPS[mood]
    colored = ImageOps.colorize(gray, black=black, mid=mid, white=white, blackpoint=5, midpoint=118, whitepoint=240)
    return ImageEnhance.Contrast(colored).enhance(1.06)


def encode_webp_capped(img: Image.Image, max_bytes: int = 235_000) -> bytes:
    data = b""
    for quality in (82, 78, 74, 70, 66, 62):
        buf = io.BytesIO()
        img.save(buf, format="WEBP", quality=quality, method=6)
        data = buf.getvalue()
        if len(data) <= max_bytes:
            return data
    return data


def make_lqip(img: Image.Image) -> str:
    tiny = img.resize((24, 14), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    tiny.save(buf, format="WEBP", quality=60, method=6)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def process_one(spec: dict, cma_map: dict[int, str]) -> tuple[str, dict, Image.Image]:
    raw_path = resolve_raw_path(spec, cma_map)
    x0, y0, x1, y1 = spec.get("crop", [0.06, 0.08, 0.94, 0.92])
    with Image.open(raw_path) as raw:
        w, h = raw.size
        box = (int(w * x0), int(h * y0), int(w * x1), int(h * y1))
        cropped = raw.crop(box)
        fitted = ImageOps.fit(cropped.convert("RGB"), (1600, 900), method=Image.Resampling.LANCZOS)

    is_bespoke_dark = spec["sourceType"] == "artifact" and spec["surfaceTone"] == "dark"
    graded = grade_image(fitted, spec["surfaceTone"], spec["mood"], is_bespoke_dark)
    webp_bytes = encode_webp_capped(graded)

    poet_id, poem_id = spec["key"].split("/", 1)
    out_path = OUT_DIR / poet_id / f"{poem_id}.webp"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(webp_bytes)

    lum = avg_luminance(graded)
    dom = dominant_hex(graded)
    lqip = make_lqip(graded)

    entry = {
        "src": f"/assets/backdrops/{poet_id}/{poem_id}.webp",
        "lqip": lqip,
        "dominantColor": dom,
        "width": 1600,
        "height": 900,
        "bytes": len(webp_bytes),
        "_lum": lum,
        "_tone": spec["surfaceTone"],
    }
    thumb = graded.resize((400, 225), Image.Resampling.LANCZOS)
    return spec["key"], entry, thumb


def build_contact_sheet(items: list[tuple[str, Image.Image]], out_path: Path) -> None:
    cols = 3
    rows = (len(items) + cols - 1) // cols
    tw, th = 400, 225
    pad = 16
    sheet = Image.new("RGB", (cols * (tw + pad) + pad, rows * (th + pad + 22) + pad), (32, 32, 32))
    draw = ImageDraw.Draw(sheet)
    for idx, (label, thumb) in enumerate(items):
        r, c = divmod(idx, cols)
        x = pad + c * (tw + pad)
        y = pad + r * (th + pad + 22)
        sheet.paste(thumb, (x, y))
        draw.text((x + 4, y + th + 3), label, fill=(235, 230, 220))
    sheet.save(out_path, format="JPEG", quality=85)


def main() -> int:
    sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    cma_rows = json.loads(CMA_CACHE_JSON.read_text(encoding="utf-8"))
    cma_map = {int(r["id"]): r["url"] for r in cma_rows}

    results: dict[str, dict] = {}
    light_thumbs: list[tuple[str, Image.Image]] = []
    dark_thumbs: list[tuple[str, Image.Image]] = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(process_one, spec, cma_map) for spec in sources]
        for fut in futs:
            key, entry, thumb = fut.result()
            results[key] = entry
            label = f"{key} (L={entry['_lum']:.2f}, {entry['bytes']//1024}KB)"
            if entry["_tone"] == "light":
                light_thumbs.append((label, thumb))
            else:
                dark_thumbs.append((label, thumb))
            print(
                f"[OK] {key:42s} tone={entry['_tone']:5s} lum={entry['_lum']:.3f} dom={entry['dominantColor']} size={entry['bytes']/1024:6.1f}KB"
            )

    # Preserve exact source ordering in manifest
    lines = [
        "import type { BackdropAssetEntry } from '../types/exhibition';",
        "",
        "// Auto-generated by scripts/process-backdrops.py — 30 curated 1600x900 WebP ink-wash backdrops",
        "export const BACKDROP_MANIFEST: Record<string, BackdropAssetEntry> = {",
    ]
    for spec in sources:
        key = spec["key"]
        e = results[key]
        lines.append(f"  {json.dumps(key)}: {{")
        lines.append(f"    src: {json.dumps(e['src'])},")
        lines.append(f"    lqip: {json.dumps(e['lqip'])},")
        lines.append(f"    dominantColor: {json.dumps(e['dominantColor'])},")
        lines.append(f"    width: {e['width']},")
        lines.append(f"    height: {e['height']},")
        lines.append(f"    bytes: {e['bytes']},")
        lines.append("  },")
    lines.extend(
        [
            "};",
            "",
            "export function getBackdropAsset(poetId: string, poemId: string): BackdropAssetEntry {",
            "  const key = `${poetId}/${poemId}`;",
            "  const entry = BACKDROP_MANIFEST[key];",
            "  if (!entry) {",
            "    throw new Error(`Missing backdrop manifest entry for \"${key}\"`);",
            "  }",
            "  return entry;",
            "}",
            "",
        ]
    )

    MANIFEST_OUT.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_OUT.write_text("\n".join(lines), encoding="utf-8")

    build_contact_sheet(light_thumbs, Path("/tmp/contact_sheet_light.jpg"))
    build_contact_sheet(dark_thumbs, Path("/tmp/contact_sheet_dark.jpg"))
    print(f"\nGenerated {len(results)} WebPs + {MANIFEST_OUT} + 2 contact sheets.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
