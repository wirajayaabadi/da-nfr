import type { StopId } from './types';

/**
 * Tata letak SPBU COCO 31.137.01 Gandaria, Jl. Raya Jakarta–Bogor (Pekayon, Pasar Rebo, Jakarta Timur),
 * disusun dari foto Street View 2024 dan foto lahan Brightspace. Ukuran bangunan mengikuti data lahan
 * (panjang × lebar) bila ada; jarak antarbangunan perkiraan.
 *
 * Satuan meter, y ke atas. Jalan raya di +z (barat), jadi:
 *   +z = barat (Jl. Raya Jakarta–Bogor)   −z = timur (belakang SPBU)
 *   −x = utara (jalur masuk)              +x = selatan (deretan tenant, jalur keluar)
 * Kendaraan masuk dari utara, mengisi BBM sambil bergerak ke selatan di bawah kanopi, lalu keluar
 * ke barat melewati gudang Bright Gas, kios nitrogen, dan Roti'O.
 *
 * Pembangun geometri (build-world.ts), tabrakan, dan peta mini memakai angka yang sama dari sini.
 */

/** Tinggi permukaan pelataran. */
export const GROUND = 0.03;
/** Tinggi mata pelanggan di atas pelataran. */
export const EYE = GROUND + 1.6;

export type XZ = [number, number];
export type V3 = [number, number, number];

/** Persegi panjang di bidang tanah: x0 < x1, z0 < z1. */
export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export const rect = (x0: number, z0: number, x1: number, z1: number): Rect => ({ x0, z0, x1, z1 });
export const rectAt = (cx: number, cz: number, w: number, d: number): Rect => rect(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2);

// ---------------------------------------------------------------------------------------
// Bingkai lokal: bangunan dibangun menghadap +z di sekitar titik asal, lalu diputar ke arah
// hadapnya. Titik asal = tengah garis fasad; bangunan menempati z lokal dari −kedalaman ke 0.
// ---------------------------------------------------------------------------------------

export type Face = '+z' | '-z' | '+x' | '-x';
export const FACE_ROT: Record<Face, number> = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };

export interface Frame {
  at: XZ;
  face: Face;
}

/** Titik lokal (x ke kanan pengamat yang menghadap fasad, z keluar dari fasad) ke koordinat dunia. */
export function toWorld(f: Frame, lx: number, lz: number): XZ {
  const t = FACE_ROT[f.face];
  const c = Math.round(Math.cos(t));
  const s = Math.round(Math.sin(t));
  return [f.at[0] + lx * c + lz * s, f.at[1] - lx * s + lz * c];
}

export function rectToWorld(f: Frame, r: Rect): Rect {
  const [ax, az] = toWorld(f, r.x0, r.z0);
  const [bx, bz] = toWorld(f, r.x1, r.z1);
  return rect(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
}

/** Titik pandang dunia dari titik lokal (tinggi y tidak diputar). */
export function worldV3(f: Frame, lx: number, y: number, lz: number): V3 {
  const [x, z] = toWorld(f, lx, lz);
  return [x, y, z];
}

/** Bangunan dengan fasad selebar `width` dan kedalaman `depth` di bingkainya. */
export interface Unit extends Frame {
  width: number;
  depth: number;
}

export const footprint = (u: Unit): Rect => rectToWorld(u, rect(-u.width / 2, -u.depth, u.width / 2, 0));

// ---------------------------------------------------------------------------------------
// Lahan, jalan, jalur
// ---------------------------------------------------------------------------------------

export const SITE = rect(-46, -42, 34, 15);
export const SIDEWALK = { z0: 15, z1: 17.6, height: 0.14 } as const;
/** Jl. Raya Jakarta–Bogor: dua lajur ke selatan (+x) di sisi SPBU, dua lajur ke utara di seberang. */
export const ROAD = { z0: 17.6, z1: 30.2, x0: -130, x1: 130, lanes: [19.2, 22.3, 25.5, 28.6], dirs: [1, 1, -1, -1] } as const;
export const ENTRY_LANE = rect(-44, -1, -37, 15);
export const EXIT_LANE = rect(0, -1, 7, 15);
/** Pelataran beton: area belakang, kanopi, dan depan deretan tenant. */
export const APRON = rect(-44, -42, 10, -1);
/** Paving blok di depan Kopi Kenangan dan booth Grab. */
export const PAVING = rect(7, -1, 10.6, 4.8);
/** Taman rumput berpohon besar antara jalan raya dan kanopi. */
export const LAWN = rect(-37, -1, 0, 15);
/** Lahan tanah di belakang gudang Bright Gas (lahan sewa Istana Kohinoor). */
export const DIRT_LOT = rect(18, -6, 33.6, 14.6);
/** Batas gerak pelanggan: lahan dan trotoar, tidak sampai ke badan jalan. */
export const WALK_BOUNDS = rect(-45.4, -41.4, 33.4, 17.2);

// ---------------------------------------------------------------------------------------
// Kanopi & pulau pompa
// ---------------------------------------------------------------------------------------

export const CANOPY = { ...rect(-32, -19, -6, -1), clearance: 5.4, fascia: 1.3 } as const;
export const ISLAND = { length: 6, depth: 1.2, height: 0.2, xs: [-24.5, -13.5] as XZ } as const;
/** Baris pulau dari depan (dekat jalan) ke belakang. Baris belakang untuk truk (diesel). */
export const ISLAND_ROWS: Array<{ z: number; nos: XZ; products: string[] }> = [
  { z: -5, nos: [1, 3], products: ['PERTAMAX TURBO 98', 'PERTAMAX 92', 'PERTAMINA DEX'] },
  { z: -10, nos: [5, 7], products: ['PERTAMAX TURBO 98', 'PERTAMAX 92', 'PERTAMINA DEX'] },
  { z: -15, nos: [9, 11], products: ['PERTAMINA DEX', 'DEXLITE'] },
];
export const ISLAND_RECTS = ISLAND_ROWS.flatMap(({ z }) => ISLAND.xs.map((x) => rectAt(x, z, ISLAND.length, ISLAND.depth)));

/** Dispenser BBM: dua per pulau di x ± `offset` dari tengah pulau, muka layar menghadap ±z (lajur). */
export const DISPENSER = { width: 0.95, height: 1.9, depth: 0.55, offset: 1.75 } as const;

/** Persegi di muka komponen: u = mendatar (−lebar/2..lebar/2, kanan pengamat positif), v = tinggi dari atas pulau. */
export interface FaceRect {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}
const fr = (u0: number, u1: number, v0: number, v1: number): FaceRect => ({ u0, u1, v0, v1 });

/**
 * Tata letak komponen di muka dispenser. Satu sumber untuk gambar detail dispenser (build-world)
 * dan uji tumpang-tindih media iklan (brightads). Muka depan = sisi layar (±z), muka samping = ±x.
 */
export const DISPENSER_FACE = {
  layar: [fr(-0.25, 0.25, 1.21, 1.55)],
  harga: [fr(-0.15, 0.15, 1.07, 1.17)],
  jenis: [fr(-0.44, -0.2, 1.05, 1.15), fr(0.2, 0.44, 1.05, 1.15)],
  nozzle: [fr(-0.46, -0.18, 0.84, 1.05), fr(0.18, 0.46, 0.84, 1.05)],
  /** Ruang gerak selang di sudut atas saat nozzle diangkat. */
  selang: [fr(-0.72, -0.4, 1.35, 2.45), fr(0.4, 0.72, 1.35, 2.45)],
  esd: [fr(0.31, 0.44, 1.41, 1.54)],
  instruksi: [fr(0.3, 0.45, 1.2, 1.37)],
  tera: [fr(-0.45, -0.3, 1.2, 1.54)],
  akses: [fr(-0.42, 0.42, 0.44, 0.82)],
} as const;
export const DISPENSER_SIDE = {
  ventilasi: [fr(-0.2, 0.2, 0.06, 0.34)],
} as const;
/** APAR di setiap pulau: di antara dispenser kedua dan bollard ujung (x tengah pulau + 2,5 m). */
export const ISLAND_APAR_DX = 2.5;

/** Papan identitas SPBU di taman, menghadap jalan. */
export const PYLON_AT: XZ = [-22, 13];

// ---------------------------------------------------------------------------------------
// Deretan tenant di sisi selatan, menghadap utara (ke kanopi). Urutan timur → barat.
// ---------------------------------------------------------------------------------------

const ROW_X = 10;
const ROW_DEPTH = 8;
const rowUnit = (z0: number, z1: number, depth = ROW_DEPTH): Unit => ({ at: [ROW_X, (z0 + z1) / 2], face: '-x', width: z1 - z0, depth });

export const OFFICE = rowUnit(-35, -28);
export const BENGKEL = rowUnit(-28, -22);
export const TOMORO = rowUnit(-22, -17);
export const STORE = rowUnit(-17, -6);
export const KOPKEN = rowUnit(-6, 2);
export const PANEL_ROOM: Unit = { at: [12, 3.1], face: '-x', width: 2.2, depth: 3.5 };
/** Teras (trotoar) di depan deretan tenant. */
export const TERAS = rect(8.8, -36, ROW_X, 0.8);

export const STORE_SPEC = { height: 4.2, wall: 0.22, door: [-3.2, -1.0] as XZ } as const;
export const BENGKEL_SPEC = { height: 3.9, wall: 0.22, open: [-1.6, 3.0] as XZ } as const;

/** Pangkalan LPG 3 kg dan tenda penjualnya, di samping depan kantor SPBU. */
export const LPG3: Unit = { at: [10.4, -37.9], face: '-x', width: 3, depth: 2.2 };
export const LPG3_TENT: Unit = { at: [10.4, -40.6], face: '-x', width: 2.4, depth: 2.4 };
/** Gudang Bright Gas (LPG nonsubsidi), 7 × 7 m di data; menghadap jalur keluar. */
export const BRIGHT_GAS: Unit = { at: [10.4, 8.6], face: '-x', width: 7, depth: 6.4 };
/** Tenda Grab: di paving sebelah selatan Kopi Kenangan, tidak lagi menutupi muka kedai dan di luar jalur keluar. */
export const GRAB: Unit = { at: [7.2, 3.3], face: '-x', width: 3, depth: 3 };
export const BTS_AT: XZ = [20, 9.6];
export const FLAGS: XZ[] = [
  [8.6, 13.4],
  [9.6, 13.9],
];

// ---------------------------------------------------------------------------------------
// Taman di jalur keluar: kios nitrogen, Roti'O, dan petak kosong.
// ---------------------------------------------------------------------------------------

export const NITROGEN: Unit = { at: [-1.0, 5.4], face: '+x', width: 2.4, depth: 2.4 };
export const ROTIO: Unit = { at: [-1.0, 9.9], face: '+x', width: 5, depth: 3 };
/** Lahan OU-012 (7 × 3 m) di samping kios nitrogen, tercatat Tersedia. */
export const LAHAN_KOSONG = rect(-8, 0.4, -1.2, 3.4);
/** Lajur isi nitrogen di tepi jalur keluar. */
export const NITRO_BAY = rect(0.3, 3.9, 2.9, 6.9);

// ---------------------------------------------------------------------------------------
// Belakang SPBU
// ---------------------------------------------------------------------------------------

export const TOILET: Unit = { at: [-14, -36], face: '+z', width: 12, depth: 5.5 };
export const SHED: Unit = { at: [-30, -36], face: '+z', width: 7, depth: 5 };

// ---------------------------------------------------------------------------------------
// Kendaraan & pohon
// ---------------------------------------------------------------------------------------

/** Mobil pelanggan yang baru selesai mengisi BBM di pulau depan. */
export const PLAYER_CAR = { at: [-13.5, -3.1] as XZ, heading: 0 } as const;

// ---------------------------------------------------------------------------------------
// Jelajah bebas: tokoh yang dimainkan, kendaraan yang bisa dikendarai, dan lajur pengisian
// ---------------------------------------------------------------------------------------

export type VehicleKind = 'mobil' | 'motor';

/**
 * Kendaraan yang bisa dikendarai. Dibangun menghadap +x lokal; `heading` = rotasi y-nya, sehingga
 * arah maju di dunia = (cos heading, −sin heading). Kecepatan dalam m/s (6 m/s ≈ 22 km/j).
 */
export interface VehicleSpec {
  kind: VehicleKind;
  nama: string;
  home: XZ;
  heading: number;
  length: number;
  width: number;
  wheelBase: number;
  maxSteer: number;
  maxSpeed: number;
  maxReverse: number;
  accel: number;
  /** Kapasitas tangki (liter) dan isi awal (0..1). */
  tank: number;
  fuel0: number;
  /** BBM yang cocok; produk lain di pulau ditolak (mis. diesel untuk mesin bensin). */
  bbm: string[];
  /** Jarak kamera di belakang & tinggi titik pandang. */
  camDist: number;
  camHeight: number;
}

const BENSIN = ['PERTAMAX TURBO 98', 'PERTAMAX 92'];

export const VEHICLES: Record<VehicleKind, VehicleSpec> = {
  mobil: {
    kind: 'mobil',
    nama: 'Mobil',
    home: PLAYER_CAR.at,
    heading: PLAYER_CAR.heading,
    length: 3.0,
    width: 1.38,
    wheelBase: 1.9,
    maxSteer: 0.6,
    maxSpeed: 9,
    maxReverse: 3,
    accel: 3.6,
    tank: 40,
    fuel0: 0.22,
    bbm: BENSIN,
    camDist: 7.2,
    camHeight: 1.6,
  },
  motor: {
    kind: 'motor',
    nama: 'Sepeda motor',
    // Parkir menyerong di tepi taman, menghadap ujung kanopi.
    home: [-9.3, -1.6],
    heading: 0.3,
    length: 1.7,
    width: 0.62,
    wheelBase: 1.24,
    maxSteer: 0.7,
    maxSpeed: 8,
    maxReverse: 1.6,
    accel: 4.2,
    tank: 4.5,
    fuel0: 0.18,
    bbm: BENSIN,
    camDist: 4.6,
    camHeight: 1.5,
  },
};

/** Titik awal tokoh: di antara mobil (pintu pengemudi) dan motor, menghadap deretan tenant (+x). */
export const PLAYER_START = { at: [-11.4, -1.95] as XZ, yaw: -Math.PI / 2 - 0.25 } as const;

/** Lajur berhenti di kedua sisi tiap pulau pompa. Kendaraan yang diam di sini bisa mengisi BBM. */
export interface PumpBay {
  r: Rect;
  pulau: number;
  products: string[];
}
export const PUMP_BAYS: PumpBay[] = ISLAND_ROWS.flatMap(({ z, nos, products }) =>
  ISLAND.xs.flatMap((x, k) =>
    [-1, 1].map((s) => ({ r: rectAt(x, z + s * (ISLAND.depth / 2 + 1.1), ISLAND.length + 1.2, 2.1), pulau: nos[k], products })),
  ),
);

/** Hanya untuk kendaraan: taman di antara jalur masuk dan keluar dibatasi kanstin (pejalan kaki boleh lewat). */
export const VEHICLE_BLOCKS: Rect[] = [LAWN];

/** Batas berkendara: pelataran SPBU sampai mulut jalur masuk/keluar, tidak ke jalan raya. */
export const DRIVE_BOUNDS = rect(SITE.x0 + 0.6, SITE.z0 + 0.6, SITE.x1 - 0.6, SITE.z1 + 0.2);
/** Truk boks mengisi di pulau diesel sisi timur, sehingga pulau pompa terlihat utuh dari pintu masuk. */
export const TRUCK_AT: XZ = [-13, -17.3];

/** Pohon trembesi bertajuk lebar di taman (seperti di foto jalan). */
/** Ditata agar tajuknya tidak menutupi mulut jalur masuk, muka kanopi, dan papan identitas (x = −22). */
export const BIG_TREES: Array<{ at: XZ; scale: number }> = [
  { at: [-31.5, 8.5], scale: 1 },
  { at: [-14.5, 8], scale: 1.05 },
  { at: [-9.5, 13], scale: 1 },
  { at: [-6.6, 6.4], scale: 0.95 },
];
/** Pohon tegak (glodokan) di sepanjang pagar. */
export const TALL_TREES: XZ[] = [
  [-41, -40.6],
  [-37, -40.8],
  [-4, -40.6],
  [0, -40.8],
  [4, -40.6],
  // Pagar barat: jeda di z −23…−5 membuka pandangan dari pintu masuk ke kanopi.
  [-45, -33],
  [-45, -25.5],
  [-45, -3],
  [-45, 4.5],
  [-45, 12],
  [22, -39],
  [27, -33],
  [31, -24],
  [23, -18],
  [29, -11],
  [24, 13.6],
  [31, 13.6],
];

// ---------------------------------------------------------------------------------------
// Titik kunjungan: lokasi penanda, radius "dekat", dan sudut pandang saat dikunjungi
// ---------------------------------------------------------------------------------------

export interface View {
  pos: V3;
  look: V3;
}

export interface Place {
  center: XZ;
  /** Pelanggan dianggap "di depan" titik ini bila jaraknya di bawah radius. */
  radius: number;
  /** Penanda bernomor yang melayang di atas titik. */
  marker?: V3;
  view: View;
}

/** Titik awal jelajah bebas: di samping mobil, menghadap deretan tenant. */
export const SPAWN: View = { pos: [-8.6, EYE, -2.4], look: [10, 2.2, -13] };

/** Pusat orbit pembuka dan gambaran umum. */
export const OVERVIEW_CENTER: V3 = [-6, 0, -12];

const unitCenter = (u: Unit): XZ => toWorld(u, 0, -u.depth / 2);
const front = (u: Unit, dz = 0.6): XZ => toWorld(u, 0, dz);
const nitroC = unitCenter(NITROGEN);
const rotiC = unitCenter(ROTIO);
const lahanC: XZ = [(LAHAN_KOSONG.x0 + LAHAN_KOSONG.x1) / 2, (LAHAN_KOSONG.z0 + LAHAN_KOSONG.z1) / 2];
/** ATM BCA dan BSI di dalam Bright Store, di dinding kiri dekat pintu. */
const ATM_LOCAL: XZ = [-4.85, -2.3];

export const PLACES: Record<StopId, Place> = {
  spbu: { center: [OVERVIEW_CENTER[0], OVERVIEW_CENTER[2]], radius: 0, view: { pos: [30, 36, 34], look: OVERVIEW_CENTER } },
  bbm: { center: [-13.5, -7.5], radius: 7, marker: [-13.5, 4.4, -7.5], view: { pos: [-2.6, EYE, -0.6], look: [-16, 1.6, -9.5] } },
  fasilitas: {
    center: toWorld(TOILET, 0, 2),
    radius: 5,
    marker: worldV3(TOILET, 0, 4.4, -1.5),
    view: { pos: worldV3(TOILET, 1.5, EYE, 9.5), look: worldV3(TOILET, 0, 1.6, -2) },
  },
  plts: {
    center: front(OFFICE, 1.5),
    radius: 4,
    marker: worldV3(OFFICE, 0, 7.4, -4),
    view: { pos: worldV3(OFFICE, -5, 10.5, 15), look: worldV3(OFFICE, 0, 4.4, -4) },
  },
  pelumas: {
    center: front(BENGKEL, 1.6),
    radius: 4,
    marker: worldV3(BENGKEL, 0, 5.4, 0.4),
    view: { pos: worldV3(BENGKEL, 2.2, EYE, 8.5), look: worldV3(BENGKEL, 0, 1.7, -2.5) },
  },
  tomoro: {
    center: front(TOMORO, 1.6),
    radius: 3.4,
    marker: worldV3(TOMORO, 0, 5.2, 0.4),
    view: { pos: worldV3(TOMORO, 2.4, EYE, 7.4), look: worldV3(TOMORO, 0, 2.0, -1) },
  },
  'bright-store': {
    center: front(STORE, 0.8),
    radius: 5.4,
    marker: worldV3(STORE, 0, 5.9, 0.6),
    view: { pos: worldV3(STORE, 3, EYE, 9.6), look: worldV3(STORE, 0, 2.2, -1) },
  },
  atm: {
    center: toWorld(STORE, ATM_LOCAL[0] + 1, ATM_LOCAL[1]),
    radius: 2.4,
    marker: worldV3(STORE, ATM_LOCAL[0], 3.3, ATM_LOCAL[1]),
    view: { pos: worldV3(STORE, -1.4, EYE, -0.9), look: worldV3(STORE, ATM_LOCAL[0], 1.3, ATM_LOCAL[1] - 0.6) },
  },
  'kopi-kenangan': {
    center: front(KOPKEN, 1.6),
    radius: 4,
    marker: worldV3(KOPKEN, 0, 5.2, 0.4),
    view: { pos: worldV3(KOPKEN, 2.6, EYE, 8.6), look: worldV3(KOPKEN, 0, 2.0, -1) },
  },
  grab: {
    center: unitCenter(GRAB),
    radius: 2.8,
    marker: worldV3(GRAB, 0, 4.2, -1.5),
    view: { pos: worldV3(GRAB, -2.4, EYE, 5.4), look: worldV3(GRAB, 0, 1.3, -1.5) },
  },
  lpg: {
    center: front(BRIGHT_GAS, 1.4),
    radius: 4.6,
    marker: worldV3(BRIGHT_GAS, 0, 5.6, -2),
    view: { pos: worldV3(BRIGHT_GAS, 0.8, EYE, 9.0), look: worldV3(BRIGHT_GAS, 0.6, 1.8, -2.4) },
  },
  nitrogen: {
    center: nitroC,
    radius: 3,
    marker: [nitroC[0], 4.4, nitroC[1]],
    view: { pos: worldV3(NITROGEN, -3.0, 3.4, 6.6), look: worldV3(NITROGEN, 0, 1.0, -1.0) },
  },
  'roti-o': {
    center: rotiC,
    radius: 3.4,
    marker: [rotiC[0], 5.2, rotiC[1]],
    view: { pos: worldV3(ROTIO, 2.2, EYE, 7.2), look: worldV3(ROTIO, 0, 1.9, -1.4) },
  },
  'lahan-kosong': {
    center: lahanC,
    radius: 3.4,
    marker: [lahanC[0], 3.4, lahanC[1]],
    view: { pos: [3.8, EYE, -2.2], look: [lahanC[0], 0.5, lahanC[1]] },
  },
};

// ---------------------------------------------------------------------------------------
// Marka tata letak: zona kios, parkir, antrean, dan penyeberangan pejalan kaki
// ---------------------------------------------------------------------------------------

/** Alas paving bersama untuk kios nitrogen dan Roti'O, sejajar dengan lahan OU-012. */
export const ZONA_KIOS = rect(-4.4, 3.8, -0.25, 12.9);
/** Petak parkir motor di tepi teras, di antara pintu Bright Store dan Kopi Kenangan. */
export const PARKIR_MOTOR = { r: rect(7.15, -9.75, 8.75, -3.25), jarak: 0.9, z0: -9.2, jumlah: 7 } as const;
/** Petak parkir mobil; `sepanjang` = sumbu tempat petak berjajar. */
export const PARKIR_MOBIL: Array<{ r: Rect; n: number; sepanjang: 'x' | 'z' }> = [
  { r: rect(-7.5, -40, 2.9, -36), n: 4, sepanjang: 'x' },
  { r: rect(-43.9, -40, -36.1, -36), n: 3, sepanjang: 'x' },
  { r: rect(4.2, -35.8, 8.7, -28), n: 3, sepanjang: 'z' },
];
/** Penyeberangan dari sisi kanopi ke pintu Bright Store (z dunia −14,7…−12,5). */
export const ZEBRA = { x0: -1.2, x1: 8.6, z: -13.6, lebar: 2.2 } as const;
/** Garis pemisah antrean: perpanjangan garis tengah pulau pompa ke arah jalur masuk. */
export const ANTREAN = { x0: -36, x1: -28.6 } as const;

/** Garis besar untuk peta mini. */
export const MAP_SHAPES: Array<{ r: Rect; kind: 'bangunan' | 'kanopi' | 'lahan' | 'rumput' | 'jalur' }> = [
  { r: LAWN, kind: 'rumput' },
  { r: rect(7, 4.8, 18, 15), kind: 'rumput' },
  { r: ENTRY_LANE, kind: 'jalur' },
  { r: EXIT_LANE, kind: 'jalur' },
  { r: CANOPY, kind: 'kanopi' },
  ...[OFFICE, BENGKEL, TOMORO, STORE, KOPKEN, PANEL_ROOM, BRIGHT_GAS, TOILET, SHED, NITROGEN, ROTIO].map((u) => ({ r: footprint(u), kind: 'bangunan' as const })),
  { r: footprint(LPG3), kind: 'bangunan' },
  { r: LAHAN_KOSONG, kind: 'lahan' },
];
