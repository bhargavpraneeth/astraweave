// Builds the AR invitation scene in the browser and exports it as a GLB:
// a real marigold-and-jasmine garland backdrop in a brass frame, and a wedding welcome board on a wooden easel
// with the couple's photo (or their greeting video) and names. With a full-length cut-out, the couple also
// stands beside the board, life-size. One file serves Android WebXR, iPhone Quick Look and the 3D preview.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// Photo: marigold and jasmine garlands by Sangram Rakate on Unsplash (unsplash.com/photos/EEeGY0XgNSw)
export const BACKDROP = 'https://images.unsplash.com/photo-1789971649652-ae5dfeeaa7b4?ixlib=rb-4.1.0&q=80&fm=jpg&crop=entropy&cs=srgb&w=1400';
export const BACKDROP_CREDIT = { text: 'Garland photo: Sangram Rakate on Unsplash', url: 'https://unsplash.com/photos/EEeGY0XgNSw' };

const MAROON = '#5a0d1c', GOLD = '#b8893a';
const loadImage = src => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('Could not load ' + String(src).slice(0, 80))); i.src = src; });
const tex = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
const std = (color, metal = 0, rough = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, ...extra });
function rod(a, b, r, seg = 12) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}
const box = (w, h, d, p) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(...p); return g; };

// Draws an image to cover (crop) or contain (fit, standing on the bottom edge) a canvas area
function draw(x, img, X, Y, W, H, mode = 'cover', ay = 0.5) {
  const k = mode === 'cover' ? Math.max(W / img.width, H / img.height) : Math.min(W / img.width, H / img.height);
  const w = img.width * k, h = img.height * k;
  x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip();
  x.drawImage(img, X + (W - w) / 2, mode === 'cover' ? Y + (H - h) * ay : Y + H - h, w, h); x.restore();
}

function backdropCanvas(img) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1100;
  const x = cv.getContext('2d'); draw(x, img, 0, 0, cv.width, cv.height, 'cover', 0.2);
  // soft shading towards the bottom, like cloth catching less light
  const g = x.createLinearGradient(0, 0, 0, cv.height); g.addColorStop(0.6, '#0000'); g.addColorStop(1, '#0006');
  x.fillStyle = g; x.fillRect(0, 0, cv.width, cv.height);
  return cv;
}

// Printed welcome board: off-white card, thin gold rule, photo window, names
function boardCanvas(lines, font, photo) {
  const cv = document.createElement('canvas'); cv.width = 900; cv.height = 1200;
  const x = cv.getContext('2d');
  x.fillStyle = '#f7f1e6'; x.fillRect(0, 0, 900, 1200);
  // faint paper grain
  const n = x.createImageData(900, 1200);
  for (let i = 0; i < n.data.length; i += 4) { const v = 236 + (Math.random() * 14 | 0); n.data[i] = v + 6; n.data[i + 1] = v; n.data[i + 2] = v - 10; n.data[i + 3] = 26; }
  const tmp = document.createElement('canvas'); tmp.width = 900; tmp.height = 1200; tmp.getContext('2d').putImageData(n, 0, 0); x.drawImage(tmp, 0, 0);
  x.strokeStyle = GOLD; x.lineWidth = 3; x.strokeRect(34, 34, 832, 1132); x.lineWidth = 1; x.strokeRect(46, 46, 808, 1108);
  if (photo) { draw(x, photo, 90, 90, 720, 640, photo.width / photo.height > 0.75 ? 'contain' : 'cover', 0.3); }
  x.strokeStyle = GOLD; x.lineWidth = 2; x.strokeRect(90, 90, 720, 640);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  let y = 810;
  for (const l of lines) {
    x.fillStyle = l.color; x.font = `${l.bold ? 600 : 400} ${l.size}px ${l.display ? '"Rozha One",' : ''}${font}`;
    x.fillText(l.text, 450, y, 760); y += l.size * (l.gap || 1.35);
  }
  return cv;
}

/**
 * @param {object} o
 * @param {string|Blob|null} o.couple  full-length cut-out PNG of the couple (transparent background): they stand beside the board, life-size
 * @param {string|Blob|null} o.portal  picture for the board's photo window (the couple, or the greeting video's poster frame).
 *                                      The window's material is named "portal" so the guest page can play the greeting video on it.
 * @param {object[]} o.sign  text lines for the board (see signLines)
 */
export async function buildScene({ couple = null, portal = null, sign, font = '"Noto Sans","Noto Sans Telugu",sans-serif' }) {
  if (document.fonts) { await document.fonts.load('600 40px "Rozha One"').catch(() => {}); await document.fonts.ready; }
  const src = v => v instanceof Blob ? URL.createObjectURL(v) : v;
  const [bg, photo, cut] = await Promise.all([
    loadImage(BACKDROP).catch(() => null),
    portal ? loadImage(src(portal)) : Promise.resolve(null),
    couple ? loadImage(src(couple)) : Promise.resolve(null)
  ]);
  const root = new THREE.Group(); root.name = 'AstraWeaveInvite';
  const brass = std(0xb8925a, 1, 0.32), wood = std(0x6b4a2f, 0, 0.75);
  const add = (geoms, mat, name) => { const m = new THREE.Mesh(mergeGeometries(geoms), mat); m.name = name; root.add(m); return m; };

  // Garland backdrop, 2.4 m x 2.6 m, hanging from a brass frame
  const BW = 2.4, BH = 2.6, BZ = -0.45;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), std(0xffffff, 0, 0.9, bg ? { map: tex(backdropCanvas(bg)), side: THREE.DoubleSide } : { color: 0xe9a23b, side: THREE.DoubleSide }));
  back.position.set(0, BH / 2 + 0.05, BZ); back.name = 'backdrop'; root.add(back);
  add([rod([-BW / 2 - 0.04, 0, BZ], [-BW / 2 - 0.04, BH + 0.12, BZ], 0.022), rod([BW / 2 + 0.04, 0, BZ], [BW / 2 + 0.04, BH + 0.12, BZ], 0.022),
    rod([-BW / 2 - 0.1, BH + 0.1, BZ], [BW / 2 + 0.1, BH + 0.1, BZ], 0.02),
    rod([-BW / 2 - 0.04, 0.01, BZ - 0.3], [-BW / 2 - 0.04, 0.01, BZ + 0.3], 0.018), rod([BW / 2 + 0.04, 0.01, BZ - 0.3], [BW / 2 + 0.04, 0.01, BZ + 0.3], 0.018)],
  brass, 'frame');

  // Welcome board on a wooden easel
  const bx = cut ? 0.66 : 0, bz = 0.3, BWd = 0.9, BHt = 1.2, tilt = -0.1, bottom = 0.55;
  const board = new THREE.Group(); board.position.set(bx, bottom, bz); board.rotation.x = tilt; board.name = 'welcome-board';
  const card = new THREE.Mesh(new THREE.BoxGeometry(BWd, BHt, 0.012), [std(0xf2ece0), std(0xf2ece0), std(0xf2ece0), std(0xf2ece0),
    std(0xffffff, 0, 0.85, { map: tex(boardCanvas(sign, font, photo)) }), std(0xe8e0d0)]);
  card.position.y = BHt / 2; board.add(card);
  // Photo window as its own mesh so a video can play there
  if (photo) {
    const pw = BWd * 720 / 900, ph = BHt * 640 / 1200, py = BHt - BHt * (90 + 320) / 1200;
    const pc = document.createElement('canvas'); pc.width = 720; pc.height = 640; const px = pc.getContext('2d');
    px.fillStyle = '#efe6d6'; px.fillRect(0, 0, 720, 640); draw(px, photo, 0, 0, 720, 640, photo.width / photo.height > 0.75 ? 'contain' : 'cover', 0.3);
    const pm = new THREE.MeshBasicMaterial({ map: tex(pc) }); pm.name = 'portal';
    const win = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), pm); win.position.set(0, py, 0.0075); win.name = 'portal'; board.add(win);
  }
  root.add(board);
  add([rod([bx - 0.36, 0, bz + 0.14], [bx - 0.3, 1.86, bz - 0.06], 0.017, 8), rod([bx + 0.36, 0, bz + 0.14], [bx + 0.3, 1.86, bz - 0.06], 0.017, 8),
    rod([bx, 0, bz - 0.45], [bx, 1.8, bz - 0.08], 0.017, 8), box(0.86, 0.03, 0.06, [bx, bottom - 0.01, bz + 0.07])], wood, 'easel');

  // Life-size couple beside the board (only with a full-length cut-out)
  if (cut) {
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 1000; const cx = cv.getContext('2d');
    draw(cx, cut, 0, 0, 640, 1000, 'contain');
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(1.7 * 0.64, 1.7), std(0xffffff, 0, 0.9, { map: tex(cv), alphaTest: 0.5, side: THREE.DoubleSide }));
    cp.position.set(-0.5, 0.85, -0.05); cp.name = 'couple'; root.add(cp);
  }

  const glb = async () => new Blob([await new GLTFExporter().parseAsync(root, { binary: true, maxTextureSize: 1400 })], { type: 'model/gltf-binary' });
  return { scene: root, glb };
}

/** Text for the welcome board, in one language. */
export function signLines(content, lang, fmtDate) {
  const t = o => (o && (o[lang] || o.en)) || '';
  const welcome = { en: 'Welcome to the wedding of', te: 'వివాహ వేడుకకు స్వాగతం', hi: 'विवाह समारोह में आपका स्वागत है' }[lang] || 'Welcome to the wedding of';
  return [
    { text: welcome, size: 30, color: '#6a5446' },
    { text: t(content.hosts), size: 66, color: MAROON, bold: true, display: true, gap: 1.25 },
    { text: [fmtDate(content.mainDate), t(content.city)].filter(Boolean).join(' · '), size: 30, color: GOLD, bold: true }
  ];
}
