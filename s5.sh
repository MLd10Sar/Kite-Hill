S="document.getElementById('title').hidden=true;document.getElementById('hud').hidden=false;"
python3 shot.py a1 "" a2 "$S kite.reset(1);at(.2,-8.8,.4,.12);run(.8);kite.use(true);run(.05);kite.use(false);run(.3)" a3 "at(-4.4,-33.6,.05,.12);run(.8)" a4 "at(-7.2,-31.6,.2,.1);kite.keys.add('KeyW');run(1);kite.keys.clear();run(.5)" a5 "at(-.5,-63,.5,.1);run(1)" a6 "kite.reset(3);at(-1,-64,.4,.1);run(1)" a7 "kite.reset(4);run(1.5)" a8 "kite.\$('tie').click();kite.keys.add('KeyW');run(1);kite.keys.clear();kite.C.duel.cuts=7;run(5)" && python3 -c "
from PIL import Image
im=Image.new('RGB',(1920,2160))
for i in range(8): im.paste(Image.open(f'/tmp/a{i+1}.jpg').resize((960,540)),((i%2)*960,(i//2)*540))
im.save('/tmp/s.jpg')"
