# Chapter four, One place too many: python3 playtest3.py   (add a folder name to also save pictures)
from playwright.sync_api import sync_playwright
import os, sys, base64
URL, OUT = 'file://' + os.path.abspath('index.html'), sys.argv[1] if len(sys.argv) > 1 else None
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
HELP = r'''
()=>{ const k=kite,{G,P,cam,keys,T,$}=k; const Q=window.Q={k,log:[],sim:0,dt:1/30};
Q.ok=(c,m)=>Q.log.push((c?'ok   ':'FAIL ')+m);
Q.tick=()=>{k.step(Q.dt);Q.sim+=Q.dt;for(const p of Object.values(k.Folk.by||{}))if(![p.root.position.x,p.root.position.y,p.root.position.z,P.pos.x,k.camera.position.x].every(Number.isFinite))throw Error('NaN '+p.id)};
Q.run=s=>{for(let i=0;i<s/Q.dt;i++)Q.tick()};
Q.press=()=>{k.use(true);Q.tick();k.use(false);Q.tick()};
Q.go=(x,z,o={})=>{let t=0;keys.add('KeyW');if(o.fast)keys.add('ShiftLeft');while(Math.hypot(P.pos.x-x,P.pos.z-z)>(o.r||.35)&&t<(o.max||40)&&G.state==='supper'){cam.yaw=Math.atan2(-(x-P.pos.x),-(z-P.pos.z));Q.tick();t+=Q.dt;if(o.until?.())break}keys.delete('KeyW');keys.delete('ShiftLeft');if(!o.fast)Q.run(.2);return t<(o.max||40)};
Q.say=(pick=0,max=60)=>{let t=0;Q.heard=[];while(G.state==='talk'&&t<max){const b=[...$('sayPick').children];if(b.length&&!b[0].hidden)b[Math.min(pick,b.length-1)].click();else k.use(true);const n=$('sayRead').textContent;if(Q.heard.at(-1)!==n)Q.heard.push(n);Q.tick();k.use(false);Q.tick();t+=2*Q.dt}return t<max};
Q.label=()=>$('act').hidden?'':$('act').textContent;
Q.meet=(name,pick)=>{const l=Q.label();Q.ok(l.includes(name),'prompt for '+name+': '+l);Q.press();Q.ok(G.state==='talk','talking to '+name);Q.ok(Q.say(pick),name+' finishes speaking')};
Q.mode=id=>k.Folk.by[id].mode;
}'''
STORY = r'''
(honest)=>{ const {k,ok,tick,run,press,go,say,meet,mode,label,log}=Q,{G,P,T,$,keys,Folk:F}=k; const t0=Q.sim;
k.progress.guests=[]; k.reset(8); tick(); ok(G.state==='supper'&&Folk_n()===10,'chapter 4 starts with ten people on the hill'); function Folk_n(){return Object.keys(F.by).length}
ok($('goal').textContent.includes('blue door'),'first goal points to Omid');
ok(go(1.7,.4),'walk to the bakery first'); ok(!label().includes('Rahim'),'nobody can be invited before Omid has asked');
ok(go(.7,-3.1),'walk to Omid'); meet('Omid'); ok(F.S.met&&mode('omid')==='train','Omid comes along');
ok(go(1.7,.3),'back to the bakery'); meet('Rahim'); ok(G.state==='bake','baking starts');
press(); run(1.2); ok($('cue').textContent.includes('Loaf 1'),'pulling too early keeps loaf 1'); $('back').click(); tick(); ok(G.state==='supper','can step back from the oven'); meet('Rahim');
let t=0; while(G.state==='bake'&&t<60){const w=parseFloat($('bar').style.width);k.use(w>74);tick();k.use(false);t+=Q.dt} ok(G.state==='talk','four golden loaves in '+t.toFixed(0)+' s'); say(); ok(mode('rahim')==='train','Rahim joins');
run(1); ok(go(.4,-7.2),'walk to the barrow'); ok(F.by.rahim.root.position.x<2.1,'Rahim got over the counter'); meet('Sabur'); ok(F.S.poms===5,'five pomegranates roll away'); run(2.5);
t=0; while(F.S.poms&&t<150){const q=T.poms.filter(q=>q.on).sort((a,b)=>a.p.distanceTo(P.pos)-b.p.distanceTo(P.pos))[0];if(q){go(.5,q.p.z,{max:12});go(q.p.x,q.p.z,{max:4,r:.5,until:()=>!q.on})};tick();t+=1} ok(!F.S.poms,'all pomegranates caught'); 
ok(go(.4,-8.2),'back to Sabur'); meet('them back'); ok(mode('sabur')==='train','Sabur joins');
ok(go(.6,-14.6),'walk to the kite shop'); meet('Nabi',honest?0:1); ok(mode('nabi')==='train','Nabi only needed to be asked');
ok(go(0,-18)&&go(0,-31),'up the steps'); ok(go(.3,-33.6),'to Rabia'); meet('Rabia');
ok(go(-3.4,-33),'to the pump'); meet('Gulnar',honest?0:1);
if(honest){ok(F.S.quarrel===2&&!F.carry,'the honest answer starts a longer way round');go(.3,-33.6);meet('Rabia');ok(F.S.quarrel===3,'Rabia learns about the water');go(-3.4,-33);meet('Gulnar')}
ok(F.S.quarrel===4&&F.carry,'carrying the pot'); ok(F.S.lied===!honest,'the kind lie is remembered: '+F.S.lied);
ok(go(.3,-33.6),'carry it to Rabia'); meet('Give her'); ok(mode('rabia')==='train'&&mode('gulnar')==='train'&&!F.carry,'both of them come');
ok(go(-9.6,-31.6),'to the terrace tree'); meet('Found'); ok(mode('pari')==='train','Pari found');
ok(go(-1.5,-35.2),'lead them to the cloth'); run(12); ok(F.seated()===6,'six guests sit down: '+F.seated()); ok(k.progress.guests.length===6,'guests are saved');
k.save(); const kept=JSON.parse(localStorage.getItem('kite-hill')).guests.length; k.reset(8); tick(); ok(kept===6&&F.seated()===6&&F.S.met,'leaving and coming back keeps the six'); 
ok(go(0,-18)&&go(0,-31)&&go(1.5,-41)&&go(1.6,-55.5)&&go(1.6,-60),'up to the garden'); ok(go(1.7,-64.8)&&go(.2,-66.8),'to the swing'); meet('Nilab'); ok(F.by.nilab.root.parent===k.boy.root.parent,'Nilab gets off the swing');
ok(go(-1.1,-65.5),'to the pool'); meet('Murad'); 
ok(go(1.6,-64.6)&&go(1.65,-60)&&go(1.6,-56.7),'out of the garden'); const far=F.by.murad.root.position.distanceTo(P.pos); ok(far>4,'Baba Murad is slower: '+far.toFixed(1)+' m behind');
ok(go(3.2,-56.7)&&go(6.4,-56.7),'up to the roof'); go(10.4,-56.2); meet('Found'); ok(mode('zarif')==='flee','Zarif runs');
if(honest){const q=F.by.zarif.root.position;for(let i=0;i<120&&!F.S.caught&&mode('zarif')==='flee';i++){go(q.x,q.z,{fast:1,r:.3,max:.2});tick()} ok(F.S.caught,'Zarif can be caught by running'); say(); ok(mode('zarif')==='train','then he comes along');}
else {run(16); ok(!F.S.caught&&mode('zarif')==='sat','if you let him go he runs straight to the food: '+mode('zarif'));}
t=0; const M=F.by.murad.root.position; if(P.pos.y>11){go(6.2,-56.7);go(2.4,-56.7)} go(1.6,-55); ok(F.S.slow||M.distanceTo(P.pos)<7,'he waited where he was left'); if(M.z<-58)go(1.65,-60);
for(const z of [-55,-51,-47,-43]){go(1.6,z);t=0;while(M.distanceTo(P.pos)>3&&t++<30)run(1)} go(.4,-39.5);t=0;while(M.distanceTo(P.pos)>4&&t++<20)run(1); go(-.9,-36.2);run(25);
ok(F.seated()>=9,'everybody is at the cloth: '+F.seated()); ok(F.S.tale>=5,'the whole tale was told on the way: '+F.S.tale+' of 5'); run(14); ok(F.seated()===10,'Omid sits down last'); 
ok(go(-1.9,-36),'walk to the empty place'); ok(label().includes('Sit down'),'one place is left: '+label()); press(); ok(G.state==='feast','the supper begins');
t=0; const lines=new Set(); while(G.state==='feast'&&t<120){tick();t+=Q.dt;lines.add($('sayRead').textContent)} ok(G.state==='end','supper ends by itself in '+t.toFixed(0)+' s'); ok([...lines].some(l=>l.includes(honest?'about the water':'you missed me')),'the supper remembers what you said'); run(1);
ok(k.progress.stickers.includes('supper'),'sticker for the supper'); ok(k.progress.stickers.includes('quick')===honest||!honest,'sticker for catching Zarif'); ok(k.progress.guests.length===0,'a new supper starts empty');
log.push('     chapter took '+(Q.sim-t0).toFixed(0)+' s'); }'''
EXTRA = r'''
()=>{ const {k,ok,tick,run}=Q,{G,P,$}=k; k.reset(1); tick(); ok(Object.values(k.Folk.by).every(p=>!p.root.visible)&&$('say').hidden,'chapter 1 has nobody on the hill'); ok(k.world.lamps[2].light.position.distanceTo(k.Folk.CLOTH_||{x:-4,y:7,z:-38})>1,'the borrowed lamp is back');
k.progress.stickers=['kite1','kite2','kite3']; k.toMenu(); ok($('go').textContent.includes('One place too many'),'title offers chapter 4 after the story: '+$('go').textContent); $('go').click(); tick(); ok(G.ch===8,'and starts it');
k.toMenu(); ok(G.state==='title'&&!k.Folk.by.omid.root.visible,'menu packs the chapter away');
k.reset(3,true); G.state='home'; k.finish(3); ok(!$('onward').hidden,'chapter 3 leads on'); $('onward').click(); tick(); ok(G.ch===8&&G.state==='supper','next button opens chapter 4');
k.finish(1); ok($('onward').hidden,'other endings do not show it');
k.reset(1); k.hens=k.Nature.hens; const h=k.hens[0]; P.pos.set(h.x,0,h.z+1.2); k.keys.add('KeyW'); k.cam.yaw=0; run(1); k.keys.clear(); ok(h.run>0||Math.hypot(h.x-P.pos.x,h.z-P.pos.z)>.5,'hens get out of the way'); }'''
with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS); pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); fails = 0
    pg.goto(URL + '#test'); pg.wait_for_function('window.kite'); pg.evaluate('kite.$("title").hidden=true;kite.$("hud").hidden=false'); pg.evaluate(HELP)
    for name, js, arg in [('honest', STORY, True), ('kind lie', STORY, False), ('around it', EXTRA, None)]:
        print('--', name)
        try: pg.evaluate(js, arg)
        except Exception as e: errs.append(str(e)[:600])
        log = pg.evaluate('Q.log.splice(0)'); fails += sum(l.startswith('FAIL') for l in log); print('\n'.join(log))
    for bad in ['"x"', '[1,"rahim","rahim","nobody"]', 'null']:
        pg.evaluate("g=>localStorage.setItem('kite-hill',`{\"guests\":${g}}`)", bad); pg.reload(); pg.wait_for_function('window.kite'); g = pg.evaluate('kite.progress.guests'); good = g == (['rahim'] if 'rahim' in bad else []); fails += not good; print('ok  ' if good else 'FAIL', 'damaged guest list', bad, '->', g)
    print('page errors:', errs, '| fails:', fails); b.close(); sys.exit(bool(errs or fails))
