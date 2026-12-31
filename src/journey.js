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

function shootingStar(parent,map,tailLength=13) {
  const node = group(parent);
  const shape = new T.Shape();
  // Rounded tips with a shallow saddle between them.
  const corners = Array.from({length:8},(_,i)=>{
    const r = i%2 ? .82 : 1.63;
    return new T.Vector2(Math.cos(i*Math.PI/4)*r,Math.sin(i*Math.PI/4)*r);
  });
  const start = corners[7].clone().lerp(corners[0],.5);
  shape.moveTo(start.x,start.y);
  corners.forEach((p,i)=>{
    const end = p.clone().lerp(corners[(i+1)%8],.5);
    shape.quadraticCurveTo(p.x,p.y,end.x,end.y);
  });
  const geometry = new T.ExtrudeGeometry(shape,{
    depth:.16, bevelThickness:.15, bevelSize:.15, bevelSegments:4, curveSegments:6,
  });
  const positions = geometry.attributes.position;
  const colors = [], color = new T.Color(), gold = new T.Color('#fffdd2');
  for (let i=0;i<positions.count;i++) {
    const x=positions.getX(i), y=positions.getY(i), h=positions.getZ(i);
    const light = .56+h*1.35-.16*(x*x+y*y)+.08*Math.sin(x*9+y*6);
    color.set('#ffa125').lerp(gold,T.MathUtils.clamp(light,0,1));
    colors.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const star = new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  star.rotation.x = -Math.PI/2;
  star.position.y = -.31;
  node.surface = group(node);
  node.surface.add(star);
  const halo = new T.Sprite(new T.SpriteMaterial({map,color:'#ffb131',transparent:true,
    blending:T.AdditiveBlending,depthWrite:false,opacity:.77,toneMapped:false}));
  halo.scale.set(6.7,3.6,1);
  halo.position.y = -.16;
  node.add(halo);
  const sparks = [];
  for(let i=0;i<120;i++) sparks.push(0,0,0);
  const dust = new T.BufferGeometry();
  const dots = new T.Float32BufferAttribute(sparks,3).setUsage(T.DynamicDrawUsage);
  dust.setAttribute('position',dots);
  const trail = new T.Points(dust,new T.PointsMaterial({color:'#ffe793',map,size:.14,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
  trail.frustumCulled = false;
  node.add(trail);
  node.flow = t=>{
    if (!node.visible) return;
    for(let i=0;i<dots.count;i++){
      const u = (i*.618034+t*.94)%1;
      const r = .52+u*.52;
      dots.setXYZ(i,Math.cos(i*81)*r,-.22+.36*Math.sin(i*37)*r,u*tailLength);
    }
    dots.needsUpdate=true;
  };
  for (const side of [-1,0,1]) {
    const tail = new T.Mesh(new T.ConeGeometry(.32,tailLength,12),new T.MeshBasicMaterial({
      color:side ? '#ff9c21' : '#fff878', transparent:true, opacity:side ? .27 : .53,
      blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
    }));
    tail.rotation.x = Math.PI/2;
    tail.position.set(side*.38,-.3,tailLength/2+.1);
    node.add(tail);
  }
  return node;
}

export function createJourney(scene, rig, map) {
  const friend = companion(scene,'yoimiya');
  const child = companion(scene,'avin');
  const paimon = companion(scene,'paimon');
  const fairy = hillside(scene);
  const {wings,hands,sleeves} = glider(rig);
  const animateCast = createCast({yoimiya:friend,paimon,spirit:{root:fairy},traveler:{root:sleeves,hands}});
  const ride = shootingStar(scene,map);
  const second = shootingStar(scene,map,3.5);
  const seat = shootingStar(scene,map,2.4);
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
    const platform = step(21,24)*(1-step(54,57));
    ride.position.set(0,y - 3*(1-platform),z-1.06);
    ride.scale.setScalar(platform*1.38);
    ride.visible = platform > .01;
    const offer = step(17.3,19.7)-step(20.35,21.75);
    wings.visible = t >= 58;
    wings.position.set(.14*step(84,90),eye-.48,-1.72+.2*step(84,90));
    wings.scale.setScalar(step(58,61));
    sleeves.visible = offer > 0 || wings.visible;
    sleeves.position.copy(wings.position);
    sleeves.scale.setScalar(offer > 0 ? 1 : wings.scale.x);
    const detailed = !friend.body.visible;
    const lookBack = step(70,74)-step(80,84);
    const close = step(84,90);
    const settle = Math.sin(Math.PI*step(64,67));
    const drift = .028*Math.sin((t-65)*1.4) - .09*settle;
    for (const [i,hand] of hands.entries()) {
      hand.rotation.x = .63*caught;
      hand.position.set((i ? .09 : -.14)*caught, (.40 + drift - i*.08)*caught,0);
    }
    light.intensity = 1.4 + platform*(detailed ? .65 : 1.1);

    const approach = step(17,20);
    const point = step(2,4)-step(7,9);
    const reach = step(17,20)-step(22,24);
    const wave = step(40,43)-step(48,50);
    const tumble = step(53,59)-caught;
    const sway = Math.sin(t*1.8);
    const roll = -.27*jump + .54*tumble + (1.39+.035*sway-.25*lookBack-.18*close)*caught;
    const yaw = (-.38 + 3.1*step(20,23) - 2.98*step(32,40))*(1-caught);
    // Rotate about the pelvis. The camera keeps its real-world horizon.
    const hip = detailed ? .81 : .57;
    const seated = .73 + .045*sway;
    const hipY = T.MathUtils.lerp(hip + .46*jump + .6*step(53,57), seated, platform);
    friend.root.rotation.set(0,yaw,roll,'YXZ');
    friend.root.position.set(
      (1.05-.26*approach+.13*rise)*(1-caught) + .14*close + hip*Math.sin(roll)*Math.cos(yaw),
      y + T.MathUtils.lerp(hipY,eye-.37+drift,caught) - hip*Math.cos(roll),
      z - 2.88 + .83*approach - .28*rise - 2.18*step(51,57) + 2.92*caught + .2*close - hip*Math.sin(roll)*Math.sin(yaw));
    friend.head.rotation.y = .24*point - .52*(step(34,39)-step(46,51)) + .14*caught + .29*lookBack;
    friend.head.rotation.x = -.32*point + .09*reach + .21*caught + .18*lookBack - .34*close + .05*sway;
    friend.head.rotation.z = -.41*caught-.18*lookBack+.055*sway;
    friend.arms[0].rotation.x = -1.27*reach - .56*wave - .37*caught + .19*platform;
    friend.arms[1].rotation.x = -.55*point - .4*caught + .24*platform;
    friend.arms[0].rotation.z = -.2 - (.78+.21*Math.sin(5*t))*wave - .74*tumble + .31*caught;
    friend.arms[1].rotation.z = .24 + 1.64*point + .94*tumble - .32*caught;
    friend.legs.forEach((leg,i)=>{
      const swing = Math.sin(t*2.6+i*Math.PI);
      leg.rotation.x = -1.48*platform - .67*caught - .32*i*tumble;
      leg.rotation.z = .13*caught;
      friend.knees[i].rotation.set((1.34+.21*swing)*platform+.73*caught+.59*i*tumble,0,-.58*caught);
    });

    // Both versions sit on the edge, with the star clear of the calves.
    const seatSize = step(21,24)-step(54,56);
    seat.visible = seatSize > .01;
    seat.scale.setScalar(.44*seatSize);
    seat.surface.rotation.y = yaw + Math.PI/4;
    seat.position.set(friend.root.position.x-.22*Math.sin(yaw),y+seated-.09-.72*(1-platform),
      friend.root.position.z-.22*Math.cos(yaw));

    // Avin reaches for her friend, pushes off and sits down on her star.
    const stand = step(13,17), launch = step(21,25);
    const run = step(18,22), stride = Math.sin(run*16)*Math.sin(run*Math.PI);
    const sit = step(22,25);
    const brace = step(21,23)-step(25,29);
    const hello = step(34,37)-step(41,44);
    const look = step(9,12)-step(16,19);
    const bob = .06*Math.sin(t*1.9);
    const childYaw = .34 + 2.44*run - 2.19*step(23,32);
    const childX = -1.39 - 1.06*step(21,31) + .19*caught;
    const childZ = z-2.85-1.2*run+.59*launch;
    const childY = y-.1*(1-stand)+(.48+bob+.62*caught)*sit + .36*Math.sin(launch*Math.PI);
    child.root.position.set(childX,childY,childZ);
    child.root.rotation.set(.19*Math.sin(stand*Math.PI)+.07*sit+.98*brace,childYaw,.06*sway*sit,'YXZ');
    child.head.rotation.set(-.18+.21*look-.13*hello-.67*brace+.055*Math.sin(3*t),.65*look-.35*hello,.09*sway);
    child.legs.forEach((leg,i) => {
      const swing = Math.sin(3*t+i*Math.PI);
      leg.rotation.x = -1.42*(1-stand+sit)+1.12*brace + (i ? 1 : -1)*.76*stride;
      child.knees[i].rotation.x = 1.34*(1-stand)+(1.33+.31*swing)*sit+.55*Math.abs(stride)-.7*brace;
      child.arms[i].rotation.x = -.65*(1-stand)+(i ? -.65 : .65)*stride+.24*sit-1.24*brace-(i ? .61*look+.44*hello : 0);
    });
    child.arms[0].rotation.z = -.23-.29*launch-.11*sway*sit;
    child.arms[1].rotation.z = .26 + 1.43*look + (1.85+.38*Math.sin(t*6))*hello+.21*sit;
    second.visible = t > 21;
    second.scale.setScalar(.46*launch);
    second.surface.rotation.y = childYaw + Math.PI/4;
    // The torso pivots forward over the palms before the hips take the weight.
    const support = -.27+.89*brace;
    second.position.set(childX+support*Math.sin(childYaw),childY+.37*sit*(1-brace),
      childZ+support*Math.cos(childYaw));
    fairy.position.copy(child.root.position).add(new T.Vector3(.87,1.03+.07*Math.sin(t*3),.05));
    paimon.root.position.set(2.28 + .19*Math.cos(t*.47),y+1.31+.15*Math.sin(t*1.6),z-3.63);
    paimon.root.rotation.y = -.53;
    paimon.arms[0].rotation.z = -.84;
    paimon.arms[1].rotation.z = .84;
    ride.flow(t);
    seat.flow(t);
    second.flow(t);
    const line = lines.findLast(line => t >= line[0]);
    // Follow her animated wrist while she reaches, then release before the turn.
    animateCast(t,t-line[0] < 3.6 ? line[1] : '',offer);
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
