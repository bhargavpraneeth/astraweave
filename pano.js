// 360° venue viewer: equirectangular photos, drag / pinch / phone-motion to look around,
// a pin for each ceremony, several scenes, fullscreen, and VR in headset browsers.
// Hotspots are stored as image fractions {x, y} (0..1 from the left / top of the panorama),
// so they stay right whatever viewer shows the photo.
import * as THREE from 'three';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Image fraction <-> direction, matching three.js SphereGeometry viewed from inside (scale -1 on x)
export const dirOf = (x, y) => { const p = 2 * Math.PI * x, t = Math.PI * y; return new THREE.Vector3(Math.cos(p) * Math.sin(t), Math.cos(t), Math.sin(p) * Math.sin(t)); };
export const fracOf = d => { const n = d.clone().normalize(); let x = Math.atan2(n.z, n.x) / (2 * Math.PI); if (x < 0) x += 1; return { x, y: Math.acos(Math.max(-1, Math.min(1, n.y))) / Math.PI }; };

/**
 * @param {HTMLElement} host
 * @param {{scenes:{url:string,name:object,hotspots:{x:number,y:number,event:string}[]}[], events?:object[], label?:(e)=>string,
 *          onHotspot?:(event)=>void, edit?:boolean, onPick?:(frac)=>void, L?:()=>object, video?:string}} o
 *   video: the couple's greeting, shown on a framed screen standing in every view (and in VR); tap it for sound
 *   visit: a green-screen greeting instead: the couple stand life-size in every venue, speaking (keyed live)
 */
export async function mountPano(host, o) {
  const W = () => host.clientWidth, H = () => host.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.prepend(renderer.domElement);
  renderer.domElement.style.touchAction = 'none';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, W() / H(), 0.1, 200);
  const geo = new THREE.SphereGeometry(50, 64, 32); geo.scale(-1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const sphere = new THREE.Mesh(geo, mat); scene.add(sphere);
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');

  // The greeting video on a gold-framed screen, a little left of the starting view
  let vid = null, screenMesh = null;
  if (o.visit && !o.edit) {
    const { keyedVideo, measure, coupleGroup } = await import('./keyed.js');
    const kv = keyedVideo(o.visit, { muted: true }); vid = kv.video;
    vid.play().catch(() => {});
    const m = await measure(vid, kv.material);
    const g = coupleGroup(kv.material, m, 1.72);
    // standing on the floor (eye height 1.6 m) about 3 m away, a little left of where the view starts, facing you
    const d = dirOf(0.468, 0.5).setY(0).normalize().multiplyScalar(2.2);
    g.position.set(d.x, -1.6, d.z); g.lookAt(0, -1.6, 0); scene.add(g);
    screenMesh = g.children[1];
  } else if (o.video && !o.edit) {
    vid = Object.assign(document.createElement('video'), { src: o.video, crossOrigin: 'anonymous', muted: true, loop: true, playsInline: true, autoplay: true });
    vid.setAttribute('playsinline', ''); vid.setAttribute('muted', '');
    const vt = new THREE.VideoTexture(vid); vt.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group(), Hh = 3.2, Ww = Hh * 9 / 16;
    screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(Ww, Hh), new THREE.MeshBasicMaterial({ map: vt }));
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(Ww + 0.16, Hh + 0.16), new THREE.MeshBasicMaterial({ color: 0xb8893a }));
    frame.position.z = -0.01; g.add(frame, screenMesh);
    g.position.copy(dirOf(0.43, 0.53).multiplyScalar(8)); g.lookAt(0, g.position.y, 0); scene.add(g);
    vid.play().catch(() => {});
  }
  const toggleSound = () => { if (!vid) return; vid.muted = !vid.muted; if (!vid.muted) { vid.currentTime = 0; } vid.play().catch(() => {}); drawUi(); };

  const pins = document.createElement('div'); pins.className = 'pano-pins'; host.appendChild(pins);
  const ui = document.createElement('div'); ui.className = 'pano-ui'; host.appendChild(ui);

  let cur = 0, lon = 180, lat = 0, fov = W() / H() < 0.8 ? 90 : 75, auto = !o.edit, gyro = null, gyroOff = 0;
  const label = h => o.label ? o.label(h) : h.event;

  async function show(i) {
    cur = i;
    const s = o.scenes[i];
    host.classList.add('loading');
    const tex = await loader.loadAsync(s.url);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (mat.map) mat.map.dispose();
    mat.map = tex; mat.needsUpdate = true;
    host.classList.remove('loading');
    if (s.start) { lon = s.start.lon; lat = s.start.lat; }
    drawPins(); drawUi();
  }
  function drawPins() {
    const hs = o.scenes[cur]?.hotspots || [];
    pins.innerHTML = hs.map((h, k) => `<button class="pano-pin" data-k="${k}" type="button"><span class="dot"></span><span class="lbl">${esc(label(h))}</span></button>`).join('');
    pins.querySelectorAll('.pano-pin').forEach(b => b.onclick = e => { e.stopPropagation(); const h = hs[+b.dataset.k]; o.onHotspot?.(h.event, +b.dataset.k); });
  }
  const tr = (k, d) => (o.L?.()[k]) || d;
  async function drawUi() {
    const multi = o.scenes.length > 1;
    const vr = !o.edit && navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false);
    const motion = !o.edit && 'DeviceOrientationEvent' in window && matchMedia('(pointer:coarse)').matches;
    ui.innerHTML = (multi ? `<div class="pano-scenes">${o.scenes.map((s, k) => `<button type="button" class="btn small${k === cur ? ' on' : ''}" data-s="${k}">${esc(o.sceneName ? o.sceneName(s) : (s.name?.en || `View ${k + 1}`))}</button>`).join('')}</div>` : '') +
      `<div class="pano-tools">${motion ? `<button type="button" class="btn small" id="pano-gyro">${gyro ? tr('panoStill', 'Stop moving') : tr('panoMove', 'Move your phone')}</button>` : ''}` +
      `${vid ? `<button type="button" class="btn small" id="pano-snd">${vid.muted ? tr('panoSound', 'Hear our message') : tr('panoMute', 'Mute')}</button>` : ''}` +
      `${!o.edit ? `<button type="button" class="btn small" id="pano-fs">${tr('panoFull', 'Full screen')}</button>` : ''}${vr ? `<button type="button" class="btn small" id="pano-vr">${tr('enterVr', 'Enter VR')}</button>` : ''}</div>`;
    ui.querySelectorAll('[data-s]').forEach(b => b.onclick = () => show(+b.dataset.s));
    ui.querySelector('[data-s].on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    const g = ui.querySelector('#pano-gyro'); if (g) g.onclick = toggleGyro;
    const f = ui.querySelector('#pano-fs'); if (f) { f.textContent = isFull() ? tr('panoExit', 'Exit full screen') : tr('panoFull', 'Full screen'); f.onclick = toggleFull; }
    const v = ui.querySelector('#pano-vr'); if (v) v.onclick = enterVr;
    const sn = ui.querySelector('#pano-snd'); if (sn) sn.onclick = toggleSound;
  }

  // ---- full screen: native where the browser allows it on an element (Android, desktop);
  // iPhone Safari doesn't, so there the view is pinned over the whole screen instead
  if (!document.getElementById('pano-max-css')) document.head.insertAdjacentHTML('beforeend', `<style id="pano-max-css">
    .pano-max{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;max-width:none!important;margin:0!important;border-radius:0!important;z-index:95!important;aspect-ratio:auto!important}
    .pano-max .pano-ui{padding-bottom:max(12px,env(safe-area-inset-bottom))}
    html.pano-lock,html.pano-lock body{overflow:hidden!important;overscroll-behavior:none}
    :fullscreen .pano-ui,:-webkit-full-screen .pano-ui{padding-bottom:max(12px,env(safe-area-inset-bottom))}</style>`);
  const nativeFull = () => document.fullscreenElement === host || document.webkitFullscreenElement === host;
  const isFull = () => nativeFull() || host.classList.contains('pano-max');
  const setMax = on => { host.classList.toggle('pano-max', on); document.documentElement.classList.toggle('pano-lock', on); resize(); drawUi(); };
  async function toggleFull() {
    if (host.classList.contains('pano-max')) return setMax(false);
    if (nativeFull()) { (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); return; }
    const req = host.requestFullscreen || host.webkitRequestFullscreen;
    if (req) {
      try { await req.call(host); if (nativeFull()) { screen.orientation?.lock?.('landscape').catch(() => {}); return; } } catch {}
    }
    setMax(true);
  }
  const onFsChange = () => { resize(); drawUi(); };
  document.addEventListener('fullscreenchange', onFsChange); document.addEventListener('webkitfullscreenchange', onFsChange);
  const onKey = e => { if (e.key === 'Escape' && host.classList.contains('pano-max')) setMax(false); };
  addEventListener('keydown', onKey);

  // ---- phone motion (device orientation -> camera quaternion)
  const zee = new THREE.Vector3(0, 0, 1), euler = new THREE.Euler(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
  let orient = null;
  const onOrient = e => { orient = e; };
  async function toggleGyro() {
    if (gyro) { removeEventListener('deviceorientation', onOrient); gyro = null; drawUi(); return; }
    try { if (typeof DeviceOrientationEvent.requestPermission === 'function' && (await DeviceOrientationEvent.requestPermission()) !== 'granted') return; } catch { return; }
    addEventListener('deviceorientation', onOrient); gyro = true; gyroOff = null; auto = false; drawUi();
  }
  function gyroQuat() {
    if (!orient || orient.alpha == null) return null;
    const a = THREE.MathUtils.degToRad(orient.alpha), b = THREE.MathUtils.degToRad(orient.beta), g = THREE.MathUtils.degToRad(orient.gamma);
    const so = THREE.MathUtils.degToRad(screen.orientation?.angle || window.orientation || 0);
    euler.set(b, a, -g, 'YXZ'); const q = new THREE.Quaternion().setFromEuler(euler);
    q.multiply(q1); q.multiply(q0.setFromAxisAngle(zee, -so));
    return q;
  }

  // ---- drag / pinch / wheel
  const cvs = renderer.domElement, ptrs = new Map(); let pinch0 = 0, fov0 = fov, moved = 0, down = null;
  cvs.addEventListener('pointerdown', e => { cvs.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); auto = false; moved = 0; down = { x: e.clientX, y: e.clientY };
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); fov0 = fov; } });
  cvs.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const k = fov / H();
    if (ptrs.size === 1 && !gyro) { lon -= (e.clientX - p.x) * k; lat = Math.max(-85, Math.min(85, lat + (e.clientY - p.y) * k)); }
    moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y); p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; fov = Math.max(35, Math.min(95, fov0 * pinch0 / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)))); }
  });
  cvs.addEventListener('pointerup', e => {
    ptrs.delete(e.pointerId);
    if (!o.edit && screenMesh && moved < 6 && down) {
      const r = cvs.getBoundingClientRect(), ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      if (ray.intersectObject(screenMesh).length) toggleSound();
    }
    if (o.edit && moved < 6 && down) {
      const r = cvs.getBoundingClientRect(), ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const hit = ray.intersectObject(sphere)[0];
      if (hit) o.onPick?.(fracOf(hit.point));
    }
  });
  cvs.addEventListener('pointercancel', e => ptrs.delete(e.pointerId));
  cvs.addEventListener('wheel', e => { e.preventDefault(); fov = Math.max(35, Math.min(95, fov + e.deltaY * 0.03)); auto = false; }, { passive: false });

  async function enterVr() {
    renderer.xr.enabled = true;
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    await renderer.xr.setSession(s);
    s.addEventListener('end', () => { renderer.xr.enabled = false; resize(); });
  }

  const resize = () => { renderer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(host);
  let visible = true; const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }); io.observe(host);
  const v = new THREE.Vector3(), tgt = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    if (!visible && !renderer.xr.isPresenting) return;
    if (auto) lon += 0.03;
    const gq = gyro && gyroQuat();
    if (gq) {
      if (gyroOff === null) { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(gq); gyroOff = THREE.MathUtils.degToRad(lon) - Math.atan2(f.z, f.x); }
      camera.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -gyroOff).multiply(gq));
    } else {
      const la = THREE.MathUtils.degToRad(lat), lo = THREE.MathUtils.degToRad(lon);
      tgt.set(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo));
      camera.lookAt(tgt);
    }
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    renderer.render(scene, camera);
    // pins follow their spot on the sphere
    const hs = o.scenes[cur]?.hotspots || [], w = W(), h = H();
    pins.querySelectorAll('.pano-pin').forEach((el, k) => {
      const hp = hs[k]; if (!hp) return;
      v.copy(dirOf(hp.x, hp.y)).multiplyScalar(40).project(camera);
      const on = v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
      el.style.display = on ? '' : 'none';
      if (on) el.style.transform = `translate(${(v.x + 1) / 2 * w}px, ${(1 - v.y) / 2 * h}px)`;
    });
  });

  await show(0);
  return {
    show,
    setScenes(sc, i = cur) { o.scenes = sc; if (sc.length) show(Math.min(i, sc.length - 1)); },
    refresh() { drawPins(); drawUi(); },
    look(x, y) { const d = dirOf(x, y); lon = THREE.MathUtils.radToDeg(Math.atan2(d.z, d.x)); lat = THREE.MathUtils.radToDeg(Math.asin(d.y)); },
    destroy() { vid?.pause(); renderer.setAnimationLoop(null); ro.disconnect(); io.disconnect(); renderer.dispose(); removeEventListener('deviceorientation', onOrient); host.classList.remove('pano-max'); document.documentElement.classList.remove('pano-lock'); document.removeEventListener('fullscreenchange', onFsChange); document.removeEventListener('webkitfullscreenchange', onFsChange); removeEventListener('keydown', onKey); host.innerHTML = ''; }
  };
}
