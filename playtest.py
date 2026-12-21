# Scripted route through the real game: python3 playtest.py
from playwright.sync_api import sync_playwright
JS = r'''
()=>{ const k=kite,{G,P,cam,keys}=k,log=[],dt=1/30; let sim=0;
const ok=(c,m)=>{log.push((c?'ok   ':'FAIL ')+m)};
const tick=()=>{k.step(dt);sim+=dt;if(![P.pos.x,P.pos.y,P.pos.z,k.camera.position.x,k.camera.position.y].every(Number.isFinite))throw Error('NaN')};
const run=s=>{for(let i=0;i<s/dt;i++)tick()};
const press=()=>{k.use(true);tick();k.use(false);tick()};
const go=(x,z,max=40)=>{let t=0;keys.add('KeyW');while(Math.hypot(P.pos.x-x,P.pos.z-z)>.35&&t<max){cam.yaw=Math.atan2(-(x-P.pos.x),-(z-P.pos.z));tick();t+=dt}keys.delete('KeyW');run(.3);return t<max};
const aim=q=>{for(let i=0;i<12;i++){const d=q.pos.clone().sub(k.camera.position);cam.yaw=Math.atan2(-d.x,-d.z);cam.pitch=-Math.atan2(d.y,Math.hypot(d.x,d.z));cam.idle=0;tick()}};
for(let round=1;round<=2;round++){ const t0=sim; k.reset(1); tick();
 ok(!G.gave&&!k.kites[4].shadow.visible&&k.world.sandals.visible,'round '+round+': fresh start, sandals out');
 ok(go(0,-10)&&go(0,-31),'walk lane and steps'); ok(Math.abs(P.pos.y-5)<.1,'on terrace y='+P.pos.y.toFixed(2)); go(-4,-35);
 ok(k.kites.filter(q=>q.shadow.visible).length===4,'five kites, four shadows');
 aim(k.kites[0]); ok(G.target===k.kites[0],'can aim at red'); press(); ok(!G.found,'wrong kite does not advance');
 aim(k.kites[4]); ok(G.target===k.kites[4],'can aim at blue'); press(); ok(G.found,'blue kite found');
 ok(go(1.6,-41)&&go(1.6,-55.5)&&go(3.2,-56.7)&&go(6.6,-56.7),'alley and stair to roof'); ok(Math.abs(P.pos.y-12)<.1,'on roof'); go(7.2,-58);
 press(); ok(G.state==='reel','take string'); run(1.5); k.use(true); run(1.5); const D=k.kites[4].pos.distanceTo(P.pos); ok(D<14,'kite close to the hand: '+D.toFixed(1)+' m'); const r=G.reel; ok(r>0,'pulling works '+r.toFixed(2));
 k.use(false); document.getElementById('back').click(); ok(G.state==='walk','let go half way'); run(3); ok(G.reel===0,'kite drifts back'); const c=k.camera.position.distanceTo(P.pos); ok(c<6,'camera returned');
 press(); ok(G.state==='reel','retry'); keys.add('KeyS'); run(.2); keys.delete('KeyS'); ok(G.state==='walk','walk-away cancels');
 press(); k.use(true); run(12); ok(G.state==='reel'&&G.reel<1,'holding through gusts does not win in 12 s: '+G.reel.toFixed(2)); k.use(false);
 let t=0; while(G.state==='reel'&&t<60){k.use(G.pulling);tick();t+=dt} ok(G.state==='gift','won by following the shadow in '+t.toFixed(0)+' s'); k.use(false);
 run(6); ok(G.state==='home'&&k.kites[4].shadow.visible,'fifth shadow on the wall');
 ok(go(6.2,-56.7)&&go(2.2,-56.7)&&go(1.6,-55)&&go(1.6,-41)&&go(0,-31)&&go(0,-18)&&go(.6,-9)&&go(.6,-6),'walk home'); run(6);
 ok(!k.world.sandals.visible&&!k.boy.root.visible&&G.doorOpen===1,'sandals gone, door open'); press(); ok(G.state==='end','ending reached'); log.push('     route took '+(sim-t0).toFixed(0)+' s at walking speed');
}
// wander into every edge
{ const C=k.C,$=k.$,ui=id=>!$(id).hidden; let t0=sim; k.reset(2); tick();
 ok(G.state==='hunt'&&ui('goal'),'chapter 2 starts'); ok(go(.6,-9)&&go(.6,-12),'walk to shop'); run(.2); ok($('act').hidden,'cannot make a kite without parts');
 ok(go(.3,-6)&&go(.4,-2.6),'back to the bicycle'); press(); ok(G.parts.includes('bike'),'bell gives bamboo');
 ok(go(0,-18)&&go(0,-31)&&go(-2,-33.2),'to the pump'); press(); ok(G.state==='task','pump starts'); $('back').click(); ok(G.state==='hunt','step back works'); press();
 for(let i=0;i<6;i++){k.use(true);tick();k.use(false);run(.1)} ok(G.state==='task','mashing does not finish the pump');
 let n=0; while(G.state==='task'&&n++<900){const o=C.beat>.8&&C.beat<.9;k.use(o);tick();k.use(false)} ok(G.parts.includes('pump'),'pump in time');
 ok(go(-9,-36),'to the tea'); press(); k.use(true); run(3.2); k.use(false); tick(); ok(!G.parts.includes('tea'),'overfilling fails'); n=0; while(C.fill<.75&&n++<300){k.use(true);tick()} k.use(false); run(.2); ok(G.parts.includes('tea'),'tea poured');
 ok(go(-4,-37)&&go(1.6,-41)&&go(1.6,-53)&&go(1.5,-56)&&go(1.65,-62.5)&&go(.6,-66.8),'through the garden gate'); press(); ok(G.state==='task','swing starts');
 n=0; while(G.state==='task'&&n++<1500){k.use(Math.sin(C.swing.ph)>.9);tick();k.use(false)} ok(G.parts.length===4,'swing pushed, four parts');
 ok(go(1.65,-62.5)&&go(1.5,-56)&&go(1.6,-53)&&go(1.6,-41)&&go(0,-31)&&go(0,-18)&&go(.6,-13.4),'back down to the shop'); press(); ok(G.state==='make'&&ui('make'),'kite bench opens');
 $('papers').children[1].click(); $('marks').children[0].click(); ok(C.design.paper===1&&C.design.mark===0,'design chosen'); run(1); $('tie').click(); ok(G.state==='end'&&ui('end'),'chapter 2 ends'); log.push('     chapter 2 took '+(sim-t0).toFixed(0)+' s');
 t0=sim; $('again').click(); tick(); ok(G.ch===3&&G.state==='lamps','next button opens chapter 3');
 const lamp=()=>{press();return k.world.lamps.filter(l=>l.on).length};
 go(-.8,-15.8); ok(lamp()===1,'lamp 1'); go(0,-19);go(0,-29.6);go(-.8,-31); ok(lamp()===2,'lamp 2'); go(-5,-35);go(-7.2,-40.5);go(-9.8,-41); ok(lamp()===3,'lamp 3'); go(-7,-40.5);go(1.6,-41);go(1.5,-53.5); ok(lamp()===4,'lamp 4'); go(1.4,-56);go(1.65,-62.5);go(-6.6,-62.8); ok(lamp()===5,'lamp 5');
 ok(go(1.65,-62.7)&&go(1.65,-57)&&go(3.2,-56.7)&&go(6.6,-56.7)&&go(7.4,-57.6),'to the roof'); press(); ok(G.state==='fly','kite is up');
 let cuts=0,was=0; n=0; const F=C.f; while(G.state==='fly'&&n++<9000){ const o=C.orbs.filter(o=>!o.got&&o.s.visible).map(o=>C.orbAt(o,G.t)).sort((a,b)=>Math.hypot(a[0]-F.y,a[1]-F.z)-Math.hypot(b[0]-F.y,b[1]-F.z))[0]; keys.clear(); if(o){ if(o[0]>F.y+.3)keys.add('KeyW'); if(o[0]<F.y-.3)keys.add('KeyS'); if(o[1]<F.z-.3)keys.add('KeyD'); if(o[1]>F.z+.3)keys.add('KeyA')} tick(); if(F.cut>0&&was<=0)cuts++; was=F.cut } keys.clear();
 ok(G.state==='bloom','twelve lights caught in '+(n/30).toFixed(0)+' s, string cut '+cuts+' times'); run(10); ok(G.final&&G.state==='home','finale begins'); run(5);
 ok(k.kites.every(q=>q.shadow.visible),'all shadows on the wall'); ok(go(6.4,-56.7)&&go(2.2,-56.7)&&go(1.6,-55.6)&&go(1.55,-53)&&go(1.6,-41)&&go(-.2,-31.6)&&go(0,-18)&&go(.6,-10)&&go(.9,-6),'walk home among the neighbours'); run(8); press(); ok(G.state==='end'&&!$('credit').hidden,'true ending'); log.push('     chapter 3 took '+(sim-t0).toFixed(0)+' s');
 $('again').click(); tick(); ok(G.ch===1&&!G.final&&!k.kites[4].shadow.visible&&!C.folk.kid.root.visible,'replay returns to chapter 1'); }
{ const T=k.T,C=k.C,$=k.$,M=T.marbles; k.reset(1); tick();
 const stand=(x,z)=>{for(let r=0;r<.75;r+=.1)for(let a=0;a<6.3;a+=.4){const X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r,y=k.groundAt(X,Z);if(y!==null&&k.canStand(X,Z,y))return[X,Z,y]}return null};
 let miss=[],low=[]; for(const m of M){const s=stand(m.g.position.x,m.g.position.z);if(!s){miss.push(m.i);continue} P.pos.set(s[0],s[2],s[1]);P.vx=P.vz=0;k.step(dt);const early=T.got.has(m.i);T.jump();run(1);if(!T.got.has(m.i))miss.push(m.i);if(!early)low.push(m.i)}
 ok(miss.length===0,'all 24 marbles can be collected '+miss); ok(low.length===8,'marbles that need a jump: '+low.length); ok(k.progress.marbles.length===24,'marbles saved');
 ok(P.hop===0,'lands after a jump'); k.reset(1); P.pos.set(-.6,0,-9.6); run(.5); ok($('act').textContent.includes('Pet'),'cat can be petted'); press(); ok(T.cat.friend,'cat is a friend'); go(0,-16);go(0,-31);go(-4,-33); run(3); ok(T.cat.pos.distanceTo(P.pos)<2.2&&k.groundAt(T.cat.pos.x,T.cat.pos.z)!==null,'cat followed up the steps, '+T.cat.pos.distanceTo(P.pos).toFixed(1)+' m away');
 let g=T.ball.goals,tries=0; while(T.ball.goals===g&&tries++<25){ T.ball.p.set(-4.2,5,-36.5);T.ball.v.set(0,0,0);P.pos.set(-4.2,5,-35);P.vx=P.vz=0;keys.add('KeyW');keys.add('ShiftLeft');for(let i=0;i<50;i++){cam.yaw=0;tick()}keys.clear();run(1)} ok(T.ball.goals>g,'goal scored on try '+tries);
 P.pos.set(1.4,0,.4); run(.3); press(); ok(P.boost>15,'naan gives speed'); P.pos.set(-5.2,9.5,-65.9); run(.3); ok($('act').textContent.includes('Splash'),'pool can be splashed');
 const D=C.duel,F=C.f,fight=(mode,max)=>{k.reset(4);tick();$('tie').click();tick();let s=0,dir=1;while(G.state==='duel'&&s<max){keys.clear();if(mode){if(F.z<-66)dir=-1;if(F.z>-51)dir=1;keys.add(dir>0?'KeyD':'KeyA');if(F.y<19)keys.add('KeyW');if(mode>1&&Math.random()<.04)k.use(true)}tick();k.use(false);s+=dt}keys.clear();return s};
 let s=fight(0,400); ok(G.state==='end','idle player loses after '+s.toFixed(0)+' s with '+D.cuts+' cuts'); const idle=s;
 const row=m=>[0,0,0,0].map(()=>{const s=fight(m,400);return s.toFixed(0)+' s / '+D.cuts+' cuts / '+D.score}); const a=row(1),b=row(2); ok(G.state==='end','sweep only: '+a.join(', ')); ok(D.cuts>2,'sweep and snap: '+b.join(', ')); ok(k.progress.best>0,'best score saved '+k.progress.best);
 $('again').click(); tick(); ok(G.ch===4&&G.state==='make','fly again reopens the bench'); }
{ const X=k.X,T=k.T,C=k.C,$=k.$; k.reset(1); tick(); let s0=X.owned.size;
 const f=X.flies[0]; P.pos.set(.4,0,-1.5); P.vx=P.vz=0; run(6); ok(f.mode==='come','butterfly comes when you stand still'); let c0=k.progress.flutters,n=0;
 while(k.progress.flutters===c0&&n++<40){T.jump();run(.5)} ok(k.progress.flutters>c0,'butterfly caught after '+n+' jumps');
 P.pos.set(1.2,0,6.2); for(let i=0;i<3;i++){run(.2);press()} run(.2); ok(X.owned.has('knock')&&X.owned.has('fly1'),'stickers awarded: '+[...X.owned].join(','));
 X.setPhoto(true); ok(X.paused()&&document.body.classList.contains('photo'),'photo mode pauses'); const gx=G.t; X.frame(); X.shoot(); ok(G.t===gx&&$('gallery').children.length===1,'photo taken, time frozen'); ok($('gallery').firstChild.src.startsWith('data:image/jpeg'),'photo is an image'); X.setPhoto(false); run(.2); ok(X.owned.has('photo'),'photo sticker');
 X.openJournal(true); ok($('stickers').children.length===18&&X.paused(),'journal shows 18'); X.openJournal(false);
 k.reset(4); tick(); $('paintOpen').click(); ok($('make').classList.contains('painting'),'painter opens'); const pad=$('pad'),r=pad.getBoundingClientRect(),ev=(t,x,y)=>pad.dispatchEvent(new PointerEvent(t,{clientX:r.left+r.width*x,clientY:r.top+r.height*y,pointerId:1,bubbles:true}));
 ev('pointerdown',.3,.4); for(let i=0;i<20;i++)ev('pointermove',.3+i*.02,.4+Math.sin(i/3)*.1); ev('pointerup',.7,.4); ok($('pclear').textContent==='Clear'&&$('sizes').children[0].textContent==='Fine','painter buttons keep their labels'); $('pdone').click(); ok(C.design.art===pad&&k.progress.useArt&&k.progress.art.startsWith('data:image/png'),'painting saved as the kite'); run(.2); ok(X.owned.has('painter'),'painter sticker');
 $('marks').children[0].click(); ok(!C.design.art&&!k.progress.useArt,'choosing a mark replaces the painting'); ok(['fly1','knock','photo','painter'].every(i=>X.owned.has(i)),'new stickers all awarded'); }
{ const Run=k.Run,S=Run.state,$=k.$; let bad=0;
 k.reset(5); tick(); ok(G.state==='run'&&!$('goal').hidden,'kite running starts'); let n=0;
 while(G.state==='run'&&n++<30*200){tick(); if(S.cur){const kp=S.cur.kid.root.position; if(k.groundAt(kp.x,kp.z,kp.y)===null||Math.abs(k.groundAt(kp.x,kp.z,kp.y)-kp.y)>.6)bad++}}
 ok(G.state==='end'&&S.lost===8&&S.caught===0,'idle player loses all 8 in '+(n/30).toFixed(0)+' s'); ok(bad===0,'rival kids stay on the ground: '+bad+' bad frames');
 k.reset(5); tick(); n=0; let jumps=0; while(G.state==='run'&&n++<30*200){ const c=S.cur; if(c&&c.phase==='fall'&&c.t>0.2){ const g=k.groundAt(c.land.x,c.land.z)??c.ground; P.pos.set(c.land.x,g,c.land.z); P.vx=P.vz=0; if(c.y-g<3.3&&!P.hop){k.T.jump();jumps++} } tick() }
 ok(S.caught===8&&S.perfect,'a player who gets there catches all 8 ('+jumps+' jumps), score '+S.score); ok(k.progress.runBest===S.score&&k.progress.runCaught>=8,'best and total saved'); run(.2); ok(k.X.owned.has('runner')&&k.X.owned.has('runking'),'running stickers');
 const footRace=(lag)=>{ k.reset(5); tick(); let n=0; const v=new THREE_V(); while(G.state==='run'&&n++<30*200){ keys.clear(); const c=S.cur; if(c&&(c.phase==='fall'||c.phase==='landed')&&c.t>lag){ const ps=Run.project(P.pos), d=c.s-ps; if(Math.abs(d)>1.2) Run.along(ps+Math.sign(d)*2.5,v); else v.set(c.land.x,0,c.land.z); cam.yaw=Math.atan2(-(v.x-P.pos.x),-(v.z-P.pos.z)); keys.add('KeyW'); keys.add('ShiftLeft'); if(Math.hypot(c.land.x-P.pos.x,c.land.z-P.pos.z)<1.2&&c.y-P.pos.y<3.4&&!P.hop)k.T.jump() } tick() } keys.clear(); return S.caught+'/8 ('+S.score+')' };
 const THREE_V=k.camera.position.constructor; ok(true,'runner reacting at once catches '+footRace(0)+', after 1.5 s '+footRace(1.5)+', after 3 s '+footRace(3));
 $('again').click(); tick(); ok(G.ch===5&&G.state==='run','run again restarts the race'); }
k.reset(1); let seed=3,bad=0,seen=new Set(); const R=()=>(seed=seed*16807%2147483647)/2147483647;
for(const s of [[0,5],[0,-25],[-5,-36],[1.6,-48],[4,-56.7],[9,-57],[-2,-63]]){P.pos.set(s[0],k.groundAt(...s),s[1]);keys.add('KeyW');keys.add('ShiftLeft');for(let i=0;i<3000;i++){if(i%25===0)cam.yaw=R()*6.28;cam.idle=0;tick();const g=k.groundAt(P.pos.x,P.pos.z,P.pos.y);if(g===null||Math.abs(g-P.pos.y)>.5)bad++;seen.add(k.groundAt(P.pos.x,P.pos.z,P.pos.y)>11.9?'roof':P.pos.z>-18?'lane':P.pos.z>-42?'mid':'up')}}
keys.clear(); ok(bad===0,'12 min random running: '+bad+' bad positions, reached '+[...seen]); return log }'''
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    errs = []; pg = b.new_page(viewport={'width':640,'height':360}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://'+__import__('os').path.abspath('index.html')+'#test'); pg.wait_for_function('window.kite', timeout=120000)
    log = pg.evaluate(JS); print('\n'.join(log))
    # the real page with real key presses and the real loop
    pg = b.new_page(viewport={'width':480,'height':270}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://'+__import__('os').path.abspath('index.html')+''); pg.click('#go', timeout=60000); pg.wait_for_timeout(2500); pg.keyboard.down('w'); pg.wait_for_timeout(6000); pg.keyboard.up('w'); pg.screenshot(path='/tmp/live.jpg', type='jpeg')
    print('page errors:', errs); b.close()
    assert not errs and not any(l.startswith('FAIL') for l in log)
