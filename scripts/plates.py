"""Static plates: TAB.01 work ledger (one linked image per row), TAB.02 achievements,
and the end-of-file footer. Content lives in WORK / ACHIEVEMENTS below."""
import math

from common import ISO_X, ISO_Y, THEMES, frame, mix, sep, svg, write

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
    body = (f"{frame(t, h, f'TAB.01 ─ SELECTED WORK', f'{len(WORK):02d} ENTRIES {sep(t)} ↗ = LINK')}"
            f'<text x="52" y="126" class="d title" font-size="58" fill="{t["ink"]}">SELECTED WORK<tspan fill="{t["accent_ink"]}">.</tspan></text>'
            f'<g class="meta"><text x="760" y="120" class="m s" fill="{t["soft"]}">TYPE</text>'
            f'<text x="1156" y="120" class="m s" fill="{t["soft"]}" text-anchor="end">WHERE</text></g>')
    return svg(h, body, "TAB.01 Selected work", ".title{} @media (max-width:640px){.meta{display:none}.title{transform:translate(-26px,-80px) scale(1.5)}}")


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
    body = (f"{frame(t, h, f'TAB.02 ─ ACHIEVEMENTS', f'{len(ACHIEVEMENTS)} EARNED {sep(t)} GITHUB ↗')}"
            + "".join(cells))
    xs = [52 + cw * k for k in range(3)]
    css = ("@media (max-width:640px){.meta{display:none}"
           + "".join(f".nm{k}{{transform:translate({-0.5 * x:.0f}px,-92px) scale(1.5)}}"
                     f".ea{k}{{transform:translate({-x:.0f}px,{196 - 2 * (h - 58):.0f}px) scale(2)}}"
                     for k, x in enumerate(xs))
           + "}")
    return svg(h, body, "TAB.02 Achievements: Quickdraw, YOLO, Pull Shark", css)


def footer(theme: str) -> str:
    t = THEMES[theme]
    h = 110
    body = (f"{frame(t, h, strip=False)}"
            f'<text x="52" y="66" class="d eof" font-size="30" fill="{t["ink"]}">END OF FILE<tspan fill="{t["accent_ink"]}">.</tspan></text>'
            f'<text x="1156" y="62" class="m s meta" fill="{t["muted"]}" text-anchor="end">'
            f'THANKS FOR THE TOUCH {sep(t)} SWKIMMS {sep(t)} 2026</text>')
    return svg(h, body, "End of file. Thanks for the touch.",
               "@media (max-width:640px){.meta{display:none}.eof{transform:translate(-52px,-58px) scale(2)}}")


def main(out_dir: str = "") -> None:
    for theme in THEMES:
        write(f"{out_dir}work-head-{theme}.svg", work_head(theme))
        for k in range(len(WORK)):
            write(f"{out_dir}work-{k + 1:02d}-{theme}.svg", work_row(theme, k))
        write(f"{out_dir}achievements-{theme}.svg", achievements(theme))
        write(f"{out_dir}footer-{theme}.svg", footer(theme))


if __name__ == "__main__":
    main()
