# Renders the app icon and Google Play store images: python3 store.py
from playwright.sync_api import sync_playwright
import os
KITE = '''<g transform="rotate(-14 512 470)">
 <path d="M512 150 L740 430 L512 790 L284 430 Z" fill="#e2463a" stroke="#3b2230" stroke-width="22" stroke-linejoin="round"/>
 <path d="M512 150 L512 790 M284 430 L740 430" stroke="#3b2230" stroke-width="12" opacity=".55"/>
 <circle cx="512" cy="430" r="70" fill="#fff1dc" stroke="#3b2230" stroke-width="12"/>
 <path d="M512 790 C470 860 560 900 520 960" fill="none" stroke="#3b2230" stroke-width="12" stroke-linecap="round"/>
 <path d="M496 860 l-38 -16 l8 38 z M530 920 l40 -10 l-14 36 z" fill="#f5c332" stroke="#3b2230" stroke-width="8" stroke-linejoin="round"/>
</g>'''
SKY = '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9a0"/><stop offset=".6" stop-color="#f3a86e"/><stop offset="1" stop-color="#d9735a"/></linearGradient></defs><rect width="1024" height="1024" fill="url(#s)"/><circle cx="790" cy="230" r="90" fill="#fff4dd" opacity=".7"/><path d="M0 860 L140 760 L260 820 L420 720 L560 800 L700 740 L860 810 L1024 750 V1024 H0Z" fill="#9c5a5a" opacity=".55"/>'
def svg(body, scale=1): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024"><g transform="translate({512*(1-scale)} {512*(1-scale)}) scale({scale})">{body}</g></svg>'
def page(pg, html, w, h, out): pg.set_viewport_size({'width': w, 'height': h}); pg.set_content('<body style="margin:0;background:transparent">' + html); pg.screenshot(path=out, omit_background=True)
G = "for(let i=0;i<60;i++)kite.step(1/30);kite.draw()"
SHOTS = {  # name: setup run in the game before the frame is drawn
  '1-title': None,
  '2-hill': "kite.reset(1);kite.P.pos.set(-.6,0,-9.6);",
  '3-kite-bench': "kite.reset(4);",
  '4-battle': "kite.reset(4);kite.$('tie').click();kite.C.duel.cuts=6;for(let i=0;i<150;i++)kite.step(1/30);",
}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page()
    page(pg, svg(SKY + KITE, 1), 1024, 1024, 'android/assets/icon.png')
    page(pg, svg(KITE, 0.62), 1024, 1024, 'android/assets/adaptive-icon.png')  # kite inside the 66% safe zone
    pg.set_viewport_size({'width': 512, 'height': 512}); pg.set_content(f'<body style="margin:0"><img src="file://{os.path.abspath("android/assets/icon.png")}" width=512 height=512>')
    page(pg, svg(SKY + KITE, 1).replace('width="1024" height="1024"', 'width="512" height="512"'), 512, 512, 'store/play-icon-512.png')
    c = b.new_context(viewport={'width': 960, 'height': 540}, device_scale_factor=2, has_touch=True, is_mobile=True); g = c.new_page()
    errors = []; g.on('pageerror', lambda e: errors.append(str(e)))
    g.goto('file://' + os.path.abspath('index.html') + '#test'); g.wait_for_function('window.kite', timeout=90000)
    for name, js in SHOTS.items():
        if js: g.evaluate("()=>{document.getElementById('title').hidden=true;document.getElementById('hud').hidden=false;" + js + G + "}")
        g.screenshot(path=f'store/screenshot-{name}.png')
    g.set_viewport_size({'width': 1024, 'height': 500})
    g.evaluate("()=>{kite.reset(1);kite.P.pos.set(-.6,0,-9.6);kite.cam.yaw+=0.5;document.getElementById('hud').hidden=true;document.getElementById('fade').style.opacity=0;" + G + "}")
    g.evaluate("()=>{const d=document.createElement('div');d.style.cssText='position:fixed;left:48px;bottom:40px;font:800 92px/1 Georgia,serif;color:#fff4dd;text-shadow:0 4px 0 #3b2230,0 0 30px rgba(59,34,48,.6)';d.textContent='Kite Hill';document.body.append(d)}")
    g.screenshot(path='store/feature-graphic.png', scale='css')
    assert not errors, errors
    b.close()
print('done')
