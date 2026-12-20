import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

const GLB =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261115_071021_742152ba-5554-4270-9dc5-286bcff36a1a.glb';
const TARGET_DOTS = 66000;
const CANDIDATES = 330000;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const page = document.getElementById('page');
const stage = document.getElementById('stage');
const loaderEl = document.getElementById('loader');
const ringSvg = document.getElementById('ring');
const countEl = document.getElementById('count');
const labelEl = document.getElementById('label');
if (calm) page.classList.add('rm');

/* ---------- loader ring ---------- */
const ringDots = [];
for (let i = 0; i < 96; i++) {
  const a = (i / 96) * Math.PI * 2 - Math.PI / 2;
  const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  c.setAttribute('cx', (92 * Math.cos(a)).toFixed(2));
  c.setAttribute('cy', (92 * Math.sin(a)).toFixed(2));
  c.setAttribute('r', '1.6');
  ringSvg.append(c);
  ringDots.push(c);
}

function setProgress(p) {
  const v = Math.max(0, Math.min(1, p));
  const pct = Math.round(v * 100);
  loaderEl.setAttribute('aria-valuenow', String(pct));
  countEl.textContent = String(pct).padStart(3, '0');
  ringDots.forEach((c, i) => {
    if (i / 96 < v) c.setAttribute('data-on', '');
    else c.removeAttribute('data-on');
  });
}

/* ---------- fetch with progress ---------- */
async function fetchGLB(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('load failed');
  const len = Number(res.headers.get('Content-Length')) || 0;
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    const p = len ? received / len : Math.min(0.95, received / (1.5 * 1024 * 1024));
    setProgress(p);
  }
  const buf = new Uint8Array(received);
  let o = 0;
  for (const c of chunks) {
    buf.set(c, o);
    o += c.length;
  }
  return buf.buffer;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function percentile(sorted, p) {
  if (!sorted.length) return 1;
  const i = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return sorted[i] || 1;
}

/* ---------- build dots ---------- */
function buildDots(mesh) {
  const geo = mesh.geometry.clone();
  geo.applyMatrix4(mesh.matrixWorld);
  if (!geo.attributes.normal) geo.computeVertexNormals();

  const sampler = new MeshSurfaceSampler(new THREE.Mesh(geo)).build();
  const pos = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const candidates = new Float32Array(CANDIDATES * 6);
  for (let i = 0; i < CANDIDATES; i++) {
    sampler.sample(pos, nrm);
    const o = i * 6;
    candidates[o] = pos.x;
    candidates[o + 1] = pos.y;
    candidates[o + 2] = pos.z;
    candidates[o + 3] = nrm.x;
    candidates[o + 4] = nrm.y;
    candidates[o + 5] = nrm.z;
  }

  const isLeaf = (x, y, z) =>
    x > 0.13 && y > 0.6 && (x - 0.02) ** 2 + (z + 0.06) ** 2 > 0.035;

  const leafIdx = [];
  const bodyIdx = [];
  for (let i = 0; i < CANDIDATES; i++) {
    const o = i * 6;
    if (isLeaf(candidates[o], candidates[o + 1], candidates[o + 2])) leafIdx.push(i);
    else bodyIdx.push(i);
  }

  /* leaf denser: keep first 60% */
  const leafKeep = leafIdx.slice(0, Math.floor(leafIdx.length * 0.6));

  /* voxel thin body */
  const VS = 0.022;
  const voxels = new Map();
  for (const i of bodyIdx) {
    const o = i * 6;
    const key =
      `${Math.floor(candidates[o] / VS)},${Math.floor(candidates[o + 1] / VS)},${Math.floor(candidates[o + 2] / VS)}`;
    let arr = voxels.get(key);
    if (!arr) {
      arr = [];
      voxels.set(key, arr);
    }
    arr.push(i);
  }
  const needBust = TARGET_DOTS; /* will trim after visor */
  let lo = 1,
    hi = 200,
    best = 1;
  const targetPool = Math.floor(needBust * 1.8);
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    let sum = 0;
    for (const arr of voxels.values()) sum += Math.min(arr.length, mid);
    if (sum >= targetPool) {
      best = mid;
      hi = mid - 1;
    } else lo = mid + 1;
  }
  const thinned = [];
  for (const arr of voxels.values()) {
    for (let k = 0; k < Math.min(arr.length, best); k++) thinned.push(arr[k]);
  }
  shuffle(thinned);

  /* ----- visor ----- */
  const faceMap = new Map();
  for (let i = 0; i < CANDIDATES; i++) {
    const o = i * 6;
    const x = candidates[o],
      y = candidates[o + 1],
      z = candidates[o + 2],
      nz = candidates[o + 5];
    if (nz < 0.2 || x < -0.32 || x > 0.32 || y < 0.2 || y > 0.45) continue;
    const cx = Math.floor(x / 0.01),
      cy = Math.floor(y / 0.01);
    const key = `${cx},${cy}`;
    const prev = faceMap.get(key);
    if (prev === undefined || z > prev) faceMap.set(key, z);
  }
  function faceH(x, y) {
    const cx = Math.floor(x / 0.01),
      cy = Math.floor(y / 0.01);
    let m = -Infinity;
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const v = faceMap.get(`${cx + dx},${cy + dy}`);
        if (v !== undefined && v > m) m = v;
      }
    return m === -Infinity ? 0.3 : m;
  }

  const W = 0.215;
  const clearance = 0.028;
  const topEdge = (x) => 0.378 - 0.022 * (x / W) ** 2;
  const lowEdge = (x) => 0.282 + 0.032 * Math.exp(-((x / 0.034) ** 2)) + 0.026 * (x / W) ** 4;

  let front = -Infinity;
  for (let x = -0.06; x <= 0.06; x += 0.01)
    for (let y = 0.3; y <= 0.36; y += 0.01) front = Math.max(front, faceH(x, y));
  front += clearance;

  let wrap = Infinity;
  for (let x = -W; x <= W; x += 0.01) {
    if (Math.abs(x) < 0.05) continue;
    let need = -Infinity;
    const y0 = lowEdge(x),
      y1 = topEdge(x);
    for (let y = y0; y <= y1; y += 0.005) need = Math.max(need, faceH(x, y));
    const w = (front - need - 0.7 * clearance) / (x * x);
    if (w < wrap) wrap = w;
  }
  if (!Number.isFinite(wrap) || wrap <= 0) wrap = 2.4;

  const visor = []; /* {x,y,z,nx,ny,nz,part} part 3 frame, 4 lens */
  const pushV = (x, y, z, nx, ny, nz, part) => {
    visor.push({ x, y, z, nx, ny, nz, part });
  };
  const lensZ = (x) => front - wrap * x * x;
  const lensN = (x) => {
    const nx = 2 * wrap * x,
      nz = 1;
    const len = Math.hypot(nx, nz);
    return [nx / len, 0, nz / len];
  };

  for (let i = 0; i < 950; i++) {
    const x = -W + Math.random() * 2 * W;
    const y = topEdge(x) - Math.pow(Math.random(), 0.5) * 0.016;
    const [nx, ny, nz] = lensN(x);
    pushV(x, y, lensZ(x) + 0.004, nx, ny, nz, 3);
  }
  for (let i = 0; i < 380; i++) {
    const x = -W + Math.random() * 2 * W;
    const y = lowEdge(x) + Math.random() * 0.004;
    const [nx, ny, nz] = lensN(x);
    pushV(x, y, lensZ(x) + 0.002, nx, ny, nz, 3);
  }
  for (const side of [-W, W]) {
    for (let i = 0; i < 70; i++) {
      const t = Math.random();
      const y = lowEdge(side) + t * (topEdge(side) - lowEdge(side));
      const [nx, ny, nz] = lensN(side);
      pushV(side, y, lensZ(side), nx, ny, nz, 3);
    }
  }
  for (let i = 0; i < 1500; i++) {
    const x = -W + Math.random() * 2 * W;
    const y0 = lowEdge(x),
      y1 = topEdge(x);
    const y = y0 + Math.random() * Math.max(0.001, y1 - y0);
    const [nx, ny, nz] = lensN(x);
    pushV(x, y, lensZ(x), nx, ny, nz, 4);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 70; i++) {
      const t = Math.random();
      const x = side * (W + t * 0.03);
      const z = lensZ(side * W) - t * 0.15;
      const y = topEdge(side * W) - 0.008;
      pushV(x, y, z, side * 0.4, 0, 0.9, 3);
    }
  }

  const remaining = TARGET_DOTS - visor.length - leafKeep.length;
  const bustPick = thinned.slice(0, Math.max(0, remaining));

  /* assemble final arrays in model space first, then world */
  const N = TARGET_DOTS;
  const positions = new Float32Array(N * 3);
  const normals = new Float32Array(N * 3);
  const parts = new Float32Array(N); /* 1 bust, 2 leaf, 3 frame, 4 lens */
  const aRand = new Float32Array(N);
  const aShade = new Float32Array(N * 2);

  let di = 0;
  const place = (x, y, z, nx, ny, nz, part) => {
    if (di >= N) return;
    const o = di * 3;
    positions[o] = x * 2.8;
    positions[o + 1] = y * 2.8 - 0.68;
    positions[o + 2] = z * 2.8;
    normals[o] = nx;
    normals[o + 1] = ny;
    normals[o + 2] = nz;
    parts[di] = part;
    aRand[di] = Math.random();
    di++;
  };

  for (const v of visor) place(v.x, v.y, v.z, v.nx, v.ny, v.nz, v.part);
  for (const i of leafKeep) {
    const o = i * 6;
    place(candidates[o], candidates[o + 1], candidates[o + 2], candidates[o + 3], candidates[o + 4], candidates[o + 5], 2);
  }
  for (const i of bustPick) {
    const o = i * 6;
    place(candidates[o], candidates[o + 1], candidates[o + 2], candidates[o + 3], candidates[o + 4], candidates[o + 5], 1);
  }
  while (di < N) {
    const i = thinned[di % thinned.length] ?? 0;
    const o = i * 6;
    place(candidates[o], candidates[o + 1], candidates[o + 2], candidates[o + 3], candidates[o + 4], candidates[o + 5], 1);
  }

  /* depth / ridge / thin from first half of candidates */
  const R = 0.03;
  const half = (CANDIDATES / 2) | 0;
  const grid = new Map();
  for (let i = 0; i < half; i++) {
    const o = i * 6;
    const gx = Math.floor(candidates[o] / R);
    const gy = Math.floor(candidates[o + 1] / R);
    const gz = Math.floor(candidates[o + 2] / R);
    const key = `${gx},${gy},${gz}`;
    let arr = grid.get(key);
    if (!arr) {
      arr = [];
      grid.set(key, arr);
    }
    arr.push(i);
  }

  const ridges = new Float32Array(N);
  const counts = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    /* back to model units for neighbor query */
    const mx = positions[i * 3] / 2.8;
    const my = (positions[i * 3 + 1] + 0.68) / 2.8;
    const mz = positions[i * 3 + 2] / 2.8;
    const nx = normals[i * 3],
      ny = normals[i * 3 + 1],
      nz = normals[i * 3 + 2];
    const gx = Math.floor(mx / R),
      gy = Math.floor(my / R),
      gz = Math.floor(mz / R);
    let sum = 0,
      cnt = 0;
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          const arr = grid.get(`${gx + dx},${gy + dy},${gz + dz}`);
          if (!arr) continue;
          for (const j of arr) {
            const o = j * 6;
            const ox = candidates[o] - mx,
              oy = candidates[o + 1] - my,
              oz = candidates[o + 2] - mz;
            if (ox * ox + oy * oy + oz * oz > R * R) continue;
            sum += ox * nx + oy * ny + oz * nz;
            cnt++;
          }
        }
    ridges[i] = cnt ? -(sum / cnt) / R : 0;
    counts[i] = cnt;
  }
  const absR = Array.from(ridges)
    .map(Math.abs)
    .sort((a, b) => a - b);
  const p90 = percentile(absR, 0.9) || 1;
  const sortedC = Array.from(counts).sort((a, b) => a - b);
  const med = percentile(sortedC, 0.5) || 1;
  for (let i = 0; i < N; i++) {
    aShade[i * 2] = Math.max(-1, Math.min(1, ridges[i] / p90));
    aShade[i * 2 + 1] = Math.max(0, Math.min(1, 1 - counts[i] / (0.55 * med)));
  }

  let minX = Infinity,
    maxX = -Infinity;
  for (let i = 0; i < N; i++) {
    if (parts[i] < 2) continue;
    const x = positions[i * 3];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
  }

  return { positions, normals, parts, aRand, aShade, minX, maxX, count: N };
}

/* ---------- shaders ---------- */
const bustVert = /* glsl */ `
uniform float uTime,uAssemble,uSize,uGlint,uShine;
uniform vec2 uHead;
uniform vec3 uLight,uRingCenter;
uniform float uRingRadius;
attribute float aPart;
attribute float aRand;
attribute vec2 aShade;
attribute vec3 aNormal;
varying float vBright;
varying float vAlpha;
varying float vGlint;
varying float vShine;
varying float vLens;

mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.0,s,0.0,1.0,0.0,-s,0.0,c);}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.0,0.0,0.0,0.0,c,-s,0.0,s,c);}

void main(){
  vec3 home = position;
  vec3 n = normalize(aNormal);
  float headAmt = smoothstep(-1.3, -0.6, home.y);
  vec3 pivot = vec3(0.0, -1.0, 0.0);
  mat3 R = rotY(uHead.x * (0.25 + 0.75 * headAmt)) * rotX(uHead.y * headAmt);
  vec3 p = R * (home - pivot) + pivot;
  n = normalize(R * n);
  p += n * sin(uTime * 1.4 + aRand * 60.0) * 0.006;

  float r2 = fract(sin(aRand * 91.7) * 43758.5453);
  float t = clamp((uAssemble - aRand * 0.45) / 0.55, 0.0, 1.0);
  float e = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
  float ang = aRand * 6.2831853;
  vec3 start = uRingCenter + vec3(cos(ang), sin(ang), 0.0) * uRingRadius * (1.0 + (r2 - 0.5) * 0.06);
  vec3 arc = vec3(sin(aRand * 40.0 + uTime * 0.3), cos(aRand * 31.0), 0.9 + r2 * 1.4) * sin(e * 3.14159265) * 0.45;
  vec3 world = mix(start, p, e) + arc;

  vec3 toLight = uLight - world;
  float dist2 = max(dot(toLight, toLight), 1e-4);
  float lit = max(dot(n, toLight * inversesqrt(dist2)), 0.0) / (1.0 + dist2 * 0.32);
  float key = max(dot(n, normalize(vec3(-0.5, 0.6, 0.7))), 0.0);
  vec4 mv = modelViewMatrix * vec4(world, 1.0);
  vec3 viewN = normalize(mat3(modelViewMatrix) * n);
  float facing = viewN.z;
  float rim = pow(1.0 - abs(facing), 3.0);

  float b = 0.3 + key * 0.22 + lit * 1.5 + rim * 0.14;
  b *= mix(0.55, 1.0, smoothstep(-0.3, 0.25, facing));
  float ridge = aShade.x;
  b *= ridge > 0.0 ? 1.0 + ridge * 0.7 : 1.0 + ridge * 0.5;
  b += aShade.y * (0.26 + key * 0.3);

  if (aPart > 1.5 && aPart < 2.5) b *= 0.9;
  if (aPart > 2.5) b *= 0.78;
  float isLens = step(3.5, aPart);
  if (isLens > 0.5) b *= 0.7;
  b *= 0.7 + r2 * 0.5;

  float glint = 0.0;
  if (aPart > 1.5) {
    glint = smoothstep(0.09, 0.0, abs(home.x - uGlint));
    b += glint * 1.2;
  }
  vec3 turned = R * (home - pivot) + pivot;
  float band = turned.y - turned.x * 0.5 - uShine;
  float shine = exp(-band * band * 4.0);
  b += shine * 1.3;

  vBright = max(b, 0.0);
  vAlpha = mix(0.75, 1.0, e);
  vGlint = glint;
  vShine = shine;
  vLens = isLens;

  float depth = max(0.05, abs(mv.z));
  float sz = uSize * (0.45 + r2 * r2 * 1.3) * (1.0 + shine * 0.6) / depth;
  gl_PointSize = clamp(sz, 1.5, 64.0);
  gl_Position = projectionMatrix * mv;
}
`;

const bustFrag = /* glsl */ `
uniform vec3 uInk;
uniform vec3 uBlue;
uniform vec3 uCream;
varying float vBright;
varying float vAlpha;
varying float vGlint;
varying float vShine;
varying float vLens;
void main(){
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float rr = dot(uv, uv);
  if (rr > 0.25) discard;
  float a = exp(-16.0 * rr) * vAlpha;
  vec3 ink = uInk;
  ink = mix(ink, uCream, vShine * 0.6);
  ink = mix(ink, uBlue, vLens * 0.6);
  ink = mix(ink, uBlue, vGlint * 0.7);
  gl_FragColor = vec4(ink * vBright * a, a);
}
`;

const lightVert = /* glsl */ `
uniform float uSize,uOn;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.);
  gl_PointSize=uSize*uOn/max(0.001,-mv.z);
  gl_Position=projectionMatrix*mv;
}
`;
const lightFrag = /* glsl */ `
void main(){
  vec2 uv=gl_PointCoord*2.-1.;
  float r=length(uv);
  float core=smoothstep(0.14,0.08,r);
  float glow=exp(-4.*r)*0.45+exp(-12.*r)*0.7;
  float a=core+glow;
  gl_FragColor=vec4(vec3(1.)*a,a);
}
`;

const dustVert = /* glsl */ `
uniform float uTime,uSize,uOn;
attribute float aRand;
varying float vA;
void main(){
  vec3 p=position;
  float rise=0.03+aRand*0.05;
  p.y=mod(p.y+uTime*rise+6.,12.)-6.;
  p.x+=sin(uTime*0.2+aRand*40.)*0.15;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_PointSize=uSize*(0.5+aRand)/max(0.001,-mv.z);
  vA=(0.1+aRand*0.18)*uOn;
  gl_Position=projectionMatrix*mv;
}
`;
const dustFrag = /* glsl */ `
uniform vec3 uInk;
varying float vA;
void main(){
  vec2 uv=gl_PointCoord*2.-1.;
  float r2=dot(uv,uv);
  if(r2>0.25)discard;
  float a=exp(-16.*r2)*vA;
  gl_FragColor=vec4(uInk*a,a);
}
`;

/* ---------- scene ---------- */
const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
  alpha: false,
});
renderer.setClearColor(0x0f110d, 1);
stage.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
const look = new THREE.Vector3(0, -0.15, 0);

let dpr = 1;
let ringRadiusWorld = 1;
const ringCenter = new THREE.Vector3(0, -0.15, 0);

function resize() {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  const tan15 = Math.tan((15 * Math.PI) / 180);
  const dist = Math.max(2.35 / tan15, 1.7 / (tan15 * camera.aspect));
  camera.position.set(0, -0.15, dist);
  camera.lookAt(look);
  camera.updateProjectionMatrix();
  const worldPerCss = (2 * dist * tan15) / h;
  ringRadiusWorld = 92 * worldPerCss;
  if (bustMat) {
    bustMat.uniforms.uSize.value = 26 * dpr;
    bustMat.uniforms.uRingRadius.value = ringRadiusWorld;
    bustMat.uniforms.uRingCenter.value.copy(ringCenter);
  }
  if (lightMat) lightMat.uniforms.uSize.value = 240 * dpr;
  if (dustMat) dustMat.uniforms.uSize.value = 22 * dpr;
}
addEventListener('resize', resize);

let bustMat, lightMat, dustMat, bustPoints, lightPoints, dustPoints;
let glintMin = -1,
  glintMax = 1;

function easeToward(cur, target, dt, rate) {
  const k = 1 - Math.exp(-dt * rate);
  if (cur.isVector3) return cur.lerp(target, k);
  return cur + (target - cur) * k;
}

const lightPos = new THREE.Vector3(-1.4, 1.2, 1.6);
const lightTarget = lightPos.clone();
const head = new THREE.Vector2(0, 0);
const headTarget = new THREE.Vector2(0, 0);
let lightOn = 0,
  dustOn = 0;
let pointerActive = false;
let lastTouch = 0;
const ndc = new THREE.Vector2(0, 0);
const raycaster = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -2.6);

function onPointer(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  pointerActive = true;
  if (e.pointerType === 'touch') lastTouch = performance.now();
  raycaster.setFromCamera(ndc, camera);
  const hit = new THREE.Vector3();
  raycaster.ray.intersectPlane(plane, hit);
  if (hit) {
    lightTarget.copy(hit);
    headTarget.set(0.5 * ndc.x, 0.18 * ndc.y);
  }
}
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerdown', onPointer);
stage.addEventListener('pointerleave', () => {
  pointerActive = false;
});

async function boot() {
  try {
    const buffer = await fetchGLB(GLB);
    const loader = new GLTFLoader();
    const gltf = await new Promise((resolve, reject) => {
      loader.parse(buffer, '', resolve, reject);
    });

    let mesh = null;
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!mesh && o.isMesh) mesh = o;
    });
    if (!mesh) throw new Error('no mesh');

    const dots = buildDots(mesh);
    setProgress(1);
    if (!calm) await new Promise((r) => setTimeout(r, 380));

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(dots.positions, 3));
    geo.setAttribute('aNormal', new THREE.BufferAttribute(dots.normals, 3));
    geo.setAttribute('aPart', new THREE.BufferAttribute(dots.parts, 1));
    geo.setAttribute('aRand', new THREE.BufferAttribute(dots.aRand, 1));
    geo.setAttribute('aShade', new THREE.BufferAttribute(dots.aShade, 2));

    bustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAssemble: { value: calm ? 1 : 0 },
        uSize: { value: 26 },
        uGlint: { value: -9 },
        uShine: { value: 99 },
        uHead: { value: new THREE.Vector2() },
        uLight: { value: lightPos.clone() },
        uRingCenter: { value: ringCenter.clone() },
        uRingRadius: { value: 1 },
        uInk: { value: new THREE.Color('#c9d4b8') },
        uBlue: { value: new THREE.Color('#7fa8a3') },
        uCream: { value: new THREE.Color('#f0e5c8') },
      },
      vertexShader: bustVert,
      fragmentShader: bustFrag,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    bustPoints = new THREE.Points(geo, bustMat);
    bustPoints.frustumCulled = false;
    scene.add(bustPoints);
    window.__noa = { dots: dots.count, minX: dots.minX, maxX: dots.maxX, bustMat, bustPoints, scene, camera, renderer };

    glintMin = dots.minX;
    glintMax = dots.maxX;

    lightMat = new THREE.ShaderMaterial({
      uniforms: { uSize: { value: 240 }, uOn: { value: calm ? 1 : 0 } },
      vertexShader: lightVert,
      fragmentShader: lightFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lgeo = new THREE.BufferGeometry();
    lgeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
    lightPoints = new THREE.Points(lgeo, lightMat);
    lightPoints.frustumCulled = false;
    scene.add(lightPoints);

    const dustN = 900;
    const dpos = new Float32Array(dustN * 3);
    const drand = new Float32Array(dustN);
    for (let i = 0; i < dustN; i++) {
      dpos[i * 3] = -9 + Math.random() * 18;
      dpos[i * 3 + 1] = -6 + Math.random() * 12;
      dpos[i * 3 + 2] = -6 + Math.random() * 8;
      drand[i] = Math.random();
    }
    dustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: 22 },
        uOn: { value: calm ? 1 : 0 },
        uInk: { value: new THREE.Color('#c9d4b8') },
      },
      vertexShader: dustVert,
      fragmentShader: dustFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dgeo = new THREE.BufferGeometry();
    dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
    dgeo.setAttribute('aRand', new THREE.BufferAttribute(drand, 1));
    dustPoints = new THREE.Points(dgeo, dustMat);
    dustPoints.frustumCulled = false;
    scene.add(dustPoints);

    resize();
    startLoop();
  } catch (err) {
    console.error(err);
    countEl.textContent = 'Could not load';
    labelEl.textContent = 'Refresh to try again';
  }
}

function startLoop() {
  let t0 = performance.now() / 1000;
  let last = t0;
  let readySet = false;
  let glintT = 4.6;

  function frame(nowMs) {
    const now = nowMs / 1000;
    let dt = Math.min(0.05, now - last);
    last = now;
    const t = now - t0;

    const assemble = calm ? 1 : Math.min(1, t / 2.6);
    bustMat.uniforms.uAssemble.value = assemble;
    bustMat.uniforms.uTime.value = calm ? 0 : t;
    dustMat.uniforms.uTime.value = calm ? 0 : t;

    if (!readySet && assemble > 0.55) {
      readySet = true;
      page.dataset.phase = 'ready';
    }

    /* shine once */
    if (!calm && t >= 2.34 && t <= 4.54) {
      const s = (t - 2.34) / 2.2;
      const e = 1 - (1 - s) * (1 - s);
      bustMat.uniforms.uShine.value = 2.8 - e * 7.4;
    } else if (t > 4.54) {
      bustMat.uniforms.uShine.value = 99;
    }

    /* glint every 4.2s starting 4.6 */
    if (!calm) {
      if (t >= glintT) {
        const g = (t - glintT) / 0.9;
        if (g <= 1) {
          const a = glintMin - 0.15,
            b = glintMax + 0.15;
          bustMat.uniforms.uGlint.value = a + g * (b - a);
        } else {
          bustMat.uniforms.uGlint.value = -9;
          glintT += 4.2;
        }
      }
    } else {
      bustMat.uniforms.uGlint.value = -9;
      bustMat.uniforms.uShine.value = 99;
    }

    /* light / head */
    const touchFresh = performance.now() - lastTouch < 1500;
    const hasPointer = pointerActive || touchFresh;
    if (!hasPointer) {
      const tt = calm ? 0 : t;
      lightTarget.set(1.9 * Math.sin(0.45 * tt), 0.5 + 0.8 * Math.cos(0.33 * tt), 2.6);
      headTarget.set(0.35 * Math.sin(0.45 * tt), 0.12 * Math.cos(0.33 * tt));
    }
    if (calm) {
      lightPos.copy(lightTarget);
      head.copy(headTarget);
    } else {
      easeToward(lightPos, lightTarget, dt, hasPointer ? 5 : 1.5);
      const hk = 1 - Math.exp(-dt * (hasPointer ? 3 : 1.5));
      head.x += (headTarget.x - head.x) * hk;
      head.y += (headTarget.y - head.y) * hk;
    }

    lightPoints.position.copy(lightPos);
    bustMat.uniforms.uLight.value.copy(lightPos);
    bustMat.uniforms.uHead.value.set(head.x, -head.y);

    const lightWant = Math.min(1, 1.6 * assemble);
    lightOn = calm ? 1 : lightOn + (lightWant - lightOn) * (1 - Math.exp(-dt * 4));
    dustOn = calm ? 1 : dustOn + (1 - dustOn) * (1 - Math.exp(-dt * 0.8));
    lightMat.uniforms.uOn.value = lightOn;
    dustMat.uniforms.uOn.value = dustOn;

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

resize();
boot();

document.getElementById('pill').addEventListener('click', (e) => e.preventDefault());
