import * as THREE from 'three';
import { buildCar } from '@/lib/station/build-station';
import type { MeshKit, Vec3 } from '@/lib/station/helpers';
import type { Materials } from '@/lib/station/materials';
import type { BagianHidup } from './kehidupan';
import { buildAvatar } from './player';
import {
  APRON,
  BENGKEL,
  BENGKEL_SPEC,
  BIG_TREES,
  BRIGHT_GAS,
  BTS_AT,
  CANOPY,
  DIRT_LOT,
  ENTRY_LANE,
  EXIT_LANE,
  FACE_ROT,
  FLAGS,
  GRAB,
  GROUND as G,
  ISLAND,
  ISLAND_ROWS,
  KOPKEN,
  LAHAN_KOSONG,
  LAWN,
  LPG3,
  LPG3_TENT,
  NITRO_BAY,
  NITROGEN,
  OFFICE,
  PANEL_ROOM,
  ANTREAN,
  PARKIR_MOBIL,
  PARKIR_MOTOR,
  PAVING,
  PUMP_BAYS,
  PYLON_AT,
  ZEBRA,
  ZONA_KIOS,
  ROAD,
  ROTIO,
  SHED,
  SIDEWALK,
  SITE,
  STORE,
  STORE_SPEC,
  TALL_TREES,
  TERAS,
  TOILET,
  TOMORO,
  TRUCK_AT,
  VEHICLES,
  rect,
  rectAt,
  rectToWorld,
  type Face,
  type Frame,
  type Rect,
  DISPENSER,
  DISPENSER_FACE,
  DISPENSER_SIDE,
  ISLAND_APAR_DX,
  type FaceRect,
} from './world';

/**
 * Dunia 3D SPBU COCO 31.137.01 Gandaria. Setiap bangunan dibangun di bingkai lokalnya (fasad
 * menghadap +z lokal, lihat world.ts) lalu diputar ke arah aslinya. Bentuk, warna, dan papan nama
 * mengikuti foto Street View 2024 dan foto lahan Brightspace.
 */

export interface RoadCar {
  group: THREE.Group;
  dir: 1 | -1;
  speed: number;
  start: number;
}

const BRAND = ['#ED1B2F', '#006CB8', '#ACC42A'];

const matte = (color: number, roughness = 0.8, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const decalOffset = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

function extraMaterials() {
  return {
    grass: matte(0x8fb04a, 0.97),
    lawn: matte(0x86a943, 0.97, decalOffset),
    dirt: matte(0xb89d78, 0.98),
    tile: matte(0xefebe3, 0.75),
    epoxy: matte(0x6f7883, 0.6),
    wood: matte(0xa0714f, 0.75),
    woodDark: matte(0x6b4a33, 0.8),
    glassClear: new THREE.MeshStandardMaterial({
      color: 0xc4dcea,
      roughness: 0.06,
      metalness: 0.1,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
    glassTint: matte(0x33414f, 0.15, { metalness: 0.4 }),
    gravel: matte(0xc9c0a9, 0.98, decalOffset),
    dash: matte(0xf2b51c, 0.7),
    teal: matte(0x2f8f83, 0.7),
    mustard: matte(0xd9a62e, 0.7),
    navy: matte(0x24408e, 0.6),
    pink: matte(0xe4579a, 0.55),
    lpgGreen: matte(0x6f9e3a, 0.55),
    lpgBlue: matte(0x2e6db4, 0.55),
    grabGreen: matte(0x00a95c, 0.7, { side: THREE.DoubleSide }),
    tomoro: matte(0xf26b1d, 0.6),
    kkRed: matte(0xd8232f, 0.6),
    rotio: matte(0xf0a020, 0.55),
    rotioGlow: matte(0xf5b02e, 0.5, { emissive: 0xf0a020, emissiveIntensity: 0.35 }),
    olimart: matte(0xd9302f, 0.6),
    bay: matte(0xb3313a, 0.85, decalOffset),
    wall: matte(0xf1f0ea, 0.9),
    roofMetal: matte(0xaab0b6, 0.55, { metalness: 0.3 }),
    roofDark: matte(0x5b6168, 0.7),
    roofBlue: matte(0x2f5fa8, 0.6),
    tank: matte(0x26292d, 0.6),
    gray: matte(0x8d949c, 0.7),
    concreteTop: matte(0xe2e1dc, 0.92),
    skin: matte(0xc69072, 0.8),
    skinDark: matte(0x8d5d42, 0.8),
    hair: matte(0x2a211c, 0.9),
    pants: matte(0x34495e, 0.85),
    shirts: [0xed1b2f, 0x006cb8, 0xf2f2ee, 0x2f8f83, 0xd9a62e, 0x6d5dd3, 0x3c3c3c, 0xe58fae].map((c) => matte(c, 0.85)),
    lamp: matte(0xfff6e0, 0.4, { emissive: 0xfff3d6, emissiveIntensity: 1.1 }),
    warm: matte(0xffe7bf, 0.5, { emissive: 0xffd9a0, emissiveIntensity: 0.45 }),
    screen: matte(0x16324f, 0.35, { emissive: 0x2a78d6, emissiveIntensity: 0.55 }),
    extinguisher: matte(0xd7262e, 0.45),
  };
}
type Extra = ReturnType<typeof extraMaterials>;

interface Ctx {
  kit: MeshKit;
  mats: Materials;
  M: Extra;
  root: THREE.Object3D;
  /** Bingkai lokal tempat `root` berada; null = koordinat dunia. */
  frame: Frame | null;
  colliders: Rect[];
  /** Material bersama logo resmi (diisi saat logo selesai dimuat). */
  logoMat: THREE.MeshStandardMaterial;
  logoHooks: Array<(logo: HTMLImageElement) => void>;
  /** Bagian yang digerakkan kehidupan.ts: tajuk pohon, bendera, orang yang berdiri. */
  hidup: BagianHidup;
}

/** Rintangan bagi pelanggan, ditulis dalam koordinat lokal bingkai aktif. */
function collide(c: Ctx, r: Rect) {
  c.colliders.push(c.frame ? rectToWorld(c.frame, r) : r);
}

/** Konteks baru di bingkai lokal sebuah bangunan. */
function enter(c: Ctx, f: Frame): Ctx {
  const g = new THREE.Group();
  g.position.set(f.at[0], 0, f.at[1]);
  g.rotation.y = FACE_ROT[f.face];
  c.root.add(g);
  return { ...c, root: g, frame: f };
}

function group(parent: THREE.Object3D, pos: Vec3, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(...pos);
  g.rotation.y = rotY;
  parent.add(g);
  return g;
}

// ---------------------------------------------------------------------------------------
// Tekstur & papan
// ---------------------------------------------------------------------------------------

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

type FontOf = (weight: number, size: number) => string;

function fitFont(ctx: CanvasRenderingContext2D, font: FontOf, text: string, weight: number, size: number, maxW: number) {
  let s = size;
  ctx.font = font(weight, s);
  while (ctx.measureText(text).width > maxW && s > 10) {
    s *= 0.92;
    ctx.font = font(weight, s);
  }
}

interface SignStyle {
  bg: string;
  fg: string;
  sub?: string;
  subFg?: string;
  stripes?: boolean;
  /** Huruf miring (Kopi Kenangan) atau serif (Roti'O). */
  font?: 'italic' | 'serif';
  /** Hati kecil di kanan teks (Kopi Kenangan). */
  heart?: string;
  glow?: number;
}

function fontOf(kit: MeshKit, style: SignStyle['font']): FontOf {
  if (style === 'italic') return (w, s) => `italic ${kit.font(w, s)}`;
  if (style === 'serif') return (w, s) => `${Math.min(w, 700)} ${s}px Georgia, 'Times New Roman', serif`;
  return (w, s) => kit.font(w, s);
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y - s * 0.1, x - s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x - s * 0.1, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x + s * 0.1, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 0.1, x, y, x, y + s * 0.35);
  ctx.fill();
}

/** Material papan bertuliskan teks yang otomatis mengecil agar muat. */
function signMat(kit: MeshKit, w: number, h: number, text: string, o: SignStyle) {
  const W = Math.min(1024, Math.max(256, Math.round(w * 240)));
  const H = Math.max(48, Math.min(1024, Math.round((W * h) / w)));
  const font = fontOf(kit, o.font);
  const { texture } = kit.canvasTexture(W, H, (ctx, cw, ch) => {
    ctx.fillStyle = o.bg;
    ctx.fillRect(0, 0, cw, ch);
    let band = 0;
    if (o.stripes) {
      band = Math.max(6, ch * 0.09);
      BRAND.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect((i * cw) / 3, ch - band, cw / 3 + 1, band);
      });
    }
    const area = ch - band;
    const heartW = o.heart ? area * 0.5 : 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = o.fg;
    fitFont(ctx, font, text, 800, o.sub ? area * 0.42 : area * 0.58, cw * 0.88 - heartW);
    const tx = cw / 2 - heartW / 2;
    ctx.fillText(text, tx, o.sub ? area * 0.38 : area / 2 + 2);
    if (o.heart) {
      const tw = ctx.measureText(text).width;
      drawHeart(ctx, tx + tw / 2 + heartW * 0.6, area * 0.22, area * 0.42, o.heart);
    }
    if (o.sub) {
      ctx.fillStyle = o.subFg ?? o.fg;
      fitFont(ctx, (wt, s) => kit.font(wt, s), o.sub, 600, area * 0.2, cw * 0.88);
      ctx.fillText(o.sub, cw / 2, area * 0.76);
    }
  });
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: o.glow ?? 0.16 });
}

function panel(c: Ctx, w: number, h: number, pos: Vec3, mat: THREE.Material, face: Face, parent: THREE.Object3D = c.root) {
  const m = c.kit.panel(parent, w, h, pos, mat);
  m.rotation.y = FACE_ROT[face];
  return m;
}

function sign(c: Ctx, w: number, h: number, pos: Vec3, face: Face, text: string, style: SignStyle, parent?: THREE.Object3D) {
  return panel(c, w, h, pos, signMat(c.kit, w, h, text, style), face, parent);
}

/** Logo resmi di atas pelat putih; lebar pelat menyesuaikan rasio logo saat dimuat. */
function logoPlate(c: Ctx, parent: THREE.Object3D, at: Vec3, face: Face, h: number, plate = true) {
  const g = group(parent, at, FACE_ROT[face]);
  const back = plate ? c.kit.box(g, [1, h + 0.2, 0.06], [0, 0, 0], c.mats.white, 0.02) : null;
  const logo = c.kit.panel(g, 1, h, [0, 0, 0.035], c.logoMat);
  c.logoHooks.push((img) => {
    const w = (h * img.naturalWidth) / img.naturalHeight;
    logo.scale.x = w;
    if (back) back.scale.x = w + 0.4;
  });
}

/** Rak berisi produk warna-warni (digambar, bukan model satu per satu). */
function productsMat(kit: MeshKit, seed: number, rows: number, bg = '#f4f2ee', glow = false, palette = ['#ED1B2F', '#006CB8', '#ACC42A', '#f2b51c', '#e4579a', '#2f8f83', '#f07a2a', '#6d5dd3', '#ffffff']) {
  const rnd = seeded(seed);
  const { texture } = kit.canvasTexture(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const rowH = h / rows;
    for (let r = 0; r < rows; r++) {
      const base = (r + 1) * rowH - 10;
      let x = 10;
      while (x < w - 30) {
        const pw = 22 + rnd() * 46;
        const ph = rowH * (0.45 + rnd() * 0.42);
        ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
        ctx.beginPath();
        ctx.roundRect(x, base - ph, pw, ph, 5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(x + 4, base - ph * 0.62, pw - 8, ph * 0.18);
        x += pw + 4 + rnd() * 6;
      }
      ctx.fillStyle = glow ? 'rgba(220,235,255,0.9)' : '#b9b5ac';
      ctx.fillRect(0, base, w, 10);
    }
  });
  return new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.7,
    ...(glow ? { emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.35 } : {}),
  });
}

function solarMat(kit: MeshKit) {
  const { texture } = kit.canvasTexture(512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#22406d');
    g.addColorStop(1, '#152a4a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(190,210,235,0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 12; i++) {
      ctx.beginPath();
      ctx.moveTo((i * w) / 12, 0);
      ctx.lineTo((i * w) / 12, h);
      ctx.stroke();
    }
    for (let i = 0; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (i * h) / 3);
      ctx.lineTo(w, (i * h) / 3);
      ctx.stroke();
    }
  });
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.25, metalness: 0.4 });
}

/** Tekstur jeruji (kerangkeng LPG, pagar gudang). */
function barsMat(kit: MeshKit, color: string, repeat: [number, number], bars = 10) {
  const { texture } = kit.canvasTexture(256, 256, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = color;
    for (let i = 0; i < bars; i++) ctx.fillRect((i * cw) / bars, 0, 7, ch);
    ctx.fillRect(0, 0, cw, 8);
    ctx.fillRect(0, ch / 2 - 4, cw, 8);
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeat);
  return new THREE.MeshStandardMaterial({ map: texture, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3 });
}

// ---------------------------------------------------------------------------------------
// Orang, kendaraan, pohon
// ---------------------------------------------------------------------------------------

/** Figur orang sederhana. Dibangun menghadap +z; `rotY` memutarnya. */
function person(c: Ctx, x: number, z: number, rotY: number, shirt: number, opts: { sit?: boolean; dark?: boolean; solid?: boolean; y?: number } = {}) {
  const { kit, M } = c;
  const g = group(c.root, [x, opts.y ?? G, z], rotY);
  const cast = { cast: true };
  const shirtMat = M.shirts[shirt % M.shirts.length];
  let hip = 0.84;
  if (opts.sit) {
    hip = 0.5;
    kit.box(g, [0.34, 0.15, 0.46], [0, 0.5, 0.16], M.pants, 0.06, cast);
    kit.box(g, [0.32, 0.46, 0.15], [0, 0.24, 0.36], M.pants, 0.05, cast);
  } else {
    kit.box(g, [0.15, 0.84, 0.2], [-0.09, 0.42, 0], M.pants, 0.05, cast);
    kit.box(g, [0.15, 0.84, 0.2], [0.09, 0.42, 0], M.pants, 0.05, cast);
  }
  kit.box(g, [0.42, 0.6, 0.25], [0, hip + 0.3, 0], shirtMat, 0.1, cast);
  for (const s of [-1, 1]) kit.box(g, [0.1, 0.56, 0.12], [s * 0.27, hip + 0.3, 0.02], shirtMat, 0.05, cast);
  const skin = opts.dark ? M.skinDark : M.skin;
  kit.cyl(g, 0.06, 0.1, [0, hip + 0.64, 0], skin, { segments: 10 });
  kit.blob(g, 0.15, [0, hip + 0.82, 0], skin, cast);
  const hair = kit.blob(g, 0.155, [0, hip + 0.88, -0.03], M.hair);
  hair.scale.set(1, 0.7, 1);
  if (opts.solid !== false) collide(c, rectAt(x, z, 0.55, 0.55));
  if (!opts.sit) c.hidup.orang.push(g);
  return g;
}

/** Sepeda motor menghadap +x lokal. */
function motorbike(c: Ctx, x: number, z: number, rotY: number, body: THREE.Material, solid = true) {
  const { kit, mats } = c;
  const g = group(c.root, [x, G, z], rotY);
  for (const wx of [-0.62, 0.62]) {
    const w = kit.cyl(g, 0.3, 0.1, [wx, 0.3, 0], mats.rubber, { cast: true, segments: 18 });
    w.rotation.x = Math.PI / 2;
    const hub = kit.cyl(g, 0.14, 0.12, [wx, 0.3, 0], mats.steel, { segments: 12 });
    hub.rotation.x = Math.PI / 2;
  }
  kit.box(g, [1.0, 0.32, 0.3], [0, 0.6, 0], body, 0.1, { cast: true });
  kit.box(g, [0.5, 0.36, 0.34], [0.38, 0.78, 0], body, 0.1, { cast: true });
  kit.box(g, [0.62, 0.1, 0.3], [-0.18, 0.84, 0], mats.dark, 0.04);
  const fork = kit.box(g, [0.06, 0.62, 0.06], [0.55, 0.62, 0], mats.steel, 0);
  fork.rotation.z = -0.35;
  kit.box(g, [0.06, 0.06, 0.66], [0.62, 1.0, 0], mats.dark, 0);
  kit.box(g, [0.06, 0.1, 0.14], [0.68, 0.86, 0], mats.headLight, 0.02);
  if (solid) {
    const along = Math.abs(Math.cos(rotY)) > 0.7;
    collide(c, rectAt(x, z, along ? 1.7 : 0.6, along ? 0.6 : 1.7));
  }
  return g;
}

function recolor(g: THREE.Group, color: number) {
  const body = g.children[0] as THREE.Mesh;
  (body.material as THREE.MeshStandardMaterial).color.setHex(color);
}

/** Mobil penumpang (menghadap +x lokal) dengan rintangannya. */
function car(c: Ctx, x: number, z: number, rotY: number, color: number, solid = true) {
  const rig = buildCar(c.kit, c.mats, []);
  recolor(rig.group, color);
  rig.group.position.set(x, G, z);
  rig.group.rotation.y = rotY;
  c.root.add(rig.group);
  if (solid) {
    const along = Math.abs(Math.cos(rotY)) > 0.7;
    collide(c, rectAt(x, z, along ? 3.1 : 1.45, along ? 1.45 : 3.1));
  }
  return rig.group;
}

/** Truk boks logistik (menghadap +x). */
function truck(c: Ctx, x: number, z: number) {
  const { kit, mats, M } = c;
  const g = group(c.root, [x, G, z]);
  const cast = { cast: true };
  const cab = matte(0x8bbf3f, 0.6);
  kit.box(g, [1.9, 1.9, 2.3], [3.0, 1.55, 0], cab, 0.12, cast);
  kit.box(g, [0.06, 0.8, 2.0], [3.96, 1.95, 0], M.glassTint, 0.02);
  kit.box(g, [0.2, 0.4, 2.3], [3.98, 0.75, 0], mats.dark, 0.04);
  kit.box(g, [6.0, 0.25, 2.2], [0.4, 0.72, 0], mats.dark, 0.02);
  kit.box(g, [5.8, 2.6, 2.4], [-0.75, 2.15, 0], matte(0xe9e7e2, 0.7), 0.05, cast);
  const { texture } = kit.canvasTexture(1024, 460, (ctx, w, h) => {
    ctx.fillStyle = '#e9e7e2';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d0202e';
    ctx.lineWidth = 46;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.5, w * 0.42, h * 0.18, -0.05, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c9c6bf';
    ctx.lineWidth = 3;
    for (let i = 1; i < 24; i++) {
      ctx.beginPath();
      ctx.moveTo((i * w) / 24, 0);
      ctx.lineTo((i * w) / 24, h);
      ctx.stroke();
    }
  });
  const side = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 });
  panel(c, 5.7, 2.5, [-0.75, 2.15, 1.205], side, '+z', g);
  panel(c, 5.7, 2.5, [-0.75, 2.15, -1.205], side, '-z', g);
  for (const wx of [-2.6, -1.5, 2.9])
    for (const s of [-1, 1]) {
      const w = kit.cyl(g, 0.48, 0.32, [wx, 0.48, s * 0.98], mats.rubber, { cast: true, segments: 18 });
      w.rotation.x = Math.PI / 2;
    }
  collide(c, rectAt(x + 0.4, z, 8.2, 2.5));
}

function bigTree(c: Ctx, x: number, z: number, s: number) {
  const { kit, mats } = c;
  const t = group(c.root, [x, G, z]);
  t.scale.setScalar(s);
  kit.cyl(t, 0.42, 3.6, [0, 1.8, 0], mats.trunk, { cast: true, radiusTop: 0.3, segments: 10 });
  for (const [a, tilt] of [
    [0.3, 0.7],
    [2.4, 0.8],
    [4.4, 0.65],
  ]) {
    const b = kit.cyl(t, 0.2, 3.4, [Math.cos(a) * 0.9, 4.4, Math.sin(a) * 0.9], mats.trunk, { cast: true, radiusTop: 0.12, segments: 8 });
    b.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
  }
  const crowns: Array<[number, number, number, number]> = [
    [0, 7.0, 0, 3.6],
    [3.2, 6.4, 1.2, 2.6],
    [-3.0, 6.5, -0.8, 2.8],
    [0.6, 6.6, 3.0, 2.5],
    [-0.8, 6.3, -3.2, 2.6],
    [2.4, 7.4, -2.4, 2.2],
    [-2.4, 7.3, 2.4, 2.2],
  ];
  crowns.forEach(([cx, cy, cz, r], i) => {
    const b = kit.blob(t, r, [cx, cy, cz], i % 2 ? mats.leafDark : mats.leaf, { cast: true });
    b.scale.y = 0.5;
    c.hidup.tajuk.push({ o: b, amp: 0.07 });
  });
  collide(c, rectAt(x, z, 0.9 * s, 0.9 * s));
}

function tallTree(c: Ctx, x: number, z: number, s = 1) {
  const { kit, mats } = c;
  const t = group(c.root, [x, G, z]);
  t.scale.setScalar(s);
  kit.cyl(t, 0.14, 2.2, [0, 1.1, 0], mats.trunk, { cast: true, segments: 8 });
  [
    [1.5, 2.6],
    [1.35, 3.8],
    [1.15, 5.0],
    [0.9, 6.1],
    [0.6, 7.0],
  ].forEach(([r, y], i) => {
    const b = kit.blob(t, r, [0, y, 0], i % 2 ? mats.leaf : mats.leafDark, { cast: true });
    b.scale.y = 0.9;
    c.hidup.tajuk.push({ o: b, amp: 0.011 * y });
  });
  collide(c, rectAt(x, z, 0.4, 0.4));
}

// ---------------------------------------------------------------------------------------
// Tanah, jalan, pagar
// ---------------------------------------------------------------------------------------

function slab(c: Ctx, r: Rect, top: THREE.Material, side: THREE.Material, h = 0.1) {
  const w = r.x1 - r.x0;
  const d = r.z1 - r.z0;
  const m = c.kit.box(c.root, [w, h, d], [(r.x0 + r.x1) / 2, G - h / 2, (r.z0 + r.z1) / 2], side, 0);
  m.material = [side, side, top, side, side, side];
  return m;
}

/** Salinan tekstur dengan pengulangan sendiri (satu gambar canvas dipakai bersama). */
function tiled(c: Ctx, base: THREE.Texture, rx: number, rz: number, color = 0xffffff, rough = 0.92) {
  const t = c.kit.track(base.clone());
  t.repeat.set(rx, rz);
  t.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ color, roughness: rough, map: t });
}

/** Butiran halus acak, agar permukaan luas tidak tampak seperti plastik polos. */
function butiran(ctx: CanvasRenderingContext2D, w: number, h: number, rnd: () => number, kuat: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * kuat;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

/** Bercak lembut yang menyambung di tepi tekstur, sehingga pengulangannya tidak bergaris. */
function bercak(ctx: CanvasRenderingContext2D, w: number, h: number, rnd: () => number, n: number, rMin: number, rMax: number, rgb: string, aMax: number) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = rMin + rnd() * (rMax - rMin);
    const a = aMax * (0.4 + rnd() * 0.6);
    for (const ox of [-w, 0, w])
      for (const oy of [-h, 0, h]) {
        const cx = x + ox;
        const cy = y + oy;
        if (cx + r < 0 || cx - r > w || cy + r < 0 || cy - r > h) continue;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `rgba(${rgb},${a})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      }
  }
}

/** Tekstur permukaan berulang: warna dasar, bercak gelap dan pudar, lalu butiran. */
function permukaan(kit: MeshKit, size: number, seed: number, dasar: string, gelap: [string, number], terang: [string, number], butir: number, lagi?: (ctx: CanvasRenderingContext2D, w: number, h: number, rnd: () => number) => void) {
  const t = kit.canvasTexture(size, size, (ctx, w, h) => {
    const rnd = seeded(seed);
    ctx.fillStyle = dasar;
    ctx.fillRect(0, 0, w, h);
    lagi?.(ctx, w, h, rnd);
    bercak(ctx, w, h, rnd, 24, w * 0.06, w * 0.2, gelap[0], gelap[1]);
    bercak(ctx, w, h, rnd, 16, w * 0.05, w * 0.16, terang[0], terang[1]);
    butiran(ctx, w, h, rnd, butir);
  });
  t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping;
  return t.texture;
}

function buildGround(c: Ctx) {
  const { kit, mats, M, root } = c;
  // Rumput, aspal, dan tanah bertekstur halus. Kontras rumput rendah dan polanya lebar (23 m di padang luar)
  // supaya pengulangannya tidak terbaca dari udara.
  const rumput = permukaan(kit, 512, 31, '#7d9856', ['58,80,40', 0.13], ['166,178,104', 0.1], 22);
  const aspal = permukaan(kit, 512, 23, '#5a5e64', ['22,23,26', 0.13], ['150,150,146', 0.07], 30);
  const tanah = permukaan(kit, 512, 47, '#b09674', ['98,78,54', 0.2], ['214,196,164', 0.16], 22);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), tiled(c, rumput, 30.4, 30.4, 0xffffff, 0.97));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  grass.receiveShadow = true;
  root.add(grass);

  // Beton pelataran berpetak 2 m dan paving blok.
  // Satu tekstur memuat 4 × 4 petak (8 m): tiap petak sedikit berbeda rona, dengan noda dan siar.
  const PETAK = 4;
  const beton = permukaan(kit, 1024, 11, '#d3d1ca', ['92,86,78', 0.085], ['255,253,246', 0.09], 15, (ctx, w, h, rnd) => {
    const s = w / PETAK;
    for (let i = 0; i < PETAK; i++)
      for (let j = 0; j < PETAK; j++) {
        const v = (rnd() - 0.5) * 0.11;
        ctx.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(70,64,56,${-v})`;
        ctx.fillRect(i * s, j * s, s, s);
      }
    ctx.lineCap = 'butt';
    for (let k = 0; k <= PETAK; k++) {
      ctx.strokeStyle = 'rgba(96,90,82,0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(k * s, 0);
      ctx.lineTo(k * s, h);
      ctx.moveTo(0, k * s);
      ctx.lineTo(w, k * s);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(k * s + 3, 0);
      ctx.lineTo(k * s + 3, h);
      ctx.moveTo(0, k * s + 3);
      ctx.lineTo(w, k * s + 3);
      ctx.stroke();
    }
  });
  for (const r of [APRON, ENTRY_LANE, EXIT_LANE]) slab(c, r, tiled(c, beton, (r.x1 - r.x0) / (2 * PETAK), (r.z1 - r.z0) / (2 * PETAK), 0xffffff, 0.9), mats.concreteSide);
  const paving = kit.canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b3aca1';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#8f887d';
    ctx.lineWidth = 4;
    for (let r = 0; r < 4; r++) {
      const y = (r * h) / 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      for (let k = 0; k < 3; k++) {
        const x = ((k + (r % 2) * 0.5) * w) / 2.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + h / 4);
        ctx.stroke();
      }
    }
  });
  paving.texture.wrapS = paving.texture.wrapT = THREE.RepeatWrapping;
  slab(c, PAVING, tiled(c, paving.texture, PAVING.x1 - PAVING.x0, PAVING.z1 - PAVING.z0, 0xffffff, 0.95), mats.concreteSide);

  // Tanah lahan belakang (Istana Kohinoor) dan petak taman sedikit lebih gelap.
  slab(c, DIRT_LOT, tiled(c, tanah, (DIRT_LOT.x1 - DIRT_LOT.x0) / 8, (DIRT_LOT.z1 - DIRT_LOT.z0) / 8, 0xffffff, 0.98), M.dirt, 0.06);
  const lawnMat = Object.assign(tiled(c, rumput, (LAWN.x1 - LAWN.x0) / 10, (LAWN.z1 - LAWN.z0) / 10, 0xf2f6ea, 0.97), decalOffset);
  kit.box(root, [LAWN.x1 - LAWN.x0, 0.02, LAWN.z1 - LAWN.z0], [(LAWN.x0 + LAWN.x1) / 2, -0.005, (LAWN.z0 + LAWN.z1) / 2], lawnMat, 0);

  // Kanstin hitam-putih di tepi taman dan jalur keluar, seperti di foto.
  const curbBase = kit.canvasTexture(128, 32, (ctx, w, h) => {
    ctx.fillStyle = '#26282b';
    ctx.fillRect(0, 0, w / 2, h);
    ctx.fillStyle = '#f2f1ec';
    ctx.fillRect(w / 2, 0, w / 2, h);
  });
  curbBase.texture.wrapS = curbBase.texture.wrapT = THREE.RepeatWrapping;
  const curbAlongZ = kit.canvasTexture(32, 128, (ctx, w, h) => {
    ctx.fillStyle = '#26282b';
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = '#f2f1ec';
    ctx.fillRect(0, h / 2, w, h / 2);
  });
  curbAlongZ.texture.wrapS = curbAlongZ.texture.wrapT = THREE.RepeatWrapping;
  const curb = (r: Rect) => {
    const alongX = r.x1 - r.x0 > r.z1 - r.z0;
    const len = alongX ? r.x1 - r.x0 : r.z1 - r.z0;
    const sideMat = tiled(c, curbBase.texture, len / 2, 1, 0xffffff, 0.8);
    const m = kit.box(root, [r.x1 - r.x0, 0.18, r.z1 - r.z0], [(r.x0 + r.x1) / 2, G + 0.06, (r.z0 + r.z1) / 2], sideMat, 0);
    if (!alongX) {
      const top = tiled(c, curbAlongZ.texture, 1, len / 2, 0xffffff, 0.8);
      m.material = [sideMat, sideMat, top, sideMat, sideMat, sideMat];
    }
  };
  curb(rect(LAWN.x0, LAWN.z0, LAWN.x1, LAWN.z0 + 0.25));
  curb(rect(LAWN.x0, LAWN.z0, LAWN.x0 + 0.25, LAWN.z1));
  curb(rect(LAWN.x1 - 0.25, LAWN.z0, LAWN.x1, LAWN.z1));
  curb(rect(EXIT_LANE.x1, PAVING.z1, EXIT_LANE.x1 + 0.25, SITE.z1));
  curb(rect(EXIT_LANE.x1, PAVING.z1, PAVING.x1, PAVING.z1 + 0.25));

  // Jl. Raya Jakarta–Bogor empat lajur.
  const roadD = ROAD.z1 - ROAD.z0;
  const mid = (ROAD.z0 + ROAD.z1) / 2;
  kit.box(root, [ROAD.x1 - ROAD.x0, 0.1, roadD], [0, G - 0.05, mid], tiled(c, aspal, (ROAD.x1 - ROAD.x0) / 6, roadD / 6, 0xffffff, 0.95), 0);
  for (const z of [(ROAD.lanes[0] + ROAD.lanes[1]) / 2, (ROAD.lanes[2] + ROAD.lanes[3]) / 2])
    for (let x = ROAD.x0 + 1; x < ROAD.x1; x += 5) kit.box(root, [2.4, 0.01, 0.13], [x, G + 0.005, z], mats.marking, 0);
  for (const z of [mid - 0.12, mid + 0.12, ROAD.z0 + 0.35, ROAD.z1 - 0.35]) kit.box(root, [ROAD.x1 - ROAD.x0, 0.01, 0.1], [0, G + 0.005, z], mats.marking, 0);

  // Trotoar dengan bukaan jalur masuk/keluar; seberang jalan: trotoar dan deretan ruko.
  const swD = SIDEWALK.z1 - SIDEWALK.z0;
  const swZ = (SIDEWALK.z0 + SIDEWALK.z1) / 2;
  for (const [a, b] of [
    [ROAD.x0, ENTRY_LANE.x0],
    [ENTRY_LANE.x1, EXIT_LANE.x0],
    [EXIT_LANE.x1, ROAD.x1],
  ])
    kit.box(root, [b - a, SIDEWALK.height, swD], [(a + b) / 2, G + SIDEWALK.height / 2 - 0.02, swZ], mats.curb, 0.03);
  for (const r of [ENTRY_LANE, EXIT_LANE]) kit.box(root, [r.x1 - r.x0, 0.1, swD], [(r.x0 + r.x1) / 2, G - 0.045, swZ], tiled(c, aspal, (r.x1 - r.x0) / 6, swD / 6, 0xffffff, 0.95), 0);
  kit.box(root, [ROAD.x1 - ROAD.x0, SIDEWALK.height, 2.4], [0, G + SIDEWALK.height / 2 - 0.02, ROAD.z1 + 1.2], mats.curb, 0.03);
  const rnd = seeded(7);
  const shopColors = [0xd9cbb2, 0xc7d3dc, 0xe8e1d2, 0xd6b9a4, 0xb9c4b0, 0xe2d7c3];
  for (let x = ROAD.x0 + 4; x < ROAD.x1 - 6; ) {
    const w = 5 + rnd() * 7;
    const h = 3.5 + rnd() * 6;
    const m = matte(shopColors[Math.floor(rnd() * shopColors.length)], 0.9);
    kit.box(root, [w - 0.4, h, 9], [x + w / 2, G + h / 2, ROAD.z1 + 7.4], m, 0.05, { cast: true });
    kit.box(root, [w - 0.6, 0.9, 0.2], [x + w / 2, G + 3.0, ROAD.z1 + 2.85], rnd() > 0.5 ? mats.red : mats.blue, 0.02);
    x += w;
  }

  // Lampu jalan di trotoar, menjorok ke jalan.
  for (const x of [-30, -12, 14, 26]) {
    kit.cyl(root, 0.09, 8, [x, G + 4, 15.5], mats.steel, { cast: true, segments: 10 });
    kit.box(root, [0.12, 0.1, 2.4], [x, G + 7.95, 16.6], mats.steel, 0.02);
    kit.box(root, [0.32, 0.08, 0.6], [x, G + 7.88, 17.7], M.lamp, 0.02);
    collide(c, rectAt(x, 15.5, 0.3, 0.3));
  }

  // Pagar tembok keliling (utara, timur, selatan).
  const wallTop = matte(0xc9c7c0, 0.9);
  const wall = (r: Rect) => {
    const w = r.x1 - r.x0;
    const d = r.z1 - r.z0;
    kit.box(root, [w, 2.4, d], [(r.x0 + r.x1) / 2, G + 1.2, (r.z0 + r.z1) / 2], M.wall, 0.02, { cast: true });
    kit.box(root, [w + 0.1, 0.12, d + 0.1], [(r.x0 + r.x1) / 2, G + 2.46, (r.z0 + r.z1) / 2], wallTop, 0.02);
    collide(c, r);
  };
  wall(rect(SITE.x0, SITE.z0 - 0.2, SITE.x1, SITE.z0));
  wall(rect(SITE.x0 - 0.2, SITE.z0, SITE.x0, SIDEWALK.z0 - 0.4));
  wall(rect(SITE.x1, SITE.z0, SITE.x1 + 0.2, SIDEWALK.z0 - 0.4));

  // Semak pagar di tepi taman dekat trotoar.
  const hedge = (x0: number, x1: number) => {
    kit.box(root, [x1 - x0, 0.75, 0.8], [(x0 + x1) / 2, G + 0.37, 14.4], c.mats.leaf, 0.25, { cast: true });
    collide(c, rect(x0, 14, x1, 14.8));
  };
  hedge(LAWN.x0 + 0.6, PYLON_AT[0] - 2);
  hedge(PYLON_AT[0] + 2, -11);
  hedge(-8, LAWN.x1 - 0.6);

  // Marka arah: MASUK, KELUAR, dan panah alur di bawah kanopi.
  const arrowTex = (label: string | null, down: boolean) =>
    kit.canvasTexture(512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      const ax = label ? 92 : w / 2;
      const pts = down
        ? [[ax, 230], [ax + 62, 148], [ax + 22, 148], [ax + 22, 26], [ax - 22, 26], [ax - 22, 148], [ax - 62, 148]]
        : [[ax, 26], [ax + 62, 108], [ax + 22, 108], [ax + 22, 230], [ax - 22, 230], [ax - 22, 108], [ax - 62, 108]];
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath();
      ctx.fill();
      if (label) {
        ctx.font = kit.font(800, 72);
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 180, h / 2 + 4);
      }
    }).texture;
  const decalMat = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, ...decalOffset });
  const masuk = decalMat(arrowTex('MASUK', false));
  const keluar = decalMat(arrowTex('KELUAR', true));
  const arrow = decalMat(arrowTex(null, false));
  kit.decal(root, 3.6, 1.8, [(ENTRY_LANE.x0 + ENTRY_LANE.x1) / 2, G + 0.004, 9], masuk);
  kit.decal(root, 3.6, 1.8, [(EXIT_LANE.x0 + EXIT_LANE.x1) / 2, G + 0.004, 9], keluar);
  const flow = (x: number, z: number, angle: number) => {
    const m = kit.decal(root, 2.4, 1.2, [x, G + 0.004, z], arrow);
    m.rotation.z = angle;
  };
  // Sudut rotasi decal: 0 = ke −z, −π/2 = ke +x, π = ke +z.
  for (const z of [-17.3, -12.5, -7.5, -2.8]) {
    flow(CANOPY.x0 - 3, z, -Math.PI / 2);
    flow(CANOPY.x1 + 3, z, -Math.PI / 2);
  }
  flow((ENTRY_LANE.x0 + ENTRY_LANE.x1) / 2, -8, 0);
  flow(-38, -24, -Math.PI / 2);
  flow(3.5, -6, -Math.PI * 0.75);
  flow(3.5, 3, Math.PI);

  // --- Tata letak tertata: zona kios, parkir bermarka, antrean, dan penyeberangan -------------
  {
    const r = ZONA_KIOS;
    const w = r.x1 - r.x0;
    const d = r.z1 - r.z0;
    kit.box(root, [w, 0.05, d], [(r.x0 + r.x1) / 2, G + 0.012, (r.z0 + r.z1) / 2], Object.assign(tiled(c, paving.texture, w, d, 0xffffff, 0.95), decalOffset), 0);
  }
  // Di atas beton terang marka putih nyaris tak terlihat, jadi petak parkir dan antrean memakai kuning.
  const garis = (x0: number, z0: number, x1: number, z1: number, tebal = 0.12, mat: THREE.Material = M.dash) => {
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    kit.box(root, alongX ? [Math.abs(x1 - x0), 0.01, tebal] : [tebal, 0.01, Math.abs(z1 - z0)], [(x0 + x1) / 2, G + 0.005, (z0 + z1) / 2], mat, 0);
  };
  for (const { r, n, sepanjang } of PARKIR_MOBIL) {
    if (sepanjang === 'x') {
      for (let i = 0; i <= n; i++) garis(r.x0 + ((r.x1 - r.x0) * i) / n, r.z0, r.x0 + ((r.x1 - r.x0) * i) / n, r.z1);
      garis(r.x0, r.z0, r.x1, r.z0);
    } else for (let i = 0; i <= n; i++) garis(r.x0, r.z0 + ((r.z1 - r.z0) * i) / n, r.x1, r.z0 + ((r.z1 - r.z0) * i) / n);
  }
  {
    const { r, jarak, z0, jumlah } = PARKIR_MOTOR;
    garis(r.x0, r.z0, r.x1, r.z0);
    garis(r.x0, r.z1, r.x1, r.z1);
    for (let i = 1; i < jumlah; i++) garis(r.x0 + 0.25, z0 + (i - 0.5) * jarak, r.x1, z0 + (i - 0.5) * jarak, 0.06);
    const label = decalMat(
      kit.canvasTexture(512, 96, (ctx, w, h) => {
        ctx.fillStyle = '#e2a312';
        ctx.font = kit.font(800, 62);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('PARKIR MOTOR', w / 2, h / 2 + 3);
      }).texture,
    );
    // Dibaca dari lajur kendaraan (menghadap deretan tenant).
    kit.decal(root, 3.6, 0.68, [r.x0 - 0.62, G + 0.004, (r.z0 + r.z1) / 2], label).rotation.z = -Math.PI / 2;
  }
  // Penyeberangan: alas cat gelap supaya garis putihnya kontras dengan beton.
  kit.box(root, [ZEBRA.x1 - ZEBRA.x0 + 0.3, 0.008, ZEBRA.lebar + 0.3], [(ZEBRA.x0 + ZEBRA.x1) / 2 - 0.1, G, ZEBRA.z], matte(0x6b7077, 0.9), 0);
  for (let x = ZEBRA.x0 + 0.25; x < ZEBRA.x1; x += 1) kit.box(root, [0.5, 0.012, ZEBRA.lebar], [x, G + 0.006, ZEBRA.z], mats.marking, 0);
  for (const { z } of ISLAND_ROWS) garis(ANTREAN.x0, z, ANTREAN.x1, z);

  // Bekas pakai: jejak ban memanjang di setiap lajur pompa dan noda oli di dekat dispenser.
  const jejakTex = kit.canvasTexture(256, 64, (ctx, w, h) => {
    // Dua jalur roda yang lembut; memudar di kedua ujung.
    for (const y of [h * 0.27, h * 0.73]) {
      const g = ctx.createLinearGradient(0, y - h * 0.16, 0, y + h * 0.16);
      g.addColorStop(0, 'rgba(40,37,34,0)');
      g.addColorStop(0.5, 'rgba(40,37,34,0.2)');
      g.addColorStop(1, 'rgba(40,37,34,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y - h * 0.16, w, h * 0.32);
    }
    ctx.globalCompositeOperation = 'destination-in';
    const f = ctx.createLinearGradient(0, 0, w, 0);
    f.addColorStop(0, 'rgba(0,0,0,0)');
    f.addColorStop(0.3, 'rgba(0,0,0,1)');
    f.addColorStop(0.7, 'rgba(0,0,0,1)');
    f.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = f;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }).texture;
  const nodaTex = [3, 9].map(
    (seed) =>
      kit.canvasTexture(256, 256, (ctx, w, h) => {
        const rnd = seeded(seed);
        for (let i = 0; i < 16; i++) {
          const a = rnd() * Math.PI * 2;
          const d = rnd() ** 1.6 * w * 0.3;
          const r = w * (0.03 + rnd() * 0.12);
          const x = w / 2 + Math.cos(a) * d;
          const y = h / 2 + Math.sin(a) * d * 0.7;
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, `rgba(24,22,20,${0.1 + rnd() * 0.16})`);
          g.addColorStop(0.6, 'rgba(24,22,20,0.04)');
          g.addColorStop(1, 'rgba(24,22,20,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
        }
      }).texture,
  );
  const bekas = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const jejak = bekas(jejakTex);
  const noda = nodaTex.map(bekas);
  const acak = seeded(19);
  for (const { r } of PUMP_BAYS) {
    const cx = (r.x0 + r.x1) / 2;
    const cz = (r.z0 + r.z1) / 2;
    kit.decal(root, r.x1 - r.x0 + 6, 1.9, [cx, G + 0.014, cz], jejak);
    for (const s of [-1, 1]) {
      const m = kit.decal(root, 1.5 + acak() * 1.1, 1.0 + acak() * 0.6, [cx + s * (1.2 + acak() * 1.2), G + 0.016, cz + (acak() - 0.5) * 0.5], noda[Math.floor(acak() * noda.length)]);
      m.rotation.z = acak() * Math.PI;
    }
  }
}

// ---------------------------------------------------------------------------------------
// Kanopi, pulau pompa, papan identitas
// ---------------------------------------------------------------------------------------

function buildCanopy(c: Ctx) {
  const { kit, mats, M } = c;
  const { x0, x1, z0, z1, clearance: Y, fascia: F } = CANOPY;
  const W = x1 - x0;
  const D = z1 - z0;
  const g = group(c.root, [(x0 + x1) / 2, G, (z0 + z1) / 2]);
  g.name = 'kanopi';
  const cast = { cast: true };
  // Plafon 1 cm di bawah fasia agar sisi bawahnya tidak berkedip (z-fighting).
  kit.box(g, [W, 0.1, D], [0, Y + 0.04, 0], mats.canopyUnderside, 0, cast);
  kit.box(g, [W + 0.3, F, D + 0.3], [0, Y + F / 2, 0], mats.white, 0.04, cast);
  const redH = F * 0.64;
  kit.box(g, [W + 0.36, redH, D + 0.36], [0, Y + F - redH / 2, 0], mats.red, 0.04);
  kit.box(g, [W + 0.33, 0.06, D + 0.33], [0, Y + F - redH - 0.05, 0], mats.blue, 0);
  kit.box(g, [W + 0.1, 0.08, D + 0.1], [0, Y + F + 0.04, 0], mats.column, 0.02);
  for (let i = 0; i < 7; i++) kit.box(g, [W - 2, 0.03, 0.22], [0, Y - 0.02, -D / 2 + (D * (i + 0.5)) / 7], M.lamp, 0);

  const ly = Y + F - redH / 2;
  const lh = redH * 0.62;
  for (const x of [-W / 4, W / 4]) {
    logoPlate(c, g, [x, ly, (D + 0.36) / 2 + 0.03], '+z', lh);
    logoPlate(c, g, [x, ly, -(D + 0.36) / 2 - 0.03], '-z', lh);
  }
  logoPlate(c, g, [(W + 0.36) / 2 + 0.03, ly, 0], '+x', lh);
  logoPlate(c, g, [-(W + 0.36) / 2 - 0.03, ly, 0], '-x', lh);
}

function headerMat(kit: MeshKit, no: number, products: string[]) {
  const { texture } = kit.canvasTexture(1024, 320, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ED1B2F';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(250, 0);
    ctx.lineTo(170, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = kit.font(800, 190);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(no), 100, h / 2 + 8);
    ctx.fillStyle = '#d0142b';
    ctx.textAlign = 'left';
    const lines = products.length;
    products.forEach((p, i) => {
      fitFont(ctx, (wt, s) => kit.font(wt, s), p, 800, 70, w - 330);
      ctx.fillText(p, 290, (h * (i + 0.5)) / lines + 4);
    });
    BRAND.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(w - 120 + i * 36, 18, 30, 30);
    });
  });
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.18 });
}

/** Dispenser di dunia, untuk lapisan BrightAds (pemilihan, konfigurasi digital). */
export interface DispenserRef {
  /** Nomor pulau + A (sisi −x) / B (sisi +x), mis. "3B". */
  id: string;
  pulau: number;
  /** Baris pulau dari depan (0) ke belakang (2). */
  baris: number;
  sisi: -1 | 1;
  x: number;
  z: number;
  /** Tinggi atas pulau (alas dispenser). */
  y: number;
  /** Produk di dua nozzle (kiri, kanan pengamat di muka +z). */
  grades: [string, string];
  group: THREE.Group;
}

function buildIslands(c: Ctx): DispenserRef[] {
  const { kit, mats, M, root } = c;
  const { length: L, depth: Dp, height: h, xs } = ISLAND;
  const top = G + h;
  const colH = CANOPY.clearance - h;
  const cast = { cast: true };
  const refs: DispenserRef[] = [];

  ISLAND_ROWS.forEach((row, baris) =>
    xs.forEach((x, k) => {
      const z = row.z;
      for (const s of [-1, 1]) kit.box(root, [L + 1.2, 0.01, 2.1], [x, G + 0.006, z + s * (Dp / 2 + 1.1)], M.bay, 0);
      kit.box(root, [L, h, Dp], [x, G + h / 2, z], mats.island, 0.06, cast);
      kit.box(root, [L + 0.02, 0.07, Dp + 0.02], [x, top - 0.06, z], mats.red, 0.02);
      kit.box(root, [0.5, colH, 0.5], [x, top + colH / 2, z], M.navy, 0.04, cast);
      const p = row.products;
      for (const s of [-1, 1] as const) {
        const grades: [string, string] = s < 0 ? [p[0], p[1]] : [p[1], p[2] ?? p[0]];
        const dx = x + s * DISPENSER.offset;
        const g = dispenser(c, dx, top, z, grades);
        refs.push({ id: `${row.nos[k]}${s < 0 ? 'A' : 'B'}`, pulau: row.nos[k], baris, sisi: s, x: dx, z, y: top, grades, group: g });
      }
      for (const end of [-1, 1]) {
        const bx = x + end * (L / 2 - 0.2);
        kit.cyl(root, 0.08, 0.7, [bx, top + 0.35, z], mats.white, { cast: true, segments: 12 });
        kit.cyl(root, 0.085, 0.16, [bx, top + 0.58, z], mats.red, { segments: 12 });
      }
      // APAR di setiap pulau, di antara dispenser kedua dan bollard.
      const ax = x + ISLAND_APAR_DX;
      kit.box(root, [0.34, 0.05, 0.34], [ax, top + 0.025, z], M.gray, 0.01);
      kit.cyl(root, 0.12, 0.56, [ax, top + 0.33, z], M.extinguisher, { cast: true, segments: 14 });
      kit.cyl(root, 0.05, 0.1, [ax, top + 0.66, z], mats.dark, { segments: 10 });
      // Papan nomor & produk di tiang, menghadap kendaraan yang datang dan pergi. Kotak lampu menjepit
      // tiang (lebih tebal dari tiang 0,5 m) sehingga kedua muka tulisan berada di luar tiang, tidak tertembus.
      const sg = group(root, [x, top + 3.1, z]);
      const tebal = 0.62;
      kit.box(sg, [tebal, 0.9, 2.7], [0, 0, 0], mats.white, 0.03, cast);
      const hm = headerMat(kit, row.nos[k], row.products);
      panel(c, 2.6, 0.82, [tebal / 2 + 0.005, 0, 0], hm, '+x', sg);
      panel(c, 2.6, 0.82, [-tebal / 2 - 0.005, 0, 0], hm, '-x', sg);
      collide(c, rectAt(x, z, L, Dp));
    }),
  );
  return refs;
}

const GRADE: Record<string, { short: string; color: string }> = {
  'PERTAMAX TURBO 98': { short: 'TURBO 98', color: '#d7192b' },
  'PERTAMAX 92': { short: 'PERTAMAX', color: '#1f5fbf' },
  'PERTAMINA DEX': { short: 'DEX', color: '#2b2f36' },
  DEXLITE: { short: 'DEXLITE', color: '#2f8f3a' },
};

/** Area detail di muka depan dispenser: v dari 0,42 sampai 1,60 m. */
const FACE_V0 = 0.42;
const FACE_V1 = 1.6;
const faceMats = new WeakMap<MeshKit, Map<string, THREE.Material>>();
const ventMats = new WeakMap<MeshKit, THREE.Material>();

/**
 * Detail muka depan dispenser yang harus tetap terlihat: indikator harga, label jenis BBM, segel tera
 * dan label sertifikasi, instruksi keselamatan, pelat tombol darurat, dan pintu akses perawatan.
 * Posisinya dari DISPENSER_FACE, sumber yang sama dengan uji tumpang-tindih BrightAds.
 */
function dispenserFaceMat(kit: MeshKit, grades: [string, string]) {
  let cache = faceMats.get(kit);
  if (!cache) faceMats.set(kit, (cache = new Map()));
  const key = grades.join('|');
  const hit = cache.get(key);
  if (hit) return hit;
  const { width: W } = DISPENSER;
  const CW = 384;
  const CH = Math.round((CW * (FACE_V1 - FACE_V0)) / W);
  const X = (u: number) => ((u + W / 2) / W) * CW;
  const Y = (v: number) => ((FACE_V1 - v) / (FACE_V1 - FACE_V0)) * CH;
  const box = (r: FaceRect) => [X(r.u0), Y(r.v1), X(r.u1) - X(r.u0), Y(r.v0) - Y(r.v1)] as const;
  const { texture } = kit.canvasTexture(CW, CH, (ctx) => {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Pintu akses perawatan.
    const [ax, ay, aw, ah] = box(DISPENSER_FACE.akses[0]);
    ctx.fillStyle = 'rgba(16,24,40,0.05)';
    ctx.fillRect(ax, ay, aw, ah);
    ctx.strokeStyle = '#aeb5bd';
    ctx.lineWidth = 3;
    ctx.strokeRect(ax + 1.5, ay + 1.5, aw - 3, ah - 3);
    ctx.fillStyle = '#8a929b';
    for (const fx of [0.08, 0.92]) {
      ctx.beginPath();
      ctx.arc(ax + aw * fx, ay + 12, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = kit.font(700, 11);
    ctx.fillText('AKSES SERVIS', ax + aw / 2, ay + ah - 12);
    // Label jenis BBM di atas nozzle.
    DISPENSER_FACE.jenis.forEach((r, i) => {
      const g = GRADE[grades[i]] ?? { short: grades[i], color: '#475467' };
      const [x, y, w, h] = box(r);
      ctx.fillStyle = g.color;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.font = kit.font(800, Math.min(24, (w / g.short.length) * 1.55));
      ctx.fillText(g.short, x + w / 2, y + h / 2 + 1);
    });
    // Indikator harga per liter (angka tidak ditampilkan: harga berubah berkala).
    {
      const [x, y, w, h] = box(DISPENSER_FACE.harga[0]);
      ctx.fillStyle = '#11161d';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ff6b5e';
      ctx.font = kit.font(700, 20);
      ctx.fillText('Rp/L  -.---', x + w / 2, y + h / 2 + 1);
    }
    // Segel tera dan label sertifikasi.
    {
      const [x, y, w, h] = box(DISPENSER_FACE.tera[0]);
      ctx.fillStyle = '#c9a227';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + 22, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b4fa0';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + 22, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 2, y + 48, w - 4, h - 50);
      ctx.strokeStyle = '#8a929b';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 48, w - 4, h - 50);
      ctx.fillStyle = '#101828';
      ctx.font = kit.font(800, 11);
      ctx.fillText('TERA', x + w / 2, y + 60);
      for (let k = 0; k < 4; k++) ctx.fillRect(x + 10, y + 72 + k * 10, w - 20, 3);
    }
    // Instruksi keselamatan.
    {
      const [x, y, w, h] = box(DISPENSER_FACE.instruksi[0]);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#d7192b';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
      ctx.beginPath();
      ctx.arc(x + w / 2, y + 22, 13, 0, Math.PI * 2);
      ctx.moveTo(x + w / 2 - 9, y + 13);
      ctx.lineTo(x + w / 2 + 9, y + 31);
      ctx.stroke();
      ctx.fillStyle = '#101828';
      ctx.font = kit.font(800, 9);
      ctx.fillText('MATIKAN', x + w / 2, y + 46);
      ctx.fillText('MESIN', x + w / 2, y + 57);
    }
    // Pelat tombol berhenti darurat (tombolnya silinder 3D di depannya).
    {
      const [x, y, w, h] = box(DISPENSER_FACE.esd[0]);
      ctx.fillStyle = '#f2c200';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#101828';
      ctx.font = kit.font(800, 9);
      ctx.fillText('DARURAT', x + w / 2, y + h - 7);
    }
    // Lubang untuk layar transaksi (panel layar terpisah di depannya).
    const [lx, ly, lw, lh] = box(DISPENSER_FACE.layar[0]);
    ctx.clearRect(lx, ly, lw, lh);
  });
  const mat = new THREE.MeshStandardMaterial({ map: texture, transparent: true, alphaTest: 0.5, roughness: 0.6 });
  cache.set(key, mat);
  return mat;
}

function ventilasiMat(kit: MeshKit) {
  const hit = ventMats.get(kit);
  if (hit) return hit;
  const { texture } = kit.canvasTexture(128, 96, (ctx, w, h) => {
    ctx.fillStyle = '#d5dade';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3a4048';
    for (let k = 0; k < 6; k++) ctx.fillRect(10, 10 + k * 13.5, w - 20, 6);
  });
  const mat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 });
  ventMats.set(kit, mat);
  return mat;
}

function dispenser(c: Ctx, x: number, y: number, z: number, grades: [string, string]) {
  const { kit, mats, M } = c;
  const g = group(c.root, [x, y, z]);
  g.name = 'dispenser';
  const { width: W, height: H, depth: D } = DISPENSER;
  kit.box(g, [W, H, D], [0, H / 2, 0], mats.white, 0.05, { cast: true });
  kit.box(g, [W + 0.02, 0.4, D + 0.02], [0, 0.2, 0], mats.green, 0.03);
  kit.box(g, [W + 0.02, 0.06, D + 0.02], [0, H - 0.3, 0], mats.blue, 0.01);
  kit.box(g, [W + 0.04, 0.26, D + 0.04], [0, H - 0.12, 0], mats.red, 0.04);
  const detail = dispenserFaceMat(kit, grades);
  const esd = DISPENSER_FACE.esd[0];
  const vr = DISPENSER_SIDE.ventilasi[0];
  for (const side of [1, -1]) {
    const face: Face = side > 0 ? '+z' : '-z';
    panel(c, 0.5, 0.34, [0, 1.38, side * (D / 2 + 0.004)], M.screen, face, g);
    panel(c, W, FACE_V1 - FACE_V0, [0, (FACE_V0 + FACE_V1) / 2, side * (D / 2 + 0.002)], detail, face, g);
    // Tombol darurat di kanan pengamat (pada muka −z, kanan pengamat = −x).
    const btn = kit.cyl(g, 0.034, 0.04, [(side * (esd.u0 + esd.u1)) / 2, (esd.v0 + esd.v1) / 2 + 0.01, side * (D / 2 + 0.02)], M.extinguisher, { segments: 14 });
    btn.rotation.x = Math.PI / 2;
    // Kisi ventilasi di bagian bawah muka samping.
    panel(c, vr.u1 - vr.u0, vr.v1 - vr.v0, [side * (W / 2 + 0.013), (vr.v0 + vr.v1) / 2, 0], ventilasiMat(kit), side > 0 ? '+x' : '-x', g);
    for (const end of [-1, 1]) {
      const hx = end * 0.32;
      kit.box(g, [0.12, 0.18, 0.08], [hx, 0.95, side * (D / 2 + 0.03)], mats.dark, 0.015);
      kit.tube(
        g,
        [
          [end * (W / 2 - 0.08), H - 0.35, side * (D / 2 - 0.04)],
          [end * (W / 2 + 0.08), H - 0.7, side * (D / 2 + 0.12)],
          [end * (W / 2 + 0.1), 0.45, side * (D / 2 + 0.22)],
          [hx + end * 0.1, 0.4, side * (D / 2 + 0.2)],
          [hx, 0.9, side * (D / 2 + 0.06)],
        ],
        0.022,
        mats.rubber,
      );
    }
  }
  return g;
}

function buildPylon(c: Ctx) {
  const { kit, mats } = c;
  const [px, pz] = PYLON_AT;
  const g = group(c.root, [px, G, pz]);
  const PW = 2.3;
  const PH = 8.6;
  kit.box(g, [3, 0.5, 1.3], [0, 0.25, 0], mats.concreteSide, 0.04, { cast: true });
  kit.box(g, [PW, PH, 0.6], [0, 0.5 + PH / 2, 0], mats.white, 0.06, { cast: true });
  let logo: HTMLImageElement | null = null;
  const face = kit.canvasTexture(512, 1914, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    if (logo) {
      const lw = w - 80;
      const lh = lw * (logo.naturalHeight / logo.naturalWidth);
      ctx.drawImage(logo, 40, 150 - lh / 2, lw, lh);
    }
    ctx.fillStyle = '#ACC42A';
    ctx.fillRect(0, 300, w, 420);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = kit.font(800, 120);
    ctx.fillText('SPBU', w / 2, 400);
    ctx.font = kit.font(800, 78);
    ctx.fillText('31.137.01', w / 2, 520);
    ctx.font = kit.font(700, 50);
    ctx.fillText('COCO Gandaria', w / 2, 630);
    ctx.fillStyle = '#ED1B2F';
    ctx.fillRect(0, 720, w, h - 720);
    const items = ['PERTAMAX TURBO', 'PERTAMAX', 'PERTAMINA DEX', 'DEXLITE'];
    items.forEach((p, i) => {
      const y = 790 + i * 250;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(34, y, w - 68, 190);
      ctx.fillStyle = '#d0142b';
      fitFont(ctx, (wt, s) => kit.font(wt, s), p, 800, 64, w - 120);
      ctx.fillText(p, w / 2, y + 95);
    });
    BRAND.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(56 + i * 140, h - 70, 120, 26);
    });
  });
  c.logoHooks.push((img) => {
    logo = img;
    face.redraw();
  });
  const fm = new THREE.MeshStandardMaterial({ map: face.texture, roughness: 0.7, emissive: 0xffffff, emissiveMap: face.texture, emissiveIntensity: 0.12 });
  panel(c, PW - 0.16, PH - 0.2, [0, 0.5 + PH / 2, 0.304], fm, '+z', g);
  panel(c, PW - 0.16, PH - 0.2, [0, 0.5 + PH / 2, -0.304], fm, '-z', g);
  collide(c, rectAt(px, pz, 3, 1.3));
}

// ---------------------------------------------------------------------------------------
// Deretan tenant (bingkai lokal: fasad di z = 0 menghadap +z, bangunan ke arah −z)
// ---------------------------------------------------------------------------------------

/** Dinding belakang, samping, lantai, dan atap datar sebuah unit. */
function shell(c: Ctx, W: number, D: number, H: number, floor: THREE.Material, roof = true) {
  const { kit, M } = c;
  const cast = { cast: true };
  const wall = 0.22;
  kit.box(c.root, [W - 0.1, 0.04, D - 0.1], [0, G + 0.02, -D / 2], floor, 0);
  kit.box(c.root, [W, H, wall], [0, G + H / 2, -D + wall / 2], M.wall, 0.02, cast);
  kit.box(c.root, [wall, H, D], [-W / 2 + wall / 2, G + H / 2, -D / 2], M.wall, 0.02, cast);
  kit.box(c.root, [wall, H, D], [W / 2 - wall / 2, G + H / 2, -D / 2], M.wall, 0.02, cast);
  if (roof) kit.box(c.root, [W + 0.1, 0.2, D + 0.2], [0, G + H + 0.1, -D / 2 + 0.05], c.mats.column, 0.03, cast);
}

/** Etalase kaca dari x = a ke b, dengan tiang tipis. */
function glassFront(c: Ctx, a: number, b: number, y0: number, y1: number, n: number, mullion: THREE.Material, z = -0.12) {
  const { kit, M } = c;
  const w = b - a;
  kit.box(c.root, [w, y1 - y0, 0.04], [(a + b) / 2, G + (y0 + y1) / 2, z], M.glassClear, 0);
  for (let i = 0; i <= n; i++) kit.box(c.root, [0.08, y1 - y0, 0.12], [a + (w * i) / n, G + (y0 + y1) / 2, z], mullion, 0);
  kit.box(c.root, [w, 0.08, 0.14], [(a + b) / 2, G + y1, z], mullion, 0);
}

function table(c: Ctx, x: number, z: number, chairs: number, mat: THREE.Material) {
  const { kit, mats, M } = c;
  kit.cyl(c.root, 0.38, 0.04, [x, G + 0.74, z], mat, { segments: 16 });
  kit.cyl(c.root, 0.04, 0.72, [x, G + 0.36, z], mats.steel, { segments: 8 });
  for (let k = 0; k < chairs; k++) {
    const a = (k / chairs) * Math.PI * 2 + 0.3;
    kit.cyl(c.root, 0.17, 0.45, [x + Math.cos(a) * 0.62, G + 0.225, z + Math.sin(a) * 0.62], M.woodDark, { segments: 10 });
  }
}

function buildOffice(c0: Ctx) {
  const c = enter(c0, OFFICE);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = OFFICE;
  const H = 4.0;
  const cast = { cast: true };
  shell(c, W, D, H, M.tile, false);
  // Fasad: kaca gelap, pintu, jam dinding, pita abu-abu di atas.
  kit.box(c.root, [W, 0.4, 0.22], [0, G + 0.2, -0.11], mats.concreteSide, 0.02);
  kit.box(c.root, [W - 0.3, 2.5, 0.06], [0, G + 1.65, -0.12], M.glassTint, 0);
  for (const x of [-W / 2 + 0.15, -1.2, 0.6, W / 2 - 0.15]) kit.box(c.root, [0.12, 2.5, 0.14], [x, G + 1.65, -0.1], mats.dark, 0);
  kit.box(c.root, [W + 0.1, 1.1, 0.4], [0, G + H - 0.55, -0.1], M.gray, 0.02, cast);
  const clock = kit.cyl(c.root, 0.22, 0.05, [-W / 2 + 0.7, G + 2.6, 0.03], mats.white, { segments: 20 });
  clock.rotation.x = Math.PI / 2;
  sign(c, 2.6, 0.42, [1.6, G + H - 0.55, 0.11], '+z', 'KANTOR SPBU', { bg: '#5b6168', fg: '#ffffff' });

  // Atap pelana seng dengan PLTS di kedua sisi, tandon air hitam, dan unit AC.
  const rise = 0.6;
  const a = Math.atan(rise / (D / 2));
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(D, 0);
  shape.lineTo(D / 2, rise);
  shape.closePath();
  const attic = new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: false });
  attic.rotateY(Math.PI / 2);
  attic.translate(-W / 2, 0, 0);
  const atticMesh = new THREE.Mesh(attic, M.wall);
  atticMesh.position.set(0, G + H, 0);
  atticMesh.castShadow = true;
  c.root.add(atticMesh);
  const solar = solarMat(kit);
  for (const s of [1, -1]) {
    const zc = -D / 2 + s * (D / 4);
    const slope = kit.box(c.root, [W + 0.5, 0.06, D / 2 + 0.5], [0, G + H + rise / 2, zc], M.roofMetal, 0, cast);
    slope.rotation.x = s * a;
    const pnl = kit.box(c.root, [W - 1.0, 0.05, D / 2 - 1.4], [0, G + H + rise / 2 + 0.13 * Math.cos(a), zc + s * 0.13 * Math.sin(a)], solar, 0, cast);
    pnl.rotation.x = s * a;
  }
  for (const x of [W / 2 - 0.9, W / 2 - 2.0]) kit.cyl(c.root, 0.5, 1.2, [x, G + H + 0.9, -D + 0.9], M.tank, { cast: true, segments: 18 });
  for (const x of [-W / 2 + 0.8, -W / 2 + 1.8]) kit.box(c.root, [0.8, 0.55, 0.35], [x, G + H + 0.5, -D + 0.6], mats.white, 0.04);
  collide(c, rect(-W / 2, -D, W / 2, 0));

  // 8Clean (cuci helm) dan lemari pajang di depan kantor.
  kit.box(c.root, [0.7, 1.7, 0.55], [1.9, G + 0.85, 0.5], matte(0x2e9c4f, 0.6), 0.04, cast);
  kit.box(c.root, [0.5, 0.36, 0.03], [1.9, G + 1.2, 0.79], M.screen, 0.01);
  sign(c, 0.68, 0.22, [1.9, G + 1.56, 0.785], '+z', '8CLEAN', { bg: '#ffffff', fg: '#1f7a3e' });
  kit.box(c.root, [0.55, 1.6, 0.45], [1.0, G + 0.8, 0.45], mats.white, 0.03, cast);
  kit.box(c.root, [0.4, 1.0, 0.02], [1.0, G + 1.0, 0.68], M.glassClear, 0);
  collide(c, rect(0.7, 0.2, 2.3, 0.8));
}

function buildBengkel(c0: Ctx) {
  const c = enter(c0, BENGKEL);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = BENGKEL;
  const { height: H, wall, open } = BENGKEL_SPEC;
  const cast = { cast: true };
  shell(c, W, D, H, M.epoxy);
  // Pilar kiri, bukaan bengkel di tengah, kaca display di kanan.
  kit.box(c.root, [open[0] + W / 2, 2.6, wall], [(-W / 2 + open[0]) / 2, G + 1.3, -wall / 2], c.mats.red, 0.02, cast);
  kit.box(c.root, [W / 2 - open[1], 0.4, wall], [(open[1] + W / 2) / 2, G + 0.2, -wall / 2], c.mats.red, 0.02);
  glassFront(c, open[1], W / 2, 0.4, 2.6, 2, c.mats.red);
  kit.box(c.root, [W + 0.2, H - 2.6, 0.4], [0, G + 2.6 + (H - 2.6) / 2, -0.1], c.mats.red, 0.03, cast);
  sign(c, 2.4, 0.4, [-1.6, G + 2.95, 0.105], '+z', 'SPBU 31.137.01', { bg: '#ED1B2F', fg: '#ffffff' });
  sign(c, open[1] - open[0], 0.42, [(open[0] + open[1]) / 2, G + 2.38, 0.05], '+z', 'GANTI OLI · SERVIS RINGAN · TUNE UP', { bg: '#f7dbe1', fg: '#b0142b' });
  // Papan merek di atas fasia.
  for (const [x, title, sub] of [
    [-1.45, 'Fastron', 'AUTO SERVICE'],
    [1.5, 'Enduro', 'MOTOR SERVICE'],
  ] as const) {
    kit.box(c.root, [2.7, 1.0, 0.12], [x, G + H + 0.35, 0.02], mats.white, 0.04, cast);
    sign(c, 2.6, 0.9, [x, G + H + 0.35, 0.085], '+z', title, { bg: '#ffffff', fg: '#d0142b', sub, subFg: '#d0142b' });
  }
  for (let i = 0; i < 2; i++) kit.box(c.root, [1.8, 0.03, 0.4], [0, G + H - 0.03, -2 - i * 3], M.lamp, 0);

  // Isi bengkel: motor di atas lift, mekanik, rak oli, ban.
  kit.box(c.root, [2.4, 0.42, 0.9], [-0.4, G + 0.21, -3.6], M.mustard, 0.03, cast);
  motorbike(c, -0.4, -3.6, 0, mats.red, false).position.y = G + 0.42;
  collide(c, rect(-1.6, -4.05, 0.8, -3.15));
  person(c, 0.7, -2.7, Math.PI * 1.15, 1);
  kit.box(c.root, [W - 1.2, 2.1, 0.5], [0, G + 1.05, -D + 0.5], mats.white, 0.02);
  panel(c, W - 1.4, 1.9, [0, G + 1.05, -D + 0.76], productsMat(kit, 41, 4, '#f6f4ef', false, ['#ED1B2F', '#f2b51c', '#1e1e1e', '#006CB8', '#c9c9c9']), '+z');
  collide(c, rect(-W / 2, -D, W / 2, -D + 0.8));
  kit.box(c.root, [0.6, 1.0, 1.4], [W / 2 - 0.55, G + 0.5, -5.8], mats.red, 0.03, cast);
  collide(c, rect(W / 2 - 0.9, -6.6, W / 2, -5.0));
  for (let i = 0; i < 4; i++) kit.cyl(c.root, 0.32, 0.2, [-W / 2 + 0.7, G + 0.1 + i * 0.21, -6.6], mats.rubber, { segments: 16, cast: true });
  collide(c, rectAt(-W / 2 + 0.7, -6.6, 0.75, 0.75));
  // Dinding samping & belakang, pilar dan kaca depan.
  collide(c, rect(-W / 2, -D, -W / 2 + wall, 0));
  collide(c, rect(W / 2 - wall, -D, W / 2, 0));
  collide(c, rect(-W / 2, -wall, open[0], 0));
  collide(c, rect(open[1], -wall, W / 2, 0));

  // Ramp motor dan papan A berdiri di depan.
  for (const x of [-0.9, 0.3]) {
    const r = kit.box(c.root, [0.7, 0.06, 0.9], [x, G + 0.1, 0.5], mats.dark, 0.01);
    r.rotation.x = 0.2;
  }
  const af = group(c.root, [-2.4, G, 1.2], 0.25);
  const board = kit.box(af, [0.9, 1.2, 0.04], [0, 0.75, 0.15], matte(0xf3e7a0, 0.7), 0.02, cast);
  board.rotation.x = -0.18;
  sign(c, 0.84, 1.1, [0, 0.76, 0.2], '+z', 'GANTI OLI', { bg: '#f6eca8', fg: '#b0142b', sub: 'Servis ringan · Tune up', subFg: '#5a4b10' }, af).rotation.x = -0.18;
  collide(c, rectAt(-2.4, 1.2, 0.9, 0.6));
}

function buildTomoro(c0: Ctx) {
  const c = enter(c0, TOMORO);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = TOMORO;
  const H = 3.7;
  const cast = { cast: true };
  shell(c, W, D, H, M.wood);
  kit.box(c.root, [0.4, 2.7, 0.3], [-W / 2 + 0.2, G + 1.35, -0.15], mats.red, 0.02, cast);
  kit.box(c.root, [W - 0.4, 0.3, 0.2], [0.2, G + 0.15, -0.1], mats.concreteSide, 0.02);
  glassFront(c, -W / 2 + 0.4, W / 2, 0.3, 2.7, 4, mats.dark);
  kit.box(c.root, [W + 0.1, H - 2.7, 0.35], [0, G + 2.7 + (H - 2.7) / 2, -0.12], mats.white, 0.02, cast);
  kit.box(c.root, [W - 0.6, 0.72, 0.14], [0.2, G + 3.2, 0.1], M.tomoro, 0.03);
  sign(c, W - 0.7, 0.62, [0.2, G + 3.2, 0.175], '+z', 'TOMORO COFFEE', { bg: '#f26b1d', fg: '#ffffff', glow: 0.3 });
  // Isi: meja bar, papan menu, meja kecil, barista.
  kit.box(c.root, [W - 1.2, 1.05, 0.7], [0, G + 0.52, -D + 1.6], mats.white, 0.03, cast);
  kit.box(c.root, [W - 1.1, 0.05, 0.8], [0, G + 1.07, -D + 1.6], M.wood, 0.02);
  panel(c, W - 1.0, 0.9, [0, G + 2.3, -D + 0.24], productsMat(kit, 61, 2, '#1f2328', true, ['#f26b1d', '#ffffff', '#d9c3a5']), '+z');
  person(c, 0.6, -D + 1.0, 0, 4, { solid: false });
  table(c, -1.0, -2.6, 2, mats.white);
  table(c, 1.1, -4.0, 2, mats.white);
  for (let i = 0; i < 2; i++) kit.box(c.root, [1.2, 0.03, 0.35], [0, G + H - 0.03, -2 - i * 3], M.warm, 0);
  collide(c, rect(-W / 2, -D, W / 2, 0));
}

function brightLogo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  const colors = ['#ED1B2F', '#006CB8', '#ACC42A', '#f2b51c'];
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((i * Math.PI) / 4);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.42, r * 0.13, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function buildStore(c0: Ctx) {
  const c = enter(c0, STORE);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = STORE;
  const { height: H, wall, door } = STORE_SPEC;
  const cast = { cast: true };
  const fasciaH = 1.1;
  const glassTop = H - fasciaH;

  kit.box(c.root, [W - 0.1, 0.04, D - 0.1], [0, G + 0.02, -D / 2], M.tile, 0);
  kit.box(c.root, [W, glassTop, wall], [0, G + glassTop / 2, -D + wall / 2], M.wall, 0.02, cast);
  kit.box(c.root, [wall, glassTop, D], [-W / 2 + wall / 2, G + glassTop / 2, -D / 2], M.wall, 0.02, cast);
  kit.box(c.root, [wall, glassTop, D], [W / 2 - wall / 2, G + glassTop / 2, -D / 2], M.wall, 0.02, cast);

  // Atap & fasia putih dengan sudut depan-kiri melengkung (ciri Bright Store di foto).
  const x0 = -W / 2 - 0.35;
  const x1 = W / 2 + 0.1;
  const zf = 0.85;
  const zb = -D - 0.1;
  const r = 2.2;
  const s = new THREE.Shape();
  s.moveTo(x0 + r, -zf);
  s.lineTo(x1, -zf);
  s.lineTo(x1, -zb);
  s.lineTo(x0, -zb);
  s.lineTo(x0, -zf + r);
  s.absarc(x0 + r, -zf + r, r, Math.PI, Math.PI * 1.5, false);
  const geo = new THREE.ExtrudeGeometry(s, { depth: fasciaH, bevelEnabled: false, curveSegments: 16 });
  geo.rotateX(-Math.PI / 2);
  const roof = new THREE.Mesh(geo, mats.white);
  roof.name = 'atap-bright-store';
  roof.position.y = G + glassTop;
  roof.castShadow = true;
  roof.receiveShadow = true;
  c.root.add(roof);

  // Etalase kaca dengan pintu terbuka dan pita merah.
  for (const [a, b] of [
    [-W / 2, door[0]],
    [door[1], W / 2],
  ]) {
    const w = b - a;
    kit.box(c.root, [w, 0.35, wall], [(a + b) / 2, G + 0.175, -wall / 2], M.gray, 0.02);
    glassFront(c, a, b, 0.35, glassTop, Math.max(1, Math.round(w / 1.8)), mats.white);
    kit.box(c.root, [w - 0.1, 0.12, 0.02], [(a + b) / 2, G + 1.15, -0.09], mats.red, 0);
  }
  kit.box(c.root, [door[1] - door[0], 0.1, 0.16], [(door[0] + door[1]) / 2, G + 2.45, -0.12], mats.white, 0);

  // Papan "BRIGHT Store" merah di atas fasia dan pelat "by PERTAMINA".
  const bar = kit.canvasTexture(1024, 96, (ctx, w, h) => {
    ctx.fillStyle = '#e4202f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, h * 0.42, w * 0.12, 4);
    ctx.fillRect(w * 0.86, h * 0.42, w * 0.14, 4);
    brightLogo(ctx, w * 0.2, h / 2, h * 0.62);
    ctx.font = kit.font(800, 56);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('BRIGHT', w * 0.3, h / 2 + 2);
    ctx.font = kit.font(500, 56);
    ctx.fillText('Store', w * 0.3 + ctx.measureText('BRIGHT ').width * 1.12, h / 2 + 2);
  });
  const barMat = new THREE.MeshStandardMaterial({ map: bar.texture, roughness: 0.6, emissive: 0xffffff, emissiveMap: bar.texture, emissiveIntensity: 0.2 });
  kit.box(c.root, [8, 0.75, 0.2], [0.6, G + H + 0.42, 0.55], mats.red, 0.08, cast);
  panel(c, 7.9, 0.74, [0.6, G + H + 0.42, 0.652], barMat, '+z');
  for (const x of [-2.8, 3.8]) kit.box(c.root, [0.08, 0.5, 0.08], [x, G + H + 0.05, 0.5], mats.steel, 0);
  sign(c, 2.2, 0.32, [3.3, G + glassTop + 0.35, zf + 0.004], '+z', 'by PERTAMINA', { bg: '#f4f4f2', fg: '#4b5563' });

  // Lampu plafon.
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) kit.box(c.root, [1.8, 0.03, 0.42], [-3.4 + i * 3.4, G + glassTop - 0.03, -2.2 - j * 3.4], M.lamp, 0);

  // Lemari pendingin di dinding belakang.
  kit.box(c.root, [8.6, 2.2, 0.7], [-0.7, G + 1.1, -D + wall + 0.35], mats.dark, 0.03);
  panel(c, 8.4, 1.9, [-0.7, G + 1.12, -D + wall + 0.71], productsMat(kit, 11, 5, '#1d2632', true), '+z');
  collide(c, rect(-5.0, -D, 3.6, -D + wall + 0.7));
  sign(c, 3.2, 0.5, [-0.7, G + 2.55, -D + wall + 0.01], '+z', 'Food & Beverages', { bg: '#ffffff', fg: '#d0142b' });

  // Dua gondola sejajar fasad.
  for (const [z, seed] of [
    [-4.3, 3],
    [-5.8, 7],
  ] as const) {
    kit.box(c.root, [4.2, 1.5, 0.6], [1.5, G + 0.75, z], mats.white, 0.03, cast);
    for (const x of [-0.6, 3.6]) kit.box(c.root, [0.16, 1.56, 0.64], [x, G + 0.78, z], mats.red, 0.03);
    const pm = productsMat(kit, seed, 3);
    panel(c, 4.1, 1.3, [1.5, G + 0.8, z + 0.305], pm, '+z');
    panel(c, 4.1, 1.3, [1.5, G + 0.8, z - 0.305], pm, '-z');
    collide(c, rect(-0.7, z - 0.32, 3.7, z + 0.32));
  }

  // Kasir di dinding kanan.
  kit.box(c.root, [0.7, 1.0, 2.4], [W / 2 - 1.1, G + 0.5, -2.8], mats.white, 0.04, cast);
  kit.box(c.root, [0.8, 0.06, 2.5], [W / 2 - 1.1, G + 1.03, -2.8], mats.red, 0.02);
  kit.box(c.root, [0.3, 0.3, 0.4], [W / 2 - 1.1, G + 1.21, -2.2], mats.dark, 0.03);
  panel(c, 2.4, 1.5, [W / 2 - wall - 0.01, G + 1.9, -2.8], productsMat(kit, 21, 4, '#ffffff'), '-x');
  person(c, W / 2 - 0.55, -2.8, -Math.PI / 2, 0, { solid: false });
  collide(c, rect(W / 2 - 1.5, -4.0, W / 2, -1.6));

  // Pojok kopi di dinding kiri belakang.
  kit.box(c.root, [0.7, 1.0, 2.2], [-W / 2 + 0.6, G + 0.5, -5.6], M.woodDark, 0.03, cast);
  kit.box(c.root, [0.45, 0.6, 0.5], [-W / 2 + 0.6, G + 1.3, -5.2], mats.steel, 0.05);
  sign(c, 2.0, 0.5, [-W / 2 + wall + 0.01, G + 2.3, -5.6], '+x', 'BRIGHT CAFÉ', { bg: '#1d2632', fg: '#ffffff' });
  collide(c, rect(-W / 2, -6.7, -W / 2 + 0.95, -4.5));

  // ATM BCA dan BSI di dinding kiri dekat pintu (data: "berada di dalam Bright Store").
  for (const [z, body, name, fg] of [
    [-1.6, 0x0c4da2, 'BCA', '#0c4da2'],
    [-3.0, 0x00a39d, 'BSI', '#00857f'],
  ] as const) {
    const g = group(c.root, [-W / 2 + 0.62, G, z], Math.PI / 2);
    kit.box(g, [1.0, 2.2, 0.15], [0, 1.1, -0.32], matte(body, 0.6), 0.03);
    kit.box(g, [0.82, 1.6, 0.62], [0, 0.8, 0], mats.dark, 0.04, cast);
    kit.box(g, [0.46, 0.34, 0.03], [0, 1.25, 0.32], M.screen, 0.01);
    kit.box(g, [0.34, 0.06, 0.2], [0, 0.95, 0.38], mats.steel, 0.01);
    sign(c, 0.9, 0.28, [0, 1.95, -0.24], '+z', name, { bg: '#ffffff', fg }, g);
    collide(c, rect(-W / 2, z - 0.55, -W / 2 + 1.0, z + 0.55));
  }
  // Pembeli di kasir, bukan di depan ATM: titik ATM dilihat dari arah pintu.
  person(c, W / 2 - 2.0, -2.8, Math.PI / 2, 2);

  // Meja dekat jendela.
  table(c, 2.6, -1.3, 2, mats.white);
  collide(c, rectAt(2.6, -1.3, 1.5, 1.5));

  // Dinding (kecuali pintu).
  collide(c, rect(-W / 2, -D, -W / 2 + wall, 0));
  collide(c, rect(W / 2 - wall, -D, W / 2, 0));
  collide(c, rect(-W / 2, -wall, door[0], 0));
  collide(c, rect(door[1], -wall, W / 2, 0));

  // seven wax: rak kecil semprotan di depan kaca, tempat sampah kuning, motor parkir.
  kit.box(c.root, [0.6, 0.9, 0.4], [4.4, G + 0.45, 0.4], mats.white, 0.03, cast);
  for (let i = 0; i < 4; i++) kit.cyl(c.root, 0.045, 0.24, [4.2 + i * 0.12, G + 1.02, 0.4], i % 2 ? mats.dark : M.mustard, { segments: 10 });
  sign(c, 0.56, 0.16, [4.4, G + 0.7, 0.605], '+z', 'seven wax', { bg: '#ffffff', fg: '#1d2632' });
  collide(c, rectAt(4.4, 0.4, 0.7, 0.5));
  kit.cyl(c.root, 0.28, 0.9, [-4.0, G + 0.45, 0.45], M.mustard, { segments: 12, cast: true });
  collide(c, rectAt(-4.0, 0.45, 0.6, 0.6));
  // Motor pelanggan di petak parkir bermarka (PARKIR_MOTOR), tidak lagi di depan pintu.
  [mats.dark, mats.red, M.navy, mats.dark].forEach((m, i) => motorbike(c, PARKIR_MOTOR.z0 + i * PARKIR_MOTOR.jarak - STORE.at[1], 1.9, Math.PI / 2 + (i % 2 ? 0.05 : -0.04), m));
}

function buildKopken(c0: Ctx) {
  const c = enter(c0, KOPKEN);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = KOPKEN;
  const H = 3.9;
  const cast = { cast: true };
  shell(c, W, D, H, M.tile);
  kit.box(c.root, [W, 0.3, 0.22], [0, G + 0.15, -0.11], mats.concreteSide, 0.02);
  glassFront(c, -W / 2, W / 2, 0.3, 2.65, 1, mats.white);
  for (const x of [-W / 2 + 0.25, -0.4, 2.2, W / 2 - 0.25]) kit.box(c.root, [0.5, 2.65, 0.3], [x, G + 1.325, -0.12], M.wall, 0.02, cast);
  kit.box(c.root, [W + 0.1, 0.35, 0.4], [0, G + 2.82, -0.1], M.gray, 0.02);
  kit.box(c.root, [W + 0.1, H - 3.0, 0.42], [0, G + 3.0 + (H - 3.0) / 2, -0.1], M.kkRed, 0.02, cast);
  sign(c, 4.6, 0.7, [0.8, G + 3.45, 0.115], '+z', 'kopi kenangan', { bg: '#d8232f', fg: '#ffffff', font: 'italic', heart: '#f7a9b8', glow: 0.22 });
  // Hiasan hati di kaca dan tempat duduk di dalam.
  const heart = kit.canvasTexture(128, 128, (ctx) => drawHeart(ctx, 64, 18, 96, '#e0344a'));
  panel(c, 0.7, 0.7, [1.0, G + 1.55, -0.09], new THREE.MeshStandardMaterial({ map: heart.texture, transparent: true, alphaTest: 0.3 }), '+z');
  kit.box(c.root, [W - 2, 1.05, 0.7], [0.4, G + 0.52, -D + 1.5], mats.white, 0.03, cast);
  panel(c, W - 2.2, 0.9, [0.4, G + 2.3, -D + 0.24], productsMat(kit, 71, 2, '#2b1d1a', true, ['#d8232f', '#ffffff', '#c9a27a']), '+z');
  person(c, 0.9, -D + 0.9, 0, 0, { solid: false });
  table(c, -2.4, -2.2, 3, M.wood);
  table(c, 2.6, -2.6, 2, M.wood);
  person(c, -2.4 + 0.62 * Math.cos(0.3), -2.2 + 0.62 * Math.sin(0.3), -Math.PI / 2 - 0.3, 5, { sit: true, solid: false });
  for (let i = 0; i < 3; i++) kit.box(c.root, [1.4, 0.03, 0.35], [-2.4 + i * 2.4, G + H - 0.03, -3], M.warm, 0);
  collide(c, rect(-W / 2, -D, W / 2, 0));
  kit.cyl(c.root, 0.28, 0.9, [-1.0, G + 0.45, 0.5], M.mustard, { segments: 12, cast: true });
  collide(c, rectAt(-1.0, 0.5, 0.6, 0.6));
  [mats.dark, M.navy, mats.red].forEach((m, i) => motorbike(c, PARKIR_MOTOR.z0 + (i + 4) * PARKIR_MOTOR.jarak - KOPKEN.at[1], 1.9, Math.PI / 2, m));
}

function buildPanelRoom(c0: Ctx) {
  const c = enter(c0, PANEL_ROOM);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = PANEL_ROOM;
  const H = 3.1;
  kit.box(c.root, [W, H, D], [0, G + H / 2, -D / 2], M.wall, 0.03, { cast: true });
  kit.box(c.root, [W + 0.06, 0.25, D + 0.06], [0, G + H - 0.35, -D / 2], mats.blue, 0.02);
  kit.box(c.root, [0.9, 2.0, 0.05], [-0.3, G + 1.0, 0.01], M.gray, 0.02);
  for (let i = 0; i < 4; i++) kit.box(c.root, [0.6, 0.04, 0.06], [0.6, G + 1.8 + i * 0.12, 0.02], mats.dark, 0);
  collide(c, rect(-W / 2, -D, W / 2, 0));
}

// ---------------------------------------------------------------------------------------
// LPG: pangkalan 3 kg dan gudang Bright Gas
// ---------------------------------------------------------------------------------------

function cylinders(c: Ctx, x0: number, x1: number, z: number, n: number, r: number, h: number, mat: THREE.Material, y = G + 0.1, layers = 1) {
  for (let l = 0; l < layers; l++)
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? (x0 + x1) / 2 : x0 + (i * (x1 - x0)) / (n - 1);
      c.kit.cyl(c.root, r, h, [x, y + l * (h + 0.05) + h / 2, z], mat, { cast: l === 0, segments: 12 });
    }
}

function buildLpg3(c0: Ctx) {
  const c = enter(c0, LPG3);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = LPG3;
  const H = 2.2;
  kit.box(c.root, [W + 0.1, 0.12, D + 0.1], [0, G + 0.06, -D / 2], mats.concreteSide, 0.02);
  for (const x of [-W / 2, 0, W / 2]) for (const z of [-D, 0]) kit.box(c.root, [0.07, H, 0.07], [x, G + H / 2, z], mats.white, 0);
  const roof = kit.box(c.root, [W + 0.3, 0.05, D + 0.4], [0, G + H + 0.08, -D / 2], M.roofMetal, 0, { cast: true });
  roof.rotation.x = 0.08;
  const bars = barsMat(kit, '#f2f2ee', [3, 1]);
  panel(c, W, H - 0.1, [0, G + H / 2, 0], bars, '+z');
  panel(c, W, H - 0.1, [0, G + H / 2, -D], bars, '+z');
  panel(c, D, H - 0.1, [-W / 2, G + H / 2, -D / 2], bars, '+x');
  panel(c, D, H - 0.1, [W / 2, G + H / 2, -D / 2], bars, '+x');
  for (const z of [-0.4, -1.0, -1.6]) cylinders(c, -W / 2 + 0.3, W / 2 - 0.3, z, 8, 0.15, 0.42, M.lpgGreen, G + 0.12, 2);
  sign(c, W, 0.42, [0, G + 1.4, 0.03], '+z', 'KIOS GAS PERTAMINA · ELPIJI 3 KG', { bg: '#ffffff', fg: '#0b4fa0', stripes: true });
  collide(c, rect(-W / 2, -D, W / 2, 0));

  const t = enter(c0, LPG3_TENT);
  const tw = LPG3_TENT.width;
  for (const x of [-tw / 2, tw / 2]) for (const z of [-tw, 0]) t.kit.cyl(t.root, 0.035, 2.2, [x, G + 1.1, z], mats.steel, { segments: 8 });
  const tent = new THREE.Mesh(new THREE.ConeGeometry(tw * 0.75, 0.8, 4).rotateY(Math.PI / 4), matte(0x2b62c6, 0.7, { side: THREE.DoubleSide }));
  tent.position.set(0, G + 2.6, -tw / 2);
  tent.castShadow = true;
  t.root.add(tent);
  kit.box(t.root, [1.2, 0.75, 0.6], [0, G + 0.375, -0.9], M.wood, 0.03);
  person(t, 0.1, -1.6, 0, 6, { sit: true });
  person(t, -0.7, -1.4, 0.4, 1, { sit: true, dark: true });
  collide(t, rect(-tw / 2, -tw, tw / 2, -0.5));
}

function buildBrightGas(c0: Ctx) {
  const c = enter(c0, BRIGHT_GAS);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = BRIGHT_GAS;
  const H = 3.4;
  const cast = { cast: true };
  kit.box(c.root, [W, 0.5, D], [0, G + 0.25, -D / 2], mats.concreteSide, 0.03, cast);
  kit.box(c.root, [W, H, 0.22], [0, G + 0.5 + H / 2, -D + 0.11], M.wall, 0.02, cast);
  for (const x of [-W / 2, 0, W / 2]) for (const z of [-D + 0.11, -D / 2, 0]) kit.box(c.root, [0.22, H, 0.22], [x, G + 0.5 + H / 2, z], mats.white, 0.02, cast);
  const bars = barsMat(kit, '#f4f4f0', [6, 1], 12);
  panel(c, W, H - 0.7, [0, G + 0.5 + (H - 0.7) / 2, 0], bars, '+z');
  panel(c, D, H - 0.7, [-W / 2, G + 0.5 + (H - 0.7) / 2, -D / 2], bars, '+x');
  panel(c, D, H - 0.7, [W / 2, G + 0.5 + (H - 0.7) / 2, -D / 2], bars, '+x');
  // Fasia putih dengan pita biru dan logo.
  kit.box(c.root, [W + 0.4, 0.8, D + 0.4], [0, G + 0.5 + H + 0.1, -D / 2], mats.white, 0.03, cast);
  kit.box(c.root, [W + 0.44, 0.18, D + 0.44], [0, G + 0.5 + H + 0.18, -D / 2], mats.blue, 0.02);
  logoPlate(c, c.root, [-W / 2 + 1.2, G + 0.5 + H - 0.08, 0.225], '+z', 0.3, false);
  // Isi gudang: tabung Bright Gas 5,5 kg (pink) dan 12 kg (biru).
  for (const [z, mat, r, h] of [
    [-1.2, M.pink, 0.17, 0.5],
    [-2.2, M.pink, 0.17, 0.5],
    [-3.4, M.lpgBlue, 0.2, 0.62],
    [-4.6, M.lpgBlue, 0.2, 0.62],
  ] as const)
    cylinders(c, -W / 2 + 0.6, W / 2 - 0.6, z, 12, r, h, mat, G + 0.5, 2);
  sign(c, 1.8, 0.7, [-1.6, G + 2.6, 0.03], '+z', 'Bright Gas', { bg: '#e4579a', fg: '#ffffff' });
  sign(c, 1.6, 0.4, [1.2, G + 2.6, 0.03], '+z', 'ALAT PELINDUNG DIRI', { bg: '#0b6fc0', fg: '#ffffff' });
  collide(c, rect(-W / 2, -D, W / 2, 0));

  // Papan tiang pink "Agen LPG Non Subsidi" di depan gudang.
  const px = W / 2 - 0.6;
  for (const x of [px - 0.6, px + 0.6]) kit.box(c.root, [0.12, 4.2, 0.12], [x, G + 2.1, 1.8], mats.white, 0.02, cast);
  const pinkSign = kit.canvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e4579a';
    ctx.beginPath();
    ctx.roundRect(70, 60, 116, 240, 40);
    ctx.fill();
    ctx.fillRect(108, 30, 40, 40);
    ctx.fillStyle = '#d6427f';
    ctx.fillRect(0, 330, w, h - 330);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = kit.font(800, 40);
    ctx.fillText('Agen LPG', w / 2, 400);
    ctx.fillText('NON SUBSIDI', w / 2, 450);
  });
  kit.box(c.root, [1.5, 2.8, 0.16], [px, G + 2.6, 1.8], mats.white, 0.03, cast);
  panel(c, 1.4, 2.7, [px, G + 2.6, 1.885], new THREE.MeshStandardMaterial({ map: pinkSign.texture, roughness: 0.6 }), '+z');
  collide(c, rectAt(px, 1.8, 1.5, 0.4));
}

function buildExitDecor(c: Ctx) {
  const { kit, mats } = c;
  // Tiang bendera Merah Putih dan Pertamina.
  FLAGS.forEach(([x, z], i) => {
    kit.cyl(c.root, 0.06, 9, [x, G + 4.5, z], mats.steel, { cast: true, segments: 10 });
    const flag = kit.canvasTexture(192, 128, (ctx, w, h) => {
      if (i === 0) {
        ctx.fillStyle = '#d7102b';
        ctx.fillRect(0, 0, w, h / 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, h / 2, w, h / 2);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        BRAND.forEach((col, k) => {
          ctx.fillStyle = col;
          ctx.fillRect(0, (k * h) / 3 + h * 0.12, w, h / 7);
        });
      }
    });
    const m = new THREE.MeshStandardMaterial({ map: flag.texture, side: THREE.DoubleSide, roughness: 0.8 });
    // Kain bersegmen (geometri sendiri per bendera) supaya bisa berkibar; sisi tiang di x lokal +0,75.
    const kain = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0, 14, 4), m);
    kain.position.set(x, G + 8.3, z + 0.78);
    kain.rotation.y = Math.PI / 2;
    kain.castShadow = true;
    c.root.add(kain);
    c.hidup.bendera.push(kain);
    collide(c, rectAt(x, z, 0.3, 0.3));
  });
  // Tiang angin & air radiator dan papan titik kumpul.
  kit.box(c.root, [0.35, 1.3, 0.35], [8.0, G + 0.65, 12.4], mats.white, 0.04, { cast: true });
  sign(c, 1.3, 0.4, [8.0, G + 1.55, 12.4], '-x', 'ANGIN · AIR RADIATOR', { bg: '#5b3fa0', fg: '#ffffff' });
  kit.cyl(c.root, 0.05, 2.4, [8.4, G + 1.2, 10.8], mats.steel, { segments: 8 });
  sign(c, 0.9, 1.0, [8.33, G + 2.2, 10.8], '-x', 'TITIK KUMPUL', { bg: '#1f8a4c', fg: '#ffffff' });
  collide(c, rectAt(8.0, 12.4, 0.5, 0.5));

  // Menara BTS (monopole) di belakang gudang dan tiang antena di belakang kantor.
  const [bx, bz] = BTS_AT;
  kit.cyl(c.root, 0.32, 30, [bx, G + 15, bz], c.M.gray, { cast: true, radiusTop: 0.22, segments: 14 });
  for (const y of [24, 27.5]) {
    kit.cyl(c.root, 1.1, 0.12, [bx, G + y, bz], mats.steel, { segments: 16 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      kit.box(c.root, [0.3, 1.5, 0.12], [bx + Math.cos(a) * 1.1, G + y + 0.9, bz + Math.sin(a) * 1.1], mats.white, 0.02);
    }
  }
  collide(c, rectAt(bx, bz, 1, 1));
  kit.cyl(c.root, 0.14, 24, [25, G + 12, -30], mats.steel, { cast: true, segments: 8 });
  const dish = kit.cyl(c.root, 0.5, 0.2, [25.4, G + 22, -30], mats.white, { segments: 16 });
  dish.rotation.z = Math.PI / 2;
}

// ---------------------------------------------------------------------------------------
// Booth Grab, kios nitrogen, Roti'O, petak kosong
// ---------------------------------------------------------------------------------------

function buildGrab(c0: Ctx) {
  const c = enter(c0, GRAB);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = GRAB;
  const legH = 2.3;
  for (const x of [-W / 2, W / 2]) for (const z of [-D, 0]) kit.cyl(c.root, 0.04, legH, [x, G + legH / 2, z], mats.white, { segments: 8 });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(W * 0.72, 1.1, 4).rotateY(Math.PI / 4), M.grabGreen);
  roof.position.set(0, G + legH + 0.55, -D / 2);
  roof.castShadow = true;
  c.root.add(roof);
  const val = signMat(kit, W, 0.4, 'Grab', { bg: '#00a95c', fg: '#ffffff' });
  for (const [pos, face] of [
    [[0, G + legH - 0.2, 0.01], '+z'],
    [[0, G + legH - 0.2, -D - 0.01], '-z'],
    [[W / 2 + 0.01, G + legH - 0.2, -D / 2], '+x'],
    [[-W / 2 - 0.01, G + legH - 0.2, -D / 2], '-x'],
  ] as const)
    panel(c, W, 0.4, pos as unknown as Vec3, val, face);
  panel(c, W, legH - 0.4, [0, G + (legH - 0.4) / 2, -D + 0.02], M.grabGreen, '+z');
  // Meja pendaftaran, kursi, banner gulung.
  kit.box(c.root, [1.2, 0.8, 0.55], [0, G + 0.4, -1.4], mats.white, 0.02, { cast: true });
  sign(c, 1.15, 0.7, [0, G + 0.42, -1.12], '+z', 'Daftar Mitra GrabCar', { bg: '#00a95c', fg: '#ffffff', sub: 'Akun langsung aktif', subFg: '#e6fff1' });
  kit.box(c.root, [0.36, 0.25, 0.26], [0.2, G + 0.92, -1.45], mats.dark, 0.02);
  person(c, 0.1, -2.2, 0, 3, { sit: true });
  for (const x of [-0.4, 0.4]) kit.cyl(c.root, 0.17, 0.45, [x, G + 0.225, -0.6], M.teal, { segments: 10 });
  for (const [x, text, bg] of [
    [-W / 2 + 0.35, 'Daftar jadi Mitra Grab', '#0aa1a8'],
    [W / 2 - 0.35, 'GrabCar', '#00a95c'],
  ] as const) {
    kit.box(c.root, [0.62, 0.08, 0.22], [x, G + 0.04, -0.4], mats.steel, 0.02);
    sign(c, 0.6, 1.8, [x, G + 0.98, -0.4], '+z', text, { bg, fg: '#ffffff' });
  }
  collide(c, rect(-W / 2, -D, W / 2, -0.3));
}

function buildNitrogen(c0: Ctx) {
  const c = enter(c0, NITROGEN);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = NITROGEN;
  const H = 2.5;
  const cast = { cast: true };
  kit.box(c.root, [W + 0.3, 0.16, D + 0.3], [0, G + 0.08, -D / 2], mats.white, 0.02, cast);
  kit.box(c.root, [W, H, 0.12], [0, G + 0.16 + H / 2, -D + 0.06], M.olimart, 0.02, cast);
  for (const s of [-1, 1]) kit.box(c.root, [0.5, H, D], [s * (W / 2 - 0.25), G + 0.16 + H / 2, -D / 2], M.olimart, 0.02, cast);
  kit.box(c.root, [W + 0.5, 0.2, D + 0.5], [0, G + 0.16 + H + 0.1, -D / 2 + 0.1], mats.white, 0.03, cast);
  kit.box(c.root, [1.9, 0.55, 0.3], [0, G + H + 0.6, -0.1], mats.white, 0.04, cast);
  sign(c, 1.8, 0.5, [0, G + H + 0.6, 0.055], '+z', 'bright OliMart', { bg: '#ffffff', fg: '#d0142b' });
  sign(c, 1.3, 0.32, [0, G + 2.2, -D + 0.13], '+z', 'green nitrogen', { bg: '#d0142b', fg: '#ffffff' });
  sign(c, 0.48, 1.3, [-W / 2 + 0.25, G + 1.4, 0.005], '+z', 'Manfaat nitrogen', { bg: '#c7252b', fg: '#ffffff' });
  for (const x of [-0.35, 0.35]) {
    kit.box(c.root, [0.5, 1.2, 0.4], [x, G + 0.76, -0.6], M.gray, 0.04, cast);
    kit.box(c.root, [0.3, 0.2, 0.02], [x, G + 1.1, -0.39], M.screen, 0.01);
  }
  kit.tube(c.root, [[0.35, G + 0.8, -0.38], [0.6, G + 0.3, 0.2], [1.2, G + 0.12, 1.0], [2.2, G + 0.15, 1.6]], 0.025, mats.rubber);
  person(c, -W / 2 - 0.5, 0.4, Math.PI * 0.6, 7);
  collide(c, rect(-W / 2 - 0.15, -D - 0.15, W / 2 + 0.15, 0.15));
  // Orang duduk di rumput di belakang kios (seperti di foto).
  person(c, 0.4, -3.5, Math.PI * 0.2, 1, { sit: true, dark: true });
  person(c, 1.2, -3.2, Math.PI * 0.9, 6, { sit: true });
  // Ban serep di tepi lajur.
  const tire = kit.cyl(c.root, 0.3, 0.2, [-1.6, G + 0.1, 0.7], mats.rubber, { segments: 16 });
  tire.castShadow = true;
}

function buildRotio(c0: Ctx) {
  const c = enter(c0, ROTIO);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = ROTIO;
  const H = 2.6;
  const cast = { cast: true };
  kit.box(c.root, [W + 0.3, 0.2, D + 0.3], [0, G + 0.1, -D / 2], mats.white, 0.02, cast);
  kit.box(c.root, [W, H, 0.15], [0, G + 0.2 + H / 2, -D + 0.08], M.tile, 0.02, cast);
  for (const x of [-W / 2 + 0.12, 0, W / 2 - 0.12]) kit.box(c.root, [0.22, H, 0.22], [x, G + 0.2 + H / 2, -0.15], M.rotio, 0.02, cast);
  for (const s of [-1, 1]) kit.box(c.root, [0.15, H, D], [s * (W / 2 - 0.08), G + 0.2 + H / 2, -D / 2], M.rotio, 0.02, cast);
  // Atap seng oranye dan kotak papan nama besar yang menyala.
  const awning = kit.box(c.root, [W + 0.5, 0.06, D + 0.7], [0, G + 0.2 + H + 0.08, -D / 2 + 0.3], M.rotio, 0, cast);
  awning.rotation.x = 0.06;
  kit.box(c.root, [W, 1.25, 0.6], [0, G + 0.2 + H + 0.75, -0.9], M.rotioGlow, 0.03, cast);
  sign(c, W - 0.2, 1.1, [0, G + 0.2 + H + 0.75, -0.595], '+z', "Roti'O", { bg: '#f2a71e', fg: '#ffffff', font: 'serif', glow: 0.45 });
  for (const x of [-1.8, -0.6, 0.6, 1.8]) kit.box(c.root, [0.18, 0.1, 0.18], [x, G + 0.2 + H + 1.45, -0.7], mats.dark, 0.02);
  // Meja layan berpanel kayu, layar menu, oven, lemari pendingin.
  kit.box(c.root, [W - 0.4, 1.05, 0.5], [0, G + 0.72, -0.5], M.wood, 0.02, cast);
  kit.box(c.root, [W - 0.3, 0.05, 0.6], [0, G + 1.27, -0.5], mats.white, 0.02);
  for (const x of [-1.3, 0, 1.3]) kit.box(c.root, [1.1, 0.6, 0.04], [x, G + 2.3, -D + 0.18], M.screen, 0.01);
  kit.box(c.root, [0.9, 1.1, 0.6], [1.6, G + 0.75, -D + 0.5], mats.steel, 0.04);
  kit.box(c.root, [0.6, 1.4, 0.6], [-2.0, G + 0.9, -D + 0.5], mats.white, 0.04);
  for (let i = 0; i < 2; i++) kit.box(c.root, [1.6, 0.03, 0.3], [-1.2 + i * 2.4, G + 0.2 + H - 0.03, -1.4], M.warm, 0);
  person(c, -0.4, -1.4, 0, 4, { solid: false, y: G + 0.2 });
  person(c, 0.6, 0.6, Math.PI, 1);
  person(c, -0.4, 0.75, Math.PI * 1.1, 2, { dark: true });
  collide(c, rect(-W / 2 - 0.15, -D - 0.15, W / 2 + 0.15, 0));
}

function buildLahanKosong(c: Ctx): THREE.Group {
  const { kit, mats, M, root } = c;
  const { x0, x1, z0, z1 } = LAHAN_KOSONG;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  kit.box(root, [x1 - x0, 0.02, z1 - z0], [cx, G - 0.004, cz], M.gravel, 0);
  const dash = 0.6;
  for (let x = x0; x < x1 - 0.1; x += dash * 2)
    for (const z of [z0, z1]) kit.box(root, [dash, 0.012, 0.12], [x + dash / 2, G + 0.012, z], M.dash, 0);
  for (let z = z0; z < z1 - 0.1; z += dash * 2) for (const x of [x0, x1]) kit.box(root, [0.12, 0.012, dash], [x, G + 0.012, z + dash / 2], M.dash, 0);
  for (const x of [x0, x1])
    for (const z of [z0, z1]) {
      kit.cyl(root, 0.05, 0.7, [x, G + 0.35, z], M.woodDark, { segments: 6 });
      kit.cyl(root, 0.06, 0.12, [x, G + 0.72, z], M.dash, { segments: 6 });
    }
  // Papan "lahan tersedia" menghadap jalur keluar. Papan dan garis bayangan kios satu grup,
  // agar bisa diturunkan saat gerai baru berdiri (video simulasi).
  const papan = new THREE.Group();
  papan.name = 'lahan-tersedia-papan';
  root.add(papan);
  const sx = x1 - 0.5;
  for (const z of [cz - 1.1, cz + 1.1]) kit.box(papan, [0.1, 2.4, 0.1], [sx, G + 1.2, z], mats.steel, 0, { cast: true });
  kit.box(papan, [0.08, 1.2, 2.6], [sx, G + 1.85, cz], mats.white, 0.02, { cast: true });
  sign(c, 2.5, 1.1, [sx + 0.045, G + 1.85, cz], '+x', 'LAHAN TERSEDIA', { bg: '#ffffff', fg: '#0d2b4d', sub: 'Untuk mitra NFR berikutnya', subFg: '#d0142b', stripes: true }, papan);
  collide(c, rectAt(sx, cz, 0.3, 2.6));
  // Garis bayangan kios yang bisa berdiri di sini.
  const ghostMat = new THREE.LineDashedMaterial({ color: 0x006cb8, dashSize: 0.35, gapSize: 0.22 });
  for (const [w, h, d, x] of [
    [2.6, 2.5, 2.4, cx - 1.4],
    [1.8, 2.2, 1.8, cx + 1.6],
  ]) {
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
    const lines = new THREE.LineSegments(geo, ghostMat);
    lines.computeLineDistances();
    lines.position.set(x, G + h / 2, cz);
    papan.add(lines);
  }
  return papan;
}

// ---------------------------------------------------------------------------------------
// Gerai mitra baru di lahan OU-012 (hanya untuk video simulasi BrightMatch; tersembunyi di simulasi biasa)
// ---------------------------------------------------------------------------------------

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeBack = (t: number) => {
  const k = 1.70158;
  return 1 + (k + 1) * (t - 1) ** 3 + k * (t - 1) ** 2;
};

/**
 * Kios kopi & roti fiktif (5,2 × 2,5 m) di petak LAHAN_KOSONG, menghadap pulau pompa (−z).
 * `set(p)` 0..1: papan "lahan tersedia" turun, badan kios naik, papan nama muncul, lalu lampu dan pengunjung.
 */
function buildGeraiBaru(c0: Ctx, papan: THREE.Group) {
  const { x0, x1, z0, z1 } = LAHAN_KOSONG;
  const root = group(c0.root, [(x0 + x1) / 2 + 0.2, 0, (z0 + z1) / 2], 0);
  root.name = 'gerai-baru-ou-012';
  root.visible = false;
  const c: Ctx = { ...c0, root, frame: null, colliders: [] };
  const { kit, mats, M } = c;
  const cast = { cast: true };
  const green = matte(0x1f5e45, 0.6);
  const cream = matte(0xf4ead8, 0.75);
  const W = 5.2;
  const D = 2.5;
  const H = 2.6;
  const front = -D / 2;

  // Badan kios: dinding belakang dan samping, atap, meja layan, isi dapur.
  const body = group(root, [0, G, 0]);
  kit.box(body, [W + 0.2, 0.18, D + 0.2], [0, 0.09, 0], mats.white, 0.02, cast);
  kit.box(body, [W, H, 0.14], [0, 0.18 + H / 2, D / 2 - 0.07], cream, 0.02, cast);
  for (const s of [-1, 1]) kit.box(body, [0.16, H, D], [s * (W / 2 - 0.08), 0.18 + H / 2, 0], green, 0.02, cast);
  kit.box(body, [W, 0.5, 0.16], [0, 0.18 + H - 0.25, front + 0.08], green, 0.02, cast);
  kit.box(body, [W + 0.2, 0.14, D + 0.3], [0, 0.18 + H + 0.07, 0], mats.white, 0.02, cast);
  kit.box(body, [W - 0.32, 1.05, 0.5], [0, 0.18 + 0.52, front + 0.3], M.wood, 0.02, cast);
  kit.box(body, [W - 0.2, 0.05, 0.62], [0, 0.18 + 1.07, front + 0.3], mats.white, 0.01);
  kit.box(body, [1.0, 0.5, 0.45], [-1.4, 0.18 + 1.35, front + 0.3], mats.steel, 0.03); // mesin kopi
  kit.box(body, [1.4, 0.55, 0.45], [1.1, 0.18 + 1.37, front + 0.3], M.warm, 0.03); // etalase roti
  for (const x of [-1.5, 0, 1.5]) kit.box(body, [1.2, 0.55, 0.04], [x, 0.18 + 2.0, D / 2 - 0.16], M.screen, 0.01);
  kit.box(body, [0.8, 1.6, 0.55], [2.0, 0.18 + 0.8, D / 2 - 0.4], mats.steel, 0.04);
  person({ ...c, root: body }, -0.3, 0.45, Math.PI, 3, { solid: false, y: 0.18 });

  // Papan nama dan kanopi kain: muncul sesudah badan kios berdiri.
  const top = group(root, [0, G + 0.18 + H, front]);
  const awning = kit.box(top, [W + 0.4, 0.05, 1.1], [0, -0.55, -0.45], green, 0, cast);
  awning.rotation.x = 0.22;
  kit.box(top, [3.9, 0.9, 0.3], [0, 0.6, 0.25], mats.white, 0.03, cast);
  const name = sign(c, 3.8, 0.82, [0, 0.6, 0.095], '-z', 'KOPI · ROTI', { bg: '#1f5e45', fg: '#ffffff', sub: 'Gerai mitra baru', subFg: '#f4ead8', glow: 0 }, top);
  const side = sign(c, 2.0, 0.55, [W / 2 + 0.01, -0.35, D / 2], '+x', 'KOPI · ROTI', { bg: '#1f5e45', fg: '#ffffff', glow: 0 }, top);
  const glowMats = [name.material, side.material] as THREE.MeshStandardMaterial[];
  for (const m of glowMats) m.userData.dinamis = true;

  // Pelengkap: papan menu berdiri, dua meja tinggi, pengunjung.
  const extras = group(root, [0, 0, 0]);
  kit.box(extras, [0.65, 0.95, 0.05], [-W / 2 + 0.2, G + 0.6, front - 0.9], M.screen, 0.02, cast);
  for (const x of [-0.9, 1.3]) {
    kit.cyl(extras, 0.04, 1.05, [x, G + 0.52, front - 1.35], mats.steel, { segments: 8 });
    kit.cyl(extras, 0.32, 0.04, [x, G + 1.06, front - 1.35], mats.white, { segments: 18 });
  }
  const ce: Ctx = { ...c, root: extras };
  person(ce, 0.5, front - 0.75, 0, 1, { solid: false });
  person(ce, -0.9, front - 1.75, Math.PI * 0.15, 5, { solid: false });
  person(ce, 1.65, front - 1.7, -Math.PI * 0.35, 2, { solid: false, dark: true });

  const set = (p: number) => {
    const down = span(p, 0, 0.14);
    papan.visible = down < 1;
    papan.scale.set(1, Math.max(0.001, 1 - easeOut(down)), 1);
    root.visible = p > 0.1;
    body.scale.set(1, Math.max(0.001, easeOut(span(p, 0.1, 0.55))), 1);
    const pop = span(p, 0.5, 0.75);
    top.visible = pop > 0;
    top.scale.setScalar(Math.max(0.001, easeBack(pop)));
    for (const m of glowMats) m.emissiveIntensity = 0.55 * span(p, 0.75, 0.9);
    const e = span(p, 0.8, 0.95);
    extras.visible = e > 0;
    extras.scale.setScalar(Math.max(0.001, easeOut(e)));
  };
  set(0);
  return { set, materials: [green, cream, ...glowMats] };
}

// ---------------------------------------------------------------------------------------
// Belakang SPBU: toilet & musala, area tangki
// ---------------------------------------------------------------------------------------

function buildToilet(c0: Ctx) {
  const c = enter(c0, TOILET);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = TOILET;
  const H = 3.2;
  const cast = { cast: true };
  kit.box(c.root, [W, H, D], [0, G + H / 2, -D / 2], M.wall, 0.03, cast);
  kit.box(c.root, [W + 0.8, 0.25, D + 1.4], [0, G + H + 0.12, -D / 2 + 0.5], M.roofDark, 0.03, cast);
  const green = matte(0x1f8a5c, 0.6);
  for (const [x, label] of [
    [-4.2, 'TOILET PRIA'],
    [-1.6, 'TOILET WANITA'],
    [2.2, 'MUSALA'],
  ] as const) {
    kit.box(c.root, [1.1, 2.1, 0.06], [x, G + 1.05, 0.03], green, 0.02);
    kit.box(c.root, [0.06, 0.22, 0.06], [x + 0.4, G + 1.05, 0.08], mats.steel, 0);
    sign(c, 1.9, 0.42, [x, G + 2.55, 0.01], '+z', label, { bg: '#1f8a5c', fg: '#ffffff' });
  }
  for (const x of [-5.4, 0.3, 4.6]) kit.box(c.root, [1.0, 0.35, 0.05], [x, G + 2.5, 0.03], M.gray, 0.01);
  kit.box(c.root, [1.4, 0.4, 0.35], [3.9, G + 0.2, 0.3], M.wood, 0.02);
  collide(c, rect(-W / 2, -D, W / 2, 0));
  collide(c, rectAt(3.9, 0.3, 1.5, 0.45));
}

function buildShed(c0: Ctx) {
  const c = enter(c0, SHED);
  const { kit, mats, M } = c;
  const { width: W, depth: D } = SHED;
  const H = 3.6;
  for (const x of [-W / 2 + 0.2, W / 2 - 0.2]) for (const z of [-D + 0.2, -0.2]) kit.box(c.root, [0.25, H, 0.25], [x, G + H / 2, z], M.wall, 0.02, { cast: true });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4), M.roofBlue);
  roof.scale.set(W + 0.8, 1.1, D + 0.8);
  roof.position.set(0, G + H + 0.55, -D / 2);
  roof.castShadow = true;
  c.root.add(roof);
  kit.box(c.root, [W + 0.6, 0.3, D + 0.6], [0, G + H, -D / 2], M.roofBlue, 0.02);
  const fence = barsMat(kit, '#c9ced4', [5, 1], 14);
  panel(c, W, 1.2, [0, G + 0.6, 0], fence, '+z');
  for (const [x, h] of [
    [-1.6, 1.4],
    [0.2, 2.0],
  ]) kit.box(c.root, [1.2, h, 1.0], [x, G + h / 2, -D / 2], M.gray, 0.04, { cast: true });
  kit.cyl(c.root, 0.35, 2.2, [2.0, G + 1.1, -D / 2], mats.white, { segments: 14, cast: true });
  kit.tube(c.root, [[-1.6, G + 1.4, -D / 2], [-0.6, G + 2.2, -D / 2 - 0.4], [0.2, G + 2.0, -D / 2]], 0.05, M.mustard);
  collide(c, rect(-W / 2, -D, W / 2, 0));
}

// ---------------------------------------------------------------------------------------
// Lalu lintas jalan
// ---------------------------------------------------------------------------------------

function buildRoadCars(c: Ctx): RoadCar[] {
  const specs: Array<{ color: number; lane: number; speed: number; start: number }> = [
    // Lajur tepi (0) dipakai mobil pelanggan yang masuk dan keluar SPBU (kehidupan.ts).
    { color: 0x3b8fd9, lane: 3, speed: 10.5, start: 20 },
    { color: 0xd8dde3, lane: 1, speed: 12, start: 0 },
    { color: 0x2b2f36, lane: 1, speed: 11, start: 140 },
    { color: 0x3b8fd9, lane: 2, speed: 9.5, start: 60 },
    { color: 0xb8322f, lane: 3, speed: 12.5, start: 110 },
    { color: 0xeef1f4, lane: 2, speed: 10.5, start: 200 },
  ];
  return specs.map((s) => {
    const dir = ROAD.dirs[s.lane] as 1 | -1;
    const g = car(c, 0, ROAD.lanes[s.lane], dir === 1 ? 0 : Math.PI, s.color, false);
    return { group: g, dir, speed: s.speed, start: s.start };
  });
}

// ---------------------------------------------------------------------------------------

/** Membangun seluruh dunia simulasi beserta rintangan pejalan kakinya. */
export function buildWorld(kit: MeshKit, mats: Materials) {
  const root = new THREE.Group();
  root.name = 'spbu-31-137-01';
  const M = extraMaterials();
  const logoMat = new THREE.MeshStandardMaterial({ transparent: true, alphaTest: 0.05, roughness: 0.7, visible: false });
  const c: Ctx = { kit, mats, M, root, frame: null, colliders: [], logoMat, logoHooks: [], hidup: { tajuk: [], bendera: [], orang: [] } };
  // Palet simulasi: hijau daun diredam (lebih zaitun, tidak menyala) supaya merah Pertamina jadi aksen.
  // Hanya salinan material milik adegan ini yang diubah; palet bersama di lib/station tetap.
  mats.leaf.color.set(0x6f9442);
  mats.leafDark.color.set(0x55793a);

  buildGround(c);
  buildCanopy(c);
  const dispensers = buildIslands(c);
  buildPylon(c);
  buildOffice(c);
  buildBengkel(c);
  buildTomoro(c);
  buildStore(c);
  buildKopken(c);
  buildPanelRoom(c);
  buildLpg3(c);
  buildBrightGas(c);
  buildExitDecor(c);
  buildGrab(c);
  buildNitrogen(c);
  buildRotio(c);
  const papanLahan = buildLahanKosong(c);
  const geraiBaru = buildGeraiBaru(c, papanLahan);
  buildToilet(c);
  buildShed(c);

  // Teras di depan deretan tenant.
  kit.box(root, [TERAS.x1 - TERAS.x0, 0.16, TERAS.z1 - TERAS.z0], [(TERAS.x0 + TERAS.x1) / 2, G + 0.06, (TERAS.z0 + TERAS.z1) / 2], mats.concreteSide, 0.02);

  // Kendaraan: mobil pelanggan, petugas, truk, mobil di lajur nitrogen dan di depan bengkel.
  // Kendaraan dan tokoh yang dimainkan: tanpa rintangan tetap, karena posisinya berubah (lihat scene.ts).
  const { mobil: specMobil, motor: specMotor } = VEHICLES;
  const mobil = car(c, specMobil.home[0], specMobil.home[1], specMobil.heading, 0x2f6fb7, false);
  const motor = motorbike(c, specMotor.home[0], specMotor.home[1], specMotor.heading, mats.red, false);
  mobil.rotation.order = motor.rotation.order = 'YXZ';
  const avatar = buildAvatar(kit, { shirt: matte(0xf08a24, 0.75), pants: matte(0x2e4a72, 0.85), skin: M.skin, hair: M.hair, shoes: mats.dark });
  avatar.group.position.y = G;
  root.add(avatar.group);
  // Petugas berdiri di tepi pulau, bukan di lajur, agar mobil pelanggan bebas keluar.
  person(c, -11.2, -4.62, Math.PI * 0.85, 0, { y: G + ISLAND.height });
  person(c, -24.0, -9.0, Math.PI * 0.1, 0);
  person(c, -13.0, -15.9, Math.PI, 0);
  // Mobil pelanggan di lajur pompa kini bergerak (masuk, antre, mengisi, keluar): lihat kehidupan.ts.
  truck(c, TRUCK_AT[0], TRUCK_AT[1]);
  car(c, (NITRO_BAY.x0 + NITRO_BAY.x1) / 2, (NITRO_BAY.z0 + NITRO_BAY.z1) / 2, -Math.PI / 2, 0xc8202c);
  kit.box(root, [NITRO_BAY.x1 - NITRO_BAY.x0, 0.01, NITRO_BAY.z1 - NITRO_BAY.z0], [(NITRO_BAY.x0 + NITRO_BAY.x1) / 2, G + 0.006, (NITRO_BAY.z0 + NITRO_BAY.z1) / 2], M.bay, 0);
  car(c, 6.2, -31.9, 0, 0xcfd4da);
  car(c, -3.6, -38.4, Math.PI / 2, 0xeef1f4);
  car(c, -40, -38.3, Math.PI / 2, 0xd8dde3);
  motorbike(c, -37.4, -38.2, Math.PI / 2, mats.dark);

  for (const { at, scale } of BIG_TREES) bigTree(c, at[0], at[1], scale);
  TALL_TREES.forEach(([x, z], i) => tallTree(c, x, z, 0.9 + (i % 3) * 0.12));

  const roadCars = buildRoadCars(c);

  return {
    root,
    roadCars,
    actors: { mobil, motor, avatar },
    dispensers,
    /** Gerai mitra baru di OU-012 untuk video simulasi: `set(0)` lahan kosong, `set(1)` gerai beroperasi. */
    geraiBaru: geraiBaru.set,
    colliders: c.colliders,
    hidup: c.hidup,
    materials: [...Object.values(M).flat(), logoMat, ...geraiBaru.materials] as THREE.Material[],
    applyLogo: (logo: HTMLImageElement) => {
      const tex = kit.track(new THREE.Texture(logo));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
      logoMat.map = tex;
      logoMat.visible = true;
      logoMat.needsUpdate = true;
      c.logoHooks.forEach((hook) => hook(logo));
    },
  };
}
