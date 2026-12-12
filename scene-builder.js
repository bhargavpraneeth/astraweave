// Builds the AR invitation scene in the browser and exports it as a GLB:
// a South Indian temple mandapam backdrop (granite pillars, banana stems, mango-leaf toranam, marigold and
// jasmine garlands), the bride and groom standing life-size, and a welcome board on a wooden easel whose
// portrait photo window plays the couple's greeting video. One file serves Android WebXR, iPhone Quick Look
// and the 3D preview.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// Default décor (the temple kalyana mandapam), shipped with the app. Each event can bring its own.
export const BACKDROP = new URL('./ev-pelli-backdrop.jpg', import.meta.url).href;
export const BACKDROP_CREDIT = null;

const MAROON = '#5a0d1c', GOLD = '#b8893a';
const BACK_ASPECT = 0.58; // height / width of the backdrop crop
// Board card, in canvas pixels: a portrait 9:16 photo window so a vertical greeting video plays undistorted
const CW = 900, CH = 1350, PX = 210, PY = 70, PW = 480, PH = 853;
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
  // keep the top 78% of the photo (pillars, garlands, toranam); the photographed floor is dropped
  const cv = document.createElement('canvas'); cv.width = 1600; cv.height = Math.round(1600 * BACK_ASPECT);
  const x = cv.getContext('2d'); const sh = img.width * BACK_ASPECT;
  x.drawImage(img, 0, 0, img.width, Math.min(sh, img.height), 0, 0, cv.width, cv.height);
  return cv;
}

// Printed welcome board: off-white card, thin gold rule, photo window, names
export function boardCanvas(lines, font = "\"Noto Sans\",\"Noto Sans Telugu\",sans-serif", photo = null) {
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const x = cv.getContext('2d');
  x.fillStyle = '#f7f1e6'; x.fillRect(0, 0, CW, CH);
  // faint paper grain
  const n = x.createImageData(CW, CH);
  for (let i = 0; i < n.data.length; i += 4) { const v = 236 + (Math.random() * 14 | 0); n.data[i] = v + 6; n.data[i + 1] = v; n.data[i + 2] = v - 10; n.data[i + 3] = 26; }
  const tmp = document.createElement('canvas'); tmp.width = CW; tmp.height = CH; tmp.getContext('2d').putImageData(n, 0, 0); x.drawImage(tmp, 0, 0);
  x.strokeStyle = GOLD; x.lineWidth = 3; x.strokeRect(30, 30, CW - 60, CH - 60); x.lineWidth = 1; x.strokeRect(42, 42, CW - 84, CH - 84);
  if (photo) draw(x, photo, PX, PY, PW, PH, 'cover', 0.25);
  x.strokeStyle = GOLD; x.lineWidth = 2; x.strokeRect(PX, PY, PW, PH);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  let y = PY + PH + 92;
  for (const l of lines) {
    x.fillStyle = l.color; x.font = `${l.bold ? 600 : 400} ${l.size}px ${l.display ? '"Rozha One",' : ''}${font}`;
    x.fillText(l.text, CW / 2, y, 780); y += l.size * (l.gap || 1.35);
  }
  return cv;
}

/**
 * @param {object} o
 * @param {object[]} o.people  life-size standees: [{ img: url|Blob (head-to-toe cut-out, transparent), height: metres }], left to right
 * @param {string|Blob|null} o.couple  older single cut-out of both together (used when o.people is empty)
 * @param {string|Blob|null} o.portal  picture for the board's photo window (the couple, or the greeting video's poster frame).
 *                                      The window's material is named "portal" so the guest page can play the greeting video on it.
 * @param {string|Blob|null} o.backdrop  front-facing décor photo for this event (4:3; the bottom fifth, the floor, is cropped off)
 * @param {object[]} o.sign  text lines for the board (see signLines)
 */
export async function buildScene({ people = [], couple = null, portal = null, backdrop = null, sign, font = '"Noto Sans","Noto Sans Telugu",sans-serif' }) {
  if (document.fonts) { await document.fonts.load('600 40px "Rozha One"').catch(() => {}); await document.fonts.ready; }
  const src = v => v instanceof Blob ? URL.createObjectURL(v) : v;
  if (!people.length && couple) people = [{ img: couple, height: 1.7 }];
  const [bg, photo, ...cuts] = await Promise.all([
    loadImage(backdrop ? src(backdrop) : BACKDROP).catch(() => loadImage(BACKDROP)).catch(() => null),
    portal ? loadImage(src(portal)) : Promise.resolve(null),
    ...people.map(p => loadImage(src(p.img)).catch(() => null))
  ]);
  const root = new THREE.Group(); root.name = 'AstraWeaveInvite';
  const brass = std(0xb8925a, 1, 0.32), wood = std(0x6b4a2f, 0, 0.75);
  const add = (geoms, mat, name) => { const m = new THREE.Mesh(mergeGeometries(geoms), mat); m.name = name; root.add(m); return m; };

  // Temple mandapam backdrop, 3.6 m wide, standing on a low granite step
  const BW = 3.6, BH = BW * BACK_ASPECT + 0.25, BZ = -0.55;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), std(0xffffff, 0, 0.9, bg ? { map: tex(backdropCanvas(bg)), side: THREE.DoubleSide } : { color: 0xe9a23b, side: THREE.DoubleSide }));
  back.scale.y = (BH - 0.25) / BH; back.position.set(0, 0.1 + (BH - 0.25) / 2, BZ); back.name = 'backdrop'; root.add(back);
  add([box(BW + 0.1, 0.1, 0.5, [0, 0.05, BZ + 0.2])], std(0x3a3532, 0, 0.55), 'step');
  add([rod([-BW / 2, 0.1, BZ + 0.02], [-BW / 2, BH - 0.15, BZ + 0.02], 0.02), rod([BW / 2, 0.1, BZ + 0.02], [BW / 2, BH - 0.15, BZ + 0.02], 0.02),
    rod([-BW / 2 - 0.06, BH - 0.15, BZ + 0.02], [BW / 2 + 0.06, BH - 0.15, BZ + 0.02], 0.02)], brass, 'frame');

  // Welcome board on a wooden easel
  const live = cuts.filter(Boolean);
  const bx = live.length ? 1.3 : 0, bz = live.length ? 0.55 : 0.35, BWd = 0.8, BHt = BWd * CH / CW, tilt = -0.08, bottom = 0.42;
  const board = new THREE.Group(); board.position.set(bx, bottom, bz); board.rotation.order = 'YXZ'; board.rotation.y = live.length ? -0.45 : 0; board.rotation.x = tilt; board.name = 'welcome-board';
  const card = new THREE.Mesh(new THREE.BoxGeometry(BWd, BHt, 0.012), [std(0xf2ece0), std(0xf2ece0), std(0xf2ece0), std(0xf2ece0),
    std(0xffffff, 0, 0.85, { map: tex(boardCanvas(sign, font, photo)) }), std(0xe8e0d0)]);
  card.position.y = BHt / 2; board.add(card);
  // Photo window as its own mesh so a video can play there
  if (photo) {
    const pw = BWd * PW / CW, ph = BHt * PH / CH, py = BHt - BHt * (PY + PH / 2) / CH;
    const pc = document.createElement('canvas'); pc.width = 540; pc.height = 960; const px = pc.getContext('2d');
    px.fillStyle = '#efe6d6'; px.fillRect(0, 0, 540, 960); draw(px, photo, 0, 0, 540, 960, 'cover', 0.25);
    const pm = new THREE.MeshBasicMaterial({ map: tex(pc) }); pm.name = 'portal';
    const win = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), pm); win.position.set(0, py, 0.0075); win.name = 'portal'; board.add(win);
  }
  root.add(board);
  const et = bottom + BHt + 0.08;
  const easel = new THREE.Mesh(mergeGeometries([rod([-0.33, 0, 0.14], [-0.27, et, -0.08], 0.017, 8), rod([0.33, 0, 0.14], [0.27, et, -0.08], 0.017, 8),
    rod([0, 0, -0.45], [0, et - 0.06, -0.1], 0.017, 8), box(0.78, 0.03, 0.06, [0, bottom - 0.01, 0.05])]), wood);
  easel.name = 'easel'; easel.position.set(bx, 0, bz); easel.rotation.y = board.rotation.y; root.add(easel);

  // Bride and groom, life-size, side by side in the centre; the welcome board stands front-right
  // Laid out side by side by their real widths (a lehenga or kanduva is wider than a kurta), centred
  const widths = cuts.map((img, k) => img ? (people[k].height || 1.7) * img.width / img.height : 0);
  const overlap = 0.12, total = widths.filter(Boolean).reduce((a, w) => a + w, 0) - overlap * Math.max(0, live.length - 1);
  let cursor = -total / 2;
  cuts.forEach((img, k) => {
    if (!img) return;
    const h = people[k].height || 1.7, w = widths[k];
    const cv = document.createElement('canvas'); cv.height = 1200; cv.width = Math.round(1200 * img.width / img.height);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std(0xffffff, 0, 0.9, { map: tex(cv), alphaTest: 0.5, side: THREE.DoubleSide }));
    m.position.set(cursor + w / 2, h / 2 + 0.01, 0.05 + k * 0.01); m.name = people[k].name || 'person-' + k; root.add(m);
    cursor += w - overlap;
  });

  const glb = async () => new Blob([await new GLTFExporter().parseAsync(root, { binary: true, maxTextureSize: 1600 })], { type: 'model/gltf-binary' });
  return { scene: root, glb };
}

/** Text for the welcome board, in one language. With an event, the board names that event and its date. */
export function signLines(content, lang, fmtDate, ev = null) {
  const t = o => (o && (o[lang] || o.en)) || '';
  if (ev) {
    const day = (ev.start || ev.start_local || '').slice(0, 10);
    return [
      { text: t(ev.name).split(' · ')[0], size: 36, color: '#6a5446', bold: true },
      { text: t(content.hosts), size: 62, color: MAROON, bold: true, display: true, gap: 1.25 },
      { text: [day && fmtDate(day), t(content.city)].filter(Boolean).join(' · '), size: 30, color: GOLD, bold: true }
    ];
  }
  const welcome = { en: 'Welcome to the wedding of', te: 'వివాహ వేడుకకు స్వాగతం', hi: 'विवाह समारोह में आपका स्वागत है' }[lang] || 'Welcome to the wedding of';
  return [
    { text: welcome, size: 30, color: '#6a5446' },
    { text: t(content.hosts), size: 66, color: MAROON, bold: true, display: true, gap: 1.25 },
    { text: [fmtDate(content.mainDate), t(content.city)].filter(Boolean).join(' · '), size: 30, color: GOLD, bold: true }
  ];
}
