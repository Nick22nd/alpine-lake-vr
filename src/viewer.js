import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadCharacter, disposeCharacter } from './pmx.js';

export async function openViewer() {
  const page = document.querySelector('#experience');
  page.hidden = false;
  page.className = 'viewer';
  page.innerHTML = `
    <nav><a href="./">← 风景集</a><strong>人物查看</strong>
      <button id="import">导入 ZIP</button>
      <input type="file" hidden accept=".zip" multiple>
    </nav>
    <div id="studio">
      <div id="viewport"></div>
      <aside>
        <label>人物<select id="models"><option value="">选择模型包</option></select></label>
        <p id="details" role="status">选择 PMX 人物或兰那摩 FBX 的 ZIP。文件仅在此设备上读取。</p>
        <label>表情<select id="faces"></select></label>
        <div class="tools">
          <button id="front">全身</button><button id="portrait">面部</button>
          <button id="spin" aria-pressed="false">旋转</button><button id="bones" aria-pressed="false">骨骼</button>
        </div>
        <button id="xr">进入 VR</button>
        <p>拖动旋转，滚轮或双指缩放，右键拖动平移。</p>
      </aside>
    </div>`;
  const find = selector => page.querySelector(selector);
  const view = find('#viewport');
  const models = find('#models');
  const details = find('#details');
  const faces = find('#faces');
  const xr = find('#xr');
  const scene = new T.Scene();
  const renderer = new T.WebGLRenderer({antialias:true, alpha:true});
  view.append(renderer.domElement);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');
  const preview = new T.PerspectiveCamera(32,1,.01,60);
  const headset = new T.PerspectiveCamera(60,1,.02,60);
  const controls = new OrbitControls(preview,renderer.domElement);
  controls.minDistance = .12;
  controls.maxDistance = 9;
  controls.enableDamping = true;
  const stage = new T.Group();
  scene.add(stage);
  stage.position.z = -2.35;
  const disk = new T.Mesh(new T.CylinderGeometry(1,1,.08,96),new T.MeshStandardMaterial({color:'#293d5f'}));
  disk.position.y = -.043;
  stage.add(disk);
  const ring = new T.Mesh(new T.RingGeometry(.95,.96,96),new T.MeshBasicMaterial({color:'#fbd68a'}));
  ring.rotation.x = -Math.PI/2;
  stage.add(ring);
  scene.add(new T.HemisphereLight('#fffaff','#eee9ff',1.56));
  const key = new T.DirectionalLight('#fff5e2',1.4);
  key.position.set(2,2,5);
  scene.add(key);

  let current, skeleton, height = 1.54, spinning = false, request = 0;
  let supported = false;
  const files = [];
  function frame(close = false) {
    const target = new T.Vector3(0,height*(close ? .87 : .5),stage.position.z);
    if (close && current) {
      const head = current.skeleton?.bones.find(bone => /^(頭|head)$/i.test(bone.name));
      if (head) head.getWorldPosition(target).y += height * .045;
    }
    const distance = height * (close ? .58 : 2.18) / Math.min(1,preview.aspect);
    controls.target.copy(target);
    preview.position.copy(target);
    preview.position.z += distance;
    controls.update();
  }
  function resize() {
    if (renderer.xr.isPresenting) return;
    renderer.setSize(view.clientWidth,view.clientHeight,false);
    preview.aspect = view.clientWidth / Math.max(1,view.clientHeight);
    preview.updateProjectionMatrix();
    frame();
  }
  new ResizeObserver(resize).observe(view);
  resize();
  function enable(ready) {
    for (const control of page.querySelectorAll('.tools button, #faces')) control.disabled = !ready;
    find('#bones').disabled = !ready || !skeleton;
    faces.disabled = !ready || !current?.morphTargetInfluences?.length;
    find('#portrait').disabled = !ready || !skeleton;
    xr.disabled = !ready || !supported;
  }
  enable(false);
  if (navigator.xr) {
    navigator.xr.isSessionSupported('immersive-vr').then(available => {
      supported = available;
      xr.hidden = !available;
      xr.disabled = !available || !current;
    }).catch(()=>{ xr.hidden = true; });
  }
  xr.hidden = !supported;
  xr.onclick = async () => {
    xr.disabled = true;
    let session;
    try {
      session = await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']});
      await renderer.xr.setSession(session);
      session.addEventListener('end',()=>{ resize(); xr.disabled = false; },{once:true});
      session.addEventListener('select',()=>find('#spin').click());
    } catch {
      await session?.end().catch(()=>{});
      xr.disabled = false;
      details.textContent = '进入 VR 失败，请检查沉浸模式权限。';
    }
  };
  find('#front').onclick = () => frame();
  find('#portrait').onclick = () => frame(true);
  find('#spin').onclick = event => {
    spinning = !spinning;
    event.currentTarget.ariaPressed = String(spinning);
  };
  find('#bones').onclick = event => {
    skeleton.visible = !skeleton.visible;
    event.currentTarget.ariaPressed = String(skeleton.visible);
  };
  faces.onchange = () => {
    current.morphTargetInfluences?.fill(0);
    if (faces.value) current.morphTargetInfluences[Number(faces.value)] = 1;
  };

  async function show() {
    const ticket = ++request;
    enable(false);
    const entry = files[models.value];
    details.textContent = '读取模型和贴图…';
    try {
      const file = entry.file ?? await fetch('/local-models/'+entry.id).then(response => response.blob());
      const result = await loadCharacter(file);
      if (ticket !== request) return disposeCharacter(result.mesh);
      if (current) {
        skeleton?.removeFromParent();
        skeleton?.dispose();
        disposeCharacter(current);
      }
      current = result.mesh;
      const box = new T.Box3().setFromObject(current,true);
      height = result.name.includes('派蒙') ? .87 : 1.6;
      const scale = height / (box.max.y-box.min.y);
      current.scale.setScalar(scale);
      current.position.set(-(box.max.x+box.min.x)*scale/2,-box.min.y*scale,-(box.max.z+box.min.z)*scale/2);
      stage.rotation.y = 0;
      stage.add(current);
      stage.updateMatrixWorld(true);
      skeleton = current.skeleton ? new T.SkeletonHelper(current) : null;
      if (skeleton) {
        skeleton.material.depthTest = false;
        skeleton.renderOrder = 10;
        skeleton.visible = find('#bones').ariaPressed === 'true';
        scene.add(skeleton);
      }
      const expressions = Object.entries(current.morphTargetDictionary ?? {});
      faces.replaceChildren(new Option('默认',''));
      for (const [name,index] of expressions) faces.add(new Option(name,index));
      details.textContent = result.name + ' · ' + (current.skeleton?.bones.length ?? 0) + ' 根骨骼 · ' + expressions.length + ' 个形变'
        + (result.name.includes('荧-复地重天') ? ' · 来源 miHoYo，编辑 葵岚' : '')
        + (result.missing ? ' · 缺失贴图 ' + result.missing : '');
      models.selectedOptions[0].textContent = result.name;
      frame();
      enable(true);
    } catch (error) {
      if (ticket !== request) return;
      console.error(error);
      details.textContent = '无法读取该 ZIP。请确认其中有人物和贴图。';
      enable(!!current);
    }
  }
  function addFiles(entries) {
    const first = files.length;
    for (const entry of entries) {
      models.add(new Option(entry.name,files.length));
      files.push(entry);
    }
    if (!entries.length) return;
    models.options[0].disabled = true;
    models.value = String(first);
    show();
  }
  models.onchange = show;
  const input = find('input');
  find('#import').onclick = () => input.click();
  input.onchange = () => {
    addFiles([...input.files].map(file=>({file,name:file.name})));
    input.value = '';
  };
  let last = 0;
  renderer.setAnimationLoop(now=>{
    if (spinning) stage.rotation.y += Math.min(100,now-last)*.00055;
    last = now;
    if (!renderer.xr.isPresenting) controls.update();
    renderer.render(scene,renderer.xr.isPresenting ? headset : preview);
  });
  if (import.meta.env.DEV) {
    const local = await fetch('/local-models/list').then(r=>r.json()).catch(()=>[]);
    if (!files.length) addFiles(local);
  }
}
