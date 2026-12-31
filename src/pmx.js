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

export function disposeCharacter(mesh) {
  const textures = new Set();
  for (const material of mesh.material) {
    for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    material.dispose();
  }
  textures.forEach(texture=>texture.dispose());
  mesh.geometry.dispose();
  mesh.skeleton.dispose();
  mesh.removeFromParent();
}

