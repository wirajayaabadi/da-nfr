import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshKit } from '@/lib/station/helpers';
import { createMaterials } from '@/lib/station/materials';
import { buildWorld } from './build-world';
import {
  ALUR,
  APAR,
  AREA_BONGKAR,
  ESD,
  ISLAND_RECTS_PAD,
  JALUR_EVAKUASI,
  JALUR_KENDARAAN,
  PARKIR,
  RADIUS_ISI,
  RAMBU,
  SEGITIGA_PANDANG,
  TANGKI,
  TINGKAT,
  TITIK_ISI,
  TITIK_KUMPUL,
  VENTILASI,
  ZONA_DISPENSER,
  ZONA_TANAH,
} from './iklan';
import { GROUND, ISLAND, LAWN, ROAD, SITE, type Rect, type V3, type XZ } from './world';

/**
 * Adegan statis untuk peta penempatan iklan: model SPBU yang sama dengan simulasi, dilihat dari
 * kamera ortografis semi-isometrik, ditambah peralatan keselamatan, zona berwarna, dan mockup media.
 * Digambar ulang hanya saat ukuran berubah atau logo selesai dimuat; tidak ada loop animasi.
 */

export interface AdMapOptions {
  fontFamily: string;
  logoSrc: string;
  /** Adegan sudah tergambar; posisi layar dari `project` siap dipakai. */
  onFrame: () => void;
  onContextLost: () => void;
}

export interface AdMapController {
  /** Titik dunia → piksel di dalam wadah (sebelum transformasi CSS). */
  project: (points: V3[]) => Array<[number, number]>;
  dispose: () => void;
}

const G = GROUND;
const hex = (css: string) => new THREE.Color(css).getHex();
const RED = hex(TINGKAT.larangan.warna);
const YELLOW = hex(TINGKAT.terbatas.warna);
const GREEN = hex(TINGKAT.rekomendasi.warna);

/** Arah pandang: dari sisi jalan raya agak ke utara (jalur masuk), 40° di atas cakrawala. */
const AZIMUTH = THREE.MathUtils.degToRad(-30);
const ELEVATION = THREE.MathUtils.degToRad(40);
const FOCUS = new THREE.Vector3(-6, 0, -12);

export function createAdMap(container: HTMLElement, options: AdMapOptions): AdMapController {
  const cleanups: Array<() => void> = [];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const fn of cleanups.reverse()) {
      try {
        fn();
      } catch (error) {
        console.error('Peta iklan: gagal membersihkan resource', error);
      }
    }
  };

  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    const canvas = renderer.domElement;
    cleanups.push(() => {
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' });
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeef2f5);
    const kit = new MeshKit(renderer, options.fontFamily);
    const mats = createMaterials();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.3;
    room.dispose();
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d2c4, 1.7));
    const sun = new THREE.DirectionalLight(0xfff4e6, 2.2);
    const siteCenter = new THREE.Vector3((SITE.x0 + SITE.x1) / 2, 0, (SITE.z0 + ROAD.z1) / 2);
    sun.position.copy(siteCenter).add(new THREE.Vector3(-26, 58, 30));
    sun.target.position.copy(siteCenter);
    scene.add(sun.target);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 48, bottom: -48, near: 1, far: 180 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.04;
    sun.shadow.bias = -0.0004;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xe4edfb, 0.6);
    fill.position.set(-30, 20, 30);
    scene.add(fill);

    const world = buildWorld(kit, mats);
    scene.add(world.root);
    world.actors.avatar.group.visible = false;
    // Lalu lintas berhenti di posisi tersebar.
    world.roadCars.forEach((car, i) => (car.group.position.x = [-34, 6, -58, 18, -8, 30][i] ?? 0));

    // Kanopi dan atap Bright Store dibuat tembus pandang agar pulau pompa dan isi toko terlihat.
    const glassy = new Map<THREE.Material, THREE.Material>();
    const seeThrough = (obj: THREE.Object3D | undefined, opacity: number) =>
      obj?.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const src = mesh.material as THREE.Material;
        let m = glassy.get(src);
        if (!m) {
          m = src.clone();
          Object.assign(m, { transparent: true, opacity, depthWrite: false });
          glassy.set(src, m);
        }
        mesh.material = m;
        mesh.castShadow = false;
      });
    seeThrough(world.root.getObjectByName('kanopi'), 0.28);
    seeThrough(world.root.getObjectByName('atap-bright-store'), 0.18);
    // Pohon trembesi di taman depan menutupi kanopi dan pylon: tajuknya dibuat tembus pandang.
    const leafy = new Set<THREE.Material>([mats.leaf, mats.leafDark, mats.trunk]);
    const p = new THREE.Vector3();
    world.root.updateMatrixWorld(true);
    world.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !leafy.has(mesh.material as THREE.Material)) return;
      mesh.getWorldPosition(p);
      if (p.x > LAWN.x0 - 2 && p.x < LAWN.x1 + 2 && p.z > LAWN.z0 + 1 && p.z < LAWN.z1 + 2) {
        const src = mesh.material as THREE.Material;
        let m = glassy.get(src);
        if (!m) {
          m = src.clone();
          Object.assign(m, { transparent: true, opacity: 0.3, depthWrite: false });
          glassy.set(src, m);
        }
        mesh.material = m;
        mesh.castShadow = false;
      }
    });

    const layer = buildLayer(kit, mats);
    scene.add(layer);

    // --- Kamera ortografis ------------------------------------------------------------------
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
    const dir = new THREE.Vector3(Math.sin(AZIMUTH) * Math.cos(ELEVATION), Math.sin(ELEVATION), Math.cos(AZIMUTH) * Math.cos(ELEVATION));
    camera.position.copy(FOCUS).addScaledVector(dir, 160);
    camera.lookAt(FOCUS);
    camera.updateMatrixWorld();

    // Bingkai: lahan SPBU sampai gudang Bright Gas, plus trotoar dan lajur jalan terdekat.
    const frameBox: V3[] = [];
    for (const x of [SITE.x0 + 1, 24]) for (const z of [SITE.z0, ROAD.lanes[0] + 1]) for (const y of [0, 6]) frameBox.push([x, y, z]);

    function fit() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return false;
      renderer.setSize(w, h, false);
      const inv = camera.matrixWorldInverse;
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      const v = new THREE.Vector3();
      for (const p of frameBox) {
        v.set(...p).applyMatrix4(inv);
        x0 = Math.min(x0, v.x);
        x1 = Math.max(x1, v.x);
        y0 = Math.min(y0, v.y);
        y1 = Math.max(y1, v.y);
      }
      const margin = 0.02;
      const bw = (x1 - x0) * (1 + margin * 2);
      const bh = (y1 - y0) * (1 + margin * 2);
      const scale = Math.max(bw / w, bh / h);
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      Object.assign(camera, { left: cx - (w * scale) / 2, right: cx + (w * scale) / 2, top: cy + (h * scale) / 2, bottom: cy - (h * scale) / 2 });
      camera.updateProjectionMatrix();
      return true;
    }

    let pending = 0;
    function draw() {
      if (disposed || pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        if (disposed || !fit()) return;
        renderer.render(scene, camera);
        options.onFrame();
      });
    }
    cleanups.push(() => cancelAnimationFrame(pending));

    const ro = new ResizeObserver(draw);
    ro.observe(container);
    cleanups.push(() => ro.disconnect());

    const onLost = (e: Event) => {
      e.preventDefault();
      options.onContextLost();
    };
    canvas.addEventListener('webglcontextlost', onLost);
    cleanups.push(() => canvas.removeEventListener('webglcontextlost', onLost));

    const logo = new Image();
    logo.decoding = 'async';
    logo.onload = () => {
      if (disposed) return;
      world.applyLogo(logo);
      draw();
    };
    logo.src = options.logoSrc;
    cleanups.push(() => (logo.onload = null));

    cleanups.push(() => {
      const materials = new Set<THREE.Material>();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const list = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
        list.forEach((m) => materials.add(m));
      });
      world.materials.forEach((m) => materials.add(m));
      Object.values(mats).forEach((m) => materials.add(m));
      materials.forEach((m) => {
        for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
        m.dispose();
      });
      kit.dispose();
      env.dispose();
    });

    draw();

    return {
      project: (points) => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const v = new THREE.Vector3();
        return points.map((p) => {
          v.set(...p).project(camera);
          return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
        });
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

// ---------------------------------------------------------------------------------------
// Lapisan peta: zona, jalur, peralatan keselamatan, mockup media
// ---------------------------------------------------------------------------------------

type Mats = ReturnType<typeof createMaterials>;

/** Bentuk di bidang tanah: koordinat shape (x, y) = dunia (x, z). */
function roundedRect(r: Rect, rad: number) {
  const s = new THREE.Shape();
  const k = Math.min(rad, (r.x1 - r.x0) / 2, (r.z1 - r.z0) / 2);
  s.moveTo(r.x0 + k, r.z0);
  s.lineTo(r.x1 - k, r.z0);
  s.absarc(r.x1 - k, r.z0 + k, k, -Math.PI / 2, 0, false);
  s.lineTo(r.x1, r.z1 - k);
  s.absarc(r.x1 - k, r.z1 - k, k, 0, Math.PI / 2, false);
  s.lineTo(r.x0 + k, r.z1);
  s.absarc(r.x0 + k, r.z1 - k, k, Math.PI / 2, Math.PI, false);
  s.lineTo(r.x0, r.z0 + k);
  s.absarc(r.x0 + k, r.z0 + k, k, Math.PI, Math.PI * 1.5, false);
  return s;
}

function polygon(points: XZ[]) {
  const s = new THREE.Shape();
  points.forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z)));
  s.closePath();
  return s;
}

function circle(c: XZ, r: number) {
  const s = new THREE.Shape();
  s.absarc(c[0], c[1], r, 0, Math.PI * 2, false);
  return s;
}

/** Shape datar di ketinggian y; UV = koordinat dunia / `tile` agar tekstur arsir menyambung. */
function flat(shape: THREE.Shape, mat: THREE.Material, y: number, tile = 0) {
  const geo = new THREE.ShapeGeometry(shape, 24);
  if (tile) {
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / tile, pos.getY(i) / tile);
  }
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  mesh.renderOrder = 2;
  return mesh;
}

/** Pita selebar `width` mengikuti garis; u = meter sepanjang garis (untuk tekstur panah). */
function ribbon(points: XZ[], width: number, mat: THREE.Material, y: number, closed = false) {
  const pts = closed ? [...points, points[0]] : points;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let u = 0;
  pts.forEach(([x, z], i) => {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    // Normal rata-rata di sudut (miter sederhana).
    let nx = 0;
    let nz = 0;
    if (i > 0) {
      const l = Math.hypot(x - prev[0], z - prev[1]) || 1;
      nx += -(z - prev[1]) / l;
      nz += (x - prev[0]) / l;
    }
    if (i < pts.length - 1) {
      const l = Math.hypot(next[0] - x, next[1] - z) || 1;
      nx += -(next[1] - z) / l;
      nz += (next[0] - x) / l;
    }
    const nl = Math.hypot(nx, nz) || 1;
    const hw = width / 2;
    if (i > 0) u += Math.hypot(x - prev[0], z - prev[1]);
    pos.push(x + (nx / nl) * hw, 0, z + (nz / nl) * hw, x - (nx / nl) * hw, 0, z - (nz / nl) * hw);
    uv.push(u, 1, u, 0);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  mesh.renderOrder = 3;
  return mesh;
}

const outlineOf = (shape: THREE.Shape): XZ[] => shape.getPoints(24).map((p) => [p.x, p.y]);

function zoneMat(color: number, opacity: number, map?: THREE.Texture) {
  return new THREE.MeshBasicMaterial({
    color: map ? 0xffffff : color,
    map,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

function buildLayer(kit: MeshKit, mats: Mats) {
  const layer = new THREE.Group();
  layer.name = 'lapisan-iklan';
  const cast = { cast: true };

  const textures = {
    // Arsir diagonal merah untuk jalur kendaraan.
    hatch: kit.canvasTexture(64, 64, (ctx, w, h) => {
      ctx.strokeStyle = 'rgba(229,72,77,0.9)';
      ctx.lineWidth = 9;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(k * w, h);
        ctx.lineTo(k * w + w, 0);
        ctx.stroke();
      }
    }).texture,
    // Panah putih untuk alur kendaraan.
    flow: kit.canvasTexture(128, 64, (ctx, w, h) => {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.moveTo(w * 0.25, h * 0.12);
      ctx.lineTo(w * 0.62, h * 0.5);
      ctx.lineTo(w * 0.25, h * 0.88);
      ctx.lineTo(w * 0.4, h * 0.5);
      ctx.closePath();
      ctx.fill();
    }).texture,
    // Jalur evakuasi: pita merah bergaris putus dengan panah putih.
    evac: kit.canvasTexture(128, 64, (ctx, w, h) => {
      ctx.fillStyle = 'rgba(229,72,77,0.55)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(w * 0.3, h * 0.2);
      ctx.lineTo(w * 0.62, h * 0.5);
      ctx.lineTo(w * 0.3, h * 0.8);
      ctx.lineTo(w * 0.42, h * 0.5);
      ctx.closePath();
      ctx.fill();
    }).texture,
  };
  for (const t of Object.values(textures)) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
  }

  const m = {
    red: zoneMat(RED, 0.2),
    redCore: zoneMat(RED, 0.34),
    redWall: zoneMat(RED, 0.13),
    redEdge: zoneMat(RED, 0.9),
    redSoft: zoneMat(RED, 0.12),
    hatch: zoneMat(RED, 0.55, textures.hatch),
    flow: zoneMat(0xffffff, 0.9, textures.flow),
    evac: zoneMat(0xffffff, 0.95, textures.evac),
    yellow: zoneMat(YELLOW, 0.3),
    yellowEdge: zoneMat(YELLOW, 0.95),
    green: zoneMat(GREEN, 0.26),
    greenEdge: zoneMat(GREEN, 0.95),
    dashed: zoneMat(0x5b6168, 0.7),
    stall: zoneMat(0xffffff, 0.9),
  };
  const edge = { larangan: m.redEdge, terbatas: m.yellowEdge, rekomendasi: m.greenEdge } as const;
  const fillOf = { larangan: m.red, terbatas: m.yellow, rekomendasi: m.green } as const;

  // --- Zona dispenser: volume 0,45 m bersudut bulat + inti di sekitar pulau ----------------------
  const dz = roundedRect(ZONA_DISPENSER.r, ZONA_DISPENSER.radius);
  const vol = new THREE.ExtrudeGeometry(dz, { depth: ZONA_DISPENSER.tinggi, bevelEnabled: false, curveSegments: 24 });
  vol.rotateX(Math.PI / 2);
  const volMesh = new THREE.Mesh(vol, m.redWall);
  volMesh.position.y = G + ZONA_DISPENSER.tinggi;
  volMesh.renderOrder = 1;
  layer.add(volMesh);
  layer.add(flat(dz, m.red, G + 0.02));
  layer.add(ribbon(outlineOf(dz), 0.22, m.redEdge, G + ZONA_DISPENSER.tinggi + 0.01, true));
  layer.add(ribbon(outlineOf(dz), 0.22, m.redEdge, G + 0.03, true));
  for (const r of ISLAND_RECTS_PAD) layer.add(flat(roundedRect(r, 1.2), m.redCore, G + 0.025));

  // --- Jalur kendaraan: arsir merah + panah alur ------------------------------------------------
  for (const r of JALUR_KENDARAAN) layer.add(flat(roundedRect(r, 0.01), m.hatch, G + 0.018, 2.2));
  for (const line of ALUR) layer.add(ribbon(line, 1.6, m.flow, G + 0.04));

  // --- Tangki pendam, titik isi, area bongkar ---------------------------------------------------
  const tankOutline = outlineOf(roundedRect(TANGKI, 0.4));
  for (let i = 0; i < tankOutline.length - 1; i += 2) layer.add(ribbon([tankOutline[i], tankOutline[i + 1]], 0.14, m.dashed, G + 0.03));
  for (const [x, z] of [
    [-24.5, -31.3],
  ] as XZ[]) {
    const tex = kit.canvasTexture(512, 96, (ctx, w, h) => {
      ctx.fillStyle = '#5b6168';
      ctx.font = kit.font(700, 54);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TANGKI PENDAM', w / 2, h / 2);
    });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.2), new THREE.MeshBasicMaterial({ map: tex.texture, transparent: true, depthWrite: false }));
    label.rotation.x = -Math.PI / 2;
    label.position.set(x, G + 0.035, z);
    layer.add(label);
  }
  for (const { at, warna } of TITIK_ISI) {
    layer.add(flat(circle(at, RADIUS_ISI), m.redSoft, G + 0.022));
    kit.box(layer, [0.9, 0.06, 0.9], [at[0], G + 0.03, at[1]], mats.steel, 0.02);
    kit.cyl(layer, 0.14, 0.16, [at[0], G + 0.12, at[1]], new THREE.MeshStandardMaterial({ color: warna, roughness: 0.6 }), { segments: 16 });
  }
  layer.add(ribbon(outlineOf(roundedRect(rect4(TITIK_ISI.map((t) => t.at), RADIUS_ISI), RADIUS_ISI)), 0.18, m.redEdge, G + 0.03, true));
  layer.add(flat(roundedRect(AREA_BONGKAR, 0.3), m.hatch, G + 0.02, 1.4));
  layer.add(ribbon(outlineOf(roundedRect(AREA_BONGKAR, 0.3)), 0.14, m.redEdge, G + 0.03, true));

  // Pipa tangki → ventilasi (garis putus, di bawah tanah).
  const pipeLine: XZ[] = [
    [TANGKI.x0, -31.3],
    [-35.5, -31.3],
    [-35.5, -40.4],
  ];
  for (let i = 0; i < pipeLine.length - 1; i++) {
    const [a, b] = [pipeLine[i], pipeLine[i + 1]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 0; d < len; d += 1.2) {
      const t0 = d / len;
      const t1 = Math.min(1, (d + 0.6) / len);
      layer.add(ribbon([[a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]], 0.12, m.dashed, G + 0.03));
    }
  }

  // --- Pipa ventilasi dan bola zona uapnya ------------------------------------------------------
  const { pipa, tinggi, radius } = VENTILASI;
  for (const [x, z] of pipa) {
    kit.cyl(layer, 0.05, tinggi, [x, G + tinggi / 2, z], mats.steel, { segments: 10, ...cast });
    kit.cyl(layer, 0.09, 0.12, [x, G + tinggi + 0.04, z], mats.dark, { segments: 10 });
  }
  kit.box(layer, [2.2, 0.08, 0.08], [-35.5, G + 2.6, -41], mats.steel, 0);
  const vc: V3 = [-35.5, G + tinggi, -41];
  for (const [r, op] of [
    [radius, 0.12],
    [radius / 2, 0.22],
  ] as const) {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), zoneMat(RED, op));
    sphere.position.set(...vc);
    sphere.renderOrder = 4;
    layer.add(sphere);
  }
  layer.add(flat(circle([vc[0], vc[2]], radius), m.redSoft, G + 0.022));

  // --- Jalur evakuasi dan titik kumpul ----------------------------------------------------------
  for (const line of JALUR_EVAKUASI) layer.add(ribbon(line, 1.1, m.evac, G + 0.05));
  const tk = roundedRect(TITIK_KUMPUL.r, 0.5);
  layer.add(flat(tk, m.red, G + 0.03));
  layer.add(ribbon(outlineOf(tk), 0.16, m.redEdge, G + 0.04, true));

  // --- Segitiga pandang, zona per tingkat -------------------------------------------------------
  for (const tri of SEGITIGA_PANDANG) {
    const s = polygon(tri);
    layer.add(flat(s, m.yellow, G + 0.18));
    layer.add(ribbon([...tri, tri[0]], 0.14, m.yellowEdge, G + 0.19));
  }
  for (const { tingkat, r } of ZONA_TANAH) {
    const s = roundedRect(r, 0.5);
    const y = tingkat === 'rekomendasi' ? G + 0.035 : G + 0.03;
    layer.add(flat(s, fillOf[tingkat], y));
    layer.add(ribbon(outlineOf(s), 0.14, edge[tingkat], y + 0.005, true));
  }

  // Petak parkir.
  for (const z of PARKIR.petak) layer.add(ribbon([[PARKIR.r.x0, z], [PARKIR.r.x1, z]], 0.1, m.stall, G + 0.045));

  // --- Peralatan keselamatan --------------------------------------------------------------------
  const red = new THREE.MeshStandardMaterial({ color: 0xd7262e, roughness: 0.45 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.55 });
  const islandTop = G + ISLAND.height;
  // APAR di pulau pompa sudah ada di model SPBU; yang lain ditambahkan di sini.
  APAR.forEach(([x, z], i) => {
    const y = i < 6 ? islandTop : G;
    if (i >= 6) {
      kit.cyl(layer, 0.13, 0.6, [x, y + 0.3, z], red, { segments: 14, ...cast });
      kit.cyl(layer, 0.06, 0.1, [x, y + 0.65, z], mats.dark, { segments: 10 });
    }
    layer.add(flat(circle([x, z], 1), m.redSoft, y + 0.04));
  });
  for (const { at, hadap } of ESD) {
    const g = new THREE.Group();
    g.position.set(...at);
    g.rotation.y = hadap;
    kit.box(g, [0.34, 0.34, 0.12], [0, 0, 0.06], yellow, 0.02);
    const btn = kit.cyl(g, 0.09, 0.08, [0, 0, 0.16], red, { segments: 16 });
    btn.rotation.x = Math.PI / 2;
    layer.add(g);
    layer.add(flat(circle([at[0], at[2]], 1), m.redSoft, G + 0.04));
  }
  for (const { at, hadap, teks } of RAMBU) {
    const g = new THREE.Group();
    g.position.set(at[0], G, at[1]);
    g.rotation.y = hadap;
    kit.cyl(g, 0.05, 2.4, [-0.5, 1.2, 0], mats.steel, { segments: 8, ...cast });
    kit.cyl(g, 0.05, 2.4, [0.5, 1.2, 0], mats.steel, { segments: 8, ...cast });
    const tex = kit.canvasTexture(512, 384, (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d7262e';
      ctx.lineWidth = 22;
      ctx.strokeRect(11, 11, w - 22, h - 22);
      // Lingkaran larangan.
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(w / 2, 118, 70, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w / 2 - 50, 68);
      ctx.lineTo(w / 2 + 50, 168);
      ctx.stroke();
      ctx.fillStyle = '#101828';
      ctx.textAlign = 'center';
      ctx.font = kit.font(800, 46);
      ctx.fillText(teks[0], w / 2, 268);
      ctx.font = kit.font(600, 32);
      ctx.fillText(teks[1], w / 2, 326);
    });
    const face = new THREE.MeshStandardMaterial({ map: tex.texture, roughness: 0.6 });
    kit.box(g, [1.4, 1.05, 0.06], [0, 1.95, 0], mats.white, 0.01, cast);
    kit.panel(g, 1.34, 1.0, [0, 1.95, 0.035], face);
    layer.add(g);
    layer.add(flat(circle(at, 1), m.redSoft, G + 0.04));
  }

  // --- Mockup media yang direkomendasikan -------------------------------------------------------
  const adMat = (w: number, h: number, title: string, sub: string, bg = '#ffffff') => {
    const ratio = w / h;
    const H = 256;
    const W = Math.round(H * ratio);
    const tex = kit.canvasTexture(W, H, (ctx) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = TINGKAT.rekomendasi.warna;
      ctx.lineWidth = 14;
      ctx.setLineDash([26, 14]);
      ctx.strokeRect(10, 10, W - 20, H - 20);
      ctx.setLineDash([]);
      ctx.fillStyle = TINGKAT.rekomendasi.tegas;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = kit.font(800, Math.min(64, W / (title.length * 0.62)));
      ctx.fillText(title, W / 2, H * 0.44);
      ctx.fillStyle = '#475467';
      ctx.font = kit.font(600, Math.min(34, W / (sub.length * 0.6)));
      ctx.fillText(sub, W / 2, H * 0.72);
    });
    return new THREE.MeshStandardMaterial({ map: tex.texture, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex.texture, emissiveIntensity: 0.25 });
  };
  const board = (w: number, h: number, pos: V3, rotY: number, mat: THREE.Material, depth = 0.1) => {
    const g = new THREE.Group();
    g.position.set(...pos);
    g.rotation.y = rotY;
    kit.box(g, [w + 0.12, h + 0.12, depth], [0, 0, -depth / 2], mats.dark, 0.02, cast);
    kit.panel(g, w, h, [0, 0, 0.006], mat);
    layer.add(g);
    return g;
  };

  // A1 Billboard 8 × 4 m menghadap jalan, di depan gudang Bright Gas (taman depan tertutup tajuk trembesi).
  for (const x of [11.8, 17.4]) kit.cyl(layer, 0.22, 7.2, [x, G + 3.6, 14.0], mats.steel, { segments: 12, ...cast });
  board(8, 4, [14.6, G + 6.9, 14.2], 0, adMat(8, 4, 'RUANG IKLAN', 'Billboard 8 × 4 m · menghadap jalan'), 0.4);
  // A2 Fasad Bright Store: window graphic di kaca.
  for (const z of [-15.9, -9.4]) board(1.7, 1.5, [9.84, G + 1.55, z], -Math.PI / 2, adMat(1.7, 1.5, 'PROMO', 'window graphic', '#fff7f7'), 0.03);
  // A3 Layar digital di dalam toko, tergantung dari plafon.
  board(2.2, 1.24, [16.2, G + 2.55, -12.5], -Math.PI / 2, adMat(2.2, 1.24, 'LAYAR', 'di dalam toko', '#eef6ff'), 0.08);
  // A4 Display di meja kasir.
  board(0.6, 0.42, [12.3, G + 1.36, -6.5], -Math.PI / 2, adMat(0.6, 0.42, 'POS', 'kasir'), 0.05);
  // A5 Totem di tepi parkir.
  kit.box(layer, [0.3, 2.1, 0.8], [2.62, G + 1.05, -30.7], mats.white, 0.04, cast);
  board(0.7, 1.7, [2.45, G + 1.1, -30.7], -Math.PI / 2, adMat(0.7, 1.7, 'TOTEM', 'parkir'), 0.02);
  // A6 Poster di dinding toilet & musala.
  for (const x of [-13.7, -9.4]) board(0.9, 1.25, [x, G + 1.55, -35.93], 0, adMat(0.9, 1.25, 'POSTER', 'toilet'), 0.03);

  return layer;
}

/** Persegi pembungkus titik-titik, diperluas `d`. */
function rect4(points: XZ[], d: number): Rect {
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  return { x0: Math.min(...xs) - d, z0: Math.min(...zs) - d, x1: Math.max(...xs) + d, z1: Math.max(...zs) + d };
}
