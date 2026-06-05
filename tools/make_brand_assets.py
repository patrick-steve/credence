"""Generate Credence's favicon source mark + Open Graph image.

Outputs to dashboard/public/:
  - mark_source.png   (1024x1024 — fed to scripts/generate_favicons.py)
  - og-image.png      (1200x630  — Facebook / WhatsApp / LinkedIn)
  - twitter-image.png (1200x675  — Twitter large-image card)

The palette mirrors the dashboard's tokens (paper / ink / ochre); the
typography uses the same families the page loads from Google Fonts
(Instrument Serif italic + Newsreader). Run from the repo root:

    .venv/Scripts/python.exe tools/make_brand_assets.py
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

import os, tempfile
FONT_DIR = Path(os.environ.get("CREDENCE_FONT_DIR") or (Path(tempfile.gettempdir()) / "credence_fonts"))
PUB = Path(__file__).resolve().parent.parent / "dashboard" / "public"
PUB.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------------------
# Palette (sRGB approximations of the dashboard's OKLCH tokens)
# ---------------------------------------------------------------------------

PAPER       = (245, 242, 236)        # oklch(0.985 0.005 75)
PAPER_2     = (239, 235, 228)
INK         = (43, 38, 32)           # oklch(0.255 0.012 75)
INK_2       = (115, 105, 90)
INK_FAINT   = (156, 146, 134)
RULE        = (217, 210, 198)
OCHRE       = (166, 102, 60)         # oklch(0.55 0.140 50)
OCHRE_SOFT  = (208, 174, 140)


def load(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONT_DIR / name), size=size)


# ---------------------------------------------------------------------------
# 1) Favicon mark — italic lowercase "c" with a subtle thin-line circle
# around it, so the glyph still reads at 16x16.
# ---------------------------------------------------------------------------


def make_mark(out: Path, size: int = 1024) -> None:
    img = Image.new("RGBA", (size, size), PAPER + (255,))
    d = ImageDraw.Draw(img)

    # Outer thin-line ring (federation/oracle-flow reference)
    pad = int(size * 0.08)
    ring_w = max(3, size // 96)
    d.ellipse(
        (pad, pad, size - pad, size - pad),
        outline=INK, width=ring_w,
    )

    # Small ochre arrowhead dot at the 1-o'clock to suggest motion / signal
    # entering the system. Single accent allowed by the brand rules.
    cx, cy = int(size * 0.78), int(size * 0.22)
    r_dot = int(size * 0.018)
    d.ellipse((cx - r_dot, cy - r_dot, cx + r_dot, cy + r_dot), fill=OCHRE)

    # Centered italic "c" — the project's monogram.
    font = load("InstrumentSerif-Italic.ttf", size=int(size * 0.78))
    text = "c"
    bbox = d.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    # Optical-balance nudge: italic glyphs ride higher; lift them slightly.
    tx = (size - tw) // 2 - bbox[0]
    ty = (size - th) // 2 - bbox[1] - int(size * 0.04)
    d.text((tx, ty), text, font=font, fill=INK)

    img.save(out, "PNG")
    print(f"wrote {out}")


# ---------------------------------------------------------------------------
# 2) Open Graph image — journal-cover layout.
# ---------------------------------------------------------------------------


def _draw_arch_sketch(d: ImageDraw.ImageDraw, x: int, y: int, scale: float = 1.0) -> None:
    """Thin-line architecture sketch: three banks → server → contract.

    Drawn in faint ink with a single ochre dot at the oracle.
    """
    s = scale
    # Three bank dots
    bank_xs = [x, x + int(60 * s), x + int(120 * s)]
    bank_y = y + int(40 * s)
    for bx in bank_xs:
        d.ellipse(
            (bx - int(8 * s), bank_y - int(8 * s), bx + int(8 * s), bank_y + int(8 * s)),
            outline=INK_2, width=max(1, int(2 * s)),
        )

    # Server rect
    srv_x1 = x + int(180 * s)
    srv_x2 = srv_x1 + int(120 * s)
    srv_y1 = bank_y - int(18 * s)
    srv_y2 = bank_y + int(18 * s)
    d.rectangle((srv_x1, srv_y1, srv_x2, srv_y2), outline=INK_2, width=max(1, int(2 * s)))

    # Dashed lines from each bank to the server
    for bx in bank_xs:
        n_dashes = 8
        for k in range(n_dashes):
            t0 = k / n_dashes
            t1 = (k + 0.5) / n_dashes
            x0 = bx + int((srv_x1 - bx) * t0)
            y0 = bank_y
            x1 = bx + int((srv_x1 - bx) * t1)
            y1 = bank_y
            d.line((x0, y0, x1, y1), fill=INK_FAINT, width=max(1, int(1.4 * s)))

    # Solid line server → oracle dot
    oracle_x = srv_x2 + int(60 * s)
    d.line(
        (srv_x2, bank_y, oracle_x - int(8 * s), bank_y),
        fill=INK_2, width=max(1, int(2 * s)),
    )

    # Oracle dot (ochre)
    d.ellipse(
        (oracle_x - int(7 * s), bank_y - int(7 * s),
         oracle_x + int(7 * s), bank_y + int(7 * s)),
        fill=OCHRE,
    )

    # Solid line → contract square
    cx = oracle_x + int(60 * s)
    d.line(
        (oracle_x + int(7 * s), bank_y, cx - int(15 * s), bank_y),
        fill=INK_2, width=max(1, int(2 * s)),
    )
    d.rectangle(
        (cx - int(15 * s), bank_y - int(15 * s), cx + int(15 * s), bank_y + int(15 * s)),
        outline=INK_2, width=max(1, int(2 * s)),
    )


def make_og(out: Path, w: int = 1200, h: int = 630) -> None:
    img = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(img)

    # Outer ruled border, paper-feel
    margin = 32
    d.rectangle((margin, margin, w - margin, h - margin), outline=RULE, width=1)

    # Top-left masthead caption (Mono)
    mono = load("JetBrainsMono-Regular.ttf", size=18)
    d.text((72, 72), "CREDENCE  ·  underwriting", font=mono, fill=INK_FAINT)

    # Top-right meta (mono, italic-feeling)
    meta = load("JetBrainsMono-Regular.ttf", size=15)
    meta_text = "fed. learning  ·  DP-SGD  ·  ε ≈ 8  ·  FCRA"
    mw = d.textlength(meta_text, font=meta)
    d.text((w - 72 - mw, 75), meta_text, font=meta, fill=INK_FAINT)

    # Hairline under the masthead
    d.line((72, 110, w - 72, 110), fill=RULE, width=1)

    # Title — Instrument Serif italic for "Credence", regular for the subtitle
    title_font = load("InstrumentSerif-Italic.ttf", size=200)
    title = "Credence"
    tx = 72
    ty = 170
    d.text((tx, ty), title, font=title_font, fill=INK)

    # Small ochre dot near the title, brand mark style
    d.ellipse((1018, 218, 1030, 230), fill=OCHRE)

    # Subtitle — Newsreader italic, smaller
    sub_font = load("Newsreader-Italic.ttf", size=44)
    sub = "privacy-preserving credit decisioning"
    d.text((76, 380), sub, font=sub_font, fill=INK_2)

    # Tagline body — Newsreader regular
    body_font = load("Newsreader-Regular.ttf", size=24)
    body = "A federated, differentially-private credit model wired into a complete underwriting pipeline."
    d.text((76, 444), body, font=body_font, fill=INK_2)

    # Hairline above the architecture sketch
    d.line((76, 506, w - 76, 506), fill=RULE, width=1)

    # Architecture sketch, bottom-left
    _draw_arch_sketch(d, x=76, y=520, scale=1.0)

    # Bottom-right note
    bottom = load("JetBrainsMono-Regular.ttf", size=14)
    note = "credence.local  ·  v0.1  ·  research artifact"
    nw = d.textlength(note, font=bottom)
    d.text((w - 72 - nw, h - 86), note, font=bottom, fill=INK_FAINT)

    img.save(out, "PNG", optimize=True)
    print(f"wrote {out}  ({w}x{h})")


def make_twitter(out: Path) -> None:
    """Twitter wants 1200x675 (16:9). Mostly the same layout, taller bottom."""
    make_og(out, w=1200, h=675)


def main() -> None:
    mark_path = PUB / "mark_source.png"
    og_path = PUB / "og-image.png"
    tw_path = PUB / "twitter-image.png"
    make_mark(mark_path)
    make_og(og_path)
    make_twitter(tw_path)


if __name__ == "__main__":
    main()
