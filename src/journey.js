import { createCast } from './cast.js';
import { createScore } from './score.js';
import * as T from 'three';
import { companion, glider, group, hillside } from './companions.js';

const lines = [
  [0, '宵宫', '旅行者，快看崖下面！'],
  [5, '派蒙', '星星……怎么是往天上飞的？'],
  [10, '艾文', '兰莎妮，我也想跟他们一起去！'],
  [14, '兰莎妮', '来，拉着我的手。'],
  [18, '宵宫', '抓紧我。我们也去天上看看！'],
  [23, '', ''],
  [30, '派蒙', '往左看，是艾文！'],
  [38, '艾文', '我追上你们啦！'],
  [44, '宵宫', '从这里看，云就像海一样。'],
  [50, '', ''],
  [55, '派蒙', '星星在往下落……宵宫！'],
  [59, '旅行者', '展开风之翼，接住她！'],
  [64, '', ''],
  [69, '宵宫', '原来在烟花里看烟花，是这样的啊。'],
  [76, '', ''],
  [87.1, '宵宫', '就像……'],
  [88.9, '宵宫', '就像……烟花一样。'],
  [91, '', ''],
];
const duration = 92;
const smooth = T.MathUtils.smoothstep;

// The label stays in the direction of travel and is rendered in both eyes.
function dialogue(rig) {
  const canvas = document.createElement('canvas');
  canvas.width = 1408;
  canvas.height = 156;
  const ctx = canvas.getContext('2d');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const panel = new T.Mesh(new T.PlaneGeometry(3.6,.399),new T.MeshBasicMaterial({
    map, transparent:true, depthTest:false, depthWrite:false, toneMapped:false,
  }));
  panel.renderOrder = 100;
  rig.add(panel);
  const subtitles = document.createElement('div');
  subtitles.className = 'subtitles';
  document.querySelector('#experience').append(subtitles);
  let last;
  return (line, eye, inVR) => {
    panel.position.set(0,eye - 1.25,-3.2);
        const text = line?.[2] ? line[1] + '　' + line[2] : '';
    if (subtitles.textContent !== text) subtitles.textContent = text;
    panel.visible = inVR && !!text;
    if (!panel.visible || line === last) return;
    last = line;
    ctx.clearRect(0,0,1408,156);
    const gradient = ctx.createLinearGradient(0,0,1408,0);
    gradient.addColorStop(0,'transparent');
    gradient.addColorStop(.25,'#021024bc');
    gradient.addColorStop(.75,'#021024bc');
    gradient.addColorStop(1,'transparent');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,1408,156);
    ctx.textAlign = 'center';
    ctx.font = 'bold 39px sans-serif';
    ctx.fillStyle = '#ffdc83';
    ctx.fillText(line[1],704,52);
    ctx.font = '46px sans-serif';
    ctx.fillStyle = 'white';
    ctx.fillText(line[2],704,118,1310);
    map.needsUpdate = true;
  };
}

function shootingStar(parent,tailLength=13) {
  const node = group(parent);
  const shape = new T.Shape();
  for (let i=0;i<8;i++) {
    const r = i%2 ? .68 : 1.62;
    const x = r*Math.cos(i*Math.PI/4), y = r*Math.sin(i*Math.PI/4);
    if (i) shape.lineTo(x,y);
    else shape.moveTo(x,y);
  }
  const star = new T.Mesh(new T.ExtrudeGeometry(shape,{
    depth:.15, bevelThickness:.09, bevelSize:.12, bevelSegments:3,
  }),new T.MeshBasicMaterial({color:'#ffdf64',toneMapped:false}));
  star.rotation.x = -Math.PI/2;
  star.position.y = -.24;
  node.add(star);
  const core = star.clone();
  core.material = new T.MeshBasicMaterial({color:'#fff8bc',toneMapped:false});
  core.scale.set(.82,.82,1);
  core.position.y += .008;
  node.add(core);
  for (const side of [-1,0,1]) {
    const tail = new T.Mesh(new T.ConeGeometry(.34,tailLength,12),new T.MeshBasicMaterial({
      color:side ? '#ff9c21' : '#fff878', transparent:true, opacity:.65, depthWrite:false,
    }));
    tail.rotation.x = Math.PI/2;
    tail.position.set(side*.38,-.21,tailLength/2+.1);
    node.add(tail);
  }
  return node;
}

export function createJourney(scene, rig) {
  const friend = companion(scene,'yoimiya');
  const child = companion(scene,'avin');
  const paimon = companion(scene,'paimon');
  const fairy = hillside(scene);
  const animateCast = createCast({yoimiya:friend,paimon,spirit:{root:fairy}});
  const ride = shootingStar(scene);
  const second = shootingStar(scene);
  const {wings,hands} = glider(rig);
  const seat = shootingStar(scene,2.4);
  const caption = dialogue(rig);
  const score = createScore();
  const light = new T.PointLight('#ffae44',4,6);
  rig.add(light);
  light.position.set(0,.7,-1.65);

  let time = 0, running = false, previous = 0;
  const button = document.createElement('button');
  button.className = 'journey';
  document.querySelector('.title').append(button);
  const track = document.createElement('input');
  track.type = 'range';
  track.min = 0;
  track.max = duration;
  track.step = .1;
  track.value = 0;
  track.ariaLabel = '故事进度';
  document.querySelector('.controls').prepend(track);

  const experience = document.querySelector('#experience');
  function syncControls() {
    score.sync(time,running);
    experience.classList.toggle('playing',running);
    if (running) button.textContent = '暂停';
    else if (time === duration) button.textContent = '重温故事';
    else button.textContent = time ? '继续' : '开始故事 · 92 秒';
  }
  function toggle(restart = false) {
    if (restart || time >= duration) time = 0;
    running = restart || !running;
    syncControls();
  }
  button.textContent = '开始故事 · 92 秒';
  button.onclick = () => toggle();
  track.oninput = () => {
    time = Number(track.value);
    if (time === duration) running = false;
    syncControls();
  };

  const pauseLine = [0,'旅行者','已暂停 · 按下扳机继续'];
  const endLine = [0,'旅行者','按下扳机重温故事'];
  function frame(now, eye, inVR) {

    if (running) {
      time = Math.min(duration,time + Math.min(.1,now-previous));
      if (time >= duration) toggleEnd();
    }
    if (running) score.follow(time);
    previous = now;
    track.value = time;
    const t = time;
    const step = (from,to) => smooth(t,from,to);
    const leap = step(20,25), rise = step(26,43), glide = step(42,68);
    const fall = step(55,64), caught = step(60,65);
    const jump = Math.sin(leap*Math.PI);
    // Move the shared camera parent only. Head tracking and horizon stay independent.
    const z = -10*leap - 19*rise - 21*glide - 6*step(68,89);
    const y = jump*.64 - 3.4*step(22,26) + 21*rise - 10*fall;
    rig.position.set(0,y,z);
    const platform = step(23,26)*(1-step(54,59));
    ride.position.set(0,y - 3*(1-platform),z-1.06);
    ride.scale.setScalar(platform*1.38);
    ride.visible = platform > .01;
    wings.visible = t >= 58;
    wings.position.set(0,eye-.48,-1.72);
    wings.scale.setScalar(step(58,61));
    const detailed = !friend.body.visible;
    const hold = detailed ? caught : 0;
    for (const hand of hands) hand.rotation.x = .74*hold;
    hands[0].position.set(-.08*hold,.56*hold,0);
    hands[1].position.set(-.12*hold,.41*hold,0);
    light.intensity = 1.4 + platform*(detailed ? .65 : 3);

    const approach = step(17,20);
    friend.root.position.set(
      1.05 - .26*approach + .13*rise - .42*caught,
      y + .46*jump + .56*step(53,57) - .47*caught,
      z - 2.88 + .83*approach - .28*rise - 2.18*step(51,57) + 2.85*caught);
    friend.root.rotation.y = -.38 + 3.1*step(20,23) - 2.78*step(33,40) + .19*caught;
    friend.root.rotation.z = -.1*jump - .49*step(54,60) + 1.42*caught;
    friend.root.position.y += (.54 + eye - 1.63)*caught;
    friend.head.rotation.y = .32*Math.sin(t*.75) * (step(36,40)-step(49,52)) + .42*(step(68,72)-step(79,83));
    friend.head.rotation.x = -.26*step(2,7) + .29*step(7,10) - .25*step(67,74);
    friend.arms[0].rotation.x = -1.24*step(17,20)*(1-step(22,24));
    friend.arms[0].rotation.z = -.24 - 1.32*step(41,44)*(1-step(48,50)) - .92*(fall-caught);
    friend.arms[1].rotation.z = .29 + 1.73*step(2,4)*(1-step(7,9)) + .86*(fall-caught);
    for (const leg of friend.legs) leg.rotation.x = -1.15*platform;
    friend.root.position.y -= .28*platform;

    seat.visible = detailed && platform > .01;
    seat.scale.setScalar(.46*platform);
    seat.position.copy(friend.root.position);
    seat.position.y += .96;
    // Keep the gap between star points beneath her knees as she turns.
    seat.rotation.y = friend.root.rotation.y + Math.PI/4;
    seat.position.x -= .17*Math.sin(friend.root.rotation.y);
    seat.position.z -= .17*Math.cos(friend.root.rotation.y);

    // Avin stands up on the ledge, then draws alongside on her own star.
    const stand = step(13,17), launch = step(22,33);
    const run = step(18,22);
    child.root.position.set(-1.39 - 1.24*launch + .8*step(65,75),
      -.1*(1-stand) + (y+.53)*launch + Math.sin(run*Math.PI)*.34,
      -2.85 - 1.2*run + (z+.27)*launch);
    child.root.rotation.y = .34 + 2.44*run - 2.19*launch;
    child.legs.forEach((leg,i) => {
      leg.rotation.x = -1.25*(1-stand) + Math.sin(run*16 + i*Math.PI)*.73*Math.sin(run*Math.PI);
    });
    child.arms[1].rotation.z = .36 + 1.7*step(34,37)*(1-step(42,45));
    second.visible = t > 21;
    second.scale.setScalar(.69*step(21,23));
    second.position.copy(child.root.position);
    fairy.position.copy(child.root.position).add(new T.Vector3(.57,1.03+.07*Math.sin(t*3),.27));
    paimon.root.position.set(1.98 + .28*Math.cos(t*.47),y+1.31+.15*Math.sin(t*1.6),z-3.63);
    paimon.root.rotation.y = -.53;
    paimon.arms[0].rotation.z = -.84;
    paimon.arms[1].rotation.z = .84;
    const line = lines.findLast(line => t >= line[0]);
    animateCast(t,t-line[0] < 3.6 ? line[1] : "");
    caption(!running && inVR ? (t >= duration ? endLine : pauseLine)
      : line,eye,inVR);
    return t;
  }
  function toggleEnd() {
    running = false;
    syncControls();
  }
  return {frame, toggle, unlock:score.unlock};
}
