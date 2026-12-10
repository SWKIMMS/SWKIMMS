"""Static plates: TAB.01 work ledger (one linked image per row), TAB.02 achievements,
and the end-of-file footer. Content lives in WORK / ACHIEVEMENTS below."""
import math

from common import ISO_X, ISO_Y, THEMES, frame, mix, sep, svg, write, text_w, esc

WORK = [
    dict(name="HRI-HAPTICS-PAPER-NOTES", kind="RESEARCH", where="GITHUB",
         note="reading system for HRI + haptics papers, topic maps, prototype questions",
         url="https://github.com/SWKIMMS/hri-haptics-paper-notes"),
    dict(name="HRI-HAPTICS-PROTOTYPE-LAB", kind="RESEARCH", where="GITHUB",
         note="small web prototypes for haptic cue patterns and feedback timing",
         url="https://github.com/SWKIMMS/hri-haptics-prototype-lab"),
    dict(name="VOID", kind="WEB", where="HYVOID.KR",
         note="site for ERICA's first idea hackathon: three.js hero, schedule, teams",
         url="https://hyvoid.kr/"),
    dict(name="ECL CHEER CONQUEST", kind="GAME", where="EVENT · 12.02",
         note="live cheer-map game for ERICA Champions League · Workers + SSE",
         url=None),
    dict(name="ERICA-ESPORTS-ARENA", kind="WEB", where="PRIVATE",
         note="Next.js event portal with pages, admin flows and visual structure",
         url=None),
]

ACHIEVEMENTS = [
    dict(name="QUICKDRAW", note=["issue opened and closed", "in 16 seconds"]),
    dict(name="YOLO", note=["documentation-only PR", "merged without review"]),
    dict(name="PULL SHARK", note=["four authored pull requests", "merged into main"]),
]
ACHIEVEMENTS_URL = "https://github.com/SWKIMMS?tab=achievements"


def mini_field(t: dict, x0: float, y0: float, seed: int, n: int = 3, cell: float = 11) -> str:
    """A tiny n×n column field with a slow wave: the hero motif as a row marker."""
    out = []
    period = 3.6 + seed * 0.4
    for i, j in sorted(((i, j) for i in range(n) for j in range(n)), key=lambda q: (q[0] + q[1], q[0])):
        cx, cy = x0 + (i - j) * cell * ISO_X, y0 + (i + j) * cell * ISO_Y
        w, d = cell * 0.84 * ISO_X, cell * 0.84 * ISO_Y
        ph = (i * 0.7 + j * 0.45 + seed) % (2 * math.pi)
        hs = [6 + 9 * (0.5 + 0.5 * math.sin(2 * math.pi * k / 12 - ph)) for k in range(13)]
        hv = ";".join(f"{h:.1f}" for h in hs)
        tv = ";".join(f"0 {-h:.1f}" for h in hs)
        cid = f"m{seed}{i}{j}"
        sk = lambda a: f"translate({cx:.1f} {cy + d:.1f}) skewY({a}) scale(1 -1)"
        lit = (i, j) == (n - 1, n - 1) and seed == 0
        out.append(
            f'<defs><rect id="{cid}" width="{w:.1f}" height="{hs[0]:.1f}">'
            f'<animate attributeName="height" values="{hv}" dur="{period}s" repeatCount="indefinite"/></rect></defs>'
            f'<use href="#{cid}" xlink:href="#{cid}" x="{-w:.1f}" transform="{sk(30)}" fill="{t["side_l"]}"/>'
            f'<use href="#{cid}" xlink:href="#{cid}" transform="{sk(-30)}" fill="{t["side_r"]}"/>'
            f'<path d="M{cx:.1f} {cy - d:.1f}L{cx + w:.1f} {cy:.1f}L{cx:.1f} {cy + d:.1f}L{cx - w:.1f} {cy:.1f}Z" '
            f'fill="{t["top_lo"]}" transform="translate(0 {-hs[0]:.1f})">'
            f'<animateTransform attributeName="transform" type="translate" values="{tv}" dur="{period}s" '
            f'repeatCount="indefinite"/></path>')
    return "".join(out)


def work_head(theme: str) -> str:
    t = THEMES[theme]
    h = 150
    body = (f"{frame(t, h, f'WORK', f'{len(WORK):02d} ENTRIES {sep(t)} ↗ = LINK')}"
            f'<text x="52" y="126" class="d title" font-size="58" fill="{t["ink"]}">SELECTED WORK<tspan fill="{t["accent_ink"]}">.</tspan></text>'
            f'<g class="meta"><text x="760" y="120" class="m s" fill="{t["soft"]}">TYPE</text>'
            f'<text x="1156" y="120" class="m s" fill="{t["soft"]}" text-anchor="end">WHERE</text></g>')
    return svg(h, body, "Selected work", ".title{} @media (max-width:640px){.meta{display:none}.title{transform:translate(-26px,-80px) scale(1.5)}}")


def work_row(theme: str, k: int) -> str:
    t = THEMES[theme]
    item = WORK[k]
    h = 120
    where_c = t["soft"] if item["url"] is None else t["ink"]
    arrow = "" if item["url"] is None else f' <tspan fill="{t["accent_ink"]}">↗</tspan>'
    tag_w = 12 + 8.8 * len(item["kind"])
    body = (
        f"{frame(t, h, strip=False)}"
        f'<text x="52" y="78" class="d num" font-size="40" fill="{t["soft"]}">{k + 1:02d}</text>'
        f'<g class="mf">{mini_field(t, 138, 46, k)}</g>'
        f'<text x="196" y="66" class="d name" font-size="40" fill="{t["ink"]}" letter-spacing=".3">{item["name"]}</text>'
        f'<text x="198" y="92" class="m meta" font-size="14" fill="{t["muted"]}">{item["note"]}</text>'
        f'<g class="meta"><rect x="760.5" y="45.5" width="{tag_w:.0f}" height="26" fill="none" stroke="{t["line"]}"/>'
        f'<text x="{760 + tag_w / 2:.1f}" y="63" class="m s" fill="{t["muted"]}" text-anchor="middle">{item["kind"]}</text></g>'
        f'<text x="1156" y="64" class="m s where" fill="{where_c}" text-anchor="end">{item["where"]}{arrow}</text>')
    css = ("@media (max-width:640px){.meta{display:none}"
           ".name{transform:translate(-120px,-34px) scale(1.6)}.num{transform:translate(-14px,-22px) scale(1.4)}"
           ".mf{display:none}.where{transform:translate(-1150px,-56px) scale(2)}}")
    label = f"{k + 1:02d} {item['name']}: {item['note']}" + ("" if item["url"] else " (private repository)")
    return svg(h, body, label, css)


def achievements(theme: str) -> str:
    t = THEMES[theme]
    h = 312
    cw = (1200 - 104) / 3
    cells = []
    for k, a in enumerate(ACHIEVEMENTS):
        x = 52 + cw * k
        # podium of k+1 stacked blocks as the cell glyph
        gx, gy = x + cw - 70, 150
        glyph = ""
        for lvl in range(k + 1):
            cy = gy - lvl * 16
            w, d = 20 * ISO_X, 20 * ISO_Y
            top = t["accent"] if lvl == k else t["top_lo"]
            sl = t["accent_l"] if lvl == k else t["side_l"]
            sr = t["accent_r"] if lvl == k else t["side_r"]
            glyph += (f'<path d="M{gx - w:.1f} {cy - 16:.1f}L{gx:.1f} {cy - 16 + d:.1f}V{cy + d:.1f}L{gx - w:.1f} {cy:.1f}Z" fill="{sl}"/>'
                      f'<path d="M{gx + w:.1f} {cy - 16:.1f}L{gx:.1f} {cy - 16 + d:.1f}V{cy + d:.1f}L{gx + w:.1f} {cy:.1f}Z" fill="{sr}"/>'
                      f'<path d="M{gx:.1f} {cy - 16 - d:.1f}L{gx + w:.1f} {cy - 16:.1f}L{gx:.1f} {cy - 16 + d:.1f}L{gx - w:.1f} {cy - 16:.1f}Z" fill="{top}"/>')
        if k:
            cells.append(f'<path d="M{x - 18:.1f} 96V{h - 52}" stroke="{t["line"]}"/>')
        cells.append(
            f'<text x="{x:.1f}" y="112" class="m s meta" fill="{t["soft"]}">A.{k + 1:02d}</text>'
            f'<text x="{x:.1f}" y="168" class="d nm{k}" font-size="50" fill="{t["ink"]}">{a["name"]}</text>'
            f'<text x="{x:.1f}" y="200" class="m meta" font-size="14" fill="{t["muted"]}">{a["note"][0]}</text>'
            f'<text x="{x:.1f}" y="220" class="m meta" font-size="14" fill="{t["muted"]}">{a["note"][1]}</text>'
            f'<g class="ea{k}"><circle cx="{x + 4:.1f}" cy="{h - 62:.1f}" r="4" fill="{t["accent_ink"]}"/>'
            f'<text x="{x + 16:.1f}" y="{h - 58:.1f}" class="m s" fill="{t["ink"]}">EARNED</text></g>'
            f'<g class="meta">{glyph}</g>')
    body = (f"{frame(t, h, f'ACHIEVEMENTS', f'{len(ACHIEVEMENTS)} EARNED {sep(t)} GITHUB ↗')}"
            + "".join(cells))
    xs = [52 + cw * k for k in range(3)]
    css = ("@media (max-width:640px){.meta{display:none}"
           + "".join(f".nm{k}{{transform:translate({-0.5 * x:.0f}px,-92px) scale(1.5)}}"
                     f".ea{k}{{transform:translate({-x:.0f}px,{196 - 2 * (h - 58):.0f}px) scale(2)}}"
                     for k, x in enumerate(xs))
           + "}")
    return svg(h, body, "Achievements: Quickdraw, YOLO, Pull Shark", css)


# robotics / ML first (legends lit in mint), then languages, then web
STACK = [["PYTORCH", "HUGGING FACE", "ROS 2", "LINUX"], ["PYTHON", "TYPESCRIPT", "JAVASCRIPT"],
         ["REACT", "NEXT.JS", "NODE.JS", "FIGMA"]]
STACK_NAMES = {"PYTORCH": "PyTorch", "ROS 2": "ROS 2", "TYPESCRIPT": "TypeScript", "JAVASCRIPT": "JavaScript",
               "NEXT.JS": "Next.js", "NODE.JS": "Node.js"}
NAME = "MINSEOK KIM"
FIELDS = ("COMPUTER SCIENCE", "PHYSICAL AI × HAPTICS × HRI")
INTRO = ["I study Computer Science and work with robots.",
         "Interested in Physical AI, haptics and human–robot interaction:",
         "giving robots a sense of touch, and people a reason to trust them."]
# phone layout: same words, shorter lines
INTRO_MOBILE = [INTRO[0], "Giving robots a sense of touch,", "and people a reason to trust them."]
# when each key is struck in the 6 s typing loop (row-major key index -> seconds)
TYPING = [0.75, 2.0, 3.6, 0.2, 4.8, 1.6, 2.7, 1.1, 4.3, 3.1, 5.4]


def about_text() -> str:
    """The intro as one paragraph, for alt text and the SVG label."""
    stack = ", ".join(STACK_NAMES.get(n, n.title()) for row in STACK for n in row)
    return (f"About: Hi, I'm Minseok Kim. {INTRO[0]} {INTRO[1]} {INTRO[2]} "
            f"Stack: {stack}.")


def about(theme: str) -> str:
    t = THEMES[theme]
    h = 352
    lead = (f'<text x="56" y="114" class="m" font-size="14" letter-spacing="2.4" fill="{t["accent_ink"]}">HELLO, I\'M</text>'
            f'<text x="51" y="184" class="d" font-size="80" fill="{t["ink"]}">{NAME}<tspan fill="{t["accent_ink"]}">.</tspan></text>'
            f'<text x="56" y="218" class="m" font-size="13.5" letter-spacing="1.4" fill="{t["muted"]}">{FIELDS[0]} '
            f'<tspan fill="{t["soft"]}">/</tspan> <tspan fill="{t["accent_ink"]}">{FIELDS[1]}</tspan></text>')
    desk = lead + "".join(
        f'<text x="56" y="{258 + 24 * k}" class="m" font-size="15" fill="{t["ink"] if k == 0 else t["muted"]}">{esc(line)}</text>'
        for k, line in enumerate(INTRO))
    mob = (f'<text x="48" y="122" class="d" font-size="100" fill="{t["ink"]}">HI, I\'M {NAME}<tspan fill="{t["accent_ink"]}">.</tspan></text>'
           f'<text x="54" y="176" class="m" font-size="32" letter-spacing="1" fill="{t["accent_ink"]}">{FIELDS[0]} · {FIELDS[1]}</text>'
           + "".join(f'<text x="54" y="{234 + 40 * k}" class="m" font-size="32" fill="{t["ink"] if k == 0 else t["muted"]}">{esc(line)}</text>'
                     for k, line in enumerate(INTRO_MOBILE)))
    # keycaps: top face + front lip, rows staggered like a keyboard; the first row (robotics / ML) is lit
    kh, lip, gap, row_h, fs, y0 = 34, 11, 10, 52, 19, 120
    widest = max(r * 22 + sum(text_w(n, fs) + 40 for n in row) + gap * (len(row) - 1) for r, row in enumerate(STACK))
    x0 = 1156 - 16 - widest
    keys, k = [], 0
    right = x0
    for r, row in enumerate(STACK):
        x = x0 + r * 22
        y = y0 + r * row_h
        lit = r == 0
        for name in row:
            wk = text_w(name, fs) + 40
            d = TYPING[k % len(TYPING)] - 6
            keys.append(
                f'<rect x="{x:.1f}" y="{y}" width="{wk:.1f}" height="{kh + lip}" rx="5" fill="{t["key_front"]}"/>'
                f'<g class="k" style="animation-delay:{d:.2f}s">'
                f'<rect class="kt" x="{x:.1f}" y="{y}" width="{wk:.1f}" height="{kh}" rx="5" fill="{t["key_top"]}" '
                f'stroke="{t["accent_ink"] if lit else t["key_edge"]}" stroke-width="{1 if lit else .8}" '
                f'stroke-opacity="{.55 if lit else 1}" style="animation-delay:{d:.2f}s"/>'
                f'<text class="d {"kla" if lit else "kl"}" x="{x + wk / 2:.1f}" y="{y + 24}" font-size="{fs}" '
                f'fill="{t["accent_ink"] if lit else t["ink"]}" text-anchor="middle" letter-spacing=".6" '
                f'style="animation-delay:{d:.2f}s">{name}</text></g>')
            x += wk + gap
            right = max(right, x - gap)
            k += 1
    cx0, cx1, cy0, cy1 = x0 - 16, right + 16, y0 - 14, y0 + 2 * row_h + kh + lip + 14
    case = (f'<rect x="{cx0}" y="{cy0}" width="{cx1 - cx0:.1f}" height="{cy1 - cy0 + 10}" rx="10" fill="{t["case_front"]}"/>'
            f'<rect x="{cx0}" y="{cy0}" width="{cx1 - cx0:.1f}" height="{cy1 - cy0}" rx="10" fill="{t["case_top"]}" stroke="{t["case_edge"]}" stroke-width=".8"/>'
            f'<path d="M{cx0 + 20} {cy1 + 5}H{cx0 + 70}" stroke="{t["accent_ink"]}" stroke-width="2" stroke-linecap="round" opacity=".85"/>')
    body = (f"{frame(t, h, 'ABOUT', 'STACK')}"
            f'<g class="desk">{desk}</g><g class="mob">{mob}</g><g class="stack">{case}{"".join(keys)}</g>')
    css = (f".mob{{display:none}}"
           f".k{{animation:kp 6s infinite}}.kt{{animation:kf 6s infinite}}"
           f".kl{{animation:kc 6s infinite}}.kla{{animation:ka 6s infinite}}"
           f"@keyframes kp{{0%,5%,100%{{transform:translateY(0)}}1.2%,3%{{transform:translateY(7px)}}}}"
           f"@keyframes kf{{0%,5%,100%{{fill:{t['key_top']}}}1.2%,3%{{fill:{t['accent']}}}}}"
           f"@keyframes kc{{0%,5%,100%{{fill:{t['ink']}}}1.2%,3%{{fill:#0b0e12}}}}"
           f"@keyframes ka{{0%,5%,100%{{fill:{t['accent_ink']}}}1.2%,3%{{fill:#0b0e12}}}}"
           "@media (max-width:640px){.meta,.stack,.desk{display:none}.mob{display:inline}}")
    return svg(h, body, about_text(), css)


PORTFOLIO_URL = "https://swkimms.github.io"


def portfolio(theme: str) -> str:
    """Link plate to the portfolio site: a small cube galaxy turning beside the title."""
    import random
    t = THEMES[theme]
    h = 230
    rnd = random.Random(20261210)
    sky = "#6cb6ff" if theme == "dark" else "#2f7fd8"
    amber = "#ffb86b" if theme == "dark" else "#d9822b"
    core = "#b9ffdc" if theme == "dark" else "#1f9d63"
    cx, cy = 968, 140
    rings = {0: [], 1: [], 2: []}
    for k in range(360):
        if k < 60:
            r = abs(rnd.gauss(0, 9))
            a = rnd.random() * 6.283
            col, sz = core, 3 + rnd.random() * 2.4
        else:
            arm = k % 2
            r = 12 + (rnd.random() ** 0.9) * 158
            a = arm * math.pi + r * 0.04 + rnd.gauss(0, 0.2 + r * 0.0012)
            u = min(1, r / 150)
            col = t["accent_ink"] if u < 0.35 else (sky if rnd.random() < 0.5 + u * 0.5 else t["accent_ink"])
            if rnd.random() < 0.06:
                col = amber
            sz = 3.2 + rnd.random() * 3.6
        x, y = r * math.cos(a), r * math.sin(a)
        ring = 0 if r < 40 else 1 if r < 95 else 2
        rings[ring].append(f'<rect x="{x - sz / 2:.1f}" y="{y - sz / 2:.1f}" width="{sz:.1f}" height="{sz:.1f}" fill="{col}" '
                           f'transform="rotate({rnd.random() * 90:.0f} {x:.1f} {y:.1f})"/>')
    spins = {0: 28, 1: 52, 2: 90}  # inner stars turn faster
    galaxy = "".join(
        f'<g>{"".join(rings[k])}<animateTransform attributeName="transform" type="rotate" from="0" to="360" '
        f'dur="{spins[k]}s" repeatCount="indefinite"/></g>' for k in rings)
    glow = (f'<ellipse cx="0" cy="0" rx="62" ry="62" fill="{t["accent"]}" opacity="{0.22 if theme == "dark" else 0.16}" filter="url(#pf-blur)">'
            f'<animate attributeName="opacity" values="{0.22 if theme == "dark" else 0.16};{0.34 if theme == "dark" else 0.24};{0.22 if theme == "dark" else 0.16}" dur="4s" repeatCount="indefinite"/></ellipse>')
    grid = "".join(f'<path d="M{x} 70V{h - 26}" stroke="{t["line"]}" stroke-width="1" opacity=".55"/>' for x in range(800, 1150, 34))
    grid += "".join(f'<path d="M790 {y}H1156" stroke="{t["line"]}" stroke-width="1" opacity=".55"/>' for y in range(84, h - 20, 26))
    body = (f"{frame(t, h, 'PORTFOLIO', f'SWKIMMS.GITHUB.IO {sep(t)} ↗')}"
            f'<defs><filter id="pf-blur" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="14"/></filter>'
            f'<clipPath id="pf-clip"><rect x="790" y="65" width="366" height="{h - 86}"/></clipPath></defs>'
            f'<g class="gal"><g clip-path="url(#pf-clip)">{grid}<g transform="translate({cx} {cy}) scale(1 .5)">{glow}{galaxy}</g></g></g>'
            f'<g class="lead"><text x="52" y="134" class="d" font-size="58" fill="{t["ink"]}">ENTER THE UNIVERSE<tspan fill="{t["accent_ink"]}"> ↗</tspan></text>'
            f'<text x="56" y="172" class="m" font-size="15" fill="{t["muted"]}">My portfolio: projects, a logbook and a universe of cubes you can touch.</text></g>')
    css = "@media (max-width:640px){.meta,.gal{display:none}.lead{transform:translate(-30px,-60px) scale(1.55)}}"
    return svg(h, body, "Portfolio: swkimms.github.io. Projects, a logbook and a universe of cubes you can touch.", css)


def footer(theme: str) -> str:
    t = THEMES[theme]
    h = 110
    body = (f"{frame(t, h, strip=False)}"
            f'<text x="52" y="66" class="d eof" font-size="30" fill="{t["ink"]}">END OF FILE<tspan fill="{t["accent_ink"]}">.</tspan></text>'
            f'<text x="1156" y="62" class="m s meta" fill="{t["muted"]}" text-anchor="end">'
            f'THANKS FOR VISITING {sep(t)} SWKIMMS {sep(t)} 2026</text>')
    return svg(h, body, "End of file. Thanks for visiting.",
               "@media (max-width:640px){.meta{display:none}.eof{transform:translate(-52px,-58px) scale(2)}}")


def main(out_dir: str = "") -> None:
    for theme in THEMES:
        write(f"{out_dir}work-head-{theme}.svg", work_head(theme))
        for k in range(len(WORK)):
            write(f"{out_dir}work-{k + 1:02d}-{theme}.svg", work_row(theme, k))
        write(f"{out_dir}achievements-{theme}.svg", achievements(theme))
        write(f"{out_dir}footer-{theme}.svg", footer(theme))
        write(f"{out_dir}about-{theme}.svg", about(theme))
        write(f"{out_dir}portfolio-{theme}.svg", portfolio(theme))


if __name__ == "__main__":
    main()
