import * as THREE from 'three';
import type { MeshKit } from '@/lib/station/helpers';
import type { Materials } from '@/lib/station/materials';
import type { DispenserRef } from './build-world';
import {
  AREA_TERLINDUNGI,
  DIGITAL,
  DISPENSER_BY_ID,
  FORMAT,
  KLASIFIKASI_AREA,
  KREATIF,
  STATUS,
  nilai,
  sisiTerpasang,
  statusDispenser,
  type BrightAdsView,
  type FormatStatis,
  type Kreatif,
  type KreatifId,
  type Status,
  type Varian,
} from './brightads';
import { DISPENSER, GROUND, ISLAND, ISLAND_APAR_DX, ISLAND_ROWS, PUMP_BAYS, type FaceRect } from './world';

/**
 * Lapisan BrightAds di adegan simulasi: media iklan di dispenser terpilih, unit dispenser digital
 * konseptual, dan lapisan HSSE (bingkai status, komponen terlindungi, lajur, APAR). Tidak mengubah
 * geometri dispenser asli; unit digital hanya menggantikan tampilannya selama dipilih.
 */

export interface BrightAdsLayer {
  root: THREE.Group;
  /** Kotak klik per dispenser (userData.dispenserId). */
  hitBoxes: THREE.Mesh[];
  apply: (view: BrightAdsView) => void;
  /** Animasi kecil penanda dispenser terpilih. */
  tick: (time: number) => void;
}

const { width: W, height: H, depth: D } = DISPENSER;
type Slot = 'topper-standar' | 'topper-diperluas' | 'skirt-standar' | 'skirt-diperluas' | 'samping-standar' | 'samping-diperluas' | 'digital';

const ukuran = (r: FaceRect): [number, number] => [r.u1 - r.u0, r.v1 - r.v0];
const grow = (r: FaceRect, d: number): FaceRect => ({ u0: r.u0 - d, u1: r.u1 + d, v0: r.v0 - d, v1: r.v1 + d });
const SLOT_SIZE: Record<Slot, [number, number]> = {
  'topper-standar': ukuran(FORMAT.topper.varian.standar.r),
  'topper-diperluas': ukuran(FORMAT.topper.varian.diperluas.r),
  'skirt-standar': ukuran(FORMAT.skirt.varian.standar.r),
  'skirt-diperluas': ukuran(FORMAT.skirt.varian.diperluas.r),
  'samping-standar': ukuran(FORMAT.samping.varian.standar.r),
  'samping-diperluas': ukuran(FORMAT.samping.varian.diperluas.r),
  digital: ukuran(DIGITAL.layar),
};

/** Menggambar satu materi kreatif ke kanvas, menyesuaikan bidang lebar atau tegak. */
function drawCreative(kit: MeshKit, ctx: CanvasRenderingContext2D, w: number, h: number, k: Kreatif, digital: boolean) {
  ctx.fillStyle = k.bg;
  ctx.fillRect(0, 0, w, h);
  const wide = w / h >= 1.4;
  const merek = k.kapital === false ? k.merek : k.merek.toUpperCase();
  const pad = Math.min(w, h) * 0.1;
  const fit = (text: string, weight: number, size: number, maxW: number) => {
    let s = size;
    ctx.font = kit.font(weight, s);
    while (s > 8 && ctx.measureText(text).width > maxW) {
      s -= 2;
      ctx.font = kit.font(weight, s);
    }
    return s;
  };
  ctx.textBaseline = 'middle';
  if (k.bg === '#ffffff') {
    ctx.strokeStyle = '#d0d5dd';
    ctx.lineWidth = Math.max(4, h * 0.02);
    ctx.strokeRect(0, 0, w, h);
  }
  if (wide) {
    // Pita aksen di kiri, merek kecil, judul besar, keterangan.
    ctx.fillStyle = k.aksen;
    ctx.fillRect(0, 0, w * 0.035, h);
    const x = w * 0.035 + pad;
    const maxW = w - x - pad;
    ctx.textAlign = 'left';
    ctx.fillStyle = k.aksen;
    fit(merek, 800, h * 0.16, maxW);
    ctx.fillText(merek, x, h * 0.24);
    ctx.fillStyle = k.fg;
    fit(k.judul, 800, h * 0.32, maxW);
    ctx.fillText(k.judul, x, h * 0.52);
    ctx.globalAlpha = 0.85;
    fit(k.sub, 600, h * 0.15, maxW);
    ctx.fillText(k.sub, x, h * 0.78);
    ctx.globalAlpha = 1;
  } else {
    // Bidang tegak: merek di atas, judul per kata, pita aksen di bawah.
    ctx.textAlign = 'center';
    const maxW = w - pad * 2;
    ctx.fillStyle = k.aksen;
    fit(merek, 800, w * 0.13, maxW);
    ctx.fillText(merek, w / 2, h * 0.12);
    ctx.fillStyle = k.fg;
    const words = k.judul.split(' ');
    const size = Math.min(...words.map((wd) => fit(wd, 800, w * 0.24, maxW)));
    ctx.font = kit.font(800, size);
    words.forEach((wd, i) => ctx.fillText(wd, w / 2, h * 0.34 + i * size * 1.15));
    ctx.globalAlpha = 0.85;
    const subWords = k.sub.split(' ');
    const subSize = Math.min(...subWords.map((wd) => fit(wd, 600, w * 0.1, maxW)));
    ctx.font = kit.font(600, subSize);
    subWords.forEach((wd, i) => ctx.fillText(wd, w / 2, h * 0.7 + i * subSize * 1.2));
    ctx.globalAlpha = 1;
    ctx.fillStyle = k.aksen;
    ctx.fillRect(0, h * 0.94, w, h * 0.06);
  }
  if (digital) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(w - w * 0.2, h * 0.06, w * 0.16, h * 0.14);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = kit.font(800, h * 0.08);
    ctx.fillText('OEM', w - w * 0.12, h * 0.135);
  }
}

/** Bingkai berwarna (tengah transparan) untuk lapisan HSSE. */
function frameTexture(kit: MeshKit, color: string) {
  // Hanya garis tepi tipis: bidang bingkai sedikit lebih besar dari media agar materi tidak tertutup.
  return kit.canvasTexture(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, w - 16, h - 16);
  }).texture;
}

const overlayMat = (opts: THREE.MeshBasicMaterialParameters) =>
  new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...opts });

interface Unit {
  ref: DispenserRef;
  /** Media statis per format dan varian. */
  media: Record<FormatStatis, Record<Exclude<Varian, 'mati'>, THREE.Group>>;
  /** Bingkai status HSSE per format dan varian (selalu sepasang dengan media). */
  frames: Record<FormatStatis, Record<Exclude<Varian, 'mati'>, THREE.Mesh[]>>;
  oem: THREE.Group;
  oemFrames: THREE.Mesh[];
  /** Komponen terlindungi: mesh per id. */
  guard: THREE.Group;
  guardMeshes: Array<{ id: string; mesh: THREE.Mesh }>;
}

export function buildBrightAdsLayer(kit: MeshKit, mats: Materials, refs: DispenserRef[]): BrightAdsLayer {
  const root = new THREE.Group();
  root.name = 'brightads';

  // --- Materi kreatif: satu material per bidang, peta diganti saat kreatif berubah ------------------
  const slotMats = {} as Record<Slot, THREE.MeshStandardMaterial>;
  for (const slot of Object.keys(SLOT_SIZE) as Slot[]) {
    const digital = slot === 'digital';
    // Statis = tanpa cahaya; layar OEM sedikit bercahaya.
    slotMats[slot] = new THREE.MeshStandardMaterial({ roughness: digital ? 0.35 : 0.7, emissive: digital ? 0xffffff : 0x000000, emissiveIntensity: digital ? 0.55 : 0 });
  }
  const texCache = new Map<string, THREE.Texture>();
  const creativeTexture = (k: KreatifId, slot: Slot) => {
    const key = `${k}:${slot}`;
    let t = texCache.get(key);
    if (!t) {
      const [sw, sh] = SLOT_SIZE[slot];
      const px = 520;
      const cw = Math.round(sw >= sh ? px : (px * sw) / sh);
      const ch = Math.round(sw >= sh ? (px * sh) / sw : px);
      const kreatif = KREATIF.find((c) => c.id === k) ?? KREATIF[0];
      t = kit.canvasTexture(cw, ch, (ctx, w, h) => drawCreative(kit, ctx, w, h, kreatif, slot === 'digital')).texture;
      texCache.set(key, t);
    }
    return t;
  };
  let kreatifNow: KreatifId | null = null;
  const setKreatif = (k: KreatifId) => {
    if (k === kreatifNow) return;
    kreatifNow = k;
    for (const slot of Object.keys(slotMats) as Slot[]) {
      const m = slotMats[slot];
      m.map = creativeTexture(k, slot);
      if (slot === 'digital') m.emissiveMap = m.map;
      m.needsUpdate = true;
    }
  };

  // --- Material lapisan HSSE -------------------------------------------------------------------------
  const frameMats: Record<Status, THREE.MeshBasicMaterial> = {
    kandidat: overlayMat({ map: frameTexture(kit, STATUS.kandidat.warna) }),
    bersyarat: overlayMat({ map: frameTexture(kit, STATUS.bersyarat.warna) }),
    dibatasi: overlayMat({ map: frameTexture(kit, STATUS.dibatasi.warna) }),
  };
  const guardSoft = overlayMat({ color: STATUS.dibatasi.warna, opacity: 0.34 });
  const guardStrong = overlayMat({ color: STATUS.dibatasi.warna, opacity: 0.68 });
  // Arsir merah-putih di lajur pompa (lajurnya sendiri sudah dicat merah).
  const hatch = kit.canvasTexture(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 12;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * w, h);
      ctx.lineTo(k * w + w, 0);
      ctx.stroke();
    }
  }).texture;
  hatch.wrapS = hatch.wrapT = THREE.RepeatWrapping;
  const bay = PUMP_BAYS[0]?.r;
  if (bay) hatch.repeat.set((bay.x1 - bay.x0) / 0.7, (bay.z1 - bay.z0) / 0.7);
  const groundRed = overlayMat({ map: hatch, opacity: 0.55 });
  const groundRedStrong = overlayMat({ color: STATUS.dibatasi.warna, opacity: 0.4 });

  /** Bidang di muka depan (±z) atau samping (±x) dispenser, sedikit di depan permukaannya. */
  const facePlane = (parent: THREE.Object3D, r: FaceRect, side: -1 | 1, surface: 'depan' | 'samping', mat: THREE.Material, out: number) => {
    const [w, h] = ukuran(r);
    const mesh = kit.panel(parent, w, h, [0, 0, 0], mat);
    const u = (r.u0 + r.u1) / 2;
    const v = (r.v0 + r.v1) / 2;
    if (surface === 'depan') {
      // Kanan pengamat di muka +z = +x; di muka −z = −x.
      mesh.position.set(side * u, v, side * (D / 2 + out));
      mesh.rotation.y = side > 0 ? 0 : Math.PI;
    } else {
      mesh.position.set(side * (W / 2 + out), v, -side * u);
      mesh.rotation.y = side * (Math.PI / 2);
    }
    return mesh;
  };

  const units = new Map<string, Unit>();
  const hitBoxes: THREE.Mesh[] = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  for (const ref of refs) {
    const info = DISPENSER_BY_ID.get(ref.id);
    if (!info) continue;
    const g = new THREE.Group();
    g.position.set(ref.x, ref.y, ref.z);
    root.add(g);

    const media = {} as Unit['media'];
    const frames = {} as Unit['frames'];
    for (const f of Object.keys(FORMAT) as FormatStatis[]) {
      media[f] = {} as Unit['media'][FormatStatis];
      frames[f] = {} as Unit['frames'][FormatStatis];
      for (const v of ['standar', 'diperluas'] as const) {
        const mg = new THREE.Group();
        mg.visible = false;
        g.add(mg);
        const r = FORMAT[f].varian[v].r;
        const mat = slotMats[`${f}-${v}` as Slot];
        const fr: THREE.Mesh[] = [];
        if (f === 'topper') {
          // Papan di atas dispenser dengan dua dudukan; dua muka menghadap kedua lajur.
          const [w, h] = ukuran(r);
          for (const bx of [-0.26, 0.26]) kit.box(mg, [0.04, r.v0 - H + 0.02, 0.04], [bx, H + (r.v0 - H) / 2, 0], mats.steel, 0);
          kit.box(mg, [w + 0.04, h + 0.04, 0.06], [0, (r.v0 + r.v1) / 2, 0], mats.white, 0.01, { cast: true });
          for (const side of [-1, 1] as const) {
            const p = kit.panel(mg, w, h, [0, (r.v0 + r.v1) / 2, side * 0.032], mat);
            p.rotation.y = side > 0 ? 0 : Math.PI;
            const fm = kit.panel(mg, w + 0.08, h + 0.08, [0, (r.v0 + r.v1) / 2, side * 0.045], frameMats.kandidat);
            fm.rotation.y = p.rotation.y;
            fm.renderOrder = 5;
            fr.push(fm);
          }
        } else if (f === 'skirt') {
          for (const side of [-1, 1] as const) {
            facePlane(mg, r, side, 'depan', mat, 0.016);
            const fm = facePlane(mg, grow(r, 0.03), side, 'depan', frameMats.kandidat, 0.026);
            fm.renderOrder = 5;
            fr.push(fm);
          }
        } else {
          for (const side of sisiTerpasang(info)) {
            facePlane(mg, r, side, 'samping', mat, 0.018);
            const fm = facePlane(mg, grow(r, 0.03), side, 'samping', frameMats.kandidat, 0.028);
            fm.renderOrder = 5;
            fr.push(fm);
          }
        }
        media[f][v] = mg;
        frames[f][v] = fr;
      }
    }

    // Unit digital konseptual: salinan dispenser dengan kepala multimedia bawaan pabrikan.
    const oem = ref.group.clone(true);
    oem.visible = false;
    oem.position.copy(ref.group.position);
    root.add(oem);
    const kh = DIGITAL.kepala;
    kit.box(oem, [W, kh, D], [0, H + kh / 2, 0], mats.white, 0.05, { cast: true });
    kit.box(oem, [W + 0.04, 0.08, D + 0.04], [0, H + kh - 0.02, 0], mats.red, 0.02);
    const oemFrames: THREE.Mesh[] = [];
    for (const side of [-1, 1] as const) {
      const [lw, lh] = ukuran(DIGITAL.layar);
      kit.box(oem, [lw + 0.06, lh + 0.06, 0.02], [0, (DIGITAL.layar.v0 + DIGITAL.layar.v1) / 2, side * (D / 2)], mats.dark, 0.01);
      const p = kit.panel(oem, lw, lh, [0, (DIGITAL.layar.v0 + DIGITAL.layar.v1) / 2, side * (D / 2 + 0.012)], slotMats.digital);
      p.rotation.y = side > 0 ? 0 : Math.PI;
      const fm = kit.panel(oem, lw + 0.12, lh + 0.12, [0, (DIGITAL.layar.v0 + DIGITAL.layar.v1) / 2, side * (D / 2 + 0.024)], frameMats.bersyarat);
      fm.rotation.y = p.rotation.y;
      fm.renderOrder = 5;
      oemFrames.push(fm);
    }

    // Komponen terlindungi di kedua muka dan kedua sisi.
    const guard = new THREE.Group();
    guard.visible = false;
    g.add(guard);
    const guardMeshes: Unit['guardMeshes'] = [];
    for (const a of AREA_TERLINDUNGI) {
      for (const side of [-1, 1] as const) {
        const m = facePlane(guard, a.r, side, a.permukaan, guardSoft, a.permukaan === 'depan' ? 0.05 : 0.04);
        m.renderOrder = 6;
        guardMeshes.push({ id: a.id, mesh: m });
      }
    }

    const hit = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, H + 0.7, D + 0.5), hitMat);
    hit.position.set(ref.x, ref.y + (H + 0.7) / 2, ref.z);
    hit.userData.dispenserId = ref.id;
    root.add(hit);
    hitBoxes.push(hit);

    units.set(ref.id, { ref, media, frames, oem, oemFrames, guard, guardMeshes });
  }

  // --- Lapisan tanah: lajur kendaraan di pompa dan APAR pulau ---------------------------------------
  const ground = new THREE.Group();
  ground.visible = false;
  root.add(ground);
  for (const { r } of PUMP_BAYS) {
    const m = kit.decal(ground, r.x1 - r.x0, r.z1 - r.z0, [(r.x0 + r.x1) / 2, GROUND + 0.02, (r.z0 + r.z1) / 2], groundRed);
    m.renderOrder = 4;
  }
  const aparRingMat = overlayMat({ color: STATUS.dibatasi.warna, opacity: 0.5 });
  const aparRings: THREE.Mesh[] = [];
  for (const row of ISLAND_ROWS)
    for (const x of ISLAND.xs) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.34, 28), aparRingMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x + ISLAND_APAR_DX, GROUND + ISLAND.height + 0.02, row.z);
      ring.renderOrder = 4;
      ground.add(ring);
      aparRings.push(ring);
    }

  // Zona area berbahaya: hanya dari data klasifikasi yang tervalidasi.
  const hazard = new THREE.Group();
  hazard.visible = false;
  root.add(hazard);
  if (KLASIFIKASI_AREA.tervalidasi) {
    const hm = overlayMat({ color: STATUS.dibatasi.warna, opacity: 0.16 });
    for (const z of KLASIFIKASI_AREA.zona) {
      const geo =
        'radius' in z.bentuk
          ? new THREE.CylinderGeometry(z.bentuk.radius, z.bentuk.radius, z.tinggi, 40, 1, true)
          : new THREE.BoxGeometry(z.bentuk.x1 - z.bentuk.x0, z.tinggi, z.bentuk.z1 - z.bentuk.z0);
      const mesh = new THREE.Mesh(geo, hm);
      const [cx, cz] = 'radius' in z.bentuk ? z.bentuk.pusat : [(z.bentuk.x0 + z.bentuk.x1) / 2, (z.bentuk.z0 + z.bentuk.z1) / 2];
      mesh.position.set(cx, GROUND + z.tinggi / 2, cz);
      hazard.add(mesh);
    }
  }

  // --- Penanda dispenser terpilih -------------------------------------------------------------------
  const pin = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: kit.canvasTexture(96, 120, (ctx) => {
        ctx.fillStyle = '#101828';
        ctx.beginPath();
        ctx.moveTo(10, 10);
        ctx.lineTo(86, 10);
        ctx.lineTo(48, 100);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 6;
        ctx.stroke();
      }).texture,
      depthTest: false,
      transparent: true,
    }),
  );
  pin.center.set(0.5, 0);
  pin.scale.set(0.2, 0.25, 1);
  pin.renderOrder = 20;
  pin.visible = false;
  root.add(pin);
  let pinBase = 0;

  function apply(view: BrightAdsView) {
    setKreatif(view.kreatif);
    const mode = view.aktif;
    ground.visible = mode && view.hsse;
    hazard.visible = mode && view.hsse && KLASIFIKASI_AREA.tervalidasi;
    aparRings.forEach((r) => (r.material = view.inspeksi ? groundRedStrong : aparRingMat));

    for (const [id, u] of units) {
      const info = DISPENSER_BY_ID.get(id)!;
      const on = view.iklan && view.terpasang.includes(id);
      const digital = on && view.konfigurasi === 'digital';
      u.ref.group.visible = !digital;
      u.oem.visible = digital;
      for (const f of Object.keys(FORMAT) as FormatStatis[]) {
        const pilih = view.varian[f];
        const n = nilai(info, f, pilih);
        for (const v of ['standar', 'diperluas'] as const) {
          u.media[f][v].visible = on && !digital && pilih === v;
          for (const fm of u.frames[f][v]) {
            fm.visible = mode && view.hsse;
            if (n) fm.material = frameMats[n.status];
          }
        }
      }
      const ds = statusDispenser(info, view);
      for (const fm of u.oemFrames) {
        fm.visible = mode && view.hsse;
        fm.material = frameMats[ds];
      }
      // Komponen terlindungi: semuanya saat dispenser diperiksa; selain itu hanya yang tertutup media (lapisan HSSE).
      const periksa = mode && view.inspeksi && view.dipilih === id;
      const konflik = new Set<string>();
      if (on && !digital)
        for (const f of Object.keys(FORMAT) as FormatStatis[]) nilai(info, f, view.varian[f])?.konflik.forEach((k) => konflik.add(k));
      const tandai = mode && view.hsse && konflik.size > 0;
      u.guard.visible = periksa || tandai;
      for (const { id: gid, mesh } of u.guardMeshes) {
        mesh.visible = periksa || konflik.has(gid);
        mesh.material = konflik.has(gid) ? guardStrong : guardSoft;
      }
    }

    const sel = view.dipilih ? units.get(view.dipilih) : undefined;
    pin.visible = mode && Boolean(sel);
    if (sel) {
      const tall = view.iklan && view.terpasang.includes(sel.ref.id) ? (view.konfigurasi === 'digital' ? 0.7 : 0.62) : 0.2;
      pinBase = sel.ref.y + H + tall;
      pin.position.set(sel.ref.x, pinBase, sel.ref.z);
    }
  }

  return {
    root,
    hitBoxes,
    apply,
    tick: (time) => {
      if (pin.visible) pin.position.y = pinBase + Math.sin(time * 3) * 0.05;
    },
  };
}
