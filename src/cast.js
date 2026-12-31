import * as T from 'three';

const roles = {
  yoimiya: { name:'宵宫', height:1.63 },
  paimon: { name:'派蒙', height:.85 },
  traveler: { name:'荧 · 第一人称双手（miHoYo / 葵岚）' },
  spirit: { name:'兰那摩', height:.64 },
};

function identify(name) {
  if (/荧-复地重天/.test(name)) return 'traveler';
  if (/宵宫|yoimiya/i.test(name)) return 'yoimiya';
  if (/派蒙|paimon/i.test(name)) return 'paimon';
  if (/兰[纳那]摩/.test(name)) return 'spirit';
}

// MMD models face +Z. Anatomical right is on the viewer's left.
// The neutral upper arms already slope down, so measure the offset from the bind pose.
function humanPose(mesh, actor, paimon) {
  const bones = new Map(mesh.skeleton.bones.map(bone=>[bone.name,bone]));
  function requireBone(name) {
    const bone = bones.get(name);
    if (!bone) throw new Error('缺少骨骼 '+name);
    return bone;
  }
  // PMX grants aren't evaluated by the loader. The D chain carries the skin weights.
  const leg = name => bones.get(name+'D') ?? requireBone(name);
  const limbs = ['右','左'].map((side,index)=>{
    const arm = requireBone(side+'腕');
    const elbow = requireBone(side+'ひじ');
    const offset = elbow.getWorldPosition(new T.Vector3()).sub(arm.getWorldPosition(new T.Vector3()));
    return {
      index, sign:index ? 1 : -1, arm, elbow,
      rest:Math.atan2(Math.abs(offset.x),-offset.y),
      wrist:requireBone(side+'手首'),
      thigh:leg(side+'足'),
      knee:leg(side+'ひざ'),
      ankle:leg(side+'足首'),
    };
  });
  const head = requireBone('頭');
  const chest = requireBone('上半身');
  const morph = (name,value) => {
    const slot = mesh.morphTargetDictionary?.[name];
    if (slot !== undefined) mesh.morphTargetInfluences[slot] = value;
  };
  return (t, speaker) => {
    const step = (from,to)=>T.MathUtils.smoothstep(t,from,to);
    const catchPose = step(60,65);
    const reach = step(16,19)-step(21,24);
    const flight = step(21,24)-step(54,57);
    const surprise = step(54,56)-step(62,65);
    const breathe = Math.sin(t*2.5);
    const talking = speaker === (paimon ? '派蒙' : '宵宫') && !(t>=87.7 && t<88.9) && t<90.2;
    morph('まばたき',Math.max(0,1-Math.abs((t+(paimon?1.7:0))%3.73-2.2)/.125));
    morph('口角上げ',paimon ? .28 : .56*(1-surprise));
    morph('びっくり',surprise*.54);
    morph(paimon ? 'お' : 'あ',talking ? .15+.28*Math.abs(Math.sin(t*12)) : .08*surprise);
    head.rotation.copy(actor.head.rotation);
    head.rotation.y += paimon ? .32*Math.sin(t*1.1) : .08*breathe;
    head.rotation.z = paimon ? .12*breathe : actor.head.rotation.z;
    chest.rotation.x = .022*breathe + (paimon ? .16 : .11*reach);
    for (const {index,sign,arm,elbow,rest,wrist,thigh,knee,ankle} of limbs) {
      const cue = actor.arms[index].rotation;
      const wave = index === 0 ? step(40,43)-step(48,50) : 0;
      const lift = paimon ? sign*(.49+.2*breathe+.55*surprise)+.18*Math.sin(1.7*t) : cue.z;
      arm.rotation.set(paimon ? -.27 : cue.x-.2*catchPose,0,lift-sign*rest,'XYZ');
      elbow.rotation.x = paimon ? -.38 : -.24-.8*wave-.45*catchPose;
      wrist.rotation.z = sign*(.06 + .33*wave*Math.sin(6*t));
      if (paimon) {
        thigh.rotation.set(-.26+sign*.15*breathe,0,.09*sign);
        knee.rotation.x = .59+sign*.18*breathe;
        ankle.rotation.x = .37;
      } else {
        thigh.rotation.copy(actor.legs[index].rotation);
        knee.rotation.copy(actor.knees[index].rotation);
        ankle.rotation.x = .18*flight+.12*catchPose;
      }
    }
  };
}

// Retain triangles weighted to each forearm and fingers. Bake their bind pose
// into wrist-local coordinates so the headset never intersects a face or torso.
function travelerHands(mesh,actor) {
  const node = new T.Group();
  const source = mesh.geometry;
  const bones = mesh.skeleton.bones;
  const {skinIndex,skinWeight,position,uv} = source.attributes;
  const arms = ['左','右'].map((side,i)=>{
    const joint = name => bones.find(b=>b.name===side+name).getWorldPosition(new T.Vector3());
    const elbow = joint('ひじ'), wrist = joint('手首');
    const axis = wrist.clone().sub(elbow);
    const scale = .36/axis.length();
    const orient = new T.Quaternion().setFromUnitVectors(axis.normalize(),new T.Vector3(0,0,-1));
    const selected = bones.map(b=>b.name.startsWith(side) && /手|ひじ|指/.test(b.name));
    const keep = new Uint8Array(position.count);
    for (let v=0;v<keep.length;v++) {
      for (let j=4*v;j<4*v+4;j++) {
        if (selected[skinIndex.array[j]] && skinWeight.array[j]>.04) keep[v]=1;
      }
    }
    const xyz=[], coords=[], materials=[];
    const geo = new T.BufferGeometry();
    const point = new T.Vector3();
    for (const g of source.groups) {
      const start = xyz.length/3;
      for (let j=g.start;j<g.start+g.count;j+=3) {
        const ids = source.index.array.subarray(j,j+3);
        if (!ids.some(v=>keep[v])) continue;
        for (const v of ids) {
          point.fromBufferAttribute(position,v).sub(wrist).applyQuaternion(orient).multiplyScalar(scale);
          // Extend the sleeve below the near edge of the first-person view.
          xyz.push(point.x,point.y,point.z+Math.max(0,point.z-.19)*1.9);
          coords.push(uv.getX(v),uv.getY(v));
        }
      }
      if (xyz.length/3===start) continue;
      const mat = mesh.material[g.materialIndex];
      geo.addGroup(start,xyz.length/3-start,materials.length);
      materials.push(new T.MeshBasicMaterial({map:mat.map,side:T.DoubleSide,alphaTest:.35,toneMapped:false}));
    }
    if (!xyz.length) throw new Error('无法识别旅行者手部');
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
    const arm = new T.Mesh(geo,materials);
    node.add(arm);
    return arm;
  });
  return {node,pose(t) {
    const hold = T.MathUtils.smoothstep(t,60,65);
    arms.forEach((arm,i)=>{
      arm.visible = i===1 || t>=58;
      const sign = i ? 1 : -1;
      const hand = actor.hands[i];
      arm.position.set(sign*.17,-.34,.4).applyQuaternion(hand.quaternion).add(hand.position);
      arm.rotation.set(.73+.15*hold,sign*.16,sign*(1.38+1.12*hold),'YXZ');
    });
  }};
}

function prepare(role,mesh,actor) {
  if (role==='traveler') return travelerHands(mesh,actor);
  const box = new T.Box3().setFromObject(mesh,true);
  const scale = roles[role].height / (box.max.y-box.min.y);
  if (!Number.isFinite(scale) || scale<=0) throw new Error('模型尺寸无效');
  mesh.scale.setScalar(scale);
  mesh.position.set(-(box.max.x+box.min.x)*scale/2,-box.min.y*scale,0);
  if (role === 'spirit') {
    const stepToAvin = t => T.MathUtils.smoothstep(t,10,13)-T.MathUtils.smoothstep(t,17,20);
    mesh.position.z = -(box.max.z+box.min.z)*scale/2;
    mesh.position.y -= .31;
    const pivot = new T.Group();
    pivot.add(mesh);
    return {node:pivot, pose(t) {
      pivot.rotation.y = .28 + .31*Math.sin(.87*t) - .82*stepToAvin(t);
      pivot.rotation.z = .13*Math.sin(2*t);
      pivot.rotation.x = .22*Math.sin(t*3.4)*(t>=12 && t<=18 ? 1 : .3);
      pivot.position.y = .12 + .045*Math.sin(2.6*t);
    }};
  }
  mesh.frustumCulled = false;
  for (const material of mesh.material) {
    material.toneMapped = false;
    material.fog = false;
  }
  return {node:mesh,pose:humanPose(mesh,actor,role==='paimon')};
}

export function createCast(actors) {
  const bindings = new Map();
  const originals = {};
  for (const [role,actor] of Object.entries(actors)) originals[role] = [...actor.root.children];
  const title = document.querySelector('.title');
  const button = document.createElement('button');
  button.className = 'cast-button';
  button.textContent = '角色模型';
  title.append(button);
  const dialog = document.createElement('dialog');
  dialog.className = 'cast-dialog';
  dialog.innerHTML = `<h2>角色模型</h2>
    <p>选择宵宫、派蒙、荧（复地重天）的 PMX 压缩包或兰那摩的 FBX 压缩包。文件仅在当前页面读取。</p>
    <div class="role-list"></div>
    <p role="status"></p>
    <input hidden multiple type="file" accept=".zip">
    <button type="button">导入 ZIP</button>
    <button type="button">完成</button>`;
  document.body.append(dialog);
  button.onclick = ()=>dialog.showModal();
  const input = dialog.querySelector('input');
  const [pick,done] = dialog.querySelectorAll('button');
  pick.onclick = ()=>input.click();
  done.onclick = ()=>dialog.close();
  const status = dialog.querySelector('[role=status]');
  const checks = {};
  function apply(role) {
    const active = checks[role].checked;
    for (const child of originals[role]) child.visible = !active;
    bindings.get(role).node.visible = active;
    const count = Object.values(checks).filter(box=>box.checked).length;
    button.textContent = count ? '模型 · '+count : '角色模型';
  }
  for (const [role,{name}] of Object.entries(roles)) {
    const label = document.createElement('label');
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.disabled = true;
    check.onchange = ()=>apply(role);
    checks[role] = check;
    label.append(check,role==='spirit' ? '兰那摩代演兰莎妮' : name);
    dialog.querySelector('.role-list').append(label);
  }

  async function load(entries) {
    if (!entries.length) return;
    pick.disabled = true;
    const failures = [];
    try {
      const {loadCharacter,disposeCharacter} = await import('./pmx.js');
      for (const entry of entries) {
        button.textContent = '载入模型…';
        status.textContent = '正在读取 '+entry.name;
        let result;
        try {
          const file = entry.file ?? await fetch('/local-models/'+entry.id).then(r=>r.blob());
          result = await loadCharacter(file);
          const role = identify(result.name);
          if (!role || result.missing) throw new Error('人物不匹配或缺少贴图');
          const binding = prepare(role,result.mesh,actors[role]);
          const previous = bindings.get(role);
          if (previous) {
            previous.node.removeFromParent();
            if (role==='traveler') disposeCharacter(previous.node);
            disposeCharacter(previous.mesh);
          }
          actors[role].root.add(binding.node);
          bindings.set(role,{...binding,mesh:result.mesh});
          checks[role].disabled = false;
          checks[role].checked = true;
          apply(role);
        } catch (error) {
          if (result) disposeCharacter(result.mesh);
          failures.push(entry.name);
          console.warn('角色导入失败',error);
        }
      }
      status.textContent = failures.length ? '未能载入：'+failures.join('、') : '取消勾选可切回简化角色。';
    } catch (error) {
      status.textContent = '无法载入模型读取器，请刷新重试。';
      console.warn(error);
    } finally {
      pick.disabled = false;
      const count = Object.values(checks).filter(box=>box.checked).length;
      button.textContent = count ? '模型 · '+count : '角色模型';
    }
  }
  input.onchange = ()=>{
    const entries = [...input.files].map(file=>({file,name:file.name}));
    input.value = '';
    load(entries);
  };
  if (import.meta.env.DEV) {
    fetch('/local-models/list').then(r=>r.json()).then(entries=>load(entries.filter(entry=>identify(entry.name))))
      .catch(error=>console.warn('本机模型不可用',error));
  }
  const target = new T.Vector3();
  const rest = new T.Vector3(.185,-.31,.342);
  return (t,speaker,offer)=>{
    for (const [role,binding] of bindings) {
      if (role!=='traveler' && binding.node.visible) binding.pose(t,speaker);
    }
    const {hands,root} = actors.traveler;
    const player = bindings.get('traveler');
    hands[0].visible = !player?.node.visible && t>=58;
    if (offer>0) {
      const friend = bindings.get('yoimiya');
      const wrist = friend?.node.visible && friend.mesh.skeleton.getBoneByName('右手首');
      if (wrist) wrist.getWorldPosition(target);
      else actors.yoimiya.arms[0].localToWorld(target.set(0,-.49,0));
      root.worldToLocal(target);
      const hand = hands[1];
      hand.rotation.x = .54;
      hand.position.copy(target).sub(rest.clone().applyQuaternion(hand.quaternion));
      hand.position.y -= .12+1.48*(1-offer);
      hand.position.z += .12;
    }
    if (player?.node.visible && root.visible) player.pose(t,speaker);
  };
}
