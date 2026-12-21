S="document.getElementById('title').hidden=true;document.getElementById('hud').hidden=false;"
python3 shot.py a1 "$S kite.reset(2);at(.2,4,2.9,.05);run(1)" a2 "at(-5,-36,2.2,.1);run(.6)" a3 "at(-5,-36.2,.2,.15);run(.6)" a4 "at(1.2,-63.2,.2,.05);run(.6)" a5 "kite.G.parts=['bike','pump','tea','swing'];kite.G.state='make';kite.\$('goal').hidden=true;kite.\$('make').hidden=false;at(.6,-15.4,0);run(3)" a6 "kite.\$('make').hidden=true;kite.reset(3);run(1)" a7 "kite.world.lamps.slice(0,4).forEach(l=>{l.on=true;l.halo.visible=true;l.glass.material.color.set(0xffdf9a);l.light.intensity=22});kite.world.light(.23);at(0.4,-28.5,.5);run(.6)" a8 "kite.world.lamps[4].on=true;at(7.7,-58.2,1.57);run(.5);kite.use(true);run(.04);kite.use(false);kite.C.f.n=3;kite.world.light(.5);kite.keys.add('KeyW');run(1);kite.keys.clear();run(1.5)" a9 "for(let i=0;i<900&&kite.G.state==='fly';i++){const o=kite.C.orbs.find(o=>!o.got);if(o){const[y,z]=kite.C.orbAt(o,kite.G.t);kite.C.f.y=y;kite.C.f.z=z}else kite.C.f.n=8;kite.step(1/30)};run(7)" b1 "kite.reset(3,true);run(1.5)" b2 "at(-4.6,-36,-1.3,.0);run(1)" b3 "at(.2,-1,-.2,.05);run(1.5)" && python3 -c "
from PIL import Image
ns=['a%d'%i for i in range(1,10)]+['b1','b2','b3']
im=Image.new('RGB',(960*2,540*6))
for i,n in enumerate(ns): im.paste(Image.open(f'/tmp/{n}.jpg').resize((960,540)),((i%2)*960,(i//2)*540))
im.save('/tmp/s.jpg')"
