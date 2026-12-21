python3 shot.py a1 "document.getElementById('title').hidden=true;kite.reset();at(-5,-36,0);kite.P.yaw=.9;run(.4);kite.camera.position.set(-3.9,6.5,-34.5);kite.camera.lookAt(-5,5.95,-36);kite.camera.updateMatrixWorld()" a2 "kite.camera.position.set(-6.3,6.4,-37.5);kite.camera.lookAt(-5,5.8,-36);kite.camera.updateMatrixWorld()" a3 "at(6.6,-58.6,-.9,.28);run(1)" a4 "kite.G.state='home';kite.G.gave=true;at(-5,-35,-1.57);kite.G.boyS=20;run(1)" a5 "kite.G.boyS=40;at(.2,-13,3.14);kite.boy.root.position.set(0,0,-11);run(1.4)" a6 "kite.G.boyS=99;at(-.6,-3.4,-.65,.05);run(3)" && python3 -c "
from PIL import Image
im=Image.new('RGB',(1280*2,720*3))
for i in range(6): im.paste(Image.open(f'/tmp/a{i+1}.jpg'),((i%2)*1280,(i//2)*720))
im.resize((1920,1620)).save('/tmp/s.jpg')"
