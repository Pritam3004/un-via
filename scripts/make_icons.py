#!/usr/bin/env python3
"""Builds the app icons (blue rounded square with the white UN emblem) from your emblem file.

  python scripts/make_icons.py                       # uses public/brand/un-emblem.svg, writes public/icons/*
  python scripts/make_icons.py my-emblem.svg out/    # other files
Writes icon.svg, icon-192.png and icon-512.png. PNGs need one of: pip install cairosvg  |  rsvg-convert  |  inkscape.
After changing icons, uninstall the app in Chrome (chrome://apps) and install it again so the new icon is used.
"""
import re, shutil, subprocess, sys
from pathlib import Path

src = Path(sys.argv[1] if len(sys.argv) > 1 else 'public/brand/un-emblem.svg'); out = Path(sys.argv[2] if len(sys.argv) > 2 else 'public/icons'); out.mkdir(parents=True, exist_ok=True)
svg = src.read_text(encoding='utf-8')
m = re.search(r'<svg\b([^>]*)>', svg, re.S); inner = svg[m.end():svg.rindex('</svg>')]
vb = re.search(r'viewBox="([^"]+)"', m.group(1))
if vb: box = vb.group(1)
else:
    w = re.search(r'\bwidth="([\d.]+)', m.group(1)); h = re.search(r'\bheight="([\d.]+)', m.group(1)); box = f'0 0 {w.group(1) if w else 100} {h.group(1) if h else 100}'
ns = ' '.join(re.findall(r'xmlns:\w+="[^"]+"', m.group(1)))
icon = f'<svg xmlns="http://www.w3.org/2000/svg" {ns} viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#009edb"/><svg x="76" y="76" width="360" height="360" viewBox="{box}">{inner}</svg></svg>'
(out / 'icon.svg').write_text(icon, encoding='utf-8')
def png(size):
    t = out / f'icon-{size}.png'
    try:
        import cairosvg; cairosvg.svg2png(bytestring=icon.encode(), write_to=str(t), output_width=size, output_height=size); return True
    except ImportError: pass
    for cmd in (['rsvg-convert', '-w', str(size), '-h', str(size), '-o', str(t), str(out / 'icon.svg')], ['inkscape', str(out / 'icon.svg'), '-w', str(size), '-h', str(size), '-o', str(t)]):
        if shutil.which(cmd[0]): subprocess.run(cmd, check=True); return True
    return False
ok = [png(192), png(512)]
print('wrote', out / 'icon.svg', '+ PNGs' if all(ok) else '(PNGs NOT created: run "pip install cairosvg" and run this again, or export icon.svg to 192 and 512 px PNG)')
