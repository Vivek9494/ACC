#!/usr/bin/env python3
"""Original colored-outline cricket icons for ACC.

Style: thick round black stroke, flat fills — a common sports-icon language.
Original drawings (not a copy of any commercial pack). 256×256 PNG.
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, "/tmp/pydeps")
import fitz  # noqa: E402

OUT = Path(__file__).resolve().parents[1] / "assets" / "icons" / "cricket"

S = "#1A1A1A"
Y = "#F5C518"
BL = "#3D8ED6"
BL2 = "#7EC4F0"
GR = "#62B84B"
GRD = "#2E7A32"
RD = "#C41E3A"
OR = "#F08C28"
CR = "#F6E4B8"
WD = "#C68642"
WH = "#FFFFFF"
GY = "#6B6B6B"
DK = "#3D3D3D"
SK = "#F0C7A0"
TN = "#C5D43A"
PK = "#E85A5A"


def svg(inner: str) -> str:
    return f'''<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 128 128">
  <g fill="none" stroke="{S}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">
    {inner}
  </g>
</svg>'''


def rasterize(markup: str, dest: Path) -> None:
    doc = fitz.open(stream=markup.encode(), filetype="svg")
    pix = doc[0].get_pixmap(alpha=True, dpi=72)
    dest.write_bytes(pix.tobytes("png"))
    doc.close()


ICONS: dict[str, str] = {
    "helmet": svg(f'''
      <path fill="{Y}" d="M22 78c4-34 18-54 42-54s38 20 42 54H22z"/>
      <ellipse fill="{Y}" cx="24" cy="82" rx="9" ry="13"/>
      <ellipse fill="{Y}" cx="104" cy="82" rx="9" ry="13"/>
      <rect fill="{WH}" x="36" y="74" width="56" height="32" rx="8"/>
      <path d="M48 78v24M58 78v24M70 78v24M80 78v24"/>
    '''),
    "camera": svg(f'''
      <path d="M64 72 L40 112 M64 72 L64 112 M64 72 L88 112"/>
      <rect fill="{BL}" x="38" y="32" width="52" height="36" rx="8"/>
      <circle fill="{DK}" cx="64" cy="50" r="11"/>
      <circle fill="{BL2}" cx="64" cy="50" r="5"/>
      <rect fill="{OR}" x="82" y="38" width="12" height="10" rx="2"/>
    '''),
    "bowled-out": svg(f'''
      <g transform="rotate(-18 44 108)">
        <rect fill="{Y}" x="38" y="28" width="12" height="80" rx="4"/>
      </g>
      <g transform="rotate(8 64 108)">
        <rect fill="{Y}" x="58" y="22" width="12" height="84" rx="4"/>
      </g>
      <g transform="rotate(22 86 108)">
        <rect fill="{Y}" x="80" y="30" width="12" height="78" rx="4"/>
      </g>
      <rect fill="{WD}" x="22" y="18" width="28" height="8" rx="3"/>
      <rect fill="{WD}" x="78" y="14" width="28" height="8" rx="3"/>
      <circle fill="{RD}" cx="104" cy="64" r="12"/>
    '''),
    "cricket-bat": svg(f'''
      <g transform="rotate(-38 64 64)">
        <path fill="{CR}" d="M54 16h20c5 0 8 4 8 9v58c0 9-6 14-18 14s-18-5-18-14V25c0-5 3-9 8-9z"/>
        <rect fill="{WD}" x="58" y="90" width="12" height="26" rx="5"/>
        <rect fill="{RD}" x="58" y="94" width="12" height="8" rx="2"/>
      </g>
    '''),
    "sunglasses": svg(f'''
      <rect fill="{OR}" x="16" y="48" width="40" height="28" rx="10"/>
      <rect fill="{OR}" x="72" y="48" width="40" height="28" rx="10"/>
      <path d="M56 60h16"/>
      <path d="M16 54 L8 44 M112 54 L120 44"/>
      <rect fill="{Y}" x="22" y="54" width="28" height="16" rx="6"/>
      <rect fill="{Y}" x="78" y="54" width="28" height="16" rx="6"/>
    '''),
    "stadium": svg(f'''
      <ellipse fill="{BL}" cx="64" cy="72" rx="48" ry="32"/>
      <ellipse fill="{GR}" cx="64" cy="74" rx="30" ry="18"/>
      <rect fill="{Y}" x="58" y="64" width="12" height="20" rx="2"/>
      <path fill="{OR}" d="M28 44h12v16H28z M48 36h12v20H48z M68 36h12v20H68z M88 44h12v16H88z"/>
    '''),
    "shoes": svg(f'''
      <path fill="{Y}" d="M16 80 L18 56 C24 44 38 40 58 42 L86 48 C102 52 114 62 116 76 L116 88 L22 88 C16 88 14 84 16 80z"/>
      <path fill="{BL}" d="M16 82h100v16c0 5-6 10-14 10H30c-10 0-16-5-14-10z"/>
      <path d="M32 108v8 M48 108v8 M64 108v8 M80 108v8 M96 108v8"/>
    '''),
    "cricket-field": svg(f'''
      <ellipse fill="{GR}" cx="64" cy="64" rx="46" ry="40"/>
      <ellipse fill="{GRD}" cx="64" cy="64" rx="22" ry="28"/>
      <rect fill="{CR}" x="58" y="42" width="12" height="44" rx="2"/>
    '''),
    "pads": svg(f'''
      <rect fill="{BL}" x="24" y="18" width="32" height="92" rx="14"/>
      <rect fill="{BL}" x="72" y="18" width="32" height="92" rx="14"/>
      <path d="M30 44h20 M30 64h20 M30 84h20 M78 44h20 M78 64h20 M78 84h20" stroke="{BL2}"/>
    '''),
    "crossed-bats": svg(f'''
      <g transform="rotate(-40 64 64)">
        <path fill="{CR}" d="M56 14h16c4 0 6 3 6 7v54c0 8-5 12-14 12s-14-4-14-12V21c0-4 2-7 6-7z"/>
        <rect fill="{WD}" x="60" y="82" width="8" height="24" rx="3"/>
      </g>
      <g transform="rotate(40 64 64)">
        <path fill="{CR}" d="M56 14h16c4 0 6 3 6 7v54c0 8-5 12-14 12s-14-4-14-12V21c0-4 2-7 6-7z"/>
        <rect fill="{WD}" x="60" y="82" width="8" height="24" rx="3"/>
      </g>
      <circle fill="{RD}" cx="64" cy="78" r="10"/>
    '''),
    "stumps": svg(f'''
      <rect fill="{Y}" x="34" y="22" width="12" height="86" rx="4"/>
      <rect fill="{Y}" x="58" y="22" width="12" height="86" rx="4"/>
      <rect fill="{Y}" x="82" y="22" width="12" height="86" rx="4"/>
      <rect fill="{WD}" x="32" y="18" width="64" height="10" rx="3"/>
    '''),
    "batsman": svg(f'''
      <rect fill="{Y}" x="16" y="50" width="9" height="60" rx="3"/>
      <rect fill="{Y}" x="28" y="50" width="9" height="60" rx="3"/>
      <rect fill="{Y}" x="40" y="50" width="9" height="60" rx="3"/>
      <rect fill="{WD}" x="14" y="46" width="37" height="7" rx="2"/>
      <circle fill="{Y}" cx="88" cy="28" r="13"/>
      <rect fill="{WH}" x="80" y="28" width="16" height="11" rx="4"/>
      <rect fill="{BL}" x="74" y="44" width="28" height="36" rx="8"/>
      <rect fill="{BL}" x="74" y="78" width="11" height="28" rx="4"/>
      <rect fill="{BL}" x="91" y="78" width="11" height="28" rx="4"/>
      <g transform="rotate(-55 78 58)">
        <rect fill="{CR}" x="70" y="18" width="11" height="44" rx="4"/>
        <rect fill="{WD}" x="72" y="60" width="7" height="14" rx="3"/>
      </g>
    '''),
    "helmet-side": svg(f'''
      <path fill="{BL}" d="M28 72c0-28 18-48 42-48 20 0 38 16 38 40 0 8-6 14-14 16H40c-8 0-12-4-12-8z"/>
      <path fill="{WH}" d="M72 64h32c4 4 4 20 0 28H68c-4-2-6-8-4-16 2-6 6-10 8-12z"/>
      <path d="M78 70v18 M88 68v22 M98 70v18"/>
      <circle fill="{BL2}" cx="48" cy="68" r="8"/>
    '''),
    "helmet-front": svg(f'''
      <path fill="{BL}" d="M30 68c0-24 15-44 34-44s34 20 34 44v6H30z"/>
      <rect fill="{WH}" x="36" y="70" width="56" height="34" rx="10"/>
      <path d="M48 74v26 M58 74v26 M70 74v26 M80 74v26"/>
      <rect fill="{Y}" x="54" y="28" width="20" height="10" rx="3"/>
    '''),
    "batting-gloves": svg(f'''
      <rect fill="{PK}" x="40" y="56" width="52" height="48" rx="16"/>
      <rect fill="{PK}" x="36" y="22" width="12" height="44" rx="6"/>
      <rect fill="{PK}" x="50" y="14" width="12" height="50" rx="6"/>
      <rect fill="{PK}" x="64" y="14" width="12" height="50" rx="6"/>
      <rect fill="{PK}" x="78" y="18" width="12" height="46" rx="6"/>
      <rect fill="{WH}" x="40" y="84" width="22" height="20" rx="8"/>
    '''),
    "playground": svg(f'''
      <circle fill="{GR}" cx="64" cy="64" r="46"/>
      <rect fill="{CR}" x="58" y="32" width="12" height="64" rx="2"/>
      <path d="M52 44h24 M52 84h24" stroke="{WH}" stroke-width="3"/>
      <circle fill="{Y}" cx="64" cy="36" r="3"/>
      <circle fill="{Y}" cx="64" cy="92" r="3"/>
    '''),
    "pads-strapped": svg(f'''
      <rect fill="{WH}" x="22" y="16" width="34" height="96" rx="14"/>
      <rect fill="{WH}" x="72" y="16" width="34" height="96" rx="14"/>
      <rect fill="{BL}" x="28" y="36" width="22" height="10" rx="3"/>
      <rect fill="{BL}" x="28" y="58" width="22" height="10" rx="3"/>
      <rect fill="{BL}" x="28" y="80" width="22" height="10" rx="3"/>
      <rect fill="{BL}" x="78" y="36" width="22" height="10" rx="3"/>
      <rect fill="{BL}" x="78" y="58" width="22" height="10" rx="3"/>
      <rect fill="{BL}" x="78" y="80" width="22" height="10" rx="3"/>
    '''),
    "cap": svg(f'''
      <path fill="{BL}" d="M28 72c0-24 16-40 36-40s36 16 36 40v8H28z"/>
      <path fill="{BL}" d="M28 72h88c4 6 2 16-6 18H36c-8-2-12-8-8-18z"/>
      <path fill="{Y}" d="M70 78h46c2 4 0 12-6 14H68z"/>
      <circle fill="{WH}" cx="64" cy="58" r="6"/>
    '''),
    "wicketkeeper-gloves": svg(f'''
      <rect fill="{GY}" x="36" y="52" width="60" height="56" rx="20"/>
      <rect fill="{GY}" x="30" y="18" width="14" height="48" rx="7"/>
      <rect fill="{GY}" x="46" y="12" width="14" height="52" rx="7"/>
      <rect fill="{GY}" x="62" y="12" width="14" height="52" rx="7"/>
      <rect fill="{GY}" x="78" y="16" width="14" height="48" rx="7"/>
      <path fill="{WH}" d="M36 72h28v20H44c-6 0-8-4-8-8z"/>
    '''),
    "bat-mallet": svg(f'''
      <rect fill="{WD}" x="36" y="22" width="56" height="36" rx="8"/>
      <rect fill="{CR}" x="44" y="30" width="40" height="20" rx="4"/>
      <rect fill="{WD}" x="58" y="56" width="12" height="52" rx="5"/>
    '''),
    "bails": svg(f'''
      <rect fill="{WD}" x="14" y="54" width="46" height="20" rx="10"/>
      <rect fill="{WD}" x="68" y="54" width="46" height="20" rx="10"/>
      <circle fill="{Y}" cx="28" cy="64" r="6"/>
      <circle fill="{Y}" cx="100" cy="64" r="6"/>
    '''),
    "cricket-cap": svg(f'''
      <path fill="{BL}" d="M24 70c4-28 20-44 40-44 22 0 40 14 44 40 2 12-6 18-18 18H40c-12 0-18-6-16-14z"/>
      <path fill="{BL}" d="M62 80h52c2 6-2 14-10 16H60z"/>
    '''),
    "cricketer": svg(f'''
      <path fill="{Y}" d="M40 52c0-20 11-34 24-34s24 14 24 34v6H40z"/>
      <rect fill="{WH}" x="46" y="54" width="36" height="18" rx="6"/>
      <path d="M54 58v12 M64 58v12 M74 58v12"/>
      <rect fill="{BL}" x="38" y="74" width="52" height="40" rx="12"/>
    '''),
    "bat-and-ball": svg(f'''
      <g transform="rotate(-32 58 58)">
        <path fill="{CR}" d="M50 10h20c5 0 8 4 8 9v56c0 9-6 14-18 14s-18-5-18-14V19c0-5 3-9 8-9z"/>
        <rect fill="{WD}" x="55" y="84" width="12" height="24" rx="5"/>
      </g>
      <circle fill="{TN}" cx="96" cy="96" r="16"/>
      <path d="M86 90c6 4 14 4 20 0 M86 102c6-4 14-4 20 0" stroke="{WH}" stroke-width="3"/>
    '''),
    "leather-ball": svg(f'''
      <circle fill="{RD}" cx="64" cy="64" r="40"/>
      <path d="M64 26c14 14 14 62 0 76" stroke="{CR}" stroke-width="5"/>
      <path d="M58 34l-6 4 M58 46l-6 4 M58 58l-6 4 M58 70l-6 4 M58 82l-6 4
               M70 34l6 4 M70 46l6 4 M70 58l6 4 M70 70l6 4 M70 82l6 4" stroke="{CR}" stroke-width="3"/>
      <circle fill="{WH}" cx="82" cy="46" r="6" stroke="none"/>
    '''),
    "tshirt": svg(f'''
      <path fill="{BL}" d="M40 28 L64 42 L88 28 L110 44 L96 60 L90 54 V108 H38 V54 L32 60 L18 44z"/>
      <path d="M54 62h20" stroke="{Y}" stroke-width="6"/>
    '''),
    "abdomen-guard": svg(f'''
      <path fill="{WH}" d="M64 18 L96 42 V92 c0 14-14 22-32 22s-32-8-32-22V42z"/>
      <path d="M64 40v44" stroke="{GY}" stroke-width="6"/>
      <path d="M40 36 L22 24 M88 36 L106 24"/>
    '''),
    "trophy": svg(f'''
      <path fill="{Y}" d="M40 28h48v28c0 16-10 28-24 28s-24-12-24-28z"/>
      <path d="M40 36c-16 0-18 28 0 32 M88 36c16 0 18 28 0 32"/>
      <rect fill="{WD}" x="52" y="82" width="24" height="10" rx="2"/>
      <rect fill="{WD}" x="40" y="92" width="48" height="14" rx="4"/>
    '''),
    "world-cup": svg(f'''
      <path fill="{GY}" d="M38 22h52v34c0 20-11 32-26 32s-26-12-26-32z"/>
      <path d="M38 30c-14 4-16 28 0 34 M90 30c14 4 16 28 0 34"/>
      <path fill="{Y}" d="M42 48h44v8H42z"/>
      <rect fill="{DK}" x="54" y="86" width="20" height="8" rx="2"/>
      <rect fill="{DK}" x="36" y="94" width="56" height="14" rx="4"/>
    '''),
    "gloves": svg(f'''
      <rect fill="{BL2}" x="28" y="58" width="32" height="44" rx="12"/>
      <rect fill="{BL2}" x="24" y="28" width="10" height="38" rx="5"/>
      <rect fill="{BL2}" x="36" y="22" width="10" height="42" rx="5"/>
      <rect fill="{BL2}" x="48" y="26" width="10" height="38" rx="5"/>
      <rect fill="{BL2}" x="68" y="58" width="32" height="44" rx="12"/>
      <rect fill="{BL2}" x="64" y="28" width="10" height="38" rx="5"/>
      <rect fill="{BL2}" x="76" y="22" width="10" height="42" rx="5"/>
      <rect fill="{BL2}" x="88" y="26" width="10" height="38" rx="5"/>
    '''),
    "umpire-hat": svg(f'''
      <ellipse fill="{GY}" cx="64" cy="78" rx="50" ry="16"/>
      <path fill="{GY}" d="M36 74c0-24 12-40 28-40s28 16 28 40"/>
      <path fill="{Y}" d="M40 70h48v6H40z"/>
    '''),
    "jersey": svg(f'''
      <path fill="{BL}" d="M38 26 L64 40 L90 26 L112 42 L98 58 L90 52 V110 H38 V52 L30 58 L16 42z"/>
      <rect fill="{OR}" x="38" y="70" width="16" height="40"/>
      <rect fill="{OR}" x="74" y="70" width="16" height="40"/>
    '''),
    "tennis-ball": svg(f'''
      <circle fill="{TN}" cx="64" cy="64" r="40"/>
      <path d="M32 40c18 10 18 38 0 48 M96 40c-18 10-18 38 0 48" stroke="{WH}" stroke-width="5"/>
    '''),
    "player": svg(f'''
      <circle fill="{SK}" cx="58" cy="48" r="16"/>
      <path fill="{BL}" d="M40 46c0-18 8-28 18-28s18 10 18 28"/>
      <path fill="{BL}" d="M58 46h36c2 2 2 10-2 12H56z"/>
      <rect fill="{BL}" x="34" y="68" width="52" height="40" rx="12"/>
    '''),
    "umpire": svg(f'''
      <ellipse fill="{GY}" cx="64" cy="28" rx="22" ry="8"/>
      <path fill="{GY}" d="M50 28c0-12 6-18 14-18s14 6 14 18"/>
      <circle fill="{SK}" cx="64" cy="42" r="12"/>
      <rect fill="{RD}" x="38" y="56" width="52" height="40" rx="10"/>
      <rect fill="{RD}" x="44" y="94" width="16" height="20" rx="4"/>
      <rect fill="{RD}" x="68" y="94" width="16" height="20" rx="4"/>
    '''),
    "umpire-counter": svg(f'''
      <rect fill="{DK}" x="34" y="24" width="60" height="80" rx="18"/>
      <circle fill="{GY}" cx="54" cy="48" r="10"/>
      <circle fill="{GY}" cx="74" cy="48" r="10"/>
      <rect fill="{WH}" x="46" y="66" width="36" height="16" rx="4"/>
      <rect fill="{Y}" x="50" y="88" width="28" height="8" rx="3"/>
    '''),
    "track-pants": svg(f'''
      <path fill="{BL}" d="M40 16h48l8 96H78L64 56 50 112H32z"/>
      <path d="M46 28v70 M82 28v70" stroke="{Y}" stroke-width="4"/>
    '''),
    "bowling-machine": svg(f'''
      <rect fill="{BL}" x="28" y="44" width="52" height="48" rx="8"/>
      <circle fill="{DK}" cx="40" cy="100" r="12"/>
      <circle fill="{DK}" cx="68" cy="100" r="12"/>
      <rect fill="{BL2}" x="76" y="52" width="32" height="22" rx="8"/>
      <circle fill="{RD}" cx="104" cy="63" r="9"/>
      <rect fill="{Y}" x="36" y="56" width="36" height="12" rx="3"/>
    '''),
    "sweater": svg(f'''
      <path fill="{WH}" d="M40 30 L64 52 L88 30 L110 46 L96 62 L90 56 V112 H38 V56 L32 62 L18 46z"/>
      <path d="M40 30 L64 52 L88 30" stroke="{BL}" stroke-width="5"/>
    '''),
    "stumps-and-bat": svg(f'''
      <rect fill="{Y}" x="40" y="20" width="12" height="88" rx="4"/>
      <rect fill="{Y}" x="58" y="20" width="12" height="88" rx="4"/>
      <rect fill="{Y}" x="76" y="20" width="12" height="88" rx="4"/>
      <rect fill="{WD}" x="38" y="16" width="52" height="10" rx="3"/>
      <g transform="rotate(-18 96 70)">
        <rect fill="{CR}" x="88" y="28" width="10" height="52" rx="4"/>
        <rect fill="{WD}" x="89" y="78" width="8" height="18" rx="3"/>
      </g>
    '''),
}


def preview(names: list[str]) -> None:
    from PIL import Image

    cols = 8
    rows = (len(names) + cols - 1) // cols
    gap, cell = 16, 256 + 16
    sheet = Image.new("RGBA", (cols * cell + gap, rows * cell + gap), (247, 248, 250, 255))
    for i, name in enumerate(names):
        im = Image.open(OUT / f"{name}.png")
        sheet.paste(im, (gap + (i % cols) * cell, gap + (i // cols) * cell), im)
    sheet.save(OUT / "_preview.png")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.png"):
        old.unlink()
    names = list(ICONS)
    for name, markup in ICONS.items():
        rasterize(markup, OUT / f"{name}.png")
        print(name)
    preview(names)


if __name__ == "__main__":
    main()
