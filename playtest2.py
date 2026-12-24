# Checks for the version 2 features. The original 120 checks stay in playtest.py: python3 playtest.py && python3 playtest2.py
from playwright.sync_api import sync_playwright
import os, json
URL = 'file://' + os.path.abspath('index.html')
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
V1 = {'ch': 3, 'paper': 6, 'mark': 5, 'marbles': [0, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 1, 2], 'cat': True, 'best': 2350, 'runBest': 1750, 'runCaught': 21,
      'stickers': ['kite1', 'kite2', 'cat', 'goal'], 'flutters': 4, 'art': '', 'useArt': False}  # a real version 1 save, as the old game wrote it

GAME = r'''
()=>{ const k=kite,{G,P,cam,keys}=k,C=k.C,$=k.$,log=[],dt=1/30; let sim=0;
const ok=(c,m)=>{log.push((c?'ok   ':'FAIL ')+m)};
const tick=()=>{k.step(dt);sim+=dt;if(![P.pos.x,P.pos.y,C.f.y,C.f.z].every(Number.isFinite))throw Error('NaN')};
const run=s=>{for(let i=0;i<s/dt;i++)tick()};
const D=C.duel,F=C.f;
// a simple pilot: sweep side to side, stay up, tug now and then (the same pilot the battle balance test uses)
const fly=(max)=>{let s=0,dir=1;while(G.state==='duel'&&s<max){keys.clear();if(F.z<-66)dir=-1;if(F.z>-51)dir=1;keys.add(dir>0?'KeyD':'KeyA');if(F.y<19)keys.add('KeyW');if(Math.random()<.04)k.use(true);tick();k.use(false);s+=dt}keys.clear();return s};

// free battle is unchanged: no festival rival, normal wind
k.reset(4); tick(); $('tie').click(); tick(); ok(G.state==='duel'&&D.rival===null,'free battle still starts without a rival');

// the festival ladder
k.progress.fest=0; k.progress.trophies=[]; k.openFest(true); const rows=[...$('ladder').children];
ok(rows.length===5&&!rows[0].querySelector('button').disabled&&rows[1].querySelector('button').disabled,'ladder: 5 rivals, only Omid open'); k.openFest(false);
const res=[]; for(let i=0;i<5;i++){ let wins=0,tries=0,secs=[]; for(let n=0;n<4;n++){ G.mode={fest:i}; k.reset(4); tick(); if(!n&&!i) ok($('papers').children.length===13&&$('marks').children.length===10,'bench has 13 papers and 10 marks'); $('tie').click(); tick();
   if(n===0) ok(D.rival===i&&$('goal').textContent.includes(C.FEST[i].name),'match against '+C.FEST[i].name+' starts');
   const s=fly(300); tries++; secs.push(s.toFixed(0)); run(3); if(D.won)wins++ }
 res.push(C.FEST[i].name+' '+wins+'/'+tries+' ('+secs.join(',')+' s)'); }
ok(true,'pilot results per rival: '+res.join('; '));
// rivals use only one kite at a time and stay inside the sky
{ G.mode={fest:2}; k.reset(4); tick(); $('tie').click(); let out=0,many=0; for(let i=0;i<30*40;i++){keys.clear();tick(); const on=C.rivals.filter(r=>r.on&&!r.fall); if(on.length>1)many++; for(const r of on) if(!Number.isFinite(r.y)||r.y<13||r.y>27)out++ } ok(many===0&&out===0,'one rival at a time, always in the sky ('+many+', '+out+')'); }
// winning, by force where the pilot cannot: progress, unlock, chase, trophy
k.progress.fest=0; G.mode={fest:0}; k.reset(4); tick(); $('tie').click(); tick(); D.cuts=C.FEST[0].need-1; const r=C.rivals[0]; let n=0; while(!r.on&&n++<200)tick(); r.hp=0; F.vz=12; F.vy=0;
for(let i=0;i<60&&!D.won;i++){ r.y=F.y; r.z=F.z; tick() } if(!D.won){ D.cuts=C.FEST[0].need; D.won=true; D.over=.1 } run(3);
ok(G.state==='end'&&k.progress.fest>=1,'beating Omid saves festival progress '+k.progress.fest); ok($('again').textContent==='Chase the kite','end offers the chase');
$('again').click(); tick(); ok(G.ch===5&&G.state==='run'&&k.Run.state.round===1,'the chase starts with one kite');
const S=k.Run.state; n=0; while(G.state==='run'&&n++<30*60){ const c=S.cur; if(c&&c.phase==='fall'&&c.t>.2){ const g=k.groundAt(c.land.x,c.land.z)??c.ground; P.pos.set(c.land.x,g,c.land.z); P.vx=P.vz=0; if(c.y-g<3.3&&!P.hop)k.T.jump() } tick() }
ok(k.progress.trophies.includes(0),'caught kite becomes a trophy'); ok($('again').textContent==='Next: Nilab','next rival offered');
run(.5); ok(k.Roof.kites[0].visible&&k.Roof.lanterns[0].visible,'trophy kite and lantern on the roof'); ok(k.Roof.beads.count===k.progress.marbles.length,'marble jar matches marbles '+k.Roof.beads.count);
$('again').click(); tick(); ok(G.mode.fest===1&&G.state==='make','next button opens the bench for Nilab');
// the prize paper unlocks
ok(!$('papers').children[8].disabled&&$('papers').children[9].disabled,'Flame paper unlocked, Indigo still locked');
// a lost chase still keeps the win
G.mode={chase:1}; k.reset(5); tick(); n=0; while(G.state==='run'&&n++<30*90)tick(); ok(!k.progress.trophies.includes(1)&&$('again').textContent.startsWith('Next'),'lost chase: no trophy, on to the next rival');
// daily challenge: same date, same challenge
const d1=k.dailyFor(new Date(2027,0,5)),d2=k.dailyFor(new Date(2027,0,5)),d3=k.dailyFor(new Date(2027,0,6));
ok(JSON.stringify(d1)===JSON.stringify(d2),'daily is the same for the same date: '+d1.text); ok(d1.day!==d3.day,'and changes with the date: '+d3.text);
const kinds=new Set(); for(let i=0;i<60;i++)kinds.add(k.dailyFor(new Date(2027,0,1+i)).ch); ok(kinds.size===2,'daily rotates between running and battle');
// seeded running gives the same kites
const firstKites=()=>{ const m=[...Array(60)].map((_,i)=>k.dailyFor(new Date(2027,0,1+i))).find(m=>m.ch===5); G.mode=m; k.reset(5); P.pos.set(0,0,6.4); const out=[]; let n=0; while(out.length<3&&n++<30*90){ tick(); const c=S.cur; if(c&&!out.includes(c.s.toFixed(3)))out.push(c.s.toFixed(3)) } return [m,out.join()] };
const [m,a]=firstKites(),[,b]=firstKites(); ok(a===b,'daily kites land in the same places: '+a);
G.mode=m; k.reset(5); n=0; while(G.state==='run'&&n++<30*200){ const c=S.cur; if(c&&c.phase==='fall'&&c.t>.2){ const g=k.groundAt(c.land.x,c.land.z)??c.ground; P.pos.set(c.land.x,g,c.land.z); P.vx=P.vz=0; if(c.y-g<3.3&&!P.hop)k.T.jump() } tick() }
ok(k.progress.daily===m.day,'daily done is saved '+k.progress.daily);
// stickers and journal
k.progress.fest=5; run(1); ok(['fest1','champion','trophy','daily'].every(i=>k.X.owned.has(i)),'festival stickers awarded');
k.X.openJournal(true); ok($('stickers').children.length===18&&$('stickers2').children.length===12&&$('kiteGallery').children.length===18,'journal: 18 + 12 stickers, 18 kites'); k.X.openJournal(false);
// the save on disk
const saved=JSON.parse(localStorage.getItem('kite-hill')); ok(saved.v===2&&saved.fest===5&&Array.isArray(saved.trophies)&&saved.daily===m.day,'save on disk is version 2');
// lantern flight
{ const Fly=k.Fly,K=Fly.K,Z=Fly.S; G.mode=null; k.progress.glow=0; k.progress.stickers=k.progress.stickers.filter(x=>x!=='lantern'); k.X.owned.delete('lantern');
  ok(Fly.lamps.length===30,'30 dark lanterns are placed'); k.reset(6); tick(); ok(G.state==='glide'&&!$('goal').hidden&&!$('meter').hidden,'lantern flight starts');
  let low=0,far=0; const roofOK=()=>{ if(K.p.y<-30)low++; if(K.p.x>40||K.p.x<-420||K.p.z<-420||K.p.z>140)far++ };
  let s=0; while(G.state==='glide'&&s<200){ keys.clear(); tick(); roofOK(); s+=dt } ok(G.state==='end'&&low===0&&far===0,'no hands: flight ends by itself after '+s.toFixed(0)+' s with '+Z.lit+' lit, never lost or underground ('+low+','+far+')');
  const pilot=(late)=>{ k.reset(6); let s=0,c=0; while(G.state==='glide'&&s<300){ if((c+=dt)>late){ c=0; keys.clear(); if(!Z.over){ const l=Fly.lamps.filter(l=>!l.lit).sort((a,b)=>Math.hypot(a.x-K.p.x,a.z-K.p.z)-Math.hypot(b.x-K.p.x,b.z-K.p.z))[0]; if(l){ const w=Math.atan2(-(l.z-K.p.z),-(l.x-K.p.x)),d=Math.atan2(Math.sin(w-K.h),Math.cos(w-K.h)),y=l.y+Math.hypot(l.x-K.p.x,l.z-K.p.z)*.12; if(d>.1)keys.add('KeyD'); if(d<-.1)keys.add('KeyA'); if(K.p.y<y-1)keys.add('KeyW'); if(K.p.y>y+1)keys.add('KeyS') } } } tick(); roofOK(); s+=dt } keys.clear(); return Z.lit+' in '+s.toFixed(0)+' s' };
  const quick=pilot(0), n1=Z.lit; run(1); ok(n1>=12&&k.progress.glow===n1&&k.X.owned.has('lantern'),'a good pilot lights '+quick+'; best and sticker saved'); ok($('won').children.length>0,'the end screen shows what was earned'); const slowRun=pilot(.5); ok(Z.lit>0,'a slow pilot (half-second reactions) lights '+slowRun);
  // every light has a name
  const LAST=26, known=Fly.known, meetAt=(i)=>{ const l=Fly.lamps[i]; K.p.set(l.x,l.y+1,l.z); tick() }; known.clear(); k.progress.names=[];
  k.reset(6); run(.5); meetAt(3); ok(known.has(3)&&$('hint').textContent.startsWith('Daud'),'lighting a roof introduces who lives there'); meetAt(LAST); ok(!known.has(LAST)&&Z.lit===2,'the kite maker stays closed until he is the last');
  Z.fuel=.01; run(12); ok(G.state==='end'&&$('endText').textContent.includes('1 new neighbour'),'the end screen counts new neighbours'); ok(JSON.parse(localStorage.getItem('kite-hill')).names.join()==='3','neighbours are saved');
  for(let i=0;i<30;i++) if(i!==LAST) known.add(i); k.reset(6); run(.5); ok($('hint').textContent.includes('One window left')&&!Fly.blue.on,'with 29 met, the game points to the last window'); meetAt(LAST); const said=new Set(); for(let i=0;i<30*22;i++){ tick(); said.add($('hint').textContent) }
  ok(known.size===30&&Fly.blue.on>0&&[...said].some(x=>x.includes('whoever comes to fly it')),'the kite maker tells you about the first kite and sends the blue one'); ok(k.X.owned.has('names'),'sticker for meeting everybody');
  Fly.stop(); k.reset(6); run(1); ok(Fly.blue.m.visible,'the blue kite flies with you from now on'); { const [a,b]=Fly.warm[0]; K.p.set(a,0,b); const v=K.v,y=K.p.y; tick(); ok(K.v>v+5,'warm air throws you up'); run(.6); ok(K.p.y>y+3,'and you climb '+(K.p.y-y).toFixed(1)+' m') }
  k.reset(3); tick(); ok(Fly.lamps.every(l=>l.glow.visible),'chapter 3: everybody you met keeps a light on in the valley'); k.reset(1); tick(); ok(Fly.lamps.every(l=>!l.glow.visible),'no lanterns by day');
  k.X.openJournal(true); ok($('pins').children.length===30&&$('pins').querySelectorAll('.met').length===30,'journal map: 30 lights'); $('pins').children[4].click(); ok($('who').textContent==='Bibi Gul','touching a light on the map says who lives there'); k.X.openJournal(false);
  ok(low===0&&far===0,'never underground or lost ('+low+','+far+')'); k.reset(6); run(3); k.reset(1); tick(); ok(!Fly.lamps[0].glow.visible&&G.state==='walk'&&k.kites[0].mesh.visible,'leaving the flight puts the hill back'); }
ok(!$('goal').hidden&&$('goal').textContent.includes('no shadow'),'chapter 1 says what to look for'); { const px=()=>{ const g=k.renderer.getContext(),b=new Uint8Array(400*4); k.draw(); g.readPixels(200,200,20,20,g.RGBA,g.UNSIGNED_BYTE,b); return b.reduce((x,y)=>x+y) }; const lit=px(); k.Light.on=false; const plain=px(); k.Light.on=true; ok(lit>0&&plain>0&&lit!==plain&&px()>0,'the finishing light changes the picture, and the plain picture is there without it'); } ok($('papers').children[8].firstChild.tagName==='CANVAS','the bench shows real kites');
// physics: one system for everything that rolls
{ const T=k.T,B=T.ball; k.reset(1); P.pos.set(-1,0,6); B.wait=0; B.p.set(0,5,-31); B.v.set(0,0,6); let bad=0,low=9,far=-99; for(let i=0;i<360;i++){ tick(); low=Math.min(low,B.p.y); if(B.p.y<.05)far=Math.max(far,B.p.z); if(!isFinite(B.p.x+B.p.y+B.p.z)||B.p.y<-.01)bad++ } ok(low<.05&&far>-18&&!bad,'a ball kicked at the steps bounces down to the lane (z '+far.toFixed(1)+')');
  P.pos.set(0,5,-40); for(let i=0;i<240;i++)tick(); ok(B.p.y>4.9,'and somebody throws it back up');
  const z0=()=>{B.p.set(-1,5,-36);B.v.set(-5,0,0);B.spin=0}; P.pos.set(2,5,-31); z0(); for(let i=0;i<20;i++)tick(); const straight=B.p.z; z0(); B.spin=1.2; for(let i=0;i<20;i++)tick(); ok(Math.abs(B.p.z-straight)>.4,'spin makes it curl '+Math.abs(B.p.z-straight).toFixed(1)+' m');
  k.reset(1); P.pos.set(-1.2,0,-6.6); tick(); const rollIt=T.prompt; for(let n=0;n<5;n++){ P.pos.set(-1.2,0,-7); if(!$('act').hidden){ k.use(true); tick(); k.use(false) } for(let i=0;i<6;i++)tick() } const on=T.poms.filter(q=>q.on); let deep=0; for(let i=0;i<240;i++){ tick(); for(const q of on) if(q.p.y<-.01||Math.abs(q.p.x)>2.3||!isFinite(q.p.x))deep++ } ok(on.length>=3&&deep===0,on.length+' pomegranates roll about together and stay in the lane'); let over=0; for(const a of on)for(const b of on)if(a!==b&&a.p.distanceTo(b.p)<.17)over++; ok(over===0,'they never sink into each other');
  const L=k.Nature.leaves; const was=L.map(l=>l.p.clone()); P.pos.set(0,0,-10); keys.add('KeyW'); keys.add('ShiftLeft'); for(let i=0;i<200;i++)tick(); keys.clear(); const moved=L.filter((l,i)=>l.p.distanceTo(was[i])>.15).length; ok(moved>3&&L.every(l=>k.groundAt(l.p.x,l.p.z)!==null&&isFinite(l.p.y)),moved+' leaves blew or were kicked, all still on the hill');
  const d0=k.Nature.drops.map(d=>d.z).join(); k.Nature.ripple(-5,-68); ok(k.Nature.drops.map(d=>d.z).join()!==d0,'the pool takes a ripple'); }
// street games
{ const S=k.Street.S,St=k.Street; k.reset(1); P.pos.set(.2,5,-35.2); tick(); ok(!St.kids[0].root.visible&&($('act').hidden||!$('act').textContent.includes('Tushla')),'chapter 1 stays empty: props but no players');
  k.progress.games=[0,0,0]; k.reset(7); run(.5); ok(G.state==='walk'&&St.kids.every(q=>q.root.visible)&&$('goal').textContent.includes('Tokhm'),'street games: three kids, three games');
  const go=(x,z,n)=>{ k.Street.leave(); P.pos.set(x,5,z); tick(); tick(); const l=$('act').textContent; k.use(true); tick(); k.use(false); tick(); return l.includes(n)&&G.state==='street' };
  const hold=p=>{ k.use(true); let s=0; while(S.power<p&&s++<200)tick(); k.use(false); tick() };
  let res=[]; for(let g=0;g<6;g++){ if(!go(-.6,-34.9,'Tushla')){res.push('X');break} let s=0; while(S.phase!=='done'&&s++<6000){ if(S.phase==='aim'&&S.turn===0){ const t=St.taw[0].p,m=St.marbles.filter(m=>!m.out).sort((a,b)=>a.p.distanceTo(t)-b.p.distanceTo(t))[0]; S.aim=Math.atan2(m.p.x-t.x,m.p.z-t.z)+(Math.random()-.5)*[.02,.02,.16,.16,.3,.3][g]; hold(.7) } else tick() } res.push(S.me+'-'+S.them) } ok(res.every(r=>/^\d-\d$/.test(r)&&Math.max(...r.split('-').map(Number))>=4),'tushla bazi always finishes: '+res.join(' ')); ok(St.marbles.every(m=>isFinite(m.p.x)),'marbles stay finite');
  res=[]; for(const p of [.58,.6,.62,.64,.66,.7]){ if(!go(.6,-32.6,'Sangirag')){res.push('X');break} let s=0; while(S.phase!=='done'&&s++<9000){ if(S.phase==='aim'&&S.turn===0)hold(p); else tick() } res.push(p+': '+S.me+'-'+S.them) } ok(res.every(r=>/-/.test(r)),'sangirag always finishes: '+res.join('  '));
  const E=St.E; res=[]; for(const skill of [0,0,0,1,1,1]){ if(!go(-9.2,-36.2,'Tokhm')){res.push('X');break} if(skill){ const b=St.eggs.map((e,i)=>[e.h,i]).sort((a,b)=>b[0]-a[0])[0][1]; E.pick=b } tick(); k.use(true); tick(); k.use(false); tick(); let s=0; while(S.phase!=='done'&&s++<9000){ const w=parseFloat($('bar').style.width)/100; if(S.phase==='strike'&&(!skill||Math.abs(w-.5)<.05)&&s%7===0){ k.use(true); tick(); k.use(false) } tick() } res.push((skill?'skilled ':'blind ')+S.me) } ok(res.slice(3).some(r=>r==='skilled 3')&&res.every(r=>r!=='X'),'tokhm jangi: '+res.join(', '));  { go(-9.2,-36.2,'Tokhm'); run(.3); ok(!k.hero.root.visible&&!k.hero.tail.visible,'nothing of her blocks the egg table'); k.Street.leave(); run(.2); ok(k.hero.root.visible&&k.hero.tail.visible,'and she is back afterwards'); }
  ok(k.progress.games[2]>0&&k.X.owned.has('tokhm')&&JSON.parse(localStorage.getItem('kite-hill')).games.length===3,'wins and stickers are saved'); ok(!k.Street.leave()&&G.state==='walk','leaving puts you back on the terrace'); go(-9.2,-36.2,'Tokhm'); k.toMenu(); ok(G.state==='title','Menu works from inside a game'); k.reset(1); tick(); ok(k.Street.S.game===-1&&$('zone').hidden&&$('meter').hidden,'and nothing is left on screen'); }
return log }'''

MIGRATE = r'''()=>{ const p=kite.progress; kite.save(); return { p:JSON.parse(JSON.stringify(p)), disk:JSON.parse(localStorage.getItem('kite-hill')) } }'''

with sync_playwright() as pw:
    b = pw.chromium.launch(args=ARGS); errs = []; log = []
    def page(save):
        pg = b.new_context(viewport={'width': 640, 'height': 360}).new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        if save is not None: pg.add_init_script('if (!sessionStorage.done) { localStorage.setItem("kite-hill", %s); sessionStorage.done = 1 }' % json.dumps(save))
        pg.goto(URL + '#test'); pg.wait_for_function('window.kite', timeout=120000); return pg
    ok = lambda c, m: log.append(('ok   ' if c else 'FAIL ') + m)
    # 1. migration from a real version 1 save
    pg = page(json.dumps(V1)); r = pg.evaluate(MIGRATE); p, disk = r['p'], r['disk']
    ok(all(p[k] == v for k, v in V1.items()), 'version 1 save loads with every old field intact')
    ok(p['v'] == 2 and p['fest'] == 0 and p['trophies'] == [] and p['daily'] == '', 'new fields get their defaults')
    ok(all(disk[k] == v for k, v in V1.items()) and disk['v'] == 2, 'saving keeps the old progress and adds the version')
    ok(pg.evaluate("kite.C.design.paper===6&&kite.C.design.mark===5"), 'old kite design kept')
    ok(pg.inner_text('#go') == 'Continue: The sixth kite', 'continue button still points at chapter 3, now by name'); pg.close()
    # 2. damaged and odd saves never crash and never keep junk
    for bad in ['{not json', '[1,2,3]', 'null', '"text"', json.dumps({**V1, 'fest': 99, 'trophies': [0, 0, 7, 'x'], 'daily': 'yesterday', 'best': -5, 'mark': 12})]:
        pg = page(bad); p = pg.evaluate('kite.progress')
        ok(p['fest'] in range(6) and all(t in range(5) for t in p['trophies']) and p['daily'] == '' and p['best'] >= 0 and pg.evaluate('kite.C.design.mark') < 10, 'odd save handled: ' + bad[:30]); pg.close()
    # 3. no save at all
    pg = page(None); ok(pg.evaluate("kite.progress.v===2&&kite.progress.ch===1"), 'fresh player starts at chapter 1')
    # 4. the game itself
    log += pg.evaluate(GAME)
    # 5. the title grows with the story: a new player sees only Start walking
    pg = b.new_context(viewport={'width': 900, 'height': 520}).new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(URL); pg.wait_for_selector('#title:not([hidden])', timeout=120000)
    ok(pg.is_visible('#go') and not pg.is_visible('#chapters') and not pg.is_visible('#modes') and pg.inner_text('#go') == 'Start walking', 'new player: only Start walking')
    pg.close()
    # a returning player (the version 1 save) sees every chapter, the modes, and the chapter by name
    ctx = b.new_context(viewport={'width': 900, 'height': 520}); ctx.add_init_script('if (!sessionStorage.done) { localStorage.setItem("kite-hill", %s); sessionStorage.done = 1 }' % json.dumps(json.dumps(V1)))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(URL); pg.wait_for_selector('#title:not([hidden])', timeout=120000)
    ok(pg.inner_text('#go') == 'Continue: The sixth kite' and pg.is_visible('#modes') and pg.locator('[data-ch]:visible').count() == 7, 'returning player: Continue: The sixth kite, all chapters and modes')
    ok(pg.inner_text('#daily').startswith('Today: '), 'title shows the daily challenge: ' + pg.inner_text('#daily'))
    pg.click('#festBtn'); ok(pg.is_visible('#fest') and pg.evaluate("document.activeElement.textContent==='Fly'"), 'festival panel opens with focus on the first rival')
    pg.keyboard.press('Escape'); ok(not pg.is_visible('#fest'), 'Escape closes it')
    small = [n for n in pg.evaluate("[...document.querySelectorAll('#modes button,#chapters button')].filter(b=>b.offsetParent).map(b=>b.getBoundingClientRect().height)") if n < 44]; ok(not small, 'title buttons at least 44 px tall')
    # Menu goes back to the title and keeps the saved chapter
    pg.click('#festBtn'); pg.click('#ladder .go >> nth=0'); pg.wait_for_timeout(1500); ok(pg.is_visible('#make'), 'festival match opens the bench')
    pg.click('#tie'); pg.wait_for_timeout(500); pg.click('#menuBtn'); pg.wait_for_timeout(1800)
    ok(pg.is_visible('#title') and pg.evaluate("document.getElementById('hud').hidden && document.getElementById('goal').hidden") and pg.inner_text('#go') == 'Continue: The sixth kite', 'Menu returns to the title, saved chapter kept')
    pg.click('#go'); pg.wait_for_timeout(1500); pg.keyboard.press('Escape'); pg.wait_for_timeout(1800); ok(pg.is_visible('#title'), 'Esc while walking opens the menu')
    pg.close()
    # phone portrait: the hint is readable and the ending owns the screen
    pg = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True).new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(URL + '#test'); pg.wait_for_function('window.kite', timeout=120000)
    w = pg.evaluate("()=>{document.getElementById('title').hidden=true;document.getElementById('hud').hidden=false;kite.reset(1);kite.step(1/30);return document.getElementById('hint').getBoundingClientRect().width}")
    ok(w > 300, 'portrait hint is %d px wide' % w)
    covered = pg.evaluate("()=>{kite.finish(1);return ['act','hop','stick','hint'].filter(id=>{const e=document.getElementById(id);return e.offsetParent&&getComputedStyle(e).display!=='none'})}")
    ok(not covered and pg.is_visible('#endMenu'), 'end screen hides the game controls and offers Menu ' + str(covered))
    print('\n'.join(log)); print('page errors:', errs); b.close()
    assert not errs and not any(l.startswith('FAIL') for l in log)
