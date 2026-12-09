import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry,
  MeshBasicMaterial, TextureLoader, SRGBColorSpace, Color,
} from "three";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const loader = new TextureLoader();
const load = (u) => new Promise((res, rej) => loader.load(u, (t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 4; res(t); }, undefined, rej));

async function boot(host) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch (e) { return; }
  const [cream, red] = await Promise.all([load("/img/mark-cream.png"), load("/img/mark-red.png")]);
  const scene = new Scene();
  const cam = new PerspectiveCamera(28, 1, 0.1, 50);
  cam.position.set(0, 0, 3.9);
  const root = new Group();
  scene.add(root);
  const W = 1.5, H = W * (427 / 480);
  const geo = new PlaneGeometry(W, H);

  // Cream outline and leaves: many thin layers give the X real thickness.
  const N = 12, gap = 0.018;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1);
    const m = new MeshBasicMaterial({ map: cream, alphaTest: 0.5, alphaToCoverage: true });
    m.color = new Color().setScalar(0.3 + 0.7 * Math.pow(k, 0.6));
    const p = new Mesh(geo, m);
    p.position.z = (i - N / 2) * gap;
    root.add(p);
  }
  // Tulips float in front of the outline, so they slide when the X turns.
  const tulips = [];
  for (let i = 0; i < 3; i++) {
    const m = new MeshBasicMaterial({ map: red, alphaTest: 0.5, alphaToCoverage: true });
    m.color = new Color().setScalar(1);
    const p = new Mesh(geo, m);
    p.position.z = N * gap * 0.5 + 0.09 + i * 0.012;
    root.add(p);
    tulips.push(p);
  }

  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);
  host.classList.add("ready");

  const dpr = Math.min(devicePixelRatio || 1, matchMedia("(max-width:760px)").matches ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    // keep the whole X in view on tall and narrow boxes
    cam.position.z = cam.aspect < 1 ? 3.9 / Math.max(cam.aspect, 0.7) * 0.95 : 3.9;
    cam.updateProjectionMatrix();
    if (reduce || !running) draw();
  };
  const ro = new ResizeObserver(resize);

  let tx = 0, ty = 0, rx = 0, ry = 0, drag = 0, dragV = 0, down = false, lastX = 0, running = false, raf = 0;
  const t0 = performance.now();
  const draw = () => renderer.render(scene, cam);
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const t = (now - t0) / 1000;
    if (!down) { drag += dragV; dragV *= 0.94; }
    const sway = reduce ? 0.35 : Math.sin(t * 0.55) * 0.42;
    const scroll = Math.min(Math.max(scrollY - host.offsetTop, 0), 1200) * 0.0012;
    ry += ((sway + drag + tx * 0.35 + scroll) - ry) * 0.08;
    rx += ((ty * -0.22 + Math.sin(t * 0.4) * 0.05) - rx) * 0.08;
    root.rotation.set(rx, ry, 0);
    tulips.forEach((p, i) => { p.position.x = Math.sin(ry) * 0.02 * (i + 1); });
    draw();
  };
  const start = () => { if (!running && !reduce) { running = true; raf = requestAnimationFrame(frame); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  host.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" && !down) return;
    const r = host.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    if (down) { const dx = e.clientX - lastX; lastX = e.clientX; drag += dx * 0.012; dragV = dx * 0.004; }
  });
  host.addEventListener("pointerleave", () => { tx = 0; ty = 0; });
  host.addEventListener("pointerdown", (e) => { down = true; lastX = e.clientX; host.setPointerCapture?.(e.pointerId); });
  const up = () => { down = false; };
  host.addEventListener("pointerup", up);
  host.addEventListener("pointercancel", up);

  new IntersectionObserver((es) => { es[0].isIntersecting ? start() : stop(); }, { threshold: 0.02 }).observe(host);
  document.addEventListener("visibilitychange", () => { document.hidden ? stop() : start(); });
  ro.observe(host);
  resize();
  if (reduce) draw();
}

document.querySelectorAll("[data-x3d]").forEach((h) => { boot(h).catch(() => {}); });
