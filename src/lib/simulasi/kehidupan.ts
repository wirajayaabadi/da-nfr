import * as THREE from 'three';
import { buildCar } from '@/lib/station/build-station';
import type { MeshKit } from '@/lib/station/helpers';
import type { Materials } from '@/lib/station/materials';
import { buildAvatar, type Avatar } from './player';
import { GROUND as G, ROAD, type XZ } from './world';

/**
 * Kehidupan di SPBU: mobil pelanggan yang masuk, antre, mengisi, lalu keluar; pejalan kaki yang
 * menyeberang ke toko dan kios; serta gerak kecil pada tajuk pohon, bendera, dan orang yang berdiri.
 *
 * Semua gerak mengikuti satu jam (`setel(t)` lalu `update(dt)`), tanpa bilangan acak, sehingga
 * perekaman video bisa diulang persis. Mobil memberi jalan kepada pejalan kaki dan mengantre di
 * belakang mobil lain; pejalan kaki menunggu mobil yang sedang melintas tepat di depannya.
 */

/** Bagian dunia yang ikut bergerak; dikumpulkan saat dunia dibangun (build-world.ts). */
export interface BagianHidup {
  /** Gumpalan tajuk pohon dan besar ayunannya (satuan lokal pohon). */
  tajuk: Array<{ o: THREE.Object3D; amp: number }>;
  /** Kain bendera: bidang bersegmen dengan sisi tiang di x lokal = +lebar/2. */
  bendera: THREE.Mesh[];
  /** Orang yang berdiri (bukan duduk). */
  orang: THREE.Object3D[];
}

// ---------------------------------------------------------------------------------------
// Lintasan mobil pelanggan
// ---------------------------------------------------------------------------------------

const LAJUR_JALAN = ROAD.lanes[0];
/** Sumbu jalur masuk dan lorong keluar di depan deretan tenant. */
const X_MASUK = -40.5;
const X_KELUAR = 3.5;
const DS = 0.25;
const PANJANG_MOBIL = 3.0;
const LEBAR_MOBIL = 1.38;

interface SpekMobil {
  /** z lajur pompa yang dilewati dan x tempat berhenti mengisi. */
  lajur: number;
  henti: number;
  warna: number;
  /** Lama mengisi (detik) dan selisih waktu tiba terhadap jam nol. */
  isi: number;
  tiba: number;
}

/**
 * Dua lajur (utara pulau baris 1 dan baris 2), dua pulau per lajur. Pada jam nol mobil 0 dan 1
 * sedang mengisi, mobil 2 datang belakangan dan mengantre di belakang mobil 0.
 */
const MOBIL: SpekMobil[] = [
  { lajur: -6.7, henti: -25.5, warna: 0xd8dde3, isi: 20, tiba: -4 },
  { lajur: -11.7, henti: -14.5, warna: 0x2b2f36, isi: 24, tiba: -11 },
  { lajur: -6.7, henti: -14.5, warna: 0x6f8fb0, isi: 18, tiba: 12 },
  { lajur: -11.7, henti: -25.5, warna: 0xe6dfd0, isi: 22, tiba: 44 },
];

/** Menghaluskan sudut garis patah: titik bantu sejauh `r` dari tiap sudut, lalu pemotongan sudut Chaikin. */
function haluskan(titik: XZ[], r: number): XZ[] {
  let p: XZ[] = [titik[0]];
  for (let i = 1; i < titik.length - 1; i++) {
    const [ax, az] = titik[i - 1];
    const [bx, bz] = titik[i];
    const [cx, cz] = titik[i + 1];
    const la = Math.hypot(bx - ax, bz - az);
    const lc = Math.hypot(cx - bx, cz - bz);
    const ra = Math.min(r, la / 2);
    const rc = Math.min(r, lc / 2);
    p.push([bx + ((ax - bx) / la) * ra, bz + ((az - bz) / la) * ra], [bx, bz], [bx + ((cx - bx) / lc) * rc, bz + ((cz - bz) / lc) * rc]);
  }
  p.push(titik[titik.length - 1]);
  for (let k = 0; k < 3; k++) {
    const q: XZ[] = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i];
      const [bx, bz] = p[i + 1];
      q.push([ax + (bx - ax) * 0.25, az + (bz - az) * 0.25], [ax + (bx - ax) * 0.75, az + (bz - az) * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}

/** Sampel berjarak tetap `DS` di sepanjang garis patah. */
function sampel(p: XZ[]): XZ[] {
  const out: XZ[] = [p[0]];
  let sisa = DS;
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, az] = p[i];
    const [bx, bz] = p[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    let d = sisa;
    while (d <= len) {
      out.push([ax + ((bx - ax) * d) / len, az + ((bz - az) * d) / len]);
      d += DS;
    }
    sisa = d - len;
  }
  return out;
}

interface Lintasan {
  x: Float32Array;
  z: Float32Array;
  /** Arah maju (satuan). */
  hx: Float32Array;
  hz: Float32Array;
  /** Waktu tiba di tiap sampel; berhenti mengisi di antara `tHenti` dan `tLanjut`. */
  t: Float32Array;
  tHenti: number;
  tLanjut: number;
  total: number;
}

function lintasanMobil(s: SpekMobil): Lintasan {
  const p = sampel(
    haluskan(
      [
        [ROAD.x0, LAJUR_JALAN],
        [X_MASUK, LAJUR_JALAN],
        [X_MASUK, s.lajur],
        [X_KELUAR, s.lajur],
        [X_KELUAR, LAJUR_JALAN],
        [ROAD.x1, LAJUR_JALAN],
      ],
      3.5,
    ),
  );
  const n = p.length;
  const x = new Float32Array(n);
  const z = new Float32Array(n);
  const hx = new Float32Array(n);
  const hz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    x[i] = p[i][0];
    z[i] = p[i][1];
    const a = p[Math.max(0, i - 2)];
    const b = p[Math.min(n - 1, i + 2)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    hx[i] = (b[0] - a[0]) / l;
    hz[i] = (b[1] - a[1]) / l;
  }
  // Titik berhenti: sampel di lajur pompa yang paling dekat dengan x pulau.
  let k = 0;
  let best = Infinity;
  for (let i = 0; i < n; i++) {
    const d = Math.abs(x[i] - s.henti) + Math.abs(z[i] - s.lajur) * 10;
    if (d < best) {
      best = d;
      k = i;
    }
  }
  // Batas laju: 9 m/s di jalan raya, 3,8 m/s di pelataran, melambat di tikungan, nol di titik berhenti.
  const v = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const j = Math.min(n - 1, i + 1);
    const belok = Math.acos(Math.min(1, hx[i] * hx[j] + hz[i] * hz[j])) / DS;
    v[i] = Math.min(z[i] > ROAD.z0 - 1 ? 9 : 3.8, belok > 1e-3 ? Math.sqrt(2.2 / belok) : 99);
  }
  v[k] = 0;
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * 1.5 * DS));
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 2.0 * DS));
  const t = new Float32Array(n);
  for (let i = 1; i < n; i++) t[i] = t[i - 1] + DS / Math.max(0.35, (v[i] + v[i - 1]) / 2) + (i === k + 1 ? s.isi : 0);
  return { x, z, hx, hz, t, tHenti: t[k], tLanjut: t[k] + s.isi, total: t[n - 1] };
}

// ---------------------------------------------------------------------------------------
// Rute pejalan kaki
// ---------------------------------------------------------------------------------------

/** Titik rute: posisi, tinggi lantai, dan jeda (detik) setelah tiba sambil menghadap `hadap`. */
interface TitikJalan {
  p: XZ;
  y?: number;
  jeda?: number;
  hadap?: XZ;
}
const TERAS_Y = 0.14;
const LANTAI_TOKO = 0.04;
const LAJU_JALAN = 1.25;

interface SpekPejalan {
  baju: number;
  celana: number;
  gelap?: boolean;
  mulai: number;
  /** Rute pergi; pulang lewat jalur yang sama. */
  rute: TitikJalan[];
}

const PEJALAN: SpekPejalan[] = [
  {
    // Dari mobil di parkir belakang, menyeberang lewat zebra, masuk Bright Store ke ATM, lalu kembali.
    baju: 0x2f8f83,
    celana: 0x34495e,
    mulai: 14,
    rute: [
      { p: [-2.3, -37.4], jeda: 5, hadap: [-1, 0] },
      { p: [-2.3, -34.6] },
      { p: [-1.0, -14.2] },
      { p: [0, -13.6] },
      { p: [8.7, -13.6] },
      { p: [8.95, -13.6], y: TERAS_Y },
      { p: [9.9, -13.6], y: TERAS_Y },
      { p: [10.25, -13.6], y: LANTAI_TOKO },
      { p: [12.0, -13.9], y: LANTAI_TOKO },
      { p: [12.3, -15.45], y: LANTAI_TOKO, jeda: 9, hadap: [0, -1] },
    ],
  },
  {
    // Mondar-mandir di depan deretan tenant: dari Kopi Kenangan ke Tomoro dan kembali.
    baju: 0xd9a62e,
    celana: 0x3c3c3c,
    gelap: true,
    mulai: 3,
    rute: [
      { p: [8.3, -1.6], jeda: 6, hadap: [1, 0] },
      { p: [6.45, -2.9] },
      { p: [6.45, -10.1] },
      { p: [8.3, -10.9] },
      { p: [8.3, -17.6] },
      { p: [8.45, -19.5], jeda: 8, hadap: [1, 0] },
    ],
  },
  {
    // Dari paving Kopi Kenangan menyeberangi jalur keluar ke antrean Roti'O (mobil memberi jalan).
    baju: 0xe58fae,
    celana: 0x2e4a72,
    mulai: 0,
    rute: [
      { p: [7.8, 0.3], jeda: 7, hadap: [1, -0.2] },
      { p: [4.6, 8.3] },
      { p: [0.7, 9.0] },
      { p: [-0.3, 11.3], jeda: 11, hadap: [-1, 0] },
    ],
  },
];

interface JalurJalan {
  /** Ruas berurutan: berjalan dari a ke b selama `dur`, atau diam (`diam`) menghadap `hadap`. */
  ruas: Array<{ t0: number; dur: number; a: TitikJalan; b: TitikJalan; diam: boolean; hadap: XZ; s0: number }>;
  total: number;
}

function jalurJalan(rute: TitikJalan[]): JalurJalan {
  const urut = [...rute, ...rute.slice(0, -1).reverse()];
  const ruas: JalurJalan['ruas'] = [];
  let t = 0;
  let s = 0;
  let hadap: XZ = [0, 1];
  for (let i = 0; i < urut.length; i++) {
    const a = urut[i];
    const b = urut[(i + 1) % urut.length];
    // Jeda di ujung rute hanya sekali (titik terakhir rute pergi = titik pertama rute pulang).
    if (a.jeda && i < rute.length) {
      ruas.push({ t0: t, dur: a.jeda, a, b: a, diam: true, hadap: a.hadap ?? hadap, s0: s });
      t += a.jeda;
    }
    const len = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]);
    if (len < 1e-6) continue;
    hadap = [(b.p[0] - a.p[0]) / len, (b.p[1] - a.p[1]) / len];
    ruas.push({ t0: t, dur: len / LAJU_JALAN, a, b, diam: false, hadap, s0: s });
    t += len / LAJU_JALAN;
    s += len;
  }
  return { ruas, total: t };
}

// ---------------------------------------------------------------------------------------
// Perakitan
// ---------------------------------------------------------------------------------------

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const LANGKAH = 0.1;

export function buildKehidupan(kit: MeshKit, mats: Materials, bagian: BagianHidup) {
  const root = new THREE.Group();
  root.name = 'kehidupan';

  // --- Mobil pelanggan ----------------------------------------------------------------
  const lintasan = MOBIL.map(lintasanMobil);
  const PERIODE = Math.ceil(Math.max(...lintasan.map((l) => l.total)) + 8);
  const mobil = MOBIL.map((s, i) => {
    const rig = buildCar(kit, mats, []);
    ((rig.group.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.setHex(s.warna);
    rig.group.rotation.order = 'YXZ';
    root.add(rig.group);
    const l = lintasan[i];
    return { s, l, g: rig.group, tau: 0, laju: 1, x: 0, z: 0, hx: 1, hz: 0, tampak: true, mengisi: false, tahan: false, awal: l.tHenti - s.tiba };
  });
  type Mobil = (typeof mobil)[number];

  function poseMobil(m: Mobil) {
    const { l } = m;
    const tau = ((m.tau % PERIODE) + PERIODE) % PERIODE;
    m.tampak = tau < l.total;
    m.mengisi = tau >= l.tHenti && tau <= l.tLanjut;
    if (!m.tampak) return;
    let lo = 0;
    let hi = l.t.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (l.t[mid] <= tau) lo = mid;
      else hi = mid;
    }
    // Ruas setelah titik berhenti memuat waktu mengisi: mobil diam dulu, baru melaju dari tLanjut.
    const dari = l.t[lo] === l.tHenti ? l.tLanjut : l.t[lo];
    const f = Math.min(1, Math.max(0, (tau - dari) / Math.max(1e-6, l.t[hi] - dari)));
    m.x = l.x[lo] + (l.x[hi] - l.x[lo]) * f;
    m.z = l.z[lo] + (l.z[hi] - l.z[lo]) * f;
    m.hx = l.hx[lo] + (l.hx[hi] - l.hx[lo]) * f;
    m.hz = l.hz[lo] + (l.hz[hi] - l.hz[lo]) * f;
  }

  // --- Pejalan kaki -------------------------------------------------------------------
  const pejalan = PEJALAN.map((s) => {
    const kain = (warna: number, kasar: number) => new THREE.MeshStandardMaterial({ color: warna, roughness: kasar });
    const avatar: Avatar = buildAvatar(kit, {
      shirt: kain(s.baju, 0.8),
      pants: kain(s.celana, 0.85),
      skin: kain(s.gelap ? 0x8d5d42 : 0xc69072, 0.8),
      hair: kain(0x2a211c, 0.9),
      shoes: mats.dark,
    });
    root.add(avatar.group);
    return { s, j: jalurJalan(s.rute), avatar, tau: 0, laju: 1, x: 0, y: 0, z: 0, hx: 0, hz: 1, yaw: 0, jarak: 0, gerak: 0, diam: true };
  });
  type Pejalan = (typeof pejalan)[number];

  function posePejalan(w: Pejalan) {
    const { ruas, total } = w.j;
    const tau = ((w.tau % total) + total) % total;
    let r = ruas[ruas.length - 1];
    for (const c of ruas)
      if (tau < c.t0 + c.dur) {
        r = c;
        break;
      }
    const u = r.diam ? 0 : Math.min(1, Math.max(0, (tau - r.t0) / r.dur));
    w.x = r.a.p[0] + (r.b.p[0] - r.a.p[0]) * u;
    w.z = r.a.p[1] + (r.b.p[1] - r.a.p[1]) * u;
    w.y = (r.a.y ?? 0) + ((r.b.y ?? 0) - (r.a.y ?? 0)) * u;
    const l = Math.hypot(r.hadap[0], r.hadap[1]) || 1;
    w.hx = r.hadap[0] / l;
    w.hz = r.hadap[1] / l;
    w.diam = r.diam;
    w.jarak = r.s0 + (r.diam ? 0 : u * r.dur * LAJU_JALAN);
  }

  // --- Satu langkah jam ----------------------------------------------------------------
  /** Apakah (ox, oz) ada di depan (ax…bx meter) dalam lebar `lat` dari titik (x, z) yang menghadap (hx, hz). */
  const diDepan = (x: number, z: number, hx: number, hz: number, ox: number, oz: number, a0: number, a1: number, lat: number) => {
    const dx = ox - x;
    const dz = oz - z;
    const a = dx * hx + dz * hz;
    return a > a0 && a < a1 && Math.abs(dx * hz - dz * hx) < lat;
  };
  const melihat = (a: Mobil, b: Mobil) => diDepan(a.x, a.z, a.hx, a.hz, b.x, b.z, 0.9, 5.2, 1.25);

  function langkah(dt: number, lain: XZ[]) {
    for (const m of mobil) poseMobil(m);
    for (const w of pejalan) posePejalan(w);
    mobil.forEach((m, i) => {
      m.tahan = false;
      if (!m.tampak || m.mengisi) return;
      for (let j = 0; j < mobil.length && !m.tahan; j++) {
        const o = mobil[j];
        if (o === m || !o.tampak || !melihat(m, o)) continue;
        // Saling menghadang: nomor kecil jalan lebih dulu.
        if (melihat(o, m) && i < j) continue;
        m.tahan = true;
      }
      for (const w of pejalan) if (diDepan(m.x, m.z, m.hx, m.hz, w.x, w.z, 0.4, 5.0, 2.0)) m.tahan = true;
      for (const [ox, oz] of lain) if (diDepan(m.x, m.z, m.hx, m.hz, ox, oz, 0.4, 5.0, 1.35)) m.tahan = true;
    });
    for (const m of mobil) {
      const sasaran = m.tahan ? 0 : 1;
      m.laju += Math.min(dt * 1.2, Math.max(-dt * 3.2, sasaran - m.laju));
      m.tau += dt * m.laju;
    }
    for (const w of pejalan) {
      // Menunggu mobil yang sedang melintas tepat di depan; mobil yang sudah berhenti boleh dilewati.
      const tunggu = !w.diam && mobil.some((m) => m.tampak && !m.mengisi && !m.tahan && m.laju > 0.3 && diDepan(w.x, w.z, w.hx, w.hz, m.x, m.z, 0.2, 2.6, 1.9));
      w.laju += Math.min(dt * 3, Math.max(-dt * 5, (tunggu ? 0 : 1) - w.laju));
      w.tau += dt * w.laju;
    }
  }

  // --- Terapkan ke objek 3D ---------------------------------------------------------------
  const tajuk = bagian.tajuk.map(({ o, amp }, i) => ({ o, amp, dasar: o.position.clone(), fase: i * 1.7 }));
  const orang = bagian.orang.map((o, i) => ({ o, dasar: o.rotation.y, fase: i * 2.3 }));
  const bendera = bagian.bendera.map((mesh, i) => {
    const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    return { mesh, pos, dasar: Float32Array.from(pos.array as ArrayLike<number>), fase: i * 1.9 };
  });
  let jam = 0;

  function terapkan(dt: number, tegas: boolean) {
    for (const m of mobil) {
      poseMobil(m);
      m.g.visible = m.tampak;
      if (!m.tampak) continue;
      m.g.position.set(m.x, G, m.z);
      m.g.rotation.y = Math.atan2(-m.hz, m.hx);
    }
    for (const w of pejalan) {
      posePejalan(w);
      const g = w.avatar.group;
      g.position.set(w.x, G + w.y, w.z);
      const sasaran = Math.atan2(w.hx, w.hz);
      w.yaw = tegas ? sasaran : w.yaw + wrap(sasaran - w.yaw) * Math.min(1, dt * 7);
      g.rotation.y = w.yaw;
      const mau = w.diam ? 0 : w.laju;
      w.gerak = tegas ? mau : w.gerak + (mau - w.gerak) * Math.min(1, dt * 8);
      w.avatar.walk(w.jarak * 4.4, w.gerak);
    }
    for (const t of tajuk) {
      t.o.position.x = t.dasar.x + Math.sin(jam * 0.8 + t.fase) * t.amp;
      t.o.position.z = t.dasar.z + Math.sin(jam * 0.63 + t.fase * 1.7) * t.amp * 0.7;
      t.o.rotation.z = Math.sin(jam * 0.5 + t.fase) * 0.03;
    }
    for (const p of orang) p.o.rotation.y = p.dasar + Math.sin(jam * 0.45 + p.fase) * 0.14 + Math.sin(jam * 1.1 + p.fase * 2) * 0.04;
    for (const b of bendera) {
      const lebar = 1.5;
      for (let i = 0; i < b.pos.count; i++) {
        // u = 0 di tiang (x lokal +lebar/2), 1 di ujung kain.
        const u = (lebar / 2 - b.dasar[i * 3]) / lebar;
        const ombak = Math.sin(u * 5.2 - jam * 5 + b.fase) * 0.1 + Math.sin(u * 9.5 - jam * 7.3 + b.fase * 2) * 0.035;
        b.pos.setZ(i, ombak * u ** 0.8);
        b.pos.setY(i, b.dasar[i * 3 + 1] - 0.05 * u * u + Math.sin(u * 4 - jam * 3.1 + b.fase) * 0.015 * u);
      }
      b.pos.needsUpdate = true;
      b.mesh.geometry.computeVertexNormals();
    }
  }

  /** Setel jam ke `t` detik. Dihitung ulang dari jam nol agar antrean dan saling-tunggu selalu sama. */
  function setel(t: number) {
    for (const m of mobil) Object.assign(m, { tau: m.awal, laju: 1 });
    for (const w of pejalan) Object.assign(w, { tau: w.s.mulai, laju: 1 });
    for (let k = Math.round(Math.max(0, t) / LANGKAH); k > 0; k--) langkah(LANGKAH, []);
    jam = Math.max(0, t);
    terapkan(0, true);
  }
  setel(0);

  return {
    root,
    setel,
    /** Majukan `dt` detik. `lain` = titik yang diberi jalan oleh mobil (tokoh pemain dan kendaraannya). */
    update(dt: number, lain: XZ[]) {
      // Langkah tetap menjaga hasil tidak bergantung pada laju bingkai.
      let sisa = Math.min(dt, 2);
      while (sisa > 1e-6) {
        const h = Math.min(LANGKAH, sisa);
        langkah(h, lain);
        sisa -= h;
      }
      jam += dt;
      terapkan(dt, false);
    },
    /** Titik (x, z) berada di dalam badan mobil pelanggan (untuk tabrakan tokoh dan kendaraan pemain). */
    kena(x: number, z: number, pad: number) {
      return mobil.some((m) => {
        if (!m.tampak) return false;
        const dx = x - m.x;
        const dz = z - m.z;
        return Math.abs(dx * m.hx + dz * m.hz) < PANJANG_MOBIL / 2 + pad && Math.abs(dx * m.hz - dz * m.hx) < LEBAR_MOBIL / 2 + pad;
      });
    },
  };
}

export type Kehidupan = ReturnType<typeof buildKehidupan>;
