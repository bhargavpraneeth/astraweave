// The 3D venue: a dusk courtyard around the invitation arch, with one lantern per ceremony.
// Works with touch/mouse on phones and desktops, and as an immersive VR scene in headset browsers (WebXR).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function mountWorld(host, { events, tx, fmtDay, fmtTime, L, onFallback, fpsCheck = true, sceneUrl }) {
  const W = () => host.clientWidth, Hh = () => host.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(W(), Hh());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x3a1a2a, 14, 34);
  const camera = new THREE.PerspectiveCamera(55, W() / Hh(), 0.05, 200);
  const dolly = new THREE.Group(); dolly.add(camera); scene.add(dolly);

  // Dusk sky
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x14204a) }, mid: { value: new THREE.Color(0x7a3a6a) }, low: { value: new THREE.Color(0xf08a4b) } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top,mid,low; varying vec3 p; void main(){ float h=p.y; vec3 c = h>0.18 ? mix(mid,top,smoothstep(.18,.7,h)) : mix(low,mid,smoothstep(-.02,.18,h)); gl_FragColor=vec4(c,1.); }'
  })));

  scene.add(new THREE.HemisphereLight(0xffd6a8, 0x3a1420, 1.1));
  const sun = new THREE.DirectionalLight(0xffb27a, 1.6); sun.position.set(-6, 5, 4); scene.add(sun);
  const glow = new THREE.PointLight(0xffa040, 18, 9, 1.6); glow.position.set(0, 1.2, 1.6); scene.add(glow);

  // Courtyard floor with a sandstone tile pattern
  const tile = document.createElement('canvas'); tile.width = tile.height = 256;
  const g = tile.getContext('2d');
  g.fillStyle = '#c69a6d'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#9b7148'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 252);
  g.fillStyle = '#d8b083'; g.beginPath(); g.moveTo(128, 30); g.lineTo(226, 128); g.lineTo(128, 226); g.lineTo(30, 128); g.closePath(); g.fill();
  const tex = new THREE.CanvasTexture(tile); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(14, 14); tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);

  // Ring of carved pillars with string lights between them
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe8d2b0, roughness: 0.8 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.6, roughness: 0.4 });
  const N = 12, R = 9, tops = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + Math.PI / N;
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.2, 12), pillarMat); p.position.set(x, 2.1, z); scene.add(p);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.3, 0.35, 12), capMat); c.position.set(x, 4.3, z); scene.add(c);
    tops.push(new THREE.Vector3(x, 4.2, z));
  }
  const bulbs = [];
  for (let i = 0; i < N; i++) {
    const a = tops[i], b = tops[(i + 1) % N];
    for (let k = 1; k < 14; k++) { const t = k / 14; const v = a.clone().lerp(b, t); v.y -= Math.sin(t * Math.PI) * 0.9; bulbs.push(v); }
    for (let k = 1; k < 10; k++) { const t = k / 18; const v = a.clone().lerp(new THREE.Vector3(0, 6.2, 0), t); v.y -= Math.sin(t * Math.PI) * 1.2; bulbs.push(v); }
  }
  const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false }), bulbs.length);
  const m4 = new THREE.Matrix4(); bulbs.forEach((v, i) => bulbMesh.setMatrixAt(i, m4.makeTranslation(v.x, v.y, v.z))); scene.add(bulbMesh);

  // The invitation arch and couple, shared with the AR scene
  const gltf = await new GLTFLoader().loadAsync(sceneUrl);
  gltf.scene.traverse(o => { if (o.isMesh && o.material.map) o.material.map.anisotropy = 4; });
  scene.add(gltf.scene);

  // One lantern per ceremony, on an arc in front of the arch
  const lanterns = [];
  const label = (e, detailed) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = detailed ? 256 : 128;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(74,10,23,.88)'; x.beginPath(); x.roundRect(6, 6, 500, c.height - 12, 40); x.fill();
    x.fillStyle = '#fff3dc'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '600 52px "Noto Sans","Noto Sans Telugu",sans-serif';
    x.fillText(tx(e.name).split(' · ')[0], 256, 64, 470);
    if (detailed) {
      x.font = '400 34px "Noto Sans","Noto Sans Telugu",sans-serif'; x.fillStyle = '#ffd58a';
      x.fillText(fmtDay(e.start), 256, 136, 470); x.fillText(fmtTime(e.start), 256, 186, 470);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false }));
    s.scale.set(1.7, detailed ? 0.85 : 0.425, 1); s.renderOrder = 10;
    return s;
  };
  events.forEach((e, i) => {
    const n = events.length, a = n === 1 ? 0 : -0.95 + (1.9 * i) / (n - 1);
    const grp = new THREE.Group(); grp.scale.setScalar(0.72); grp.position.set(Math.sin(a) * 2.7, 2.0 + (i % 2) * 0.3, 0.7 + Math.cos(a) * 1.5);
    const col = new THREE.Color(e.color);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.42, 12, 1, true), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.4, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }));
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 12), capMat); cap.position.y = 0.29;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 12), capMat); base.position.y = -0.23;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }));
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    grp.add(body, cap, base, core, hit);
    let tag = label(e, false); tag.position.y = 0.62; grp.add(tag);
    grp.userData = { e, hit, y0: grp.position.y, phase: i * 1.3, setDetailed(d) { grp.remove(tag); tag.material.map.dispose(); tag = label(e, d); tag.position.y = d ? 0.76 : 0.62; grp.add(tag); } };
    hit.userData.lantern = grp;
    scene.add(grp); lanterns.push(grp);
  });

  // Hint label floating above the arch
  const hint = document.createElement('div');
  hint.className = 'bar';
  host.appendChild(hint);
  const vrOk = navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false);
  const drawBar = () => {
    hint.innerHTML = `<span class="btn" style="pointer-events:none;border-style:dashed">${L().w3dTap}</span>` + (vrOk ? `<button class="btn" id="vr-go">${L().enterVr}</button>` : '');
    const b = hint.querySelector('#vr-go'); if (b) b.onclick = enterVr;
  };
  drawBar();

  // Event sheet (2D overlay)
  const sheet = document.createElement('div'); sheet.id = 'sheet'; sheet.hidden = true; host.appendChild(sheet);
  const showSheet = e => {
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    sheet.innerHTML = `<button class="x" aria-label="Close">×</button><h3>${esc(tx(e.name))}</h3>
      <p><b>${esc(fmtDay(e.start))}</b><br>${esc(fmtTime(e.start))} – ${esc(fmtTime(e.end))}</p>
      <p>${esc(tx(e.venue))}</p><p>${esc(L().dress)}: ${esc(tx(e.dress))}</p>
      <p style="margin-top:10px"><a class="btn primary" href="#rsvp">${esc(L().rsvpNow)}</a></p>`;
    sheet.hidden = false; sheet.querySelector('.x').onclick = () => { sheet.hidden = true; };
  };

  // Orbit-style camera for touch and mouse
  const target = new THREE.Vector3(0, 1.3, 0.4);
  let az = 0.25, el = 0.18, rad = 7, auto = true;
  const place = () => { camera.position.set(target.x + rad * Math.sin(az) * Math.cos(el), target.y + rad * Math.sin(el), target.z + rad * Math.cos(az) * Math.cos(el)); camera.lookAt(target); };
  const cvs = renderer.domElement, ptrs = new Map(); let pinch0 = 0, rad0 = rad, moved = 0;
  cvs.addEventListener('pointerdown', e => { cvs.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); auto = false; moved = 0;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); rad0 = rad; } });
  cvs.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    if (ptrs.size === 1) { az -= (e.clientX - p.x) * 0.006; el = Math.min(0.75, Math.max(0.02, el + (e.clientY - p.y) * 0.004)); moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y); }
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; rad = Math.min(11, Math.max(3.2, rad0 * pinch0 / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)))); moved = 99; }
  });
  const up = e => { const wasTap = ptrs.size === 1 && moved < 8; ptrs.delete(e.pointerId); if (wasTap) pick(e); };
  cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', e => ptrs.delete(e.pointerId));
  cvs.addEventListener('wheel', e => { e.preventDefault(); rad = Math.min(11, Math.max(3.2, rad * (1 + e.deltaY * 0.001))); auto = false; }, { passive: false });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hits = () => lanterns.map(l => l.userData.hit);
  let active = null;
  const activate = grp => { if (active && active !== grp) active.userData.setDetailed(false); active = grp; grp.userData.setDetailed(true); };
  function pick(e) {
    const r = cvs.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(hits())[0];
    if (h) { activate(h.object.userData.lantern); showSheet(h.object.userData.lantern.userData.e); }
  }

  // VR: stand in front of the arch; point a controller at a lantern and pull the trigger
  async function enterVr() {
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    await renderer.xr.setSession(session);
    dolly.position.set(0, 0, 4.2); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
    for (let i = 0; i < 2; i++) {
      const ctl = renderer.xr.getController(i);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -6)]), new THREE.LineBasicMaterial({ color: 0xffd58a }));
      ctl.add(line); dolly.add(ctl);
      ctl.addEventListener('select', () => {
        const m = new THREE.Matrix4().extractRotation(ctl.matrixWorld);
        ray.ray.origin.setFromMatrixPosition(ctl.matrixWorld); ray.ray.direction.set(0, 0, -1).applyMatrix4(m);
        const h = ray.intersectObjects(hits())[0]; if (h) activate(h.object.userData.lantern);
      });
    }
    session.addEventListener('end', () => { renderer.xr.enabled = false; dolly.position.set(0, 0, 0); resize(); });
  }

  const resize = () => { renderer.setSize(W(), Hh()); camera.aspect = W() / Hh(); camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(host);
  window.addEventListener('aw-lang', () => { lanterns.forEach(l => l.userData.setDetailed(l === active)); drawBar(); });

  // Render loop with a frame-rate check: under 20 fps for the first 3 s -> fall back to the 2D page
  let visible = true, frames = 0, t0 = performance.now(), checked = !fpsCheck, dead = false;
  const vis = new IntersectionObserver(es => { visible = es[0].isIntersecting; }); vis.observe(host);
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (dead) return;
    if (!visible && !renderer.xr.isPresenting) return;
    const t = clock.getElapsedTime();
    if (auto) az += 0.0016;
    if (!renderer.xr.isPresenting) place();
    lanterns.forEach(l => { l.position.y = l.userData.y0 + Math.sin(t * 1.4 + l.userData.phase) * 0.06; l.rotation.y = t * 0.3; });
    glow.intensity = 16 + Math.sin(t * 9) * 1.2 + Math.sin(t * 13.7) * 0.8;
    renderer.render(scene, camera);
    if (!checked) {
      frames++;
      const dt = performance.now() - t0;
      if (dt > 3000) {
        checked = true;
        if (frames / (dt / 1000) < 20) {
          dead = true; renderer.setAnimationLoop(null); ro.disconnect(); vis.disconnect(); renderer.dispose();
          host.innerHTML = '<div class="cover"></div>'; onFallback();
        }
      }
    }
  });
  rad = camera.aspect < 0.8 ? 9.5 : 7;
  place();
}
