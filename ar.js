// "We'll come to your home": the couple's green-screen greeting, keyed live on the phone, standing life-size
// on the guest's floor and speaking to them, with their invitation card beside them.
//  - Android Chrome (WebXR): real AR with floor detection; tap the floor to place them; they turn to face you.
//  - iPhone and other phones: the rear camera with the couple over it, held in place by the phone's motion.
import * as THREE from 'three';
import { keyedVideo, measure, coupleGroup } from './keyed.js';

const css = `
#visit{position:fixed;inset:0;z-index:80;background:#000;color:#fff;font:16px/1.4 "Noto Sans","Noto Sans Telugu",system-ui,sans-serif;touch-action:none}
#visit video.cam{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#visit canvas{position:absolute;inset:0;width:100%;height:100%}
#visit .bar{position:absolute;left:0;right:0;bottom:max(18px,env(safe-area-inset-bottom));display:flex;gap:10px;justify-content:center;flex-wrap:wrap;padding:0 14px}
#visit .top{position:absolute;left:0;right:0;top:max(14px,env(safe-area-inset-top));display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:0 14px}
#visit .hint{background:#00000080;border-radius:16px;padding:10px 14px;max-width:min(360px,70vw);backdrop-filter:blur(6px)}
#visit button{min-height:46px;padding:8px 18px;border-radius:999px;border:1px solid #ffffff99;background:#00000066;color:#fff;font:inherit;cursor:pointer;backdrop-filter:blur(6px)}
#visit button.main{background:#7a4e52;border-color:#7a4e52}
#visit .x{width:46px;padding:0;font-size:22px}
`;

/**
 * @param {{video:string, height?:number, card?:HTMLCanvasElement, L:object, onRsvp?:()=>void, onFail?:(why:string)=>void}} o
 */
export async function startVisit(o) {
  const t = k => o.L[k];
  // iOS asks for motion permission; it has to be requested inside the tap
  const motionAsk = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function'
    ? DeviceOrientationEvent.requestPermission().catch(() => 'denied') : Promise.resolve('granted');
  const { video, material } = keyedVideo(o.video);
  video.play().then(() => video.pause()).catch(() => {}); // unlock sound inside the tap
  const xr = !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-ar').catch(() => false));

  if (!document.getElementById('visit-css')) document.head.insertAdjacentHTML('beforeend', `<style id="visit-css">${css}</style>`);
  const ov = document.createElement('div'); ov.id = 'visit';
  ov.innerHTML = `<div class="top"><div class="hint" id="v-hint">${t('vLoading')}</div><button class="x" id="v-x" aria-label="${t('close')}">×</button></div>
    <div class="bar"><button id="v-again" hidden>${t('vAgain')}</button><button id="v-move" hidden>${t('vMove')}</button><button class="main" id="v-rsvp" hidden>${t('rsvpNow')}</button></div>`;
  document.body.appendChild(ov);
  // taps on our buttons must not also place the couple
  ov.querySelectorAll('button').forEach(b => b.addEventListener('beforexrselect', e => e.preventDefault()));
  const $ = s => ov.querySelector(s), hint = s => { $('#v-hint').textContent = s; $('#v-hint').hidden = !s; };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  ov.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x998877, 2.2));
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.01, 50);

  const m = await measure(video, material);
  const couple = coupleGroup(material, m, o.height || 1.72);
  const world = new THREE.Group(); world.add(couple); scene.add(world);
  // Their invitation card on a little stand beside them
  if (o.card) {
    const cw = 0.42, ch = cw * o.card.height / o.card.width, tex = new THREE.CanvasTexture(o.card); tex.colorSpace = THREE.SRGBColorSpace;
    const stand = new THREE.Group();
    const card = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 0.01), [0, 0, 0, 0, 0, 0].map((_, i) => new THREE.MeshStandardMaterial(i === 4 ? { map: tex, roughness: 0.8 } : { color: 0xf2ece0, roughness: 0.9 })));
    card.position.y = 0.42 + ch / 2; card.rotation.x = -0.12; stand.add(card);
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.7 });
    for (const sx of [-0.14, 0.14]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5 + ch * 0.6), wood); leg.position.set(sx, (0.5 + ch * 0.6) / 2, -0.04); leg.rotation.x = -0.12; stand.add(leg); }
    stand.position.set(couple.userData.width / 2 + 0.38, 0, 0.18); stand.rotation.y = -0.35;
    world.add(stand);
  }
  const done = () => { $('#v-again').hidden = false; $('#v-rsvp').hidden = false; };
  video.addEventListener('ended', done);
  video.loop = false;
  $('#v-again').onclick = () => { video.currentTime = 0; video.play(); };
  $('#v-rsvp').onclick = () => { close(); o.onRsvp?.(); };
  let session = null, camStream = null, stopped = false;
  const close = () => {
    if (stopped) return; stopped = true;
    video.pause(); renderer.setAnimationLoop(null);
    session?.end().catch(() => {}); camStream?.getTracks().forEach(tr => tr.stop());
    removeEventListener('deviceorientation', onOrient); removeEventListener('resize', onResize);
    renderer.dispose(); ov.remove();
  };
  $('#v-x').onclick = close;
  const onResize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', onResize);
  // they turn to face whoever is looking at them
  const face = camPos => { const p = new THREE.Vector3(); world.getWorldPosition(p); world.rotation.y = Math.atan2(camPos.x - p.x, camPos.z - p.z); };

  // ---------- WebXR: real floor placement ----------
  if (xr) {
    try {
      renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local');
      session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'light-estimation'], domOverlay: { root: ov } });
      await renderer.xr.setSession(session);
      ov.style.background = 'transparent';
      const viewer = await session.requestReferenceSpace('viewer');
      const hts = await session.requestHitTestSource({ space: viewer });
      const reticle = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
      reticle.matrixAutoUpdate = false; reticle.visible = false; scene.add(reticle);
      world.visible = false; let placed = false;
      hint(t('vFloor'));
      const place = () => {
        if (!reticle.visible) return;
        world.position.setFromMatrixPosition(reticle.matrix); world.visible = true; placed = true; reticle.visible = false;
        hint(''); $('#v-move').hidden = false;
        if (video.paused && !video.ended) video.play().catch(() => {});
      };
      session.addEventListener('select', place);
      $('#v-move').onclick = e => { e.stopPropagation(); placed = false; world.visible = false; hint(t('vFloor')); $('#v-move').hidden = true; };
      session.addEventListener('end', () => close());
      const cam = new THREE.Vector3();
      renderer.setAnimationLoop((_, frame) => {
        if (frame && !placed) {
          const r = frame.getHitTestResults(hts)[0];
          if (r) { reticle.visible = true; reticle.matrix.fromArray(r.getPose(renderer.xr.getReferenceSpace()).transform.matrix); } else reticle.visible = false;
        }
        renderer.xr.getCamera().getWorldPosition(cam); if (placed) face(cam);
        renderer.render(scene, camera);
      });
      return { close };
    } catch (e) { console.warn('WebXR AR failed, using the camera view', e); session = null; renderer.xr.enabled = false; }
  }

  // ---------- Camera view: the couple over the live rear camera ----------
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    const cv = Object.assign(document.createElement('video'), { srcObject: camStream, playsInline: true, muted: true, autoplay: true, className: 'cam' });
    cv.setAttribute('playsinline', ''); ov.prepend(cv); await cv.play().catch(() => {});
  } catch {
    close(); o.onFail?.('camera'); return null;
  }
  // phone held at about eye height; the couple stand 2.4 m in front on the floor
  camera.position.set(0, 1.4, 0); world.position.set(0, 0, -2.4); face(camera.position);
  hint(t('vLook'));
  setTimeout(() => hint(''), 5000);
  video.play().catch(() => { hint(t('vTap')); ov.addEventListener('click', () => { video.play(); hint(''); }, { once: true }); });
  // device motion keeps them fixed in the room while the phone moves
  const zee = new THREE.Vector3(0, 0, 1), euler = new THREE.Euler(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
  let orient = null, yaw0 = null; const onOrient = e => { orient = e; };
  if ((await motionAsk) === 'granted') addEventListener('deviceorientation', onOrient);
  let dragYaw = 0, lastX = null;
  ov.addEventListener('pointerdown', e => { lastX = e.clientX; });
  ov.addEventListener('pointermove', e => { if (lastX !== null && !orient) { dragYaw += (e.clientX - lastX) * 0.004; lastX = e.clientX; } });
  ov.addEventListener('pointerup', () => { lastX = null; });
  renderer.setAnimationLoop(() => {
    if (orient && orient.alpha != null) {
      const a = THREE.MathUtils.degToRad(orient.alpha), b = THREE.MathUtils.degToRad(orient.beta), g = THREE.MathUtils.degToRad(orient.gamma);
      const so = THREE.MathUtils.degToRad(screen.orientation?.angle || window.orientation || 0);
      euler.set(b, a, -g, 'YXZ'); const q = new THREE.Quaternion().setFromEuler(euler); q.multiply(q1); q.multiply(q0.setFromAxisAngle(zee, -so));
      if (yaw0 === null) { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q); yaw0 = Math.atan2(-f.x, -f.z); }
      camera.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw0).multiply(q));
    } else camera.rotation.set(-0.12, dragYaw, 0, 'YXZ');
    renderer.render(scene, camera);
  });
  return { close };
}
