# Pictures of chapter four: python3 shot4.py outdir [w h]
import sys
src = open('playtest3.py').read(); ns = {}; exec(src.split('with sync')[0], ns)
from playwright.sync_api import sync_playwright
out, w, h = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 1280, int(sys.argv[3]) if len(sys.argv) > 3 else 720
S = [
 ('lane', "k.reset(8);tick();go(.2,3);cam.yaw=0;cam.pitch=.02;run(1.2)"),
 ('omid', "go(.7,-3.1);press();for(let i=0;i<6;i++){run(.5);k.use(true);tick();k.use(false);tick()}run(2)"),
 ('bake', "say();go(1.7,.3);press();say();run(2.3)"),
 ('nabi', "k.Folk.letGo();go(.6,-6);go(.6,-14.6);press();run(3);k.use(true);tick();k.use(false);run(3)"),
 ('train', "say();const F=k.Folk;for(const id of ['rahim','sabur']){F.by[id].mode='train';F.by[id].s=-1;F.by[id].block.off=true}go(0,-18);go(0,-24);cam.yaw=Math.PI*.96;cam.pitch=.12;run(1.5)"),
 ('women', "go(0,-31);go(-1.6,-33.6);cam.yaw=.35;cam.pitch=.16;run(1)"),
 ('pot', "go(.3,-33.6);press();say();go(-3.4,-33);press();say(1);cam.yaw=2.2;cam.pitch=.05;run(.6)"),
 ('cloth', "go(-1.2,-35.2);run(12);cam.yaw=.9;cam.pitch=.3;run(1)"),
 ('murad', "P.pos.set(-1.1,9.5,-65.5);run(.3);press();run(3)"),
 ('feast', "k.progress.guests=['rahim','sabur','nabi','gulnar','rabia','murad','nilab','zarif','pari'];k.reset(8);run(6);P.pos.set(-1.9,5,-36);run(.3);press();run(6)"),
 ('feast2', "run(17)"), ('end', "let t=0;while(G.state==='feast'&&t++<3000)tick();run(1.5)"),
]
with sync_playwright() as p:
    b = p.chromium.launch(args=ns['ARGS']); pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=w < 700, is_mobile=w < 700); pg.on('pageerror', lambda e: print('ERR', e))
    pg.goto(ns['URL'] + '#test'); pg.wait_for_function('window.kite'); pg.evaluate('kite.$("title").hidden=true;kite.$("hud").hidden=false'); pg.evaluate(ns['HELP'])
    for n, js in S:
        r = pg.evaluate('()=>{const {k,go,say,press,run,tick}=Q,{G,P,cam}=k;' + js + ';k.draw();const c=k.renderer.info;k.renderer.info.autoReset=false;c.reset();k.renderer.render(k.boy.root.parent,k.camera);const n=c.render.calls;c.autoReset=true;return [G.state,n]}'); pg.wait_for_timeout(450); pg.screenshot(path=f'{out}/{n}.jpg', type='jpeg', quality=82); print(n, r)
    b.close()
