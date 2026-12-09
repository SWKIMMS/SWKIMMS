"""Five isometric keycaps, one per pattern. Each is its own image so each can link to
its own pre-filled issue. Every key idles by pressing itself in its own rhythm, so the
row looks like it is being played; the key whose pattern FIG.01 is playing is lit."""
import math

from common import ISO_X, ISO_Y, THEMES, mix, svg, write
from hero import key_press
from patterns import ORDER, PATTERNS, current, load_state

KW, KH = 240, 236
CX, CY = 120, 128        # key footprint centre
S = 72                   # key half-diagonal
UP, TRAVEL = 38, 13      # key height, press depth
FPS = 20


def rhombus(s: float, dy: float = 0) -> str:
    w, d = s * ISO_X, s * ISO_Y
    return f"M0 {dy - d:.1f}L{w:.1f} {dy:.1f}L0 {dy + d:.1f}L{-w:.1f} {dy:.1f}Z"


def legend(p: dict, color: str) -> str:
    """Rhythm pictogram printed on the key top, laid into the isometric plane."""
    starts = [b[0] for b in p["bursts"]]
    ends = [b[0] + b[1] for b in p["bursts"]]
    w0, w1 = min(starts) - 0.05, max(ends) + 0.05
    length = 46
    bars = []
    for start, dur, amp in p["bursts"]:
        x = -length / 2 + length * (start - w0) / (w1 - w0)
        bw = max(3.2, length * dur / (w1 - w0))
        hh = 6 + 14 * amp
        bars.append(f'<rect x="{x:.1f}" y="{-hh / 2:.1f}" width="{bw:.1f}" height="{hh:.1f}" fill="{color}"/>')
    # u axis along the down-right edge, v axis along the down-left edge
    return f'<g transform="matrix({ISO_X} {ISO_Y} {-ISO_X} {ISO_Y} 0 0)">{"".join(bars)}</g>'


def build(theme: str, name: str, state: dict, idx: int) -> str:
    t = THEMES[theme]
    p = PATTERNS[name]
    lit = state["total"] > 0 and current(state) == name
    P = p["period"]
    n = round(P * FPS)
    ts = [P * k / n for k in range(n + 1)]
    travel = [TRAVEL * max(st * key_press((tt - t0) % P) for t0, st in p["presses"]) for tt in ts]
    hs = [UP - v for v in travel]
    begin = f'begin="{-idx * 0.37:.2f}s"'
    dur = f'dur="{P}s" repeatCount="indefinite"'
    if lit:
        top, dish, sl, sr, mark = t["accent"], mix(t["accent"], "#ffffff", .25), t["accent_l"], t["accent_r"], "#0f1114"
    else:
        top, dish, sl, sr, mark = t["top_lo"], mix(t["top_lo"], t["top_hi"], .35), t["side_l"], t["side_r"], t["bg"] if theme == "dark" else t["ink"]
    w, d = S * ISO_X, S * ISO_Y
    sk = lambda a: f"translate({CX} {CY + d:.1f}) skewY({a}) scale(1 -1)"
    # switch plate under the key
    pw, pd = (S + 22) * ISO_X, (S + 22) * ISO_Y
    plate = (f'<path d="M{CX - pw:.1f} {CY + 4}L{CX:.1f} {CY + 4 + pd:.1f}L{CX + pw:.1f} {CY + 4}V{CY + 12}'
             f'L{CX:.1f} {CY + 12 + pd:.1f}L{CX - pw:.1f} {CY + 12}Z" fill="{t["side_r"]}"/>'
             f'<path d="M{CX:.1f} {CY + 4 - pd:.1f}L{CX + pw:.1f} {CY + 4}L{CX:.1f} {CY + 4 + pd:.1f}L{CX - pw:.1f} {CY + 4}Z" '
             f'fill="{t["raised"]}" stroke="{t["line"]}"/>'
             f'<circle cx="{CX + pw - 26:.1f}" cy="{CY + 4:.1f}" r="3.2" fill="{t["accent_ink"] if lit else t["soft"]}"'
             f'{" class=\"blink\"" if lit else ""}/>')
    hv = ";".join(f"{h:.1f}" for h in hs)
    tv = ";".join(f"0 {-h:.1f}" for h in hs)
    key = (
        f'<defs><rect id="k" width="{w:.1f}" height="{UP}"><animate attributeName="height" values="{hv}" {begin} {dur}/></rect></defs>'
        f'<use href="#k" xlink:href="#k" x="{-w:.1f}" transform="{sk(30)}" fill="{sl}"/>'
        f'<use href="#k" xlink:href="#k" transform="{sk(-30)}" fill="{sr}"/>'
        f'<g transform="translate({CX} {CY})"><g transform="translate(0 {-UP})">'
        f'<animateTransform attributeName="transform" type="translate" values="{tv}" {begin} {dur}/>'
        f'<path d="{rhombus(S)}" fill="{top}"/>'
        f'<path d="{rhombus(S * 0.78, -2)}" fill="{dish}"/>'
        f'<g transform="translate(0 -2)">{legend(p, mark)}</g></g></g>')
    label_c = t["accent_ink"] if lit else t["ink"]
    body = (f'{plate}{key}'
            f'<text x="{CX}" y="{KH - 22}" class="d" font-size="34" fill="{label_c}" text-anchor="middle" '
            f'letter-spacing=".5">{p["label"]}</text>')
    return svg(KH, body, f"Key: send a {p['label']} pulse ({p['note']})", w=KW)


def main(state: dict | None = None, out_dir: str = "") -> None:
    state = state or load_state()
    for theme in THEMES:
        for i, name in enumerate(ORDER):
            write(f"{out_dir}key-{name}-{theme}.svg", build(theme, name, state, i))


if __name__ == "__main__":
    main()
