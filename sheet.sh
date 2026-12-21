python3 shot.py a1 "document.getElementById('title').hidden=true;document.getElementById('hud').hidden=false;kite.reset();run(.4)" a2 "at(-4,-34,.62,-.12);run(.4)" a3 "at(1,-9,-.9,-.05);run(.6)" a4 "at(6.8,-56.4,-1.2,.2);run(.5)" a5 "kite.P.pos.set(7.7,12,-58.6);kite.G.state='reel';kite.G.reel=.4;kite.G.cycle=1.4;kite.use(true);run(2)" a6 "kite.G.state='home';kite.G.gave=true;kite.use(false);at(0,-27,3.14);kite.P.yaw=0;kite.G.boyS=31;kite.boy.root.position.set(0,2,-24);run(3)" && python3 -c "
from PIL import Image
im=Image.new('RGB',(1280*2,720*3))
for i in range(6): im.paste(Image.open(f'/tmp/a{i+1}.jpg'),((i%2)*1280,(i//2)*720))
im.resize((1920,1620)).save('/tmp/s.jpg')"
