// Green-screen video for AR and 360°: removes the background in a shader on the phone's GPU, and finds
// where the people are in the frame so they can be shown at real size, standing on the floor.
import * as THREE from 'three';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Chroma key in YUV space with soft edges and green-spill suppression
const FRAG = `
uniform sampler2D map; uniform vec3 keyColor; uniform float similarity, smoothness, spill;
varying vec2 vUv;
vec2 uvOf(vec3 c){ return vec2(c.r * -0.169 + c.g * -0.331 + c.b * 0.5 + 0.5, c.r * 0.5 + c.g * -0.419 + c.b * -0.081 + 0.5); }
void main(){
  vec4 c = texture2D(map, vUv);
  float d = distance(uvOf(c.rgb), uvOf(keyColor)) - similarity;
  float a = pow(clamp(d / smoothness, 0.0, 1.0), 1.5);
  float s = pow(clamp(d / spill, 0.0, 1.0), 1.5);
  float luma = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
  c.rgb = mix(vec3(luma), c.rgb, s);
  if (a < 0.04) discard;
  gl_FragColor = vec4(c.rgb, a);
}`;

/** A <video> plus a three.js material that shows it with the green removed. */
export function keyedVideo(url, { muted = false, loop = true } = {}) {
  const video = Object.assign(document.createElement('video'), { src: url, crossOrigin: 'anonymous', playsInline: true, loop, muted, preload: 'auto' });
  video.setAttribute('playsinline', ''); video.setAttribute('webkit-playsinline', '');
  const tex = new THREE.VideoTexture(video); tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearFilter;
  const material = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, keyColor: { value: new THREE.Color(0, 0.69, 0.25) }, similarity: { value: 0.11 }, smoothness: { value: 0.08 }, spill: { value: 0.14 } },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, side: THREE.DoubleSide
  });
  return { video, texture: tex, material };
}

/**
 * Samples a frame: the key colour (from the frame's corners) and where the people are, as fractions of the frame.
 * Needs the video to be CORS-readable; falls back to a typical framing if not.
 */
export async function measure(video, material) {
  const fallback = { top: 0.06, bottom: 0.96, left: 0.15, right: 0.85, aspect: (video.videoWidth / video.videoHeight) || 9 / 16 };
  try {
    if (video.readyState < 2) await new Promise((res, rej) => { video.addEventListener('loadeddata', res, { once: true }); video.addEventListener('error', rej, { once: true }); setTimeout(res, 8000); });
    const W = 90, H = Math.round(W * video.videoHeight / video.videoWidth) || 160;
    const cv = Object.assign(document.createElement('canvas'), { width: W, height: H }); const x = cv.getContext('2d', { willReadFrequently: true });
    x.drawImage(video, 0, 0, W, H);
    const px = x.getImageData(0, 0, W, H).data, at = (i, j) => { const k = (j * W + i) * 4; return [px[k], px[k + 1], px[k + 2]]; };
    const corners = [at(1, 1), at(W - 2, 1), at(1, 4), at(W - 2, 4)];
    const key = corners.reduce((a, c) => a.map((v, i) => v + c[i] / corners.length), [0, 0, 0]);
    if (key[1] > key[0] + 30 && key[1] > key[2] + 30) material.uniforms.keyColor.value.setRGB(key[0] / 255, key[1] / 255, key[2] / 255);
    const isBg = ([r, g, b]) => g > r + 28 && g > b + 28 && Math.hypot(r - key[0], g - key[1], b - key[2]) < 120;
    let top = H, bottom = 0, left = W, right = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!isBg(at(i, j))) { top = Math.min(top, j); bottom = Math.max(bottom, j); left = Math.min(left, i); right = Math.max(right, i); }
    if (bottom - top < H * 0.3) return fallback;
    return { top: top / H, bottom: (bottom + 1) / H, left: left / W, right: (right + 1) / W, aspect: video.videoWidth / video.videoHeight };
  } catch { return fallback; }
}

/**
 * The couple as a group whose origin is on the floor between their feet: a keyed video plane scaled so they
 * stand `height` metres tall, and a soft contact shadow.
 */
export function coupleGroup(material, m, height = 1.72) {
  const H = height / (m.bottom - m.top), W = H * m.aspect;
  const geo = new THREE.PlaneGeometry(W, H);
  geo.translate((0.5 - (m.left + m.right) / 2) * W, H / 2 - H * (1 - m.bottom), 0);
  const plane = new THREE.Mesh(geo, material); plane.renderOrder = 2;
  const sc = document.createElement('canvas'); sc.width = sc.height = 128; const sx = sc.getContext('2d');
  const gr = sx.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry((m.right - m.left) * W * 1.15, 0.55), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.005; shadow.renderOrder = 1;
  const g = new THREE.Group(); g.add(shadow, plane); g.userData.width = (m.right - m.left) * W;
  return g;
}
