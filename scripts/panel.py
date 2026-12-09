"""FIG.02: how to send a pulse, the drive signal of the pattern now playing, and counts.

Only counts are shown; no visitor names are stored or drawn.
"""
import math

from common import THEMES, cross, frame, sep, svg, write
from patterns import ORDER, PATTERNS, current, load_state

H = 400
SX0, SX1, SY0, SY1 = 634, 1156, 92, 232   # oscilloscope box
CY0, CY1 = 262, 360                        # counts row


def envelope(p: dict, t: float) -> float:
    """Actuator drive envelope: 8 ms attack, hold, ~35 ms ring-down (an LRA does not stop instantly)."""
    v = 0.0
    for start, dur, amp in p["bursts"]:
        tau = t - start
        if tau < 0:
            continue
        if tau < 0.008:
            e = tau / 0.008
        elif tau < dur:
            e = 1.0
        else:
            e = math.exp(-(tau - dur) / 0.035)
        v = max(v, amp * e)
    return v


def scope(t: dict, p: dict) -> str:
    starts = [b[0] for b in p["bursts"]]
    ends = [b[0] + b[1] for b in p["bursts"]]
    w0, w1 = max(0.0, min(starts) - 0.18), max(ends) + 0.32
    span = w1 - w0
    width, mid, half = SX1 - SX0, (SY0 + SY1) / 2, (SY1 - SY0) / 2 - 10
    grid = "".join(f"M{x:.1f} {SY0}V{SY1}" for x in [SX0 + width * k / 10 for k in range(1, 10)])
    grid += "".join(f"M{SX0} {y:.1f}H{SX1}" for y in [SY0 + (SY1 - SY0) * k / 4 for k in (1, 3)])
    pts, env_top, env_bot = [], [], []
    for px in range(0, width + 1):
        tt = w0 + span * px / width
        e = envelope(p, tt)
        pts.append(f"{SX0 + px} {mid - half * e * math.sin(px * 2 * math.pi / 5.2):.1f}")
        if px % 3 == 0:
            env_top.append(f"{SX0 + px} {mid - half * e:.1f}")
            env_bot.append(f"{SX0 + px} {mid + half * e:.1f}")
    P = p["period"]
    a, b = w0 / P, w1 / P
    kt = f'keyTimes="0;{a:.4f};{b:.4f};1"'
    playhead = (
        f'<line x1="{SX0}" y1="{SY0}" x2="{SX0}" y2="{SY1}" stroke="{t["accent_ink"]}" stroke-width="1.5">'
        f'<animateTransform attributeName="transform" type="translate" values="0 0;0 0;{width} 0;{width} 0" {kt} '
        f'dur="{P}s" repeatCount="indefinite"/>'
        f'<animate attributeName="opacity" values="0;1;0;0" {kt} calcMode="discrete" dur="{P}s" repeatCount="indefinite"/></line>')
    ticks = "".join(
        f'<text x="{SX0 + width * k / 4:.1f}" y="{SY1 + 18}" class="m" font-size="11" fill="{t["soft"]}" '
        f'text-anchor="{"start" if k == 0 else "end" if k == 4 else "middle"}">'
        f'{round(span * k / 4 * 100) * 10}{" ms" if k == 4 else ""}</text>'
        for k in range(5))
    return (
        f'<g class="scope"><rect x="{SX0}" y="{SY0}" width="{width}" height="{SY1 - SY0}" fill="{t["plate"]}" stroke="{t["line"]}"/>'
        f'<path d="{grid}" stroke="{t["line"]}" stroke-dasharray="2 4"/>'
        f'<path d="M{SX0} {mid}H{SX1}" stroke="{t["line"]}"/>'
        f'<polyline points="{" ".join(env_top)}" fill="none" stroke="{t["soft"]}" stroke-dasharray="3 3"/>'
        f'<polyline points="{" ".join(env_bot)}" fill="none" stroke="{t["soft"]}" stroke-dasharray="3 3"/>'
        f'<polyline points="{" ".join(pts)}" fill="none" stroke="{t["accent_ink"]}" stroke-width="1.2"/>'
        f'{playhead}<g class="meta">{ticks}<text x="{SX0 + 10}" y="{SY1 - 10}" class="m" font-size="10.5" '
        f'fill="{t["soft"]}">LRA · 175 Hz DRIVE</text></g></g>')


def counts(t: dict, state: dict, playing: str) -> str:
    cells = ORDER + ["total"]
    cw = (SX1 - SX0) / len(cells)
    out = [f'<path d="M{SX0} {CY0}H{SX1}M{SX0} {CY1}H{SX1}" stroke="{t["line"]}"/>']
    for k, name in enumerate(cells):
        x = SX0 + cw * k
        if k:
            out.append(f'<path d="M{x:.1f} {CY0 + 12}V{CY1 - 12}" stroke="{t["line"]}"/>')
        n = state["total"] if name == "total" else state["counts"][name]
        label = "TOTAL" if name == "total" else PATTERNS[name]["label"]
        hot = name == playing and state["total"] > 0
        color = t["accent_ink"] if hot else t["ink"] if name == "total" or n else t["soft"]
        out.append(
            f'<text x="{x + cw / 2:.1f}" y="{CY0 + 56}" class="d" font-size="44" fill="{color}" '
            f'text-anchor="middle">{n:03d}</text>'
            f'<text x="{x + cw / 2:.1f}" y="{CY0 + 80}" class="m" font-size="10.5" letter-spacing="1" '
            f'fill="{t["accent_ink"] if hot else t["muted"]}" text-anchor="middle">{label}</text>')
    return f'<g class="counts">{"".join(out)}</g>'


CSS = """
@media (max-width:640px){
 .meta,.steps,.scope{display:none}
 .title{transform:translate(-23px,-94px) scale(1.45)}
 .counts{transform:translate(-1101px,-306px) scale(1.9)}
}
"""


def build(theme: str, state: dict) -> str:
    t = THEMES[theme]
    playing = current(state)
    p = PATTERNS[playing]
    head = "NOW PLAYING" if state["total"] else "DEFAULT"
    steps = [
        ("01", "pick a pattern on the keys below"),
        ("02", "submit the issue that opens"),
        ("03", "FIG.01 replays it within ~1 min"),
    ]
    step_svg = "".join(
        f'<text x="56" y="{224 + 26 * k}" class="m" font-size="15" fill="{t["muted"]}">'
        f'<tspan fill="{t["soft"]}">{n}</tspan>  {s}</text>' for k, (n, s) in enumerate(steps))
    body = f"""{frame(t, H, f'FIG.02 ─ SEND A PULSE', f'VISITOR INPUT {sep(t)} COUNTS ONLY')}
<g class="meta"><path d="M610.5 64V{H - 20}" stroke="{t['line']}"/>{cross(610.5, 64.5, t['muted'])}{cross(610.5, H - 20.5, t['muted'])}</g>
<text x="52" y="168" class="d title" font-size="88" fill="{t['ink']}">PRESS A KEY<tspan fill="{t['accent_ink']}">.</tspan></text>
<g class="steps">{step_svg}
<text x="56" y="{H - 45}" class="m s" fill="{t['soft']}">ONE PULSE PER PERSON PER 10 MIN</text></g>
{scope(t, p)}
<text x="{SX0}" y="{SY0 - 10}" class="m s meta" fill="{t['muted']}">{head} <tspan fill="{t['ink']}">{p['label']}</tspan> ─ {p['note']}</text>
{counts(t, state, playing)}"""
    return svg(H, body, f"FIG.02 Send a pulse. Now playing {p['label']}. {state['total']} pulses received.", CSS)


def main(state: dict | None = None, out_dir: str = "") -> None:
    state = state or load_state()
    for theme in THEMES:
        write(f"{out_dir}pulse-{theme}.svg", build(theme, state))


if __name__ == "__main__":
    main()
