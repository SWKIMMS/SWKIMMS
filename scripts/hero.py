"""FIG.01: title block + an isometric column field.

One raised mint key is pressed by a cursor; each press sends a ripple through the
field. The press rhythm is whatever pattern the last visitor sent (FIG.02), so the
hero changes when someone 'touches' the profile. Pure SMIL, so it animates inside a
GitHub README; narrow renders switch layout through a media query in the SVG.
"""
import math

from common import ISO_X, ISO_Y, THEMES, cross, frame, mix, sep, svg, write
from patterns import PATTERNS, current, load_state

H = 440
N = 9
CELL = 30            # half-diagonal of a grid cell
FILL = 0.84          # column footprint inside its cell
OX, OY = 905, 128    # screen position of cell (0, 0)
KEY = (4, 4)
V = 3.0              # ripple speed, cells per second
AMP = 56
KEY_UP, KEY_DEPTH = 84, 30


def cell_xy(i: int, j: int) -> tuple[float, float]:
    return OX + (i - j) * CELL * ISO_X, OY + (i + j) * CELL * ISO_Y


def pulse(tau: float) -> float:
    """Height response of a column tau seconds after the wavefront reaches it: crest, then a shallow trough."""
    return math.exp(-((tau - 0.22) / 0.15) ** 2) - 0.32 * math.exp(-((tau - 0.55) / 0.17) ** 2)


def key_press(tau: float) -> float:
    """Key travel 0..1: quick down, slower return."""
    if tau < 0.06:
        return tau / 0.06
    if tau < 0.30:
        return 1 - (tau - 0.06) / 0.24
    return 0.0


def samples(p: dict) -> list[float]:
    k = round(p["period"] * p["fps"])
    return [p["period"] * n / k for n in range(k + 1)]


def anim(attr: str, values: list[str], dur: float, kind: str = "animate", extra: str = "") -> str:
    return (f'<{kind} attributeName="{attr}" {extra}values="{";".join(values)}" '
            f'dur="{dur}s" repeatCount="indefinite"/>')


def column(t: dict, p: dict, i: int, j: int, ts: list[float]) -> str:
    cx, cy = cell_xy(i, j)
    s = CELL * FILL
    w, d = s * ISO_X, s * ISO_Y
    P = p["period"]
    cid = f"c{i}{j}"
    if (i, j) == KEY:
        hs = [KEY_UP - KEY_DEPTH * max(st * key_press((tt - t0) % P) for t0, st in p["presses"]) for tt in ts]
        top = [t["accent"]] * len(ts)
        side_l, side_r = t["accent_l"], t["accent_r"]
    else:
        dist = math.hypot(i - KEY[0], j - KEY[1])
        base = 15 + 9 * (0.5 + 0.5 * math.sin(i * 0.9 + j * 0.4))
        gain = AMP * math.exp(-dist / 7)
        hs, top = [], []
        for tt in ts:
            r = sum(st * pulse((tt - t0 - dist / V) % P) for t0, st in p["presses"])
            # slow ambient swell so the field never sits dead between presses
            amb = 4.5 * math.sin(2 * math.pi * tt / P - (i * 0.55 + j * 0.35))
            hs.append(max(3.0, base + amb + gain * r))
            k = r * gain / (AMP * 0.75)
            top.append(mix(t["top_lo"], t["top_hi"], min(k, 1)) if k >= 0 else mix(t["top_lo"], t["side_l"], min(-k, 1)))
        side_l, side_r = t["side_l"], t["side_r"]
    h0 = hs[0]
    fill_anim = anim("fill", top, P) if len(set(top)) > 1 else ""
    sk = lambda a: f"translate({cx:.1f} {cy + d:.1f}) skewY({a}) scale(1 -1)"
    return (
        f'<defs><rect id="{cid}" width="{w:.1f}" height="{h0:.1f}">'
        f'{anim("height", [f"{h:.1f}" for h in hs], P)}</rect></defs>'
        f'<use href="#{cid}" xlink:href="#{cid}" x="{-w:.1f}" transform="{sk(30)}" fill="{side_l}"/>'
        f'<use href="#{cid}" xlink:href="#{cid}" transform="{sk(-30)}" fill="{side_r}"/>'
        f'<g transform="translate({cx:.1f} {cy:.1f})">'
        f'<path d="M0 {-d:.1f}L{w:.1f} 0L0 {d:.1f}L{-w:.1f} 0Z" fill="{top[0]}" transform="translate(0 {-h0:.1f})">'
        f'{anim("transform", [f"0 {-h:.1f}" for h in hs], P, "animateTransform", "type=\"translate\" ")}'
        f'{fill_anim}</path></g>'
    )


def overlay(t: dict, p: dict, ts: list[float]) -> str:
    P = p["period"]
    cx, cy = cell_xy(*KEY)
    out = []
    # rings: one per strong press, drawn around the column tops
    for t0, st in p["presses"]:
        if st < 0.5:
            continue
        rd = min(1.8, P - t0 - 0.05)
        r = V * rd
        a, b = t0 / P, (t0 + rd) / P
        kt = f'keyTimes="0;{a:.4f};{a + 0.001:.4f};{b:.4f};1" '
        rx, ry = r * math.sqrt(2) * CELL * ISO_X, r * math.sqrt(2) * CELL * ISO_Y
        out.append(
            f'<ellipse cx="{cx:.1f}" cy="{cy - 24:.1f}" rx="0" ry="0" fill="none" stroke="{t["accent_ink"]}" '
            f'stroke-width="1.3" opacity="0">'
            f'{anim("rx", ["0", "0", "0", f"{rx:.1f}", f"{rx:.1f}"], P, extra=kt)}'
            f'{anim("ry", ["0", "0", "0", f"{ry:.1f}", f"{ry:.1f}"], P, extra=kt)}'
            f'{anim("opacity", ["0", "0", f"{0.9 * st:.2f}", "0", "0"], P, extra=kt)}</ellipse>')
    # cursor rides the key top
    travel = [KEY_DEPTH * max(st * key_press((tt - t0) % P) for t0, st in p["presses"]) for tt in ts]
    ky = cy - KEY_UP
    out.append(
        f'<g transform="translate({cx + 2:.1f} {ky - 6:.1f})"><g>'
        f'{anim("transform", [f"0 {v:.1f}" for v in travel], P, "animateTransform", "type=\"translate\" ")}'
        f'<path d="M0 0L0 19L5 14.5L8.5 22L11.5 20.5L8 13.5L14.5 13.5Z" fill="{t["ink"]}" '
        f'stroke="{t["bg"]}" stroke-width="1.2" stroke-linejoin="round"/></g></g>'
        f'<g class="meta"><path d="M{cx + 22:.1f} {ky - 2:.1f}L{cx + 58:.1f} {ky - 38:.1f}H{cx + 112:.1f}" '
        f'fill="none" stroke="{t["soft"]}"/>'
        f'<text x="{cx + 118:.1f}" y="{ky - 34:.1f}" class="m s" fill="{t["muted"]}">PRESS {sep(t)} {p["label"]}</text></g>')
    return "".join(out)


CSS = """
@media (max-width:640px){
 .meta,.sub2{display:none}
 .title{transform:translate(-26px,-77px) scale(1.5)}
 .sub{transform:translate(-60px,-254px) scale(2)}
 .field{opacity:.32;transform:translate(60px,40px)}
}
"""


def build(theme: str, state: dict) -> str:
    t = THEMES[theme]
    name = current(state)
    p = PATTERNS[name]
    ts = samples(p)
    order = sorted(((i, j) for i in range(N) for j in range(N)), key=lambda q: (q[0] + q[1], q[0]))
    field = "".join(column(t, p, i, j, ts) for i, j in order) + overlay(t, p, ts)
    total = state["total"]
    status = (f'LAST PULSE <tspan fill="{t["muted"]}">─ {p["label"]} · {total} received so far</tspan>' if total
              else f'NO PULSES YET <tspan fill="{t["muted"]}">─ press a key below ↓</tspan>')
    body = f"""{frame(t, H, f'SWKIMMS {sep(t)} PROFILE {sep(t)} 2026', '37.297°N 126.835°E', ruler=True)}
<g class="meta"><path d="M610.5 64V{H - 20}" stroke="{t['line']}"/>{cross(610.5, 64.5, t['muted'])}{cross(610.5, H - 20.5, t['muted'])}
<text x="634" y="48" class="m s" fill="{t['muted']}">FIG.01 ─ RIPPLE FIELD {N}×{N}</text>
<text x="1156" y="{H - 40}" class="m s" fill="{t['soft']}" text-anchor="end">PATTERN {p['label']} · LOOP {p['period']}s</text></g>
<g class="field">{field}</g>
<g class="title">
<text x="52" y="178" class="d" font-size="104" fill="{t['ink']}">TOUCH IS</text>
<text x="52" y="272" class="d" font-size="104" fill="{t['ink']}">AN INTERFACE<tspan fill="{t['accent_ink']}">.</tspan></text>
</g>
<g class="sub">
<text x="56" y="322" class="m" font-size="15" fill="{t['muted']}">HRI · HAPTICS · INTERACTION PROTOTYPING</text>
<text x="56" y="346" class="m sub2" font-size="15" fill="{t['soft']}">building things people can feel.</text>
</g>
<g class="meta"><circle cx="61" cy="{H - 50}" r="4.5" fill="{t['accent_ink']}" class="blink"/>
<text x="76" y="{H - 45}" class="m s" fill="{t['ink']}">{status}</text></g>"""
    return svg(H, body, f"FIG.01 Touch is an interface. HRI, haptics and interaction prototyping. "
                        f"Ripple field playing the {p['label']} pattern.", CSS)


def main(state: dict | None = None, out_dir: str = "") -> None:
    state = state or load_state()
    for theme in THEMES:
        write(f"{out_dir}hero-{theme}.svg", build(theme, state))


if __name__ == "__main__":
    main()
