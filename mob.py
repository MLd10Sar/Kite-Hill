from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for n,(w,h) in {'m1':(390,780),'m2':(780,390)}.items():
        c=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True); pg=c.new_page(); pg.on('pageerror',lambda e:print('ERR',e)); pg.goto('file://'+os.path.abspath('index.html')+'#test'); pg.wait_for_function('window.kite',timeout=90000)
        pg.screenshot(path=f'/tmp/{n}t.png'); R="for(let i=0;i<60;i++)kite.step(1/30);kite.draw()"
        pg.evaluate("()=>{document.getElementById('title').hidden=true;document.getElementById('hud').hidden=false;kite.reset(1);kite.P.pos.set(-.6,0,-9.6);"+R+"}"); pg.screenshot(path=f'/tmp/{n}w.png')
        pg.evaluate("()=>{kite.reset(4);"+R+"}"); pg.screenshot(path=f'/tmp/{n}k.png')
        pg.evaluate("()=>{kite.$('tie').click();kite.C.duel.cuts=6;for(let i=0;i<150;i++)kite.step(1/30);"+R+"}"); pg.screenshot(path=f'/tmp/{n}f.png')
    b.close()
