// Builds the AR / 3D invitation scene in the browser and exports it as a GLB file:
// marigold arch, the couple's cut-out standee, a rangoli with diyas and an invitation sign on an easel.
// The same file serves Android WebXR, iPhone Quick Look (model-viewer converts it) and the 3D venue.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const C = { maroon: '#781220', red: '#b8171f', gold: '#dba83d', ivory: '#f7eed6', mari: '#fa8c0d', yellow: '#ffc71f', leaf: '#2e6b2e' };

const loadImage = src => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });

function canvasTex(cv) {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; return t;
}

function coupleCanvas(img) {
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 1000;
  const x = cv.getContext('2d');
  const s = Math.min(cv.width / img.width, cv.height / img.height);
  const w = img.width * s, h = img.height * s;
  x.drawImage(img, (cv.width - w) / 2, cv.height - h, w, h); // feet on the floor
  return cv;
}

function signCanvas(lines, font) {
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 800;
  const x = cv.getContext('2d');
  x.fillStyle = C.ivory; x.fillRect(0, 0, 640, 800);
  x.strokeStyle = C.maroon; x.lineWidth = 26; x.strokeRect(13, 13, 614, 774);
  x.strokeStyle = C.gold; x.lineWidth = 5; x.strokeRect(40, 40, 560, 720);
  x.fillStyle = C.mari;
  [[70, 70], [570, 70], [70, 730], [570, 730]].forEach(([a, b]) => { x.beginPath(); x.ellipse(a, b, 14, 22, Math.PI / 4, 0, Math.PI * 2); x.fill(); });
  const total = lines.reduce((t, l) => t + l.size * 1.5, 0);
  let y = (800 - total) / 2 + lines[0].size;
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  for (const l of lines) {
    x.fillStyle = l.color; x.font = `${l.bold ? 700 : 400} ${l.size}px ${font}`;
    x.fillText(l.text, 320, y, 520); y += l.size * 1.5;
  }
  return cv;
}

function rangoliCanvas() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 768;
  const x = cv.getContext('2d'), c = 384, k = 768 / 1024;
  x.scale(k, k);
  x.fillStyle = '#faf0dc'; x.beginPath(); x.arc(512, 512, 505, 0, Math.PI * 2); x.fill();
  [[500, C.maroon, 24, 0], [430, C.mari, 20, 0.5], [350, C.ivory, 16, 0], [270, C.red, 12, 0.5], [190, C.yellow, 10, 0]].forEach(([r, col, n, off]) => {
    x.fillStyle = col;
    for (let i = 0; i < n; i++) { const a = (i + off) * Math.PI * 2 / n; x.save(); x.translate(512 + Math.cos(a) * (r - 45), 512 + Math.sin(a) * (r - 45)); x.rotate(a); x.beginPath(); x.ellipse(0, 0, 44, r > 300 ? 22 : 18, 0, 0, Math.PI * 2); x.fill(); x.restore(); }
  });
  x.strokeStyle = C.gold; x.lineWidth = 6;
  [480, 395, 310, 230, 150].forEach(r => { x.beginPath(); x.arc(512, 512, r, 0, Math.PI * 2); x.stroke(); });
  x.fillStyle = C.mari; x.beginPath(); x.arc(512, 512, 90, 0, Math.PI * 2); x.fill();
  x.fillStyle = C.maroon; x.beginPath(); x.arc(512, 512, 40, 0, Math.PI * 2); x.fill();
  void c;
  return cv;
}

const std = (color, metal = 0, rough = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, ...extra });
function rod(a, b, r, seg = 12) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  g.applyQuaternion(q); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}
const ball = (r, p, sc = [1, 1, 1]) => { const g = new THREE.IcosahedronGeometry(r, 1); g.scale(...sc); g.translate(...p); return g; };

/**
 * @param {object} o
 * @param {string|Blob|null} o.couple  URL or Blob of a full-length cut-out PNG (transparent background). Null = sample illustration.
 * @param {{text:string,size:number,color:string,bold?:boolean}[]} o.sign  lines for the invitation sign
 * @returns {Promise<{scene: THREE.Group, glb: () => Promise<Blob>}>}
 */
export async function buildScene({ couple = null, sign, font = '"Noto Sans","Noto Sans Telugu",sans-serif' }) {
  if (document.fonts) await document.fonts.ready;
  const img = await loadImage(couple instanceof Blob ? URL.createObjectURL(couple) : (couple || 'assets/couple.svg'));
  const root = new THREE.Group(); root.name = 'AstraWeaveInvite';

  // Rangoli disc on the floor, centred slightly in front of the arch
  const rg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), std(0xffffff, 0, 0.95, { map: canvasTex(rangoliCanvas()), alphaTest: 0.5, side: THREE.DoubleSide }));
  rg.rotation.x = -Math.PI / 2; rg.position.set(0, 0.004, 0.4); rg.name = 'rangoli'; root.add(rg);

  // Couple standee, 1.70 m tall, feet on the floor
  const cc = coupleCanvas(img);
  const cp = new THREE.Mesh(new THREE.PlaneGeometry(1.7 * cc.width / cc.height, 1.7), std(0xffffff, 0, 0.9, { map: canvasTex(cc), alphaTest: 0.5, side: THREE.DoubleSide }));
  cp.position.set(0, 0.85, -0.15); cp.name = 'couple'; root.add(cp);

  // Arch
  const span = 0.85, PH = 1.75, gold = [], orange = [], yellow = [], leaves = [];
  for (const sx of [-1, 1]) {
    gold.push(rod([sx * span, 0, -0.15], [sx * span, PH, -0.15], 0.055, 16));
    gold.push(rod([sx * span, 0, -0.15], [sx * span, 0.08, -0.15], 0.11, 16));
  }
  for (let i = 0; i < 28; i++) {
    const a0 = Math.PI * i / 28, a1 = Math.PI * (i + 1) / 28;
    gold.push(rod([Math.cos(a0) * span, PH + Math.sin(a0) * span, -0.15], [Math.cos(a1) * span, PH + Math.sin(a1) * span, -0.15], 0.05));
  }
  let k = 0;
  for (const sx of [-1, 1]) for (let i = 0; i < 16; i++) (k++ % 2 ? yellow : orange).push(ball(0.05, [sx * span, 0.15 + i * 0.1, -0.08]));
  for (let i = 0; i < 30; i++) { const a = Math.PI * (i + 0.5) / 30; (i % 2 ? yellow : orange).push(ball(0.055, [Math.cos(a) * span, PH + Math.sin(a) * span, -0.08])); }
  for (let j = 0; j < 7; j++) {
    const xx = -0.6 + j * 0.2, top = PH + Math.sqrt(Math.max(span * span - xx * xx, 0));
    for (let i = 0; i < 4; i++) ((i + j) % 2 ? yellow : orange).push(ball(0.035, [xx, top - 0.1 - i * 0.075, -0.05]));
    leaves.push(ball(0.03, [xx, top - 0.43, -0.05], [1, 1.8, 0.4]));
  }
  const add = (geoms, mat, name) => { const m = new THREE.Mesh(mergeGeometries(geoms), mat); m.name = name; root.add(m); };
  add(gold, std(C.gold, 0.8, 0.35), 'arch');
  add(orange, std(C.mari), 'marigold');
  add(yellow, std(C.yellow), 'marigold-yellow');
  add(leaves, std(C.leaf), 'leaves');

  // Invitation sign on an easel, to the guest's right
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.7), std(0xffffff, 0, 0.85, { map: canvasTex(signCanvas(sign, font)) }));
  sg.position.set(1.45, 0.97, 0.35); sg.rotation.set(-0.12, -0.35, 0, 'YXZ'); sg.name = 'sign'; root.add(sg);
  add([rod([1.25, 0, 0.28], [1.27, 1.32, 0.28], 0.015, 8), rod([1.65, 0, 0.42], [1.63, 1.32, 0.42], 0.015, 8), rod([1.57, 0, 0], [1.45, 1.25, 0.33], 0.015, 8)], std(C.maroon), 'easel');

  // Brass diyas with flames along the front of the rangoli
  const diyas = [], flames = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.15 + 0.7 * i / 5), x = Math.cos(a) * 0.93, z = 0.4 + Math.sin(a) * 0.93;
    diyas.push(rod([x, 0, z], [x, 0.035, z], 0.06, 16));
    flames.push(ball(0.018, [x, 0.07, z], [1, 1.9, 1]));
  }
  add(diyas, std(C.gold, 0.9, 0.3), 'diyas');
  add(flames, std(0xffbf33, 0, 1, { emissive: 0xff9919, emissiveIntensity: 1 }), 'flames');

  const glb = async () => {
    const buf = await new GLTFExporter().parseAsync(root, { binary: true, maxTextureSize: 1024 });
    return new Blob([buf], { type: 'model/gltf-binary' });
  };
  return { scene: root, glb };
}

/** Sign text for an invite in one language. */
export function signLines(content, lang, fmtDate) {
  const t = o => (o && (o[lang] || o.en)) || '';
  const hosts = t(content.hosts).split(/\s*(?:&|और)\s*/);
  const lines = hosts.length === 2
    ? [{ text: hosts[0], size: 58, color: C.maroon, bold: true }, { text: lang === 'hi' ? 'और' : '&', size: 40, color: C.gold, bold: true }, { text: hosts[1], size: 58, color: C.maroon, bold: true }]
    : [{ text: t(content.hosts), size: 50, color: C.maroon, bold: true }];
  const invite = { en: 'joyfully invite you', te: 'మిమ్మల్ని ఆహ్వానిస్తున్నారు', hi: 'आपको सादर आमंत्रित करते हैं' }[lang] || 'joyfully invite you';
  return [...lines, { text: '', size: 16, color: C.maroon }, { text: invite, size: 30, color: '#40261f' },
    { text: '', size: 12, color: C.maroon }, { text: fmtDate(content.mainDate), size: 32, color: C.red, bold: true }, { text: t(content.city), size: 32, color: C.red, bold: true }];
}
