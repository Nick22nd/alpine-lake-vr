import * as T from 'three';
import JSZip from 'jszip';
import { MMDLoader } from 'three-stdlib';

function normalize(name) {
  return name.replaceAll('\\','/').replace(/^(\.\/)+/,'').normalize().toLowerCase();
}

export async function loadCharacter(file) {
  const gbk = new TextDecoder('gb18030');
  const zip = await JSZip.loadAsync(file,{decodeFileName: bytes => gbk.decode(bytes)});
  const entries = Object.values(zip.files).filter(entry => !entry.dir);
  const forest = entries.find(entry => /兰[那纳]摩.*\.fbx$/i.test(entry.name));
  if (forest) return loadForestSpirit(forest,entries);
  const models = entries.filter(entry => /\.pmx$/i.test(entry.name));
  if (!models.length) throw new Error('压缩包中没有 PMX 文件，请选择包含模型和贴图的 ZIP。');
  const candidates = await Promise.all(models.map(async entry => ({
    path:entry.name, bytes:await entry.async('arraybuffer'),
  })));
  const model = candidates.sort((a,b)=>b.bytes.byteLength-a.bytes.byteLength)[0];
  const base = normalize(model.path).split('/').slice(0,-1).join('/');
  const urls = new Map();
  const missing = new Set();
  try {
    for (const entry of entries) {
      if (!/\.(bmp|png|jpe?g|tga|sph|spa)$/i.test(entry.name)) continue;
      const blob = await entry.async('blob');
      urls.set(normalize(entry.name),URL.createObjectURL(blob));
    }
    const manager = new T.LoadingManager();
    const loaded = new Promise(resolve => { manager.onLoad = resolve; });
    manager.setURLModifier(path => {
      if (path.startsWith('data:image/')) return path;
      const key = normalize(path);
      const url = urls.get(base + '/' + key) ?? urls.get(key);
      if (url) return url;
      missing.add(key);
      return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
    });
    manager.onError = url => missing.add(url);
    const loader = new MMDLoader(manager);
    const data = loader._getParser().parsePmx(model.bytes,true);
    manager.itemStart('model');
    const mesh = loader.meshBuilder.build(data,'');
    manager.itemEnd('model');
    await loaded;
    for (const material of mesh.material) {
      if (material.map) material.map.colorSpace = T.SRGBColorSpace;
      material.emissive.multiplyScalar(.06);
      material.blending = T.NormalBlending;
      material.envMap = null;
      material.gradientMap = null;
      material.alphaTest = .36;
      material.side = T.DoubleSide;
      material.transparent = material.opacity < 1;
    }
    return {mesh,name:model.path.split('/').pop().replace(/\.pmx$/i,'').replace(/[【】]/g,''),missing:missing.size};
  } finally {
    urls.forEach(url => URL.revokeObjectURL(url));
  }
}

async function loadForestSpirit(fbx,entries) {
  const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
  const image = entries.find(entry => /basecolor.*\.png$/i.test(entry.name));
  if (!image) throw new Error('兰那摩缺少底色贴图');
  const url = URL.createObjectURL(await image.async('blob'));
  try {
    const manager = new T.LoadingManager();
    manager.setURLModifier(() => url);
    const mesh = new FBXLoader(manager).parse(await fbx.async('arraybuffer'),'');
    const texture = await new T.TextureLoader().loadAsync(url);
    texture.colorSpace = T.SRGBColorSpace;
    const material = new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,alphaTest:.4,toneMapped:false});
    mesh.traverse(node => {
      if (!node.isMesh) return;
      for (const old of [].concat(node.material)) {
        old.map?.dispose();
        old.dispose();
      }
      node.material = material;
    });
    return {mesh,name:'兰那摩',missing:0};
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function disposeCharacter(mesh) {
  const materials = new Set();
  const textures = new Set();
  mesh.traverse(node => {
    if (!node.isMesh) return;
    for (const material of [].concat(node.material)) materials.add(material);
    node.geometry.dispose();
    node.skeleton?.dispose();
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    material.dispose();
  }
  textures.forEach(texture=>texture.dispose());
  mesh.removeFromParent();
}
