import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import gsap from "gsap";

// ============================================================
// The 3D merch store on /merch: a small cream boutique with
// bordeaux arches, a clothes rail, shelves and a plinth. Every
// product is modelled here from simple shapes (no model files to
// download or license). Tapping one brings it to the front, where
// it turns and takes the chosen colour. React draws the text and
// buttons on top (MerchShowroom.tsx); this file only knows about
// the scene.
// ============================================================

export type ShowroomInstance = {
  key: string;
  productId: string;
  colorName?: string;
  colorHex?: string;
};

export type ShowroomCallbacks = {
  onPick: (key: string) => void;
  onHover: (key: string | null, x: number, y: number) => void;
  onZone: (zone: number) => void;
  onSwipeFocus?: () => void;
};

export type ShowroomEngine = {
  instances: ShowroomInstance[];
  goZone: (i: number) => void;
  focus: (key: string) => void;
  unfocus: () => void;
  setColor: (hex: string) => void;
  setAvailable: (ids: Set<string>) => void;
  setPanel: (side: "left" | "bottom", fraction: number, top?: number) => void;
  dispose: () => void;
};

export const ZONES = [
  { id: "all", label: "Whole store" },
  { id: "apparel", label: "Hoodies & tees" },
  { id: "shelves", label: "Caps & journals" },
  { id: "corner", label: "Bags & keepsakes" },
] as const;

const INK = "#0C0C0C";
const BORDEAUX = "#720000";
const CREAM = "#F7E5D0";
const PAPER = "#FBFAF4";

function isLight(hex: string) {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

// ---------- canvas textures ----------

function canvasTex(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void, repeat = 1) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const c = cv.getContext("2d")!;
  draw(c, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat !== 1) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
  }
  t.anisotropy = 4;
  return t;
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Soft limewash plaster, used for walls and the stone floor. */
function plaster(base: string, seed: number, contrast = 1) {
  return canvasTex(
    512,
    (c, s) => {
      const rnd = seeded(seed);
      c.fillStyle = base;
      c.fillRect(0, 0, s, s);
      for (let i = 0; i < 260; i++) {
        const x = rnd() * s;
        const y = rnd() * s;
        const r = 20 + rnd() * 90;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        const light = rnd() > 0.5;
        const a = (0.025 + rnd() * 0.05) * contrast;
        g.addColorStop(0, light ? `rgba(255,250,240,${a})` : `rgba(90,60,40,${a})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        // draw wrapped so the texture tiles without seams
        for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) {
          c.beginPath();
          c.arc(x + dx, y + dy, r, 0, Math.PI * 2);
          c.fill();
        }
      }
      const img = c.getImageData(0, 0, s, s);
      for (let i = 0; i < img.data.length; i += 4) {
        const n = (rnd() - 0.5) * 10 * contrast;
        img.data[i] += n;
        img.data[i + 1] += n;
        img.data[i + 2] += n;
      }
      c.putImageData(img, 0, 0);
    },
    1
  );
}

/** A bordeaux kilim-style rug with cream diamonds. */
function kilim() {
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 640;
  const c = cv.getContext("2d")!;
  const W = cv.width;
  const H = cv.height;
  c.fillStyle = BORDEAUX;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = CREAM;
  c.fillStyle = CREAM;
  c.lineWidth = 10;
  c.strokeRect(34, 34, W - 68, H - 68);
  c.lineWidth = 4;
  c.strokeRect(58, 58, W - 116, H - 116);
  // border triangles
  for (let x = 70; x < W - 70; x += 36) {
    c.beginPath();
    c.moveTo(x, 70);
    c.lineTo(x + 18, 92);
    c.lineTo(x + 36, 70);
    c.fill();
    c.beginPath();
    c.moveTo(x, H - 70);
    c.lineTo(x + 18, H - 92);
    c.lineTo(x + 36, H - 70);
    c.fill();
  }
  // three big diamonds with a smaller one inside
  const cy = H / 2;
  [W * 0.27, W * 0.5, W * 0.73].forEach((cx, i) => {
    const r = 120;
    c.fillStyle = i === 1 ? INK : CREAM;
    c.beginPath();
    c.moveTo(cx, cy - r);
    c.lineTo(cx + r * 0.8, cy);
    c.lineTo(cx, cy + r);
    c.lineTo(cx - r * 0.8, cy);
    c.closePath();
    c.fill();
    c.fillStyle = BORDEAUX;
    c.beginPath();
    c.moveTo(cx, cy - r * 0.55);
    c.lineTo(cx + r * 0.44, cy);
    c.lineTo(cx, cy + r * 0.55);
    c.lineTo(cx - r * 0.44, cy);
    c.closePath();
    c.fill();
    c.fillStyle = i === 1 ? CREAM : INK;
    c.fillRect(cx - 12, cy - 12, 24, 24);
  });
  // woven grain
  const img = c.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const n = ((x + (y % 4 < 2 ? 0 : 2)) % 4 < 2 ? 8 : -8) + (Math.random() - 0.5) * 12;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function pinFace(kind: 0 | 1 | 2, mark: HTMLImageElement | null) {
  return canvasTex(256, (c, s) => {
    const m = s / 2;
    c.fillStyle = "#c9a65a";
    c.fillRect(0, 0, s, s);
    c.save();
    c.beginPath();
    c.arc(m, m, m - 14, 0, Math.PI * 2);
    c.clip();
    if (kind === 0) {
      c.fillStyle = BORDEAUX;
      c.fillRect(0, 0, s, s);
      if (mark) c.drawImage(mark, m - 70, m - 62, 140, 124);
    } else if (kind === 1) {
      // sun over the sea
      c.fillStyle = "#f3d9b1";
      c.fillRect(0, 0, s, s);
      c.fillStyle = "#e0703b";
      c.beginPath();
      c.arc(m, m + 10, 54, Math.PI, 0);
      c.fill();
      c.fillStyle = "#1d5e7a";
      c.fillRect(0, m + 10, s, s);
      c.strokeStyle = "#f3d9b1";
      c.lineWidth = 6;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(m - 70 + i * 10, m + 40 + i * 22);
        c.lineTo(m + 70 - i * 10, m + 40 + i * 22);
        c.stroke();
      }
    } else {
      // the old city gate
      c.fillStyle = INK;
      c.fillRect(0, 0, s, s);
      c.fillStyle = CREAM;
      c.fillRect(m - 80, m - 40, 160, 100);
      c.fillStyle = INK;
      [-50, 0, 50].forEach((dx, i) => {
        const w = i === 1 ? 20 : 15;
        c.beginPath();
        c.moveTo(m + dx - w, m + 60);
        c.lineTo(m + dx - w, m + (i === 1 ? -5 : 10));
        c.arc(m + dx, m + (i === 1 ? -5 : 10), w, Math.PI, 0);
        c.lineTo(m + dx + w, m + 60);
        c.fill();
      });
      c.fillStyle = CREAM;
      c.fillRect(m - 88, m - 52, 176, 10);
    }
    c.restore();
    c.strokeStyle = "#e9cf8a";
    c.lineWidth = 6;
    c.beginPath();
    c.arc(m, m, m - 16, 0, Math.PI * 2);
    c.stroke();
  });
}

function stickerFace(kind: number, mark: HTMLImageElement | null) {
  return canvasTex(256, (c, s) => {
    const m = s / 2;
    c.clearRect(0, 0, s, s);
    c.fillStyle = PAPER;
    if (kind === 0) {
      c.beginPath();
      c.arc(m, m, m - 4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = BORDEAUX;
      c.beginPath();
      c.arc(m, m, m - 18, 0, Math.PI * 2);
      c.fill();
      if (mark) c.drawImage(mark, m - 64, m - 57, 128, 114);
    } else if (kind === 1) {
      c.beginPath();
      c.roundRect(8, 60, s - 16, s - 120, 30);
      c.fill();
      c.fillStyle = INK;
      c.font = "bold 46px Georgia, serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("EUROXPRO", m, m - 14);
      c.fillStyle = BORDEAUX;
      c.font = "italic 40px Georgia, serif";
      c.fillText("'27 Antalya", m, m + 30);
    } else {
      // arch with a sun
      c.beginPath();
      c.moveTo(30, s - 10);
      c.lineTo(30, m);
      c.arc(m, m, m - 30, Math.PI, 0);
      c.lineTo(s - 30, s - 10);
      c.closePath();
      c.fill();
      c.fillStyle = "#e0703b";
      c.beginPath();
      c.moveTo(48, s - 26);
      c.lineTo(48, m);
      c.arc(m, m, m - 48, Math.PI, 0);
      c.lineTo(s - 48, s - 26);
      c.closePath();
      c.fill();
      c.fillStyle = "#f7c66b";
      c.beginPath();
      c.arc(m, m + 30, 40, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#1d5e7a";
      c.fillRect(48, m + 40, s - 96, s - m - 66);
    }
  });
}

// ---------- shapes ----------

function arch(w: number, h: number) {
  // rectangle of height h with a half circle of radius w/2 on top
  const s = new THREE.Shape();
  const r = w / 2;
  s.moveTo(-r, 0);
  s.lineTo(-r, h);
  s.absarc(0, h, r, Math.PI, 0, true);
  s.lineTo(r, 0);
  s.closePath();
  return s;
}

function mirrorShape(half: [number, number][], neck?: { w: number; d: number }) {
  // half: points of the right side from the neck down to the hem centre line
  const s = new THREE.Shape();
  const pts = half;
  s.moveTo(-pts[0][0], pts[0][1]);
  if (neck) s.quadraticCurveTo(0, -neck.d, pts[0][0], pts[0][1]);
  else s.lineTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  for (let i = pts.length - 1; i >= 1; i--) s.lineTo(-pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

function puffy(shape: THREE.Shape, depth: number, bevel: number, size: number, segments = 6) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: size,
    bevelSegments: segments,
    curveSegments: 18,
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

// ---------- the engine ----------

type Item = {
  inst: ShowroomInstance;
  obj: THREE.Group;
  setColor: (hex: string) => void;
  home: { parent: THREE.Object3D; pos: THREE.Vector3; quat: THREE.Quaternion; scale: THREE.Vector3 };
  baseY: number;
  sway: number;
  center: THREE.Vector3; // bbox centre in the object's own space
  radius: number;
  top: THREE.Vector3;
};

export async function createShowroom(
  canvas: HTMLCanvasElement,
  instances: ShowroomInstance[],
  cb: ShowroomCallbacks,
  opts: { reducedMotion: boolean; mobile: boolean }
): Promise<ShowroomEngine> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.mobile ? 1.6 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !opts.mobile;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#2a1f1a");
  scene.fog = new THREE.Fog("#2a1f1a", 14, 30);
  const focusScene = new THREE.Scene();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.32;
  focusScene.environment = env;
  focusScene.environmentIntensity = 0.45;

  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 60);

  // --- images ---
  const loadImg = (src: string) =>
    new Promise<HTMLImageElement | null>((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = src;
    });
  const [markCreamImg, markInkImg, logoImg] = await Promise.all([
    loadImg("/images/merch/mark-cream.webp"),
    loadImg("/images/merch/mark-ink.webp"),
    loadImg("/images/euroxpro-logo.png"),
  ]);
  const imgTex = (im: HTMLImageElement | null) => {
    if (!im) return null;
    const t = new THREE.Texture(im);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  const markCream = imgTex(markCreamImg);
  const markInk = imgTex(markInkImg);
  const logoTex = imgTex(logoImg);

  const disposables: { dispose: () => void }[] = [env, pmrem];
  const track = <T extends { dispose: () => void }>(x: T) => {
    disposables.push(x);
    return x;
  };

  // --- room ---
  const wallTex = track(plaster("#dcc8ac", 7));
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.repeat.set(5.5, 1.5);
  const floorTex = track(plaster("#c9b294", 11, 0.8));
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(6, 4);
  const nicheTex = track(plaster("#dcc5a8", 3));

  const wallMat = track(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 }));
  const floorMat = track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62, metalness: 0 }));
  const bordeauxMat = track(new THREE.MeshStandardMaterial({ color: BORDEAUX, roughness: 0.55 }));
  const blackMetal = track(new THREE.MeshStandardMaterial({ color: "#151212", roughness: 0.35, metalness: 0.75 }));
  const creamBlock = track(new THREE.MeshStandardMaterial({ color: "#efe2cf", roughness: 0.8 }));
  const glow = track(new THREE.MeshBasicMaterial({ color: "#ffe2b8" }));

  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(22, 14)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 3.4);
  floor.receiveShadow = true;
  scene.add(floor);

  const back = new THREE.Mesh(track(new THREE.PlaneGeometry(22, 6)), wallMat);
  back.position.set(0, 3, -2.6);
  back.receiveShadow = true;
  scene.add(back);
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(track(new THREE.PlaneGeometry(14, 6)), wallMat);
    w.rotation.y = -side * Math.PI / 2;
    w.position.set(side * 6.6, 3, 4.4);
    w.receiveShadow = true;
    scene.add(w);
  }
  const ceil = new THREE.Mesh(track(new THREE.PlaneGeometry(22, 14)), track(new THREE.MeshStandardMaterial({ color: "#d9c7b0", roughness: 1 })));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, 4.6, 3.4);
  scene.add(ceil);

  // skirting
  const skirt = new THREE.Mesh(track(new THREE.BoxGeometry(22, 0.12, 0.03)), bordeauxMat);
  skirt.position.set(0, 0.06, -2.585);
  scene.add(skirt);

  // three arches
  const ARCH_X = [-3.3, 0, 3.3];
  const archW = 2.1;
  const archH = 2.05;
  for (const x of ARCH_X) {
    const niche = new THREE.Mesh(track(new THREE.ShapeGeometry(arch(archW, archH), 24)), track(new THREE.MeshStandardMaterial({ map: nicheTex, roughness: 0.95 })));
    niche.position.set(x, 0, -2.595);
    niche.receiveShadow = true;
    scene.add(niche);
    const frame = arch(archW + 0.26, archH);
    frame.holes.push(arch(archW, archH) as unknown as THREE.Path);
    const fg = track(new THREE.ExtrudeGeometry(frame, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 32 }));
    const f = new THREE.Mesh(fg, bordeauxMat);
    f.position.set(x, 0, -2.6);
    f.castShadow = true;
    f.receiveShadow = true;
    scene.add(f);
    // warm strip light along the inside of the arch top
    const strip = new THREE.Mesh(track(new THREE.TorusGeometry(archW / 2 - 0.03, 0.012, 6, 48, Math.PI)), glow);
    strip.position.set(x, archH, -2.44);
    scene.add(strip);
  }

  // logo over the middle arch
  if (logoTex) {
    const lw = 1.7;
    const logo = new THREE.Mesh(
      track(new THREE.PlaneGeometry(lw, (lw * 277) / 900)),
      track(new THREE.MeshStandardMaterial({ map: logoTex, transparent: true, roughness: 0.6 }))
    );
    logo.position.set(0, 3.72, -2.58);
    scene.add(logo);
  }

  // rug
  const rug = new THREE.Mesh(track(new THREE.PlaneGeometry(3.6, 2.25)), track(new THREE.MeshStandardMaterial({ map: track(kilim()), roughness: 1 })));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.004, -0.6);
  rug.receiveShadow = true;
  scene.add(rug);

  // centre shelves
  const shelfY = [0.62, 1.2, 1.78];
  for (const y of shelfY) {
    const b = new THREE.Mesh(track(new THREE.BoxGeometry(1.7, 0.035, 0.44)), track(new THREE.MeshStandardMaterial({ color: "#6b4630", roughness: 0.6 })));
    b.position.set(0, y, -2.36);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
    const led = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 0.008, 0.02)), glow);
    led.position.set(0, y - 0.022, -2.2);
    scene.add(led);
    for (const sx of [-0.86, 0.86]) {
      const br = new THREE.Mesh(track(new THREE.BoxGeometry(0.02, 0.06, 0.4)), blackMetal);
      br.position.set(sx, y - 0.04, -2.36);
      scene.add(br);
    }
  }
  // left: clothes rail
  const railX = -3.3;
  const railY = 1.95;
  const railZ = -1.55;
  const railLen = 3.3;
  const rail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, railLen, 16)), blackMetal);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(railX, railY, railZ);
  rail.castShadow = true;
  scene.add(rail);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, railY, 12)), blackMetal);
    post.position.set(railX + (s * railLen) / 2, railY / 2, railZ);
    post.castShadow = true;
    scene.add(post);
    const foot = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.03, 0.5)), blackMetal);
    foot.position.set(railX + (s * railLen) / 2, 0.015, railZ);
    scene.add(foot);
  }
  // right: plinth and pegs
  const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 0.78, 0.6)), creamBlock);
  plinth.position.set(3.75, 0.39, -1.55);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  scene.add(plinth);
  const pegY = 1.68;
  for (const px of [2.85, 3.75]) {
    const peg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 10)), blackMetal);
    peg.rotation.x = Math.PI / 2;
    peg.position.set(px, pegY, -2.5);
    scene.add(peg);
  }

  // --- lights ---
  const hemi = new THREE.HemisphereLight("#fff3e2", "#5a3c2a", 0.42);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ffe2c0", 1.25);
  sun.position.set(-3, 6, 5);
  sun.target.position.set(0, 0.8, -2);
  sun.castShadow = !opts.mobile;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 5;
  sun.shadow.camera.bottom = -2;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 16;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  for (const x of ARCH_X) {
    const sp = new THREE.SpotLight("#ffc98a", 16, 6.5, 0.5, 0.8, 1.3);
    sp.position.set(x, 4.2, -1.2);
    sp.target.position.set(x, 1.0, -2.4);
    scene.add(sp, sp.target);
  }
  // studio lights for a product in focus
  focusScene.add(new THREE.HemisphereLight("#fff6ea", "#3a2a22", 0.45));
  const key = new THREE.DirectionalLight("#fff0dd", 1.1);
  key.position.set(-2, 3, 4);
  const rim = new THREE.DirectionalLight("#ffd2a8", 0.9);
  rim.position.set(3, 2, -3);
  focusScene.add(key, rim);
  // light and rim stay with the camera
  const focusLightRig = new THREE.Group();
  focusLightRig.add(key, rim);
  focusScene.add(focusLightRig);

  // full-screen dim behind a product in focus
  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const dimScene = new THREE.Scene();
  const dimMat = new THREE.MeshBasicMaterial({ color: "#120c0a", transparent: true, opacity: 0, depthTest: false });
  track(dimMat);
  dimScene.add(new THREE.Mesh(track(new THREE.PlaneGeometry(2, 2)), dimMat));

  // --- product builders ---
  const markFor = (hex: string) => (isLight(hex) ? markInk : markCream);
  const decalGeo = track(new THREE.PlaneGeometry(1, 0.887));
  function decal(w: number, hex: string, opacity = 1) {
    const m = new THREE.MeshStandardMaterial({ map: markFor(hex), transparent: true, roughness: 0.75, opacity, polygonOffset: true, polygonOffsetFactor: -2 });
    track(m);
    const d = new THREE.Mesh(decalGeo, m);
    d.scale.setScalar(w);
    return { mesh: d, update: (h: string) => { m.map = markFor(h); m.needsUpdate = true; } };
  }
  const fabric = (hex: string) =>
    track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, envMapIntensity: 0.6 }));
  const shade = (m: THREE.MeshStandardMaterial, f: number) => {
    const c = m.clone();
    c.color.multiplyScalar(f);
    return track(c);
  };

  function hanger() {
    const g = new THREE.Group();
    const hook = new THREE.Mesh(track(new THREE.TorusGeometry(0.032, 0.005, 8, 24, Math.PI * 1.25)), blackMetal);
    hook.position.set(0, 0.075, 0);
    hook.rotation.z = -Math.PI * 0.12;
    const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 6)), blackMetal);
    stem.position.set(0, 0.03, 0);
    const bar = new THREE.Mesh(
      track(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.21, -0.035, 0), new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(0.21, -0.035, 0)), 20, 0.008, 6)),
      track(new THREE.MeshStandardMaterial({ color: "#8a5a3c", roughness: 0.5 }))
    );
    g.add(hook, stem, bar);
    return g;
  }

  function buildTee(hex: string) {
    const g = new THREE.Group();
    const mat = fabric(hex);
    const shape = mirrorShape(
      [
        [0.085, 0],
        [0.2, -0.035],
        [0.35, -0.13],
        [0.3, -0.25],
        [0.215, -0.2],
        [0.215, -0.66],
        [0.205, -0.68],
        [0, -0.68],
      ],
      { w: 0.085, d: 0.07 }
    );
    const body = new THREE.Mesh(track(puffy(shape, 0.04, 0.035, 0.03)), mat);
    body.castShadow = true;
    const d = decal(0.13, hex);
    d.mesh.position.set(0, -0.22, 0.0565);
    // collar rib
    const rib = new THREE.Mesh(track(new THREE.TorusGeometry(0.08, 0.009, 8, 24, Math.PI)), mat);
    rib.rotation.z = Math.PI;
    rib.scale.set(1, 0.75, 1);
    rib.position.set(0, 0.0, 0.035);
    g.add(hanger(), body, d.mesh, rib);
    return {
      obj: g,
      setColor: (h: string) => {
        mat.color.set(h);
        d.update(h);
      },
    };
  }

  function buildHoodie(hex: string) {
    const g = new THREE.Group();
    const mat = fabric(hex);
    const dark = shade(mat, 0.82);
    const shape = mirrorShape(
      [
        [0.1, 0],
        [0.24, -0.05],
        [0.33, -0.19],
        [0.385, -0.6],
        [0.375, -0.66],
        [0.295, -0.665],
        [0.27, -0.33],
        [0.24, -0.3],
        [0.24, -0.73],
        [0, -0.73],
      ],
      { w: 0.1, d: 0.06 }
    );
    const body = new THREE.Mesh(track(puffy(shape, 0.06, 0.045, 0.035)), mat);
    body.castShadow = true;
    // hood folded behind the neck
    const hs = new THREE.Shape();
    hs.moveTo(-0.15, -0.03);
    hs.bezierCurveTo(-0.17, 0.14, 0.17, 0.14, 0.15, -0.03);
    hs.closePath();
    const hood = new THREE.Mesh(track(puffy(hs, 0.03, 0.03, 0.02)), dark);
    hood.position.set(0, -0.01, -0.03);
    hood.castShadow = true;
    // hood opening seen from the front
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.1, 0.022, 10, 28, Math.PI)), mat);
    ring.rotation.z = Math.PI;
    ring.scale.set(1, 0.7, 1);
    ring.position.set(0, 0.0, 0.05);
    // kangaroo pocket
    const ps = new THREE.Shape();
    ps.moveTo(-0.15, -0.47);
    ps.lineTo(0.15, -0.47);
    ps.lineTo(0.185, -0.63);
    ps.lineTo(-0.185, -0.63);
    ps.closePath();
    const pocket = new THREE.Mesh(track(puffy(ps, 0.004, 0.006, 0.006, 2)), dark);
    pocket.position.z = 0.078;
    // drawstrings
    const cordMat = track(new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.7 }));
    const cords: THREE.Mesh[] = [];
    for (const s of [-1, 1]) {
      const cord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0055, 0.0055, 0.17, 6)), cordMat);
      cord.position.set(s * 0.045, -0.12, 0.085);
      cord.rotation.z = s * 0.06;
      cords.push(cord);
    }
    const d = decal(0.16, hex);
    d.mesh.position.set(0, -0.3, 0.0815);
    // rib at hem and cuffs
    const hem = new THREE.Mesh(track(new THREE.BoxGeometry(0.47, 0.05, 0.13)), dark);
    hem.position.set(0, -0.72, 0);
    g.add(hanger(), body, hood, ring, pocket, d.mesh, hem, ...cords);
    return {
      obj: g,
      setColor: (h: string) => {
        mat.color.set(h);
        dark.color.set(h).multiplyScalar(0.82);
        d.update(h);
      },
    };
  }

  function buildCap(hex: string) {
    const g = new THREE.Group();
    const mat = fabric(hex);
    mat.roughness = 0.8;
    const crown = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2)), mat);
    crown.scale.set(1, 0.82, 1.08);
    crown.castShadow = true;
    // panel seams
    const seamMat = shade(mat, 0.7);
    for (let i = 0; i < 3; i++) {
      const seam = new THREE.Mesh(track(new THREE.TorusGeometry(0.1105, 0.0015, 4, 40, Math.PI)), seamMat);
      seam.rotation.y = (i * Math.PI) / 3;
      seam.scale.set(1, 0.82, 1.08);
      g.add(seam);
    }
    const brimShape = new THREE.Shape();
    brimShape.moveTo(-0.105, 0);
    brimShape.bezierCurveTo(-0.11, 0.17, 0.11, 0.17, 0.105, 0);
    brimShape.closePath();
    const brim = new THREE.Mesh(track(new THREE.ExtrudeGeometry(brimShape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.003, bevelSegments: 2, curveSegments: 24 })), mat);
    brim.rotation.x = Math.PI / 2 - 0.16;
    brim.position.set(0, 0.012, 0.05);
    brim.castShadow = true;
    const button = new THREE.Mesh(track(new THREE.SphereGeometry(0.009, 12, 8)), mat);
    button.position.y = 0.09;
    const d = decal(0.075, hex);
    d.mesh.position.set(0, 0.047, 0.1);
    d.mesh.rotation.x = -0.5;
    g.add(crown, brim, button, d.mesh);
    return {
      obj: g,
      setColor: (h: string) => {
        mat.color.set(h);
        seamMat.color.set(h).multiplyScalar(0.7);
        d.update(h);
      },
    };
  }

  function buildNotebook(hex: string) {
    const g = new THREE.Group();
    const cover = track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55 }));
    const pages = track(new THREE.MeshStandardMaterial({ color: "#f3ead9", roughness: 0.9 }));
    const box = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.21, 0.024)), [pages, cover, pages, pages, cover, cover]);
    box.position.y = 0.105;
    box.castShadow = true;
    const bandMat = track(new THREE.MeshStandardMaterial({ color: isLight(hex) ? INK : CREAM, roughness: 0.5 }));
    const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.212, 0.026)), bandMat);
    band.position.set(0.058, 0.105, 0);
    const d = decal(0.075, hex, 0.9);
    d.mesh.position.set(-0.008, 0.12, 0.0125);
    g.add(box, band, d.mesh);
    return {
      obj: g,
      setColor: (h: string) => {
        cover.color.set(h);
        bandMat.color.set(isLight(h) ? INK : CREAM);
        d.update(h);
      },
    };
  }

  function buildTote(hex: string) {
    const g = new THREE.Group();
    const mat = fabric(hex);
    mat.roughness = 0.95;
    const s = new THREE.Shape();
    const w = 0.18;
    const h = 0.4;
    s.moveTo(-w, 0);
    s.lineTo(w, 0);
    s.lineTo(w, h);
    s.lineTo(-w, h);
    s.closePath();
    const body = new THREE.Mesh(track(puffy(s, 0.02, 0.014, 0.012, 3)), mat);
    body.castShadow = true;
    for (const z of [0.012, -0.012]) {
      const handle = new THREE.Mesh(track(new THREE.TorusGeometry(0.08, 0.008, 8, 28, Math.PI)), mat);
      handle.position.set(0, h, z);
      handle.scale.set(1, 1.3, 1);
      handle.castShadow = true;
      g.add(handle);
    }
    const d = decal(0.16, hex);
    d.mesh.position.set(0, 0.2, 0.025);
    g.add(body, d.mesh);
    // origin at the top of the handles, so it hangs from a peg
    g.children.forEach((c) => (c.position.y -= h + 0.104));
    return {
      obj: g,
      setColor: (hh: string) => {
        mat.color.set(hh);
        d.update(hh);
      },
    };
  }

  function buildPins() {
    const g = new THREE.Group();
    const card = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.13, 0.006)), track(new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.9 })));
    card.position.y = 0.065;
    card.castShadow = true;
    g.add(card);
    const gold = track(new THREE.MeshStandardMaterial({ color: "#d4ae5f", metalness: 1, roughness: 0.25 }));
    const geo = track(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 48));
    ([0, 1, 2] as const).forEach((k, i) => {
      const faceTex = track(pinFace(k, markCreamImg));
      // the cylinder's cap maps the picture sideways; turn it upright
      faceTex.center.set(0.5, 0.5);
      faceTex.rotation = -Math.PI / 2;
      const face = track(new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.25, metalness: 0.15 }));
      const pin = new THREE.Mesh(geo, [gold, face, gold]);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(-0.1 + i * 0.1, 0.068, 0.008);
      pin.castShadow = true;
      g.add(pin);
    });
    // a small easel leans it back
    const easel = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.11, 0.012)), blackMetal);
    easel.position.set(0, 0.05, -0.04);
    easel.rotation.x = 0.4;
    g.add(easel);
    const tilted = new THREE.Group();
    tilted.add(...g.children.filter((c) => c !== easel));
    tilted.rotation.x = -0.22;
    g.add(tilted);
    return { obj: g, setColor: () => {} };
  }

  function buildStickers() {
    const g = new THREE.Group();
    const backing = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.26, 0.004)), track(new THREE.MeshStandardMaterial({ color: "#efe6d8", roughness: 0.6 })));
    backing.position.y = 0.13;
    backing.castShadow = true;
    g.add(backing);
    const pos: [number, number, number, number][] = [
      [-0.045, 0.19, 0.11, 0.1],
      [0.05, 0.17, 0.1, -0.12],
      [-0.035, 0.075, 0.12, -0.05],
      [0.052, 0.07, 0.09, 0.15],
    ];
    pos.forEach(([x, y, size, rot], i) => {
      const m = track(
        new THREE.MeshPhysicalMaterial({
          map: track(stickerFace(i % 3, markCreamImg)),
          transparent: true,
          alphaTest: 0.05,
          roughness: 0.2,
          metalness: 0.15,
          iridescence: 1,
          iridescenceIOR: 1.6,
          side: THREE.DoubleSide,
        })
      );
      const st = new THREE.Mesh(track(new THREE.PlaneGeometry(size, size)), m);
      st.position.set(x, y, 0.004 + i * 0.0015);
      st.rotation.z = rot;
      g.add(st);
    });
    const tilted = new THREE.Group();
    tilted.add(...g.children);
    tilted.rotation.x = -0.18;
    g.add(tilted);
    return { obj: g, setColor: () => {} };
  }

  function buildKeychain() {
    const g = new THREE.Group();
    const metal = track(new THREE.MeshStandardMaterial({ color: "#cdb27a", metalness: 1, roughness: 0.28 }));
    const s = new THREE.Shape();
    s.moveTo(-0.07, 0);
    s.lineTo(0.07, 0);
    s.lineTo(0.07, 0.065);
    s.lineTo(0.075, 0.065);
    s.lineTo(0.075, 0.075);
    s.lineTo(-0.075, 0.075);
    s.lineTo(-0.075, 0.065);
    s.lineTo(-0.07, 0.065);
    s.closePath();
    [-0.042, 0, 0.042].forEach((x, i) => {
      const w = i === 1 ? 0.016 : 0.012;
      const top = i === 1 ? 0.034 : 0.026;
      const hole = new THREE.Path();
      hole.moveTo(x - w, 0.008);
      hole.lineTo(x - w, top);
      hole.absarc(x, top, w, Math.PI, 0, true);
      hole.lineTo(x + w, 0.008);
      hole.closePath();
      s.holes.push(hole);
    });
    const gate = new THREE.Mesh(track(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0015, bevelSegments: 2, curveSegments: 16 })), metal);
    gate.position.set(0, -0.125, -0.003);
    gate.castShadow = true;
    const ringGeo = track(new THREE.TorusGeometry(0.016, 0.0028, 8, 28));
    const ring = new THREE.Mesh(ringGeo, metal);
    ring.position.set(0, -0.016, 0);
    const link = new THREE.Mesh(track(new THREE.TorusGeometry(0.007, 0.0018, 6, 16)), metal);
    link.position.set(0, -0.038, 0);
    link.rotation.y = Math.PI / 2;
    const link2 = link.clone();
    link2.position.y = -0.049;
    link2.rotation.y = 0;
    g.add(gate, ring, link, link2);
    return { obj: g, setColor: () => {} };
  }

  const builders: Record<string, (hex: string) => { obj: THREE.Group; setColor: (h: string) => void }> = {
    "hoodie-navy": buildHoodie,
    "tshirt-white": buildTee,
    "cap-navy": buildCap,
    notebook: buildNotebook,
    "tote-bag": buildTote,
    "pin-set": buildPins,
    "sticker-pack": buildStickers,
    keychain: buildKeychain,
  };

  // where each instance goes: [x, y, z, rotY, sway]
  const place: Record<string, [number, number, number, number, number, number?]> = {};
  const byProduct = (id: string) => instances.filter((i) => i.productId === id).map((i) => i.key);
  // rail: hoodies then tees
  const railItems = [...byProduct("hoodie-navy"), ...byProduct("tshirt-white")];
  railItems.forEach((k, i) => {
    const n = railItems.length;
    const x = railX - (railLen / 2 - 0.35) + (i * (railLen - 0.7)) / Math.max(1, n - 1);
    place[k] = [x, railY - 0.03, railZ, (i % 2 ? -1 : 1) * 0.1, 1, 0.92];
  });
  byProduct("cap-navy").forEach((k, i, a) => (place[k] = [(i - (a.length - 1) / 2) * 0.5, shelfY[2] + 0.018, -2.32, (i - 0.5) * -0.35, 0, 1.4]));
  byProduct("notebook").forEach((k, i, a) => (place[k] = [(i - (a.length - 1) / 2) * 0.36, shelfY[1] + 0.018, -2.4, (i - 0.5) * -0.3, 0, 1.3]));
  byProduct("pin-set").forEach((k) => (place[k] = [-0.4, shelfY[0] + 0.018, -2.3, 0.15, 0, 1.5]));
  byProduct("sticker-pack").forEach((k) => (place[k] = [0.4, shelfY[0] + 0.018, -2.34, -0.18, 0, 1.4]));
  byProduct("tote-bag").forEach((k, i) => (place[k] = [[2.85, 3.75][i % 2], pegY + 0.005, -2.47, 0, 0, 1.1]));
  byProduct("keychain").forEach((k) => (place[k] = [3.75, 0.78 + 0.385, -1.39, -0.15, 1, 1.6]));

  // a little stand for the keychain on the low plinth
  const stand = new THREE.Group();
  const sp1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.006, 0.006, 0.28, 8)), blackMetal);
  sp1.position.y = 0.14;
  const sp2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.005, 0.005, 0.09, 8)), blackMetal);
  sp2.rotation.x = Math.PI / 2;
  sp2.position.set(0, 0.275, 0.04);
  const sb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.055, 0.012, 24)), blackMetal);
  sb.position.y = 0.006;
  stand.add(sp1, sp2, sb);
  stand.scale.setScalar(1.4);
  stand.position.set(3.75, 0.78, -1.5);
  stand.rotation.y = -0.15;
  scene.add(stand);

  const items: Item[] = [];
  const pickables: THREE.Object3D[] = [];
  for (const inst of instances) {
    const build = builders[inst.productId];
    const p = place[inst.key];
    if (!build || !p) continue;
    const { obj, setColor } = build(inst.colorHex ?? PAPER);
    obj.position.set(p[0], p[1], p[2]);
    obj.rotation.y = p[3];
    obj.scale.setScalar(p[5] ?? 1);
    obj.traverse((o) => {
      o.userData.key = inst.key;
    });
    scene.add(obj);
    // centre and size in the object's own space
    const homePos = obj.position.clone();
    const homeRot = obj.rotation.clone();
    const homeScale = obj.scale.clone();
    obj.scale.setScalar(1);
    obj.position.set(0, 0, 0);
    obj.rotation.set(0, 0, 0);
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const center = box.getCenter(new THREE.Vector3());
    const radius = box.getSize(new THREE.Vector3()).length() / 2;
    const top = new THREE.Vector3(center.x, box.max.y, center.z);
    obj.position.copy(homePos);
    obj.rotation.copy(homeRot);
    obj.scale.copy(homeScale);
    obj.updateMatrixWorld(true);
    items.push({
      inst,
      obj,
      setColor,
      home: { parent: scene, pos: obj.position.clone(), quat: obj.quaternion.clone(), scale: obj.scale.clone() },
      baseY: obj.position.y,
      sway: p[4],
      center,
      radius,
      top,
    });
    pickables.push(obj);
  }
  const itemByKey = new Map(items.map((i) => [i.inst.key, i]));

  // --- camera zones ---
  const zoneDefs = [
    { look: new THREE.Vector3(0, 1.55, -2.4), dir: new THREE.Vector3(0, 0.07, 1).normalize(), w: 11.2, wm: 5.6, h: 4.2 },
    { look: new THREE.Vector3(-3.3, 1.5, -1.55), dir: new THREE.Vector3(0.22, 0.04, 1).normalize(), w: 3.6, wm: 1.9, h: 1.5 },
    { look: new THREE.Vector3(0, 1.3, -2.4), dir: new THREE.Vector3(0, 0.08, 1).normalize(), w: 2.0, wm: 1.75, h: 1.95 },
    { look: new THREE.Vector3(3.35, 1.25, -1.9), dir: new THREE.Vector3(-0.22, 0.08, 1).normalize(), w: 2.4, wm: 1.8, h: 1.65 },
  ];
  let zone = 0;
  const camLook = new THREE.Vector3();
  // The camera rides a path through the corners: 0 = whole store,
  // 1..3 = the corners from left to right. Dragging moves along it.
  const path = { u: 0 };
  const LAST = zoneDefs.length - 1;
  let width = 1;
  let height = 1;

  function zoneCamera(i: number) {
    const z = zoneDefs[i];
    const aspect = width / height;
    const vfov = aspect < 1 ? 58 : 42;
    const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(vfov) / 2) * aspect);
    const w = aspect < 1 ? z.wm : z.w;
    // fit the corner's width and, on wide screens, its height too
    const dist = Math.max(w / 2 / Math.tan(hfov / 2), aspect < 1 ? 0 : z.h / 2 / Math.tan(THREE.MathUtils.degToRad(vfov) / 2));
    return { vfov, pos: z.look.clone().addScaledVector(z.dir, dist), look: z.look.clone() };
  }
  const tmpA = new THREE.Vector3();
  function applyCam() {
    const u = THREE.MathUtils.clamp(path.u, 0, LAST);
    const i = Math.min(Math.floor(u), LAST - 1);
    const f = u - i;
    const a = zoneCamera(i);
    const b = zoneCamera(i + 1);
    // overshoot past the ends (rubber band) keeps moving the same way
    const over = path.u - u;
    camera.position.lerpVectors(a.pos, b.pos, f);
    camLook.lerpVectors(a.look, b.look, f);
    if (over) {
      const end = over < 0 ? zoneCamera(0) : zoneCamera(LAST);
      const prev = over < 0 ? zoneCamera(1) : zoneCamera(LAST - 1);
      tmpA.subVectors(end.pos, prev.pos).multiplyScalar(Math.abs(over));
      camera.position.add(tmpA);
      camLook.add(tmpA);
    }
    const fov = a.vfov + (b.vfov - a.vfov) * f;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.position.x += smoothParallax.x * 0.12;
    camera.position.y += smoothParallax.y * 0.06;
    camera.lookAt(camLook);
  }
  const dur = (d: number) => (opts.reducedMotion ? 0.001 : d);
  let camTween: gsap.core.Tween | null = null;
  function setZone(i: number) {
    if (i !== zone) {
      zone = i;
      cb.onZone(zone);
    }
  }
  function goZone(i: number, speed = 1) {
    const target = (i + zoneDefs.length) % zoneDefs.length;
    setZone(target);
    camTween?.kill();
    const dist = Math.abs(target - path.u);
    camTween = gsap.to(path, {
      u: target,
      duration: dur(Math.min(1.6, 0.55 + dist * 0.45) * speed),
      ease: "power3.out",
    });
  }

  // --- focus ---
  let focused: Item | null = null;
  let returning: Item | null = null;
  let panel: { side: "left" | "bottom"; fraction: number; top: number } = { side: "left", fraction: 0.36, top: 0.1 };
  const focusState = { t: 0, dim: 0 };
  let spin = 0;
  let tilt = 0;
  let dragging = false;
  let focusTween: gsap.core.Tween | null = null;
  const fromPos = new THREE.Vector3();
  const fromQuat = new THREE.Quaternion();
  const fromScale = new THREE.Vector3();

  function focusTarget(it: Item) {
    const d = 1.4;
    const halfH = d * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const halfW = halfH * camera.aspect;
    let ox = 0;
    let oy = 0;
    let R: number;
    if (panel.side === "left") {
      ox = panel.fraction * halfW;
      R = Math.min(halfH * 0.56, halfW * (1 - panel.fraction) * 0.7);
    } else {
      // free band between the top bar and the panel, as fractions of the height
      const free = Math.max(0.2, 1 - panel.fraction - panel.top);
      const c = panel.top + free / 2;
      oy = halfH * (1 - 2 * c);
      R = Math.min(halfW * 0.66, halfH * free * 0.8);
    }
    const s = R / it.radius;
    const local = new THREE.Vector3(ox, oy, -d);
    const world = local.applyMatrix4(camera.matrixWorld);
    const q = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, spin, 0)));
    // put the object's centre (not its origin) at the target
    const offset = it.center.clone().multiplyScalar(s).applyQuaternion(q);
    return { pos: world.sub(offset), quat: q, scale: s };
  }

  function focus(k: string) {
    const it = itemByKey.get(k);
    if (!it || focused === it) return;
    if (focused) restoreNow(focused);
    focused = it;
    cb.onHover(null, 0, 0);
    focusScene.attach(it.obj);
    fromPos.copy(it.obj.position);
    fromQuat.copy(it.obj.quaternion);
    fromScale.copy(it.obj.scale);
    spin = 0;
    tilt = 0;
    returning = null;
    focusTween?.kill();
    focusState.t = 0;
    focusTween = gsap.to(focusState, { t: 1, dim: 0.62, duration: dur(1.0), ease: "power3.inOut" });
  }

  function restoreNow(it: Item) {
    it.obj.position.copy(it.home.pos);
    it.obj.quaternion.copy(it.home.quat);
    it.obj.scale.copy(it.home.scale);
    scene.add(it.obj);
    if (it.inst.colorHex) it.setColor(it.inst.colorHex);
  }

  function unfocus() {
    const it = focused;
    if (!it) return;
    focusTween?.kill();
    // fly back from wherever it is now
    fromPos.copy(it.obj.position);
    fromQuat.copy(it.obj.quaternion);
    fromScale.copy(it.obj.scale);
    const back = { t: 0 };
    focusTween = gsap.to(back, {
      t: 1,
      duration: dur(0.8),
      ease: "power3.inOut",
      onUpdate: () => {
        it.obj.position.lerpVectors(fromPos, it.home.pos, back.t);
        it.obj.quaternion.slerpQuaternions(fromQuat, it.home.quat, back.t);
        it.obj.scale.lerpVectors(fromScale, it.home.scale, back.t);
        focusState.dim = 0.62 * (1 - back.t);
      },
      onComplete: () => {
        restoreNow(it);
        if (focused === it) focused = null;
        focusState.dim = 0;
      },
    });
    focused = null;
    returning = it;
  }

  // --- input ---
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const parallax = new THREE.Vector2();
  const smoothParallax = new THREE.Vector2();
  let hoverKey: string | null = null;
  let down: { x: number; y: number; t: number; id: number } | null = null;
  let lastX = 0;
  let lastY = 0;
  let walk: { startU: number; walking: boolean; lastX: number; lastT: number; v: number } | null = null;

  function pick(clientX: number, clientY: number): string | null {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickables.filter((p) => p.visible && p.parent === scene), true)[0];
    if (hit) return hit.object.userData.key as string;
    // fingers are wide: take the nearest product within a thumb's reach
    const reach = opts.mobile ? 44 : 0;
    if (!reach) return null;
    let best: string | null = null;
    let bestD = reach;
    const px = clientX - r.left;
    const py = clientY - r.top;
    for (const it of items) {
      if (!it.obj.visible || it.obj.parent !== scene) continue;
      const v = it.center.clone().applyMatrix4(it.obj.matrixWorld).project(camera);
      if (v.z > 1) continue;
      const d = Math.hypot(((v.x + 1) / 2) * width - px, ((1 - v.y) / 2) * height - py);
      if (d < bestD) {
        bestD = d;
        best = it.inst.key;
      }
    }
    return best;
  }
  function screenOf(it: Item) {
    const v = it.top.clone().applyMatrix4(it.obj.matrixWorld).project(camera);
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
  }

  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    if (e.pointerType === "mouse" && !opts.reducedMotion) {
      parallax.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    }
    if (focused && dragging) {
      spin += (e.clientX - lastX) * 0.012;
      tilt = THREE.MathUtils.clamp(tilt + (e.clientY - lastY) * 0.006, -0.6, 0.6);
      lastX = e.clientX;
      lastY = e.clientY;
      return;
    }
    if (walk && down && !focused) {
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      if (!walk.walking && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        walk.walking = true;
        camTween?.kill();
        walk.startU = path.u;
        walk.lastX = e.clientX;
        walk.lastT = performance.now();
        canvas.style.cursor = "grabbing";
        if (hoverKey) {
          hoverKey = null;
          cb.onHover(null, 0, 0);
        }
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      }
      if (walk.walking) {
        // a full swipe across the screen walks about 1.6 corners
        let u = walk.startU - dx / (width * 0.6);
        if (u < 0) u = -Math.min(0.25, -u * 0.35);
        if (u > LAST) u = LAST + Math.min(0.25, (u - LAST) * 0.35);
        path.u = u;
        const now = performance.now();
        const dt = Math.max(1, now - walk.lastT);
        const inst = (-(e.clientX - walk.lastX) / (width * 0.6)) / (dt / 1000);
        walk.v = walk.v * 0.6 + inst * 0.4;
        walk.lastX = e.clientX;
        walk.lastT = now;
        setZone(Math.round(THREE.MathUtils.clamp(u, 0, LAST)));
        return;
      }
    }
    if (focused || e.pointerType !== "mouse" || walk?.walking) return;
    const k = pick(e.clientX, e.clientY);
    if (k !== hoverKey) {
      hoverKey = k;
      canvas.style.cursor = k ? "pointer" : "";
      const it = k ? itemByKey.get(k) : null;
      if (it) {
        const p = screenOf(it);
        cb.onHover(k, p.x, p.y);
      } else cb.onHover(null, 0, 0);
    }
  };
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    lastX = e.clientX;
    lastY = e.clientY;
    if (focused) {
      dragging = true;
      canvas.setPointerCapture(e.pointerId);
    } else {
      walk = { startU: path.u, walking: false, lastX: e.clientX, lastT: performance.now(), v: 0 };
    }
  };
  const onUp = (e: PointerEvent) => {
    const d = down;
    down = null;
    if (dragging) {
      dragging = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch {}
    }
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const moved = Math.hypot(dx, dy);
    if (focused) {
      // a tap outside the product (no drag) closes it
      if (moved < 6) {
        const k = pickFocused(e.clientX, e.clientY);
        if (!k) cb.onSwipeFocus?.();
      }
      return;
    }
    const w = walk;
    walk = null;
    if (w?.walking) {
      try { canvas.releasePointerCapture(e.pointerId); } catch {}
      canvas.style.cursor = "";
      // keep the swipe's momentum, then settle on the nearest corner
      const v = performance.now() - w.lastT > 120 ? 0 : w.v;
      const target = THREE.MathUtils.clamp(Math.round(path.u + THREE.MathUtils.clamp(v * 0.28, -1.2, 1.2)), 0, LAST);
      goZone(target, 0.8);
      return;
    }
    if (moved < 10) {
      const k = pick(e.clientX, e.clientY);
      if (k) cb.onPick(k);
    }
    void dx;
    void dy;
  };
  function pickFocused(clientX: number, clientY: number) {
    if (!focused) return null;
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObject(focused.obj, true).length ? focused.inst.key : null;
  }
  const onLeave = () => {
    parallax.set(0, 0);
    if (hoverKey) {
      hoverKey = null;
      canvas.style.cursor = "";
      cb.onHover(null, 0, 0);
    }
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  const onCancel = () => {
    down = null;
    dragging = false;
    if (walk?.walking) goZone(Math.round(THREE.MathUtils.clamp(path.u, 0, LAST)), 0.8);
    walk = null;
  };
  canvas.addEventListener("pointercancel", onCancel);
  canvas.addEventListener("pointerleave", onLeave);

  // --- size ---
  const parent = canvas.parentElement!;
  function resize() {
    width = Math.max(1, parent.clientWidth);
    height = Math.max(1, parent.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(parent);
  resize();

  // --- loop ---
  let visible = true;
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0 });
  io.observe(canvas);
  let last = performance.now();
  let elapsed = 0;
  let raf = 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!visible || document.hidden) return;
    elapsed += dt;
    const t = elapsed;
    smoothParallax.lerp(parallax, 0.05);
    applyCam();
    camera.updateMatrixWorld();

    // idle life: hanging things sway, the hovered one lifts
    for (const it of items) {
      if (it === focused || it === returning) continue;
      const lift = it.inst.key === hoverKey ? 0.03 : 0;
      it.obj.position.y += (it.baseY + lift - it.obj.position.y) * 0.15;
      if (it.sway && !opts.reducedMotion) {
        const ph = it.home.pos.x * 3.1;
        it.obj.rotation.z = Math.sin(t * 0.9 + ph) * 0.018;
      }
    }
    if (returning && !focusTween?.isActive()) returning = null;

    if (focused) {
      if (!dragging && !opts.reducedMotion && focusState.t >= 1) spin += dt * 0.45;
      const tgt = focusTarget(focused);
      const k = focusState.t;
      focused.obj.position.lerpVectors(fromPos, tgt.pos, k);
      focused.obj.quaternion.slerpQuaternions(fromQuat, tgt.quat, k);
      focused.obj.scale.lerpVectors(fromScale, new THREE.Vector3().setScalar(tgt.scale), k);
    }
    focusLightRig.quaternion.copy(camera.quaternion);
    focusLightRig.position.copy(camera.position);

    renderer.clear();
    renderer.render(scene, camera);
    if (focusState.dim > 0.001 || focused || returning) {
      dimMat.opacity = focusState.dim;
      renderer.render(dimScene, orthoCam);
      renderer.clearDepth();
      renderer.render(focusScene, camera);
    }
  }
  frame();

  return {
    instances,
    goZone,
    focus,
    unfocus,
    setColor: (hex: string) => focused?.setColor(hex),
    setAvailable: (ids: Set<string>) => {
      for (const it of items) it.obj.visible = ids.has(it.inst.productId);
    },
    setPanel: (side, fraction, top = 0.1) => {
      panel = { side, fraction, top };
    },
    dispose: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      camTween?.kill();
      focusTween?.kill();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointercancel", onCancel);
      for (const d of disposables) d.dispose();
      markCream?.dispose();
      markInk?.dispose();
      logoTex?.dispose();
      renderer.dispose();
    },
  };
}
