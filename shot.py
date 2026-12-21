# python3 shot.py name "js" [name "js" ...]  -> stills of the real game camera
import sys, time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':1280,'height':720})
    pg.on('console', lambda m: print('console:', m.text[:400]) if m.type in ('error','warning') and 'ReadPixels' not in m.text else None)
    pg.on('pageerror', lambda e: print('ERR', e))
    pg.goto('file:///home/claude/kite/index.html#test'); pg.wait_for_function('window.kite', timeout=120000)
    pg.evaluate("()=>{window.run=(s)=>{for(let i=0;i<s*30;i++)kite.step(1/30)};window.at=(x,z,yaw,pitch=.05)=>{kite.P.pos.set(x,kite.groundAt(x,z),z);kite.cam.yaw=yaw;kite.cam.pitch=pitch;kite.P.yaw=yaw+Math.PI}}")
    a = sys.argv[1:]
    for n, js in zip(a[::2], a[1::2]):
        t=time.time(); r = pg.evaluate('()=>{'+js+';kite.draw();return kite.renderer.info.render}'); pg.screenshot(path=f'/tmp/{n}.jpg', type='jpeg', quality=85); print(n, r, round(time.time()-t,1))
    b.close()
