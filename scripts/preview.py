"""Local preview of the profile README in a GitHub-like page (not committed).

    python3 scripts/preview.py && open preview/index.html

Theme and width can be switched; clicking a key simulates what happens after the
issue is submitted (the Action regenerates FIG.01, FIG.02 and the keys).
"""
import copy
import html
import re

import hero
import keys
import panel
from common import ROOT
from patterns import ORDER, load_state

OUT = ROOT / "preview"


def md_block(text: str) -> str:
    """Just enough Markdown for the SPEC SHEET block."""
    out, para, in_code, in_list = [], [], False, False

    def flush():
        nonlocal para
        if para:
            out.append("<p>" + " ".join(para) + "</p>")
            para = []

    for line in text.splitlines():
        if line.startswith("```"):
            flush()
            out.append("</code></pre>" if in_code else "<pre><code>")
            in_code = not in_code
            continue
        if in_code:
            out.append(html.escape(line) + "\n")
            continue
        if line.startswith("- "):
            flush()
            if not in_list:
                out.append("<ul>")
                in_list = True
            out.append(f"<li>{line[2:]}</li>")
            continue
        if in_list:
            out.append("</ul>")
            in_list = False
        if not line.strip():
            flush()
        elif line.lstrip().startswith("<"):
            flush()
            out.append(line)
        else:
            para.append(re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", line))
    flush()
    return "\n".join(out)


def main() -> None:
    OUT.mkdir(exist_ok=True)
    state = load_state()
    for name in ORDER:
        s = copy.deepcopy(state)
        s["counts"][name] += 1
        s["total"] += 1
        s["last"] = name
        d = f"../preview/sim/{name}/"
        hero.main(s, d)
        panel.main(s, d)
        keys.main(s, d)

    readme = (ROOT / "README.md").read_text()
    readme = re.sub(
        r'<picture>.*?srcset="assets/([\w-]+)-dark\.svg".*?<img src="[^"]+" width="([^"]+)" alt="([^"]*)"></picture>',
        lambda m: f'<img class="pic" data-name="{m.group(1)}" width="{m.group(2)}" alt="{m.group(3)}">',
        readme, flags=re.S)
    readme = md_block(readme)

    page = f"""<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SWKIMMS profile preview</title>
<style>
:root{{--bg:#0d1117;--fg:#e6edf3;--muted:#8d96a0;--border:#30363d;--pre:#161b22;--link:#4493f8}}
body.light{{--bg:#ffffff;--fg:#1f2328;--muted:#59636e;--border:#d1d9e0;--pre:#f6f8fa;--link:#0969da}}
*{{box-sizing:border-box}} body{{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif}}
.bar{{position:sticky;top:0;z-index:5;display:flex;gap:16px;align-items:center;flex-wrap:wrap;padding:10px 16px;border-bottom:1px solid var(--border);background:var(--bg)}}
.bar b{{margin-right:auto}} .bar button{{font:inherit;color:var(--fg);background:transparent;border:1px solid var(--border);padding:3px 10px;border-radius:6px;cursor:pointer}}
.bar button.on{{background:var(--fg);color:var(--bg)}}
.layout{{display:flex;gap:24px;max-width:1280px;margin:24px auto;padding:0 24px}}
.side{{width:296px;flex:none}} .avatar{{width:296px;height:296px;border-radius:50%;border:1px solid var(--border);background:radial-gradient(circle at 50% 40%,#2a3038,#0f1114)}}
.side h1{{font-size:24px;margin:16px 0 0}} .side p{{color:var(--muted);font-size:20px;margin:0}}
.main{{flex:1;min-width:0}}
.box{{border:1px solid var(--border);border-radius:6px;padding:24px}}
.box .path{{font-size:12px;color:var(--muted);margin-bottom:16px;font-family:ui-monospace,Menlo,monospace}}
.readme p{{margin:0 0 16px}} .readme img{{max-width:100%;vertical-align:middle}} .readme a{{color:var(--link)}}
.readme pre{{background:var(--pre);padding:16px;border-radius:6px;overflow:auto;font:12px/1.45 ui-monospace,Menlo,monospace}}
.readme details{{margin:0 0 16px}} .readme summary{{cursor:pointer}}
body.mobile .layout{{display:block;max-width:none;padding:0;margin:0 auto;width:390px;border-left:1px dashed var(--border);border-right:1px dashed var(--border)}}
body.mobile .side{{display:none}} body.mobile .box{{border:0;padding:16px}}
.toast{{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--fg);color:var(--bg);padding:10px 16px;border-radius:8px;opacity:0;transition:opacity .3s;max-width:90vw}}
.toast.show{{opacity:1}}
</style></head>
<body>
<div class="bar"><b>SWKIMMS · profile preview</b>
<span>Theme <button data-theme="dark" class="on">Dark</button> <button data-theme="light">Light</button></span>
<span>Width <button data-w="desktop" class="on">Desktop</button> <button data-w="mobile">Mobile 390</button></span>
<button id="reset">Reset pulses</button></div>
<div class="layout"><div class="side"><div class="avatar"></div><h1>SWKIMMS</h1><p>SWKIMMS</p></div>
<div class="main"><div class="box"><div class="path">SWKIMMS / README.md</div><div class="readme">
{readme}
</div></div></div></div>
<div class="toast" id="toast"></div>
<script>
let theme='dark', sim=null;
const SIM=['hero','pulse','key-tap','key-double','key-heartbeat','key-buzz','key-ramp'];
function render(){{document.querySelectorAll('img.pic').forEach(img=>{{
  const n=img.dataset.name, dir=(sim&&SIM.includes(n))?`sim/${{sim}}/`:'../assets/';
  img.src=`${{dir}}${{n}}-${{theme}}.svg`;}});}}
function toast(msg){{const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');
  clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),4200);}}
document.querySelectorAll('[data-theme]').forEach(b=>b.onclick=()=>{{theme=b.dataset.theme;
  document.body.classList.toggle('light',theme==='light');
  document.querySelectorAll('[data-theme]').forEach(x=>x.classList.toggle('on',x===b));render();}});
document.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{{
  document.body.classList.toggle('mobile',b.dataset.w==='mobile');
  document.querySelectorAll('[data-w]').forEach(x=>x.classList.toggle('on',x===b));}});
document.getElementById('reset').onclick=()=>{{sim=null;render();toast('Back to the current state');}};
document.querySelectorAll('a').forEach(a=>{{
  const m=a.href.match(/issues\\/new\\?title=pulse%3A%20(\\w+)/);
  if(m) a.onclick=e=>{{e.preventDefault();sim=m[1];render();
    toast(`Simulated: issue "pulse: ${{m[1]}}" created → Action ran → FIG.01 now plays ${{m[1].toUpperCase()}}`);
    window.scrollTo({{top:0,behavior:'smooth'}});}};
  else a.target='_blank';}});
// test hooks: #light, #mobile, #sim=heartbeat
const hs=location.hash;
if(hs.includes('light')) document.querySelector('[data-theme=light]').click();
if(hs.includes('mobile')) document.querySelector('[data-w=mobile]').click();
const sm=hs.match(/sim=(\\w+)/); if(sm) sim=sm[1];
render();
</script></body></html>"""
    (OUT / "index.html").write_text(page)
    print(f"  {(OUT / 'index.html').relative_to(ROOT)}")


if __name__ == "__main__":
    main()
