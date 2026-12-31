import * as THREE from 'three';
import { createLandscape } from './landscape.js';
import { createWorld } from './worlds.js';

const view = document.querySelector('#view');
const status = document.querySelector('#status');
const enter = document.querySelector('#enter');
const reset = document.querySelector('#reset');

function start(item) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  view.append(renderer.domElement);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');
  renderer.xr.setFramebufferScaleFactor(0.75);

  const { scene, update, rig, story } = item.id === 'lake' ? createLandscape() : createWorld(item.id, item.aboveClouds);
  const preview = new THREE.PerspectiveCamera(62, 1, 0.06, 260);
  const headset = new THREE.PerspectiveCamera(62, 1, 0.06, 260);
  rig?.add(preview, headset);
  preview.position.y = 1.63;
  preview.rotation.order = 'YXZ';

  const home = () => preview.rotation.set(item.pitch, item.id === 'lake' ? .08 : 0, 0, 'YXZ');
  home();
  reset.addEventListener('click', home);

  let drag = null;
  view.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0 || renderer.xr.isPresenting) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    view.setPointerCapture(event.pointerId);
  });
  view.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    preview.rotation.y += (event.clientX - drag.x) * 0.004;
    preview.rotation.x = THREE.MathUtils.clamp(preview.rotation.x + (event.clientY - drag.y) * 0.004, -1.48, 1.48);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  view.addEventListener('lostpointercapture', event => {
    if (drag?.id === event.pointerId) drag = null;
  });

  const resize = () => {
    if (renderer.xr.isPresenting) return;
    const { clientWidth: width, clientHeight: height } = view;
    renderer.setSize(width, height, false);
    preview.aspect = width / Math.max(1, height);
    preview.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const eye = renderer.xr.isPresenting ? renderer.xr.getCamera().position.y || 1.63 : 1.63;
    update(clock.getElapsedTime(), eye, renderer.xr.isPresenting);
    renderer.render(scene, renderer.xr.isPresenting ? headset : preview);
  });

  setupVR(renderer, resize, story);
}

async function setupVR(renderer, resize, story) {
  const ready = story ? '进入 VR 将从头播放，含自动飞行。扳机暂停或继续。' : '戴上头显后选择「进入 VR」。也可拖动预览。';
  const previewOnly = '拖动可环顾。请用 PICO 浏览器打开以体验 VR。';
  status.textContent = previewOnly;
  if (!window.isSecureContext) {
    status.textContent = '当前地址只能预览。进入 VR 需要 HTTPS 或头显上的 localhost。';
    return;
  }
  if (!navigator.xr) return;
  try {
    if (!(await navigator.xr.isSessionSupported('immersive-vr'))) return;
  } catch {
    status.textContent = '浏览器未能检查 VR 支持。你仍可拖动预览。';
    return;
  }

  status.textContent = ready;
  enter.disabled = false;
  enter.addEventListener('click', async () => {
    enter.disabled = true;
    let session;
    try {
      story?.unlock();
      session = await navigator.xr.requestSession('immersive-vr', {
        requiredFeatures: ['local-floor'],
      });
      await renderer.xr.setSession(session);
      if (story) {
        story.toggle(true);
        session.addEventListener('select', () => story.toggle());
      }
      session.addEventListener('end', () => {
        if (story && document.querySelector('#experience').classList.contains('playing')) story.toggle();
        resize();
        status.textContent = ready;
        enter.disabled = false;
      }, { once: true });
      status.textContent = 'VR 进行中。可从头显的系统界面退出。';
    } catch (error) {
      if (session && !renderer.xr.isPresenting) await session.end().catch(() => {});
      status.textContent = '未能进入 VR。请确认浏览器已允许沉浸模式，并重试。';
      enter.disabled = false;
      console.warn('Unable to start immersive VR', error);
    }
  });
}

export function openScene(item) {
  try {
    start(item);
  } catch (error) {
    reset.disabled = true;
    status.textContent = '场景无法加载。请使用支持 WebGL 2 的浏览器。';
    console.error(error);
  }
}





