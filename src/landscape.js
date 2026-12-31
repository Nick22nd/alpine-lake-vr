import * as THREE from 'three';

const TAU = Math.PI * 2;

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function matte(color) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true });
}

function mesh(parent, geometry, material, x, y, z) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function sky(scene) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      horizon: { value: new THREE.Color('#f7cf9c') },
      zenith: { value: new THREE.Color('#4b91bb') },
      sunDirection: { value: new THREE.Vector3(-0.55, 0.50, -0.80).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 horizon, zenith, sunDirection;
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        float height = max(ray.y, 0.0);
        float sun = max(dot(ray, sunDirection), 0.0);
        vec3 color = mix(horizon, zenith, pow(height, 0.43));
        color += vec3(0.48, 0.24, 0.08) * pow(sun, 24.0);
        color = mix(color, vec3(1.0, 0.94, 0.71), smoothstep(0.99935, 0.99955, sun));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const dome = mesh(scene, new THREE.SphereGeometry(235, 48, 24), material, 0, 0, 0);
  dome.renderOrder = -10;
}

function lake(scene) {
  const geometry = new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time;
      varying vec3 world;
      void main() {
        vec3 ray = normalize(world - cameraPosition);
        float distanceToWater = length(world - cameraPosition);
        float ripple = sin(world.z * 4.9 + world.x * 0.56 + time * 0.75)
          * sin(world.z * 1.1 - world.x * 0.51 - time * 0.45);
        float grazing = pow(1.0 - abs(ray.y), 4.0);
        float ripplesVisible = 1.0 - smoothstep(16.0, 90.0, distanceToWater);
        vec3 color = mix(vec3(0.023, 0.20, 0.19), vec3(0.15, 0.36, 0.38), grazing);
        color += vec3(0.022, 0.048, 0.052) * ripple * ripplesVisible;
        float sunTrail = exp(-pow((ray.x + 0.55) * 5.5, 2.0)) * smoothstep(0.0, 0.4, -ray.z);
        color += vec3(0.32, 0.18, 0.062) * sunTrail * (0.12 + 0.42 * grazing + 0.1 * ripple * ripplesVisible);
        color = mix(color, vec3(0.44, 0.51, 0.52), smoothstep(60.0, 205.0, distanceToWater));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mesh(scene, geometry, material, 0, -0.66, 0);
  return material.uniforms.time;
}

function mountain(scene, x, z, radius, height, seed) {
  const random = randomSequence(seed);
  const segments = 28;
  const levels = 9;
  const ridges = Array.from({ length: segments }, () => 0.67 + random() * 0.51);
  const peakX = (random() - 0.5) * radius * 0.42;
  const peakZ = (random() - 0.5) * radius * 0.24;
  const rings = Array.from({ length: levels }, (_, ring) =>
    Array.from({ length: segments }, (_, step) => {
      const t = (ring + 1) / levels;
      const angle = step * TAU / segments;
      const r = radius * t * ridges[step] * (0.9 + 0.2 * random());
      const y = height * (1 - t ** 0.73) + (random() - 0.5) * height * 0.17 * Math.sin(t * Math.PI);
      return new THREE.Vector3(peakX * (1 - t) + r * Math.cos(angle), y, peakZ * (1 - t) + r * Math.sin(angle));
    })
  );
  const peak = new THREE.Vector3(peakX, height, peakZ);
  const vertices = [];
  const colors = [];
  const rock = new THREE.Color('#536674');
  const slate = new THREE.Color('#808b94');
  const snow = new THREE.Color('#e5ece8');
  const base = new THREE.Color('#283e3e');
  function triangle(a, b, c) {
    const altitude = (a.y + b.y + c.y) / (3 * height);
    const color = altitude > 0.54 + random() * 0.15
      ? snow.clone()
      : base.clone().lerp(rock.clone().lerp(slate, random() * 0.62), Math.min(1, altitude * 3.2));
    color.multiplyScalar(0.83 + random() * 0.24);
    for (const point of [a, b, c]) {
      vertices.push(point.x, point.y, point.z);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let step = 0; step < segments; step++) {
    const next = (step + 1) % segments;
    triangle(peak, rings[0][next], rings[0][step]);
    for (let ring = 1; ring < levels; ring++) {
      triangle(rings[ring - 1][step], rings[ring - 1][next], rings[ring][step]);
      triangle(rings[ring - 1][next], rings[ring][next], rings[ring][step]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  mesh(scene, geometry, new THREE.MeshLambertMaterial({ vertexColors: true }), x, -1.1, z);
}

function shoreHeight(x, z) {
  const shore = 3.2 - 2.4 * Math.sin(x * 0.14) - 1.15 * Math.sin(x * 0.39);
  const inland = z - shore;
  return -0.66 + Math.min(inland * 0.3, 2.8) + Math.max(0, Math.min(1, inland * 0.23))
    * (0.48 * Math.sin(x * 0.31) + 0.32 * Math.cos(z * 0.4));
}

function shoreline(scene, random) {
  const ground = new THREE.PlaneGeometry(144, 60, 96, 40).rotateX(-Math.PI / 2);
  ground.translate(0, 0, 23);
  const positions = ground.getAttribute('position');
  const colors = [];
  const grass = new THREE.Color('#536b39');
  const shingle = new THREE.Color('#9e8867');
  for (let index = 0; index < positions.count; index++) {
    const height = shoreHeight(positions.getX(index), positions.getZ(index));
    positions.setY(index, height);
    const color = shingle.clone().lerp(grass, THREE.MathUtils.smoothstep(height, -0.45, 0.35));
    color.multiplyScalar(0.83 + random() * 0.28);
    colors.push(color.r, color.g, color.b);
  }
  ground.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  ground.computeVertexNormals();
  mesh(scene, ground, new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true }), 0, 0, 0);

  const trunk = new THREE.CylinderGeometry(0.09, 0.15, 1, 6);
  const bough = new THREE.ConeGeometry(0.62, 1, 7);
  const pines = [];
  for (let i = 0; i < 210; i++) {
    const x = (random() - 0.5) * 130;
    const z = 2 + random() * 48;
    const y = shoreHeight(x, z);
    if (y > 0.25 && (Math.abs(x) > 2.3 || z > 9)) {
      pines.push({ x, y, z, height: 1.9 + random() * 3.6, rotation: random() * TAU });
    }
  }
  const island = mesh(scene, new THREE.IcosahedronGeometry(1, 1), matte('#546345'), -15, -0.68, -26);
  island.scale.set(7.5, 1.6, 4.8);
  for (let index = 0; index < 17; index++) {
    const angle = random() * TAU;
    const radius = Math.sqrt(random()) * 0.81;
    pines.push({
      x: -15 + Math.cos(angle) * radius * 7.5,
      y: -0.77 + 1.6 * Math.sqrt(1 - radius ** 2),
      z: -26 + Math.sin(angle) * radius * 4.8,
      height: 1.5 + random() * 2.1,
      rotation: random() * TAU,
    });
  }
  const trunks = new THREE.InstancedMesh(trunk, matte('#544638'), pines.length);
  const boughs = new THREE.InstancedMesh(bough, matte('#ffffff'), pines.length * 3);
  const transform = new THREE.Object3D();
  const greens = ['#294b3e', '#3d6550', '#557659'].map(color => new THREE.Color(color));
  pines.forEach(({ x, y, z, height, rotation }, index) => {
    transform.rotation.y = rotation;
    transform.position.set(x, y + height * 0.26, z);
    transform.scale.set(1, height * 0.55, 1);
    transform.updateMatrix();
    trunks.setMatrixAt(index, transform.matrix);
    greens.forEach((color, tier) => {
      const width = height * (0.47 - tier * 0.1);
      transform.position.set(x, y + height * (0.46 + tier * 0.18), z);
      transform.scale.set(width, height * 0.41, width);
      transform.updateMatrix();
      boughs.setMatrixAt(index * 3 + tier, transform.matrix);
      boughs.setColorAt(index * 3 + tier, color);
    });
  });
  scene.add(trunks, boughs);

  const stone = new THREE.DodecahedronGeometry(1, 0);
  const stones = new THREE.InstancedMesh(stone, matte('#8e9085'), 115);
  for (let i = 0; i < stones.count; i++) {
    const x = (random() - 0.5) * 100;
    const z = 2.6 - 2.4 * Math.sin(x * 0.14) - 1.15 * Math.sin(x * 0.39) + random() * 4;
    const size = 0.15 + random() ** 2 * 0.9;
    transform.position.set(x, shoreHeight(x, z), z);
    transform.rotation.set(random(), random() * TAU, random());
    transform.scale.set(size, size * 0.53, size * 0.77);
    transform.updateMatrix();
    stones.setMatrixAt(i, transform.matrix);
  }
  scene.add(stones);
}

function dock(scene, random) {
  const boards = new THREE.InstancedMesh(new THREE.BoxGeometry(2.55, 0.12, 0.224), matte('#ffffff'), 45);
  const matrix = new THREE.Matrix4();
  const wood = new THREE.Color('#9a6a45');
  for (let i = 0; i < boards.count; i++) {
    matrix.makeTranslation(0, -0.06, -4.5 + i * 0.234);
    boards.setMatrixAt(i, matrix);
    boards.setColorAt(i, wood.clone().multiplyScalar(0.76 + random() * 0.39));
  }
  scene.add(boards);
  const beam = matte('#69503c');
  const post = new THREE.BoxGeometry(0.17, 1.72, 0.17);
  const rail = new THREE.BoxGeometry(0.12, 0.13, 4.12);
  for (const x of [-1.19, 1.19]) {
    for (const z of [-4.45, -2.43, -0.41]) mesh(scene, post, beam, x, 0.1, z);
    mesh(scene, rail, beam, x, 0.86, -2.43);
  }
}

export function createLandscape() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#b3bfc0', 0.008);
  scene.add(new THREE.HemisphereLight('#fff0d6', '#688092', 2.2));
  const sun = new THREE.DirectionalLight('#ffcf93', 2.1);
  sun.position.set(-53, 35, -80);
  scene.add(sun);
  sky(scene);
  const waterTime = lake(scene);
  const peaks = [
    [-76, -54, 35, 29], [-55, -78, 37, 53], [-31, -69, 28, 45],
    [-8, -91, 42, 72], [17, -94, 32, 55], [44, -81, 35, 62],
    [72, -65, 38, 47], [81, -28, 29, 28], [-84, -18, 32, 29],
    [-44, -55, 25, 20], [33, -59, 28, 23],
  ];
  peaks.forEach(([x, z, radius, height], index) => mountain(scene, x, z, radius, height * 0.73, 80 + index * 685));
  const random = randomSequence(904);
  shoreline(scene, random);
  dock(scene, random);
  return { scene, update(time) { waterTime.value = time % 14400; } };
}

