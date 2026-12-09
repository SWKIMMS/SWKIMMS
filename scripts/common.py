"""Shared themes, fonts and SVG helpers for the profile generators.

Every SVG is shown through <img>, so it cannot load external fonts or scripts.
Fonts are embedded per file, subset to exactly the glyphs that file uses.
"""
import base64
import html
import io
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
DATA = ROOT / "data"
FONTS = ROOT / "fonts"

W = 1200  # every plate is 1200 wide so they line up in the README column

ISO_X = 0.8660254  # cos 30
ISO_Y = 0.5        # sin 30


def mix(c1: str, c2: str, t: float) -> str:
    a = [int(c1[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(c2[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(a, b))


# dark: the swkimms.github.io palette. light: the same structure on a paper ground.
THEMES = {
    "dark": dict(
        bg="#0b0e12", surface="#171b20", raised="#1f252c", line="#232a32",
        ink="#edf1f4", muted="#98a3ad", soft="#5f6b76",
        accent="#7df9b8", accent_ink="#7df9b8", accent_l="#3f9b74", accent_r="#276149",
        top_lo=mix("#2f3843", "#98a4b1", .45), top_hi=mix("#98a4b1", "#edf1f4", .35),
        side_l="#2f3843", side_r=mix("#2f3843", "#0f1114", .45), plate="#14181c",
        key_top="#232b34", key_front="#11161c", key_edge="#36414d", case_top="#151b21", case_front="#0c1014", case_edge="#2b343e",
    ),
    "light": dict(
        bg="#f3f5f7", surface="#e8ecef", raised="#dde2e7", line="#d3d9df",
        ink="#111417", muted="#56616b", soft="#8f99a2",
        accent="#7df9b8", accent_ink="#0b8a57", accent_l="#4fcf92", accent_r="#2fa771",
        top_lo="#d3d9df", top_hi="#ffffff",
        side_l="#aab4bd", side_r="#8b96a0", plate="#e4e8ec",
        key_top="#ffffff", key_front="#c3cbd3", key_edge="#ffffff", case_top="#dfe4e9", case_front="#c9d0d7", case_edge="#fbfcfd",
    ),
}

_FONT_FILES = {("Disp", 600): "disp.woff", ("Mono", 400): "mono.woff", ("Mono", 700): "mono-bold.woff"}
_cache: dict = {}


def _subset_b64(file: str, text: str) -> str:
    key = (file, text)
    if key not in _cache:
        from fontTools import subset
        from fontTools.ttLib import TTFont
        font = TTFont(FONTS / file)
        opts = subset.Options()
        opts.flavor = "woff"
        opts.layout_features = ["kern"]
        opts.notdef_outline = True
        sub = subset.Subsetter(opts)
        sub.populate(text=text)
        sub.subset(font)
        buf = io.BytesIO()
        font.flavor = "woff"
        font.save(buf)
        _cache[key] = base64.b64encode(buf.getvalue()).decode()
    return _cache[key]


def _font_css(body: str) -> str:
    """@font-face rules for the families used in body, subset to the glyphs in its <text>."""
    texts = re.findall(r"<text\b[^>]*>(.*?)</text>", body, re.S)
    chars = "".join(sorted(set(html.unescape(re.sub(r"<[^>]+>", "", "".join(texts)))))) or " "
    css = []
    used = {"Disp": ' class="d' in body or 'class="d ' in body or "Disp" in body,
            "Mono": ' class="m' in body}
    for (fam, wt), file in _FONT_FILES.items():
        if used.get(fam):
            css.append(f"@font-face{{font-family:{fam};font-weight:{wt};"
                       f"src:url(data:font/woff;base64,{_subset_b64(file, chars)}) format('woff')}}")
    return "".join(css)


BASE_CSS = """
.d{font-family:Disp,'Barlow Condensed','Arial Narrow',sans-serif;font-weight:600}
.m{font-family:Mono,ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:400}
.b{font-weight:700}
.s{font-size:12px;letter-spacing:1.6px}
.blink{animation:blink 1.2s steps(2,start) infinite}
@keyframes blink{to{visibility:hidden}}
"""


def svg(h: float, body: str, label: str, css: str = "", w: float = W) -> str:
    style = _font_css(body) + BASE_CSS + css
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
            f'viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{esc(label)}">'
            f"<title>{esc(label)}</title><style>{style}</style>{body}</svg>")


def text_w(s: str, size: float, file: str = "disp.woff") -> float:
    """Advance width of s in px (no kerning), for laying out labels."""
    key = ("metrics", file)
    if key not in _cache:
        from fontTools.ttLib import TTFont
        f = TTFont(FONTS / file)
        _cache[key] = (f.getBestCmap(), f["hmtx"], f["head"].unitsPerEm)
    cmap, hmtx, upm = _cache[key]
    return sum(hmtx[cmap[ord(c)]][0] for c in s if ord(c) in cmap) / upm * size


def esc(s: str) -> str:
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def cross(x: float, y: float, c: str, r: float = 6) -> str:
    """VOID-style '+' registration mark."""
    return f'<path d="M{x - r:g} {y:g}H{x + r:g}M{x:g} {y - r:g}V{y + r:g}" stroke="{c}" stroke-width="1"/>'


def frame(t: dict, h: float, left: str = "", right: str = "", strip: bool = True, w: float = W) -> str:
    """Plate background with a hairline frame and an optional label strip at y=64 (same frame as the live hero)."""
    out = [f'<rect width="{w}" height="{h}" fill="{t["bg"]}"/>',
           f'<rect x="20.5" y="20.5" width="{w - 41}" height="{h - 41}" fill="none" stroke="{t["line"]}"/>']
    if strip:
        out.append(f'<g class="meta"><path d="M20 64.5H{w - 20}" stroke="{t["line"]}"/>'
                   f'<text x="44" y="48" class="m s" fill="{t["muted"]}">{left}</text>'
                   f'<text x="{w - 44}" y="48" class="m s" fill="{t["muted"]}" text-anchor="end">{right}</text></g>')
    return "".join(out)


def add_fonts(svg_text: str) -> str:
    """Fill the /*FONTS*/ placeholder of an SVG written elsewhere (the node key builder)."""
    return svg_text.replace("/*FONTS*/", _font_css(svg_text), 1)


def sep(t: dict) -> str:
    """Dim separator for label strings."""
    return f'<tspan fill="{t["soft"]}">·</tspan>'


def write(name: str, content: str) -> None:
    path = ASSETS / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content)
    print(f"  {path.relative_to(ROOT)}  {len(content) / 1024:.0f} KB")
