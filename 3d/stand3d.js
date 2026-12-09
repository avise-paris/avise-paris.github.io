// Avisé — présentoirs A6 en 3D (bois massif ou acrylique en T), affiche NFC à l'intérieur.
// Unités : centimètres.
import * as THREE from 'three';
import { RoomEnvironment } from './RoomEnvironment.js';
import { OrbitControls } from './OrbitControls.js';

const W = 10.5, H = 14.8;             // affiche A6
const PW = 11.0, PH = 15.4, PT = 0.18; // une plaque acrylique

function woodTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#a8713f'); grd.addColorStop(.5, '#bf8a52'); grd.addColorStop(1, '#9e6a3a');
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 256);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    const y0 = rnd() * 256, a = 2 + rnd() * 6, f = .004 + rnd() * .01, ph = rnd() * 6;
    g.strokeStyle = `rgba(${110 + rnd() * 40},${70 + rnd() * 25},${35 + rnd() * 15},${.08 + rnd() * .18})`;
    g.lineWidth = .6 + rnd() * 2.2; g.beginPath();
    for (let x = 0; x <= 1024; x += 8) { const y = y0 + Math.sin(x * f + ph) * a + Math.sin(x * f * 3.1) * a * .3; x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function acrylicMat() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: .03, transparent: true, opacity: .07,
    clearcoat: 1, clearcoatRoughness: .02, specularIntensity: 1, envMapIntensity: 2.2, depthWrite: false
  });
}

function rounded(w, h, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -d / 2); return g;
}

export function buildStand(kind, poster) {
  const grp = new THREE.Group();
  const acr = acrylicMat();
  const baseH = kind === 'wood' ? 1.9 : 0.5;
  const y0 = kind === 'wood' ? 1.1 : 0.55;           // bas des plaques
  // plaques avant / arrière
  for (const z of [-.11, .11]) {
    const m = new THREE.Mesh(rounded(PW, PH, PT, .25), acr); m.renderOrder = 2;
    m.position.set(0, y0 + PH / 2, z); m.castShadow = true; grp.add(m);
  }
  // affiche entre les plaques
  const pm = new THREE.MeshBasicMaterial({ map: poster, toneMapped: false });
  const back = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: .8 });
  const paper = new THREE.Mesh(new THREE.BoxGeometry(W, H, .03), [back, back, back, back, pm, back]);
  paper.position.set(0, y0 + PH / 2, 0); paper.castShadow = true; grp.add(paper);
  // puce NFC (petit rond) au dos de l'affiche
  const chip = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, .02, 48), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5 }));
  chip.rotation.x = Math.PI / 2; chip.position.set(0, y0 + PH * .52, -.03); grp.add(chip);
  if (kind === 'wood') {
    const wt = woodTexture();
    wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(.09, .35);
    const wm = new THREE.MeshPhysicalMaterial({ map: wt, roughness: .48, clearcoat: .35, clearcoatRoughness: .35 });
    const base = new THREE.Mesh(rounded(12.4, baseH, 3.6, .35), wm);
    base.rotation.x = 0; base.position.set(0, baseH / 2, 0); base.castShadow = true; base.receiveShadow = true;
    grp.add(base);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(11.2, .02, .42), new THREE.MeshStandardMaterial({ color: 0x5a3a1f, roughness: .9 }));
    slot.position.set(0, baseH + .005, 0); grp.add(slot);
  } else {
    // pied en T acrylique
    const foot = new THREE.Mesh(rounded(12.6, .5, 6.2, .6), acr);
    foot.position.set(0, .25, 0); foot.castShadow = true; grp.add(foot);
    const rib = new THREE.Mesh(rounded(11.2, .9, .9, .1), acr);
    rib.position.set(0, .7, 0); grp.add(rib);
  }
  return grp;
}

export function loadPoster(url) {
  return new Promise((res, rej) => new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }, undefined, rej));
}

// Monte une scène dans un <canvas>. opts : {posters:{wood:url, acrylic:url}, kind:'wood'|'acrylic'|'both', interactive, autoRotate, bg}
export async function mount(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opts.still });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  if (opts.bg) scene.background = new THREE.Color(opts.bg);

  const cam = new THREE.PerspectiveCamera(30, 1, .1, 500);
  const key = new THREE.DirectionalLight(0xfff3e2, 2.2); key.position.set(18, 30, 22); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -.0004;
  Object.assign(key.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 100 });
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd6e6ff, .9); rim.position.set(-20, 14, -18); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xfff8ef, 0xcdbfae, .35));

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .22 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const world = new THREE.Group(); scene.add(world);
  const P = opts.posters || {};
  const stands = {};
  const kinds = opts.kind === 'both' ? ['wood', 'acrylic'] : [opts.kind || 'wood'];
  for (const k of kinds) {
    const tex = await loadPoster(P[k] || P.wood || P.acrylic);
    const s = buildStand(k, tex); stands[k] = s; world.add(s);
  }
  if (opts.count > 1) {
    const tex = await loadPoster(P[kinds[0]] || P.wood || P.acrylic);
    const n = opts.count;
    world.clear(); const g = new THREE.Group(); stands[kinds[0]] = g; world.add(g);
    const front = buildStand(kinds[0], tex); front.position.set(0, 0, 12); g.add(front);
    const k = n - 1;
    for (let j = 0; j < k; j++) {
      const s = buildStand(kinds[0], tex); const u = j - (k - 1) / 2;
      s.position.set(u * 13.2, 0, -Math.abs(u) * 3.2); s.rotation.y = -u * .12; g.add(s);
    }
  }
  if (opts.kind === 'both') {
    stands.wood.position.set(-7.2, 0, 1.2); stands.wood.rotation.y = .32;
    stands.acrylic.position.set(7.4, 0, -1.4); stands.acrylic.rotation.y = -.28;
  }
  const target = new THREE.Vector3(0, opts.count > 1 ? 7.5 : 8.4, 0);
  const dist = opts.count > 5 ? 104 : opts.count > 1 ? 78 : opts.kind === 'both' ? 58 : 40;
  cam.position.set(opts.camX ?? 14, opts.camY ?? 14, opts.camZ ?? dist);
  cam.lookAt(target);

  let controls = null;
  if (opts.interactive) {
    controls = new OrbitControls(cam, canvas);
    controls.target.copy(target); controls.enableDamping = true; controls.dampingFactor = .06;
    controls.enablePan = false; controls.minDistance = 22; controls.maxDistance = 80;
    controls.minPolarAngle = .5; controls.maxPolarAngle = 1.45;
    controls.autoRotate = !!opts.autoRotate; controls.autoRotateSpeed = .9;
    controls.addEventListener('start', () => { controls.autoRotate = false; });
    controls.update();
  }
  const resize = () => {
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  let running = true;
  const loop = () => { if (!running) return; controls && controls.update(); renderer.render(scene, cam); requestAnimationFrame(loop); };
  if (opts.still) { renderer.render(scene, cam); } else loop();
  return {
    renderer, scene, cam, stands,
    show(k) { for (const [n, s] of Object.entries(stands)) s.visible = (k === 'both' || n === k); },
    async setPoster(url) { const t = await loadPoster(url); for (const s of Object.values(stands)) s.traverse(o => { if (o.material && Array.isArray(o.material) && o.material[4]?.map) { o.material[4].map = t; o.material[4].needsUpdate = true; } }); },
    render() { renderer.render(scene, cam); },
    stop() { running = false; }
  };
}
