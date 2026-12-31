import { createJourney } from './journey.js';
import * as T from 'three';

const tau = Math.PI * 2;
const vector = T.Vector3;
const color = value => new T.Color(value);

function add(scene, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return mesh;
}

function surface(canvas, options = {}) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map, ...options });
}

function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

// Generate a seamless cloud panorama once, keeping headset frame costs low.
function sky(scene, palette, random, clouds) {
  const ctx = canvasOf(2048, 1024);
  const gradient = ctx.createLinearGradient(0, 0, 0, 630);
  [0, .5, .74, .85, 1].forEach((stop, i) => gradient.addColorStop(stop, palette[i]));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 2048, 1024);
  if (clouds) {
    const noise = Float32Array.from({ length: 65536 }, random);
    const sample = (x, y) => noise[(x & 255) + (y & 255) * 256];
    function smoothNoise(x, y, period) {
      const u = Math.floor(x), v = Math.floor(y);
      const right = (u + 1) % period;
      const a = T.MathUtils.smoothstep(x - u, 0, 1);
      const b = T.MathUtils.smoothstep(y - v, 0, 1);
      return T.MathUtils.lerp(
        T.MathUtils.lerp(sample(u, v), sample(right, v), a),
        T.MathUtils.lerp(sample(u, v + 1), sample(right, v + 1), a), b);
    }
    const pixels = ctx.getImageData(0, 160, 2048, 375);
    for (let y = 0; y < 375; y++) {
      for (let x = 0; x < 2048; x++) {
        let density = 0;
        for (let scale = 8; scale <= 512; scale *= 2) {
          density += (smoothNoise(x * scale / 2048, y * scale / 960, scale) - .5) * (8 / scale) ** .72;
        }
        const amount = T.MathUtils.smoothstep(density + (y / 375) ** 4, .08, .68) * (1 - T.MathUtils.smoothstep(y,330,375));
        const index = (x + y * 2048) * 4;
        for (let channel = 0; channel < 3; channel++) {
          const shade = clouds[channel] * (1.15 - .5 * density);
          pixels.data[index + channel] = T.MathUtils.lerp(pixels.data[index + channel], shade, amount);
        }
      }
    }
    ctx.putImageData(pixels, 0, 160);
  }
  return add(scene, new T.SphereGeometry(220, 64, 40), surface(ctx.canvas, { side: T.BackSide, fog: false }));
}

function haloTexture() {
  const ctx = canvasOf(128, 128);
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [radius, alpha] of [[0,1],[.07,.95],[.2,.38],[.5,.09],[1,0]]) {
    glow.addColorStop(radius, 'rgba(255,255,255,' + alpha + ')');
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(ctx.canvas);
}

function glow(scene, map, tint, size) {
  const sprite = new T.Sprite(new T.SpriteMaterial({
    map, color: tint, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog:false,
  }));
  sprite.scale.setScalar(size);
  scene.add(sprite);
  return sprite;
}

function stars(scene, random, map) {
  const positions = [];
  for (let i = 0; i < 3900; i++) {
    const star = new vector().setFromSphericalCoords(180, Math.acos(random()), random() * tau);
    positions.push(...star.toArray());
    if (i % 120 === 0) glow(scene, map, '#c4dfff', 2.6).position.copy(star);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  scene.add(new T.Points(geometry, new T.PointsMaterial({ color: '#bbe7ff', size: .31 })));
}

function instances(scene, geometry, count, place) {
  const batch = new T.InstancedMesh(geometry, new T.MeshLambertMaterial({ side: T.DoubleSide }), count);
  const pose = new T.Object3D();
  for (let i = 0; i < count; i++) {
    const tint = place(pose, i);
    pose.updateMatrix();
    batch.setMatrixAt(i, pose.matrix);
    batch.setColorAt(i, color(tint));
  }
  scene.add(batch);
  return batch;
}

function terrain(scene, random, meadow) {
  const height = (x, z) => {
    const r = Math.hypot(x, z);
    if (meadow) return .065 * Math.sin(x * 1.1) * Math.sin(z);
    const hills = Math.sin(x * .27) + Math.cos(z * .41) + Math.sin((x + z) * .17);
    return T.MathUtils.smoothstep(r, 1, 16) * (hills * .62 - .32)
      + T.MathUtils.smoothstep(r, 23, 68) * (6 + hills * 2.5);
  };
  const land = meadow
    ? new T.PlaneGeometry(24, 24, 72, 72).rotateX(-Math.PI / 2).translate(0,0,8)
    : new T.PlaneGeometry(170, 170, 144, 144).rotateX(-Math.PI / 2);
  if (meadow) {
    const cliff = new T.BoxGeometry(24,32,24,36,8,36);
    const rocks = cliff.attributes.position;
    for (let i = 0; i < rocks.count; i++) {
      const x = rocks.getX(i), y = rocks.getY(i), z = rocks.getZ(i);
      const roughness = Math.min(1,(16-y)*.35);
      rocks.setZ(i,z + roughness*(Math.sin(3*x)*.44 + Math.cos(x+y)*.21));
      if (y === 16) rocks.setY(i,y+height(x,z+8)-.006);
    }
    cliff.computeVertexNormals();
    add(scene,cliff,new T.MeshLambertMaterial({color:'#243654',flatShading:true}),0,-16,8);
    instances(scene,new T.CylinderGeometry(.18,1.2,1,9),32,(pose,i)=>{
      const angle = i * tau / 32;
      const r = 75 + random()*26;
      pose.position.set(Math.sin(angle)*r,-16,-30 + Math.cos(angle)*r);
      pose.scale.set(7+random()*8,18+random()*11,8);
      return '#214266';
    });
  }
  const points = land.attributes.position;
  for (let i = 0; i < points.count; i++) points.setY(i, height(points.getX(i), points.getZ(i)));
  land.computeVertexNormals();
  add(scene, land, new T.MeshLambertMaterial({ color: meadow ? '#124848' : '#746280', flatShading: true }));
  if (!meadow) {
    instances(scene, new T.DodecahedronGeometry(), 650, pose => {
      const angle = random() * tau;
      const radius = 2 + random() * 53;
      const x = radius * Math.sin(angle), z = radius * Math.cos(angle);
      pose.position.set(x, height(x,z), z);
      pose.rotation.set(random(), random() * tau, random());
      pose.scale.setScalar(.04 + random() ** 4 * radius * .11);
      return random() < .5 ? '#80668c' : '#524969';
    });
    return;
  }
  const blade = new T.ConeGeometry(.04, 1, 3).translate(0, .5, 0);
  instances(scene, blade, 13000, pose => {
    const angle = random() * tau, radius = .62 + random() * 11;
    const x = radius * Math.cos(angle), z = radius * Math.sin(angle);
    pose.position.set(x, height(x,z) - .04, z);
    pose.scale.set(1, .16 + random() * .39, 1);
    if (z < -3.94) pose.scale.setScalar(0);
    pose.rotation.set(random() * .34, angle, random() * .7 - .35);
    return random() < .5 ? '#23736d' : '#155665';
  });
  const petals = new T.SphereGeometry(1, 6, 4);
  const flowers = [];
  let flower;
  instances(scene, petals, 460 * 5, (pose, i) => {
    const angle = i % 5 * tau / 5;
    if (i % 5 === 0) {
      const bearing = random() * tau, radius = 1 + random() * 2.86;
      const x = radius * Math.cos(bearing), z = radius * Math.sin(bearing);
      flower = new vector(x, height(x,z) + .36 + random() * .16, z);
    }
    if (i % 5 === 0) flowers.push(flower);
    pose.position.copy(flower);
    pose.position.x += .045 * Math.sin(angle);
    pose.position.z += .045 * Math.cos(angle);
    pose.rotation.set(-.46, angle, 0, 'YXZ');
    pose.scale.set(.035,.014,.06);
    return i % 5 === 0 ? '#93ebff' : '#489dff';
  });
  instances(scene, new T.CylinderGeometry(.006,.009,1,4), flowers.length, (pose,i) => {
    const p = flowers[i];
    pose.scale.y = p.y - height(p.x,p.z) + .06;
    pose.position.set(p.x,p.y - pose.scale.y/2,p.z);
    return '#318880';
  });
}

function orbit(scene, random) {
  const planet = new T.Group();
  scene.add(planet);
  planet.position.set(12, 36, -85);
  planet.rotation.z = .34;
  const bands = canvasOf(8, 1024);
  for (let y = 0; y < 1024; y++) {
    const hue = 24 + Math.sin(y * .033) * 12;
    bands.fillStyle = 'hsl(' + hue + ',72%,' + (72 + Math.sin(y * .09) * 5 + random() * 6) + '%)';
    bands.fillRect(0, y, 8, 1);
  }
  const planetMap = new T.CanvasTexture(bands.canvas);
  planetMap.colorSpace = T.SRGBColorSpace;
  add(planet, new T.SphereGeometry(25, 72, 48), new T.MeshLambertMaterial({ map: planetMap }));
  for (const [inside, outside, opacity] of [[30,35,.32],[35.3,44,.86],[45,46,.6],[48,54,.48],[55,56,.32]]) {
    const ring = add(planet, new T.RingGeometry(inside, outside, 160), new T.MeshBasicMaterial({
      color: '#ffd9b5', side: T.DoubleSide, transparent: true, opacity, depthWrite: false,
    }));
    ring.rotation.x = -Math.PI / 2 + .12;
  }
  const moon = add(scene, new T.SphereGeometry(5,32,24), new T.MeshLambertMaterial({color:'#c7d5ef'}), -41, 20, -55);
  return t => {
    planet.rotation.y = .03 * Math.sin(t * .08);
    moon.position.y = 20 + 2 * Math.sin(t * .045);
  };
}

function tide(scene, map) {
  const sun = add(scene, new T.CircleGeometry(13, 80), new T.MeshBasicMaterial({color:'#fff4bb', toneMapped:false}), 0, 13, -135);
  glow(scene, map, '#ff9141', 104).position.copy(sun.position);
  const red = new T.MeshLambertMaterial({ color: '#c74019' });
  const black = new T.MeshLambertMaterial({ color: '#262338' });
  function beam(x, y, width, height, depth, material) {
    add(scene, new T.BoxGeometry(width,height,depth), material, x, y, -14);
  }
  for (const x of [-3.5,3.5]) {
    add(scene,new T.CylinderGeometry(.27,.38,8,16),red,x,2.6,-14);
    add(scene,new T.CylinderGeometry(.39,.44,2,16),black,x,.2,-14);
  }
  beam(0,5,9.6,.32,.36,red);
  beam(0,5.65,.55,1.2,.32,red);
  beam(0,6.32,10.6,.42,.64,red);
  beam(0,6.65,11.2,.24,.8,black);
  for (const x of [-5,5]) beam(x,6.85,1.2,.18,.8,black);
  add(scene,new T.CylinderGeometry(2.5,2.7,1,12),black,0,-.5,0);
  const time = {value:0};
  add(scene,new T.PlaneGeometry(320,320).rotateX(-Math.PI / 2),new T.ShaderMaterial({
    uniforms:{time},
    vertexShader: `
      varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 p;
      uniform float time;
      void main(){
        vec3 v=normalize(p-cameraPosition);
        float wave=sin(5.*p.z+sin(p.x*2.+time)+time)*sin(2.3*p.z-p.x*.5-time*.7);
        float light=(1.-smoothstep(.0,.19,abs(v.x+wave*.055)))*step(v.z,0.);
        vec3 sea=mix(vec3(.06,.07,.18),vec3(.73,.26,.27),pow(1.-abs(v.y),5.));
        sea+=.035*wave+vec3(1.,.61,.21)*light*(.68+.54*wave);
        gl_FragColor=vec4(sea,1.);
        #include <colorspace_fragment>
      }`,
  }),0,-.42,0);
  return t => { time.value=t; };
}

function cloudSea(scene, random) {
  scene.fog = new T.FogExp2('#4383bc', .012);
  const banks = Array.from({length: 96}, () => {
    const angle = random() * tau;
    const r = 16 + random() * 110;
    return new vector(Math.sin(angle)*r, -20 + random()*8, Math.cos(angle)*r);
  });
  instances(scene, new T.IcosahedronGeometry(1,1), 960, (pose, i) => {
    pose.position.copy(banks[Math.floor(i / 10)]);
    pose.position.x += random()*18 - 9;
    pose.position.z += random()*18 - 9;
    pose.position.y += random()*4;
    const size = 3 + random()*5;
    pose.scale.set(size*1.4,size*.77,size);
    return '#79bcf8';
  });
  add(scene,new T.CircleGeometry(160,64), new T.MeshBasicMaterial({color:'#275286'}),0,-17,0).rotation.x = -Math.PI/2;
}

export function createWorld(id, aboveClouds) {
  const scene = new T.Scene();
  let seed = 454;
  const random = () => {
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const map = haloTexture();
  const sunset = id === 'tide';
  const meadow = id === 'wish';
  const palette = sunset ? ['#342963','#995b90','#ff9c69','#ffe498','#bd6474']
    : meadow ? ['#050b27','#102459','#1979a1','#235891','#143867']
    : ['#050517','#1f1643','#985582','#ffd2a2','#412645'];
  const dome = sky(scene,palette,random,sunset ? [173,86,108] : meadow ? [30,80,140] : null);
  scene.add(new T.HemisphereLight('#bedcff','#78547b',meadow ? 1.9 : 1.1));
  const light = new T.DirectionalLight(meadow ? '#70e2ff' : '#ffcfad', 2.3);
  light.position.set(-10,5,-4);
  scene.add(light);
  if (sunset) return {scene, update:tide(scene,map)};
  stars(scene,random,map);
  if (meadow && !aboveClouds) {
    const rig = new T.Group();
    scene.add(rig);
    const clouds = new T.Group();
    scene.add(clouds);
    cloudSea(clouds,random);
    clouds.position.set(0,-6,-28);
    scene.fog = new T.FogExp2('#286198',.014);
    terrain(scene,random,true);
    const story = createJourney(scene,rig,map);
    const animate = wishingStars(scene,random,map,false,true);
    const finale = fireworkCanopy(scene,map,random);
    return {scene,rig,story,update(now,eye,inVR) {
      const t = story.frame(now,eye,inVR);
      dome.position.copy(rig.position);
      animate(t);
      finale(t);
    }};
  }
  if (aboveClouds) cloudSea(scene,random);
  else terrain(scene,random,meadow);
  return {scene, update:meadow ? wishingStars(scene,random,map,aboveClouds) : orbit(scene,random)};
}

// Staggered gold trails around the flight path. Absolute times keep a seek
// deterministic and give the last line a brief dark pause before the bloom.
function fireworkCanopy(scene,map,random) {
  const cues = [
    [54,-6,19,-60,4],[57,-9,17,-63,5],[60,11,15,-65,5],
    [63,-7,13,-65,4],[66,6,13,-70,6],[69,-12,16,-75,5],
    [72,12,13,-74,5],[75,-4,15,-76,6],[77,-14,12,-73,4],
    [80,9,13,-72,5],[82,-6,14,-76,5],[84,14,16,-78,6],
    [88.75,3,13,-74,5],[89.27,-12,13,-75,4],[89.64,13,11,-75,4],
  ];
  const rays = Array.from({length:96},(_,i)=>{
    const y = 1-2*(i+.5)/96, r = Math.sqrt(1-y*y);
    return new vector(r*Math.cos(i*2.4),y,r*Math.sin(i*2.4)).multiplyScalar(.74+.26*random());
  });
  const geometry = new T.BufferGeometry();
  const count = rays.length*9;
  const vertices = new T.Float32BufferAttribute(new Float32Array(3*count*4),3).setUsage(T.DynamicDrawUsage);
  const colors = new T.Float32BufferAttribute(new Float32Array(vertices.count*3),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',vertices);
  geometry.setAttribute('color',colors);
  const embers = new T.Points(geometry,new T.PointsMaterial({
    map,size:.42,transparent:true,vertexColors:true,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false,fog:false,
  }));
  embers.frustumCulled=false;
  scene.add(embers);
  return t=>{
    let n = 0;
    for(const [start,x,y,z,radius] of cues) {
      const age=t-start;
      if(age<0 || age>=3.4) continue;
      for(let i=0;i<rays.length;i++) {
        const ray=rays[i];
        const fade=(1-T.MathUtils.smoothstep(age,1.05+(i%7)*.15,3.4))*(.84+.16*Math.cos(age*13+i));
        for(let j=0;j<9;j++) {
          const a=Math.max(0,age-j*.043);
          const distance=radius*(1-Math.exp(-1.75*a));
          vertices.setXYZ(n,x+ray.x*distance,y+ray.y*distance-.46*a*a,z+ray.z*distance);
          const intensity=fade*(1-j/9);
          colors.setXYZ(n++,intensity,intensity*(.68-.062*j),intensity*(j ? .04 : .28));
        }
      }
    }
    embers.visible=n>0;
    geometry.setDrawRange(0,n);
    if(n) vertices.needsUpdate=colors.needsUpdate=true;
  };
}

// A rising arc, a curling turn and a short shower of cooling embers.
function wishingStars(scene, random, map, aboveClouds, story=false) {
  const flights = Array.from({length: 39}, (_, index) => {
    const angle = index < 5 ? [-.7,-.4,-.06,.25,.63][index] : index * 2.4;
    const radius = 14 + random() * 50;
    const height = radius * (.36 + random() * .58);
    const drift = radius * (.27 + random() * .6);
    const speed = .07 + random() * .06;
    const offset = index < 5 ? [.19,.31,.10,.38,.55][index] : random();
    const finale = !aboveClouds && index >= 27;
    const path = (u, target = new vector()) => {
      if (finale) {
        const side = index % 3 ? 1 : -1;
        const x = side * (4 + index % 5 * 2.4) + side * 16 * (1-u);
        return target.set(x, 11 + index % 4 * 2 + 24*(1-u*u), -77 - index%3*6);
      }
      const x = Math.sin(angle) * radius + drift * (u * u - .52);
      const z = -Math.cos(angle) * radius + radius * u * .34;
      if (aboveClouds) {
        return target.set(x + radius * (u - .5), -9 + height * .94 * Math.sin(u * 2.56), z);
      }
      const depth = -13 - (index % 9)*9;
      const top = 23 + height * .63;
      const arc = Math.sin(u * 2.48);
      return target.set(x*.65, -18 + (top+18)*arc, depth - 10*u);
    };
    const head = glow(scene,map,'#ff932f',radius * .11);
    const core = glow(scene,map,'#fff6a1',radius * .052);
    const cross = new T.Shape();
    for (let i = 0; i < 8; i++) {
      const size = radius * (i % 2 ? .006 : .025);
      const x = Math.cos(i * tau / 8) * size, y = Math.sin(i * tau / 8) * size;
      if (!i) cross.moveTo(x,y);
      else cross.lineTo(x,y);
    }
    const spark = add(scene,new T.ShapeGeometry(cross),new T.MeshBasicMaterial({
      color:'#fffbd4', side:T.DoubleSide, toneMapped:false,
    }));
    const count = 150;
    const positions = new Float32Array(count * 3);
    const trail = new T.BufferGeometry();
    const attribute = new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
    trail.setAttribute('position',attribute);
    const colors = [];
    const scatter = [];
    for (let i = 0; i < count; i++) {
      const fraction = (i % 75) / 75;
      colors.push(1 - fraction * .8, .32 * (1 - fraction) ** 2, .035 * (1 - fraction) ** 3);
      if (index % 3 === 0 && i < 112) {
        // Outline a four-point star in the vertical plane facing the viewer.
        const segment = Math.floor(i / 14);
        const corner = n => {
          const r = n % 2 ? .42 : 1;
          const horizontal = r * Math.cos(n * tau / 8);
          return new vector(horizontal * Math.cos(angle), r * Math.sin(n * tau / 8), horizontal * Math.sin(angle));
        };
        scatter.push(corner(segment).lerp(corner(segment + 1), (i % 14) / 14));
      } else {
        scatter.push(new vector().randomDirection().multiplyScalar(.6 + random() * .4));
      }
    }
    trail.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const particles = new T.Points(trail,new T.PointsMaterial({
      map, size:radius * .034, transparent:true, blending:T.AdditiveBlending,
      vertexColors:true, depthWrite:false, toneMapped:false, fog:false,
    }));
    particles.frustumCulled = false;
    scene.add(particles);
    const ribbon = new T.BufferGeometry();
    const vertices = new T.BufferAttribute(new Float32Array(75 * 6), 3);
    const tint = [], indices = [];
    for (let j = 0; j < 75; j++) {
      const intensity = 1 - j / 74;
      for (let k = 0; k < 2; k++) tint.push(intensity, .44 * intensity ** 3, .09 * intensity ** 6);
      const a = j * 2;
      if (j) indices.push(a-2,a-1,a, a,a-1,a+1);
    }
    ribbon.setAttribute('position', vertices);
    ribbon.setAttribute('color', new T.Float32BufferAttribute(tint,3));
    ribbon.setIndex(indices);
    const tail = add(scene,ribbon,new T.MeshBasicMaterial({
      vertexColors:true, side:T.DoubleSide, transparent:true, blending:T.AdditiveBlending,
      depthWrite:false, toneMapped:false, fog:false,
    }));
    tail.frustumCulled = false;
    const tip = path(1);
    const point = new vector();
    const tangent = new vector();
    return t => {
      const finaleTime = (t - 59 - (index - 27)*1.92) / 5;
      if ((story && !finale && t>=63) || (finale && (finaleTime < 0 || finaleTime > 1.36))) {
        head.visible = core.visible = spark.visible = particles.visible = tail.visible = false;
        return;
      }
      head.visible = core.visible = spark.visible = particles.visible = tail.visible = true;
      const phase = finale ? finaleTime : aboveClouds ? ((t * speed + offset) % 1) * 1.36
        : Math.max(0,t * speed * .59 + offset - .32) % 1 * 1.36;
      const burst = Math.max(0,phase - 1);
      const visibility = story && !finale ? 1-T.MathUtils.smoothstep(t,54,63) : 1;
      const size = visibility*(1-T.MathUtils.smoothstep(burst,0,.085));
      path(Math.min(1,phase),head.position);
      core.position.copy(head.position);
      spark.position.copy(head.position);
      spark.lookAt(0,1.6,finale ? -55 : 0);
      spark.scale.setScalar(size);
      head.material.opacity = core.material.opacity = size;
      particles.material.opacity = visibility*(1-T.MathUtils.smoothstep(burst,.11,.35));
      for (let i = 0; i < count; i++) {
        const lag = (i % 75) * .0045;
        const spread = i < 75 ? 0 : lag * .095;
        const p = burst > 0
          ? point.copy(tip).addScaledVector(scatter[i],radius * .18 * (1 - Math.exp(-burst * 12)))
          : path(Math.max(0,phase - lag),point).addScaledVector(scatter[i],radius * spread);
        p.y -= radius * burst * burst * 1.35;
        attribute.setXYZ(i,p.x,p.y,p.z);
      }
      attribute.needsUpdate = true;
      tail.material.opacity = size;
      if (size) {
        for (let j = 0; j < 75; j++) {
          const u = Math.max(0, Math.min(phase,1) - j * .0045);
          const p = path(u,point);
          const side = path(u + .001,tangent).sub(p).cross(p).normalize()
            .multiplyScalar(radius * .0027 * (1 - j / 75));
          vertices.setXYZ(2*j, p.x-side.x, p.y-side.y, p.z-side.z);
          vertices.setXYZ(2*j+1, p.x+side.x, p.y+side.y, p.z+side.z);
        }
        vertices.needsUpdate = true;
      }
    };
  });
  return t => flights.forEach(fly => fly(t));
}







