S="document.getElementById('title').hidden=true;document.getElementById('hud').hidden=false;"
python3 shot.py a1 "$S kite.reset(2);at(0,3.4,-2.7,.1);run(1)" a2 "at(-2.6,-34.6,-2.8,.15);run(.6)" a3 "at(-7.6,-34.6,.5,.2);run(.6)" a4 "at(.4,-65.2,.1,.15);run(.75)" a5 "kite.reset(3);at(.1,-12,0);run(1)" a6 "kite.reset(3,true);run(2.5)" a7 "at(-4.6,-36,-1.3,.0);run(1)" a8 "at(.4,-11.5,3.0,.05);kite.G.boyS=99;kite.C.folk.kid.root.position.set(1.3,0,-7);run(2)" && python3 -c "
from PIL import Image
im=Image.new('RGB',(1920,2160))
for i in range(8): im.paste(Image.open(f'/tmp/a{i+1}.jpg').resize((960,540)),((i%2)*960,(i//2)*540))
im.save('/tmp/s.jpg')"
