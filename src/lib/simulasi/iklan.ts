import {
  ENTRY_LANE,
  EXIT_LANE,
  GROUND,
  ISLAND,
  ISLAND_APAR_DX,
  ISLAND_RECTS,
  ISLAND_ROWS,
  LAHAN_KOSONG,
  LPG3,
  LPG3_TENT,
  STORE,
  footprint,
  rect,
  type Rect,
  type V3,
  type XZ,
} from './world';

/**
 * Peta konsep penempatan media iklan di SPBU 31.137.01 Gandaria, di atas model simulasi 3D.
 *
 * Tiga tingkat: lokasi yang direkomendasikan, lokasi terbatas (boleh dengan syarat), dan zona
 * tanpa iklan. Jarak zona bahaya bersifat indikatif. Rujukannya klasifikasi area NFPA 30A untuk
 * SPBU: 6 m horizontal dari dispenser sampai 0,45 m di atas lantai, 3 m dari lubang isi tangki
 * dan ujung pipa ventilasi. Angka final mengikuti standar HSSE Pertamina dan kajian lapangan.
 *
 * Titik isi tangki, pipa ventilasi, APAR, tombol darurat, rambu, jalur evakuasi, dan petak parkir
 * tidak terlihat jelas di foto Street View, jadi letaknya di peta ini perkiraan yang lazim untuk
 * tata letak SPBU sejenis.
 */

export type Tingkat = 'rekomendasi' | 'terbatas' | 'larangan';

export const TINGKAT: Record<Tingkat, { judul: string; en: string; warna: string; tegas: string; lembut: string }> = {
  rekomendasi: { judul: 'Direkomendasikan', en: 'Recommended', warna: '#1f9d55', tegas: '#13723c', lembut: '#e5f5ec' },
  terbatas: { judul: 'Terbatas, dengan syarat', en: 'Caution / limited', warna: '#e5a50a', tegas: '#8a5d00', lembut: '#fdf3d8' },
  larangan: { judul: 'Tanpa iklan', en: 'Restricted / no-ads', warna: '#e5484d', tegas: '#b4232a', lembut: '#fdeceb' },
};

export interface TitikIklan {
  id: string;
  tingkat: Tingkat;
  /** Label singkat di peta. */
  label: string;
  /** Satu kalimat di daftar samping. */
  catatan: string;
  /** Titik jangkar 3D tempat penanda menempel. */
  at: V3;
  /** Arah label yang diutamakan dari jangkar, dalam piksel slide (penata label mencari tempat kosong bila bertabrakan). */
  geser: [number, number];
}

const G = GROUND;
const t = (id: string, tingkat: Tingkat, label: string, catatan: string, at: V3, geser: [number, number]): TitikIklan => ({ id, tingkat, label, catatan, at, geser });

export const TITIK: TitikIklan[] = [
  // --- Direkomendasikan ---------------------------------------------------------------------
  t('A1', 'rekomendasi', 'Billboard tepi jalan', 'Menghadap jalan raya; perlu izin reklame dan PBG.', [14.6, G + 8.9, 14.0], [50, -50]),
  t('A2', 'rekomendasi', 'Fasad Bright Store', 'Window graphic menempel di dinding, tidak menjorok.', [9.9, G + 2.3, -15.9], [-60, -50]),
  t('A3', 'rekomendasi', 'Dalam toko & kasir', 'Layar digital, shelf talker, dan display kasir.', [16.2, G + 3.2, -12.5], [60, -40]),
  t('A4', 'rekomendasi', 'Totem area parkir', 'Di tepi petak parkir, bukan di jalur kendaraan.', [2.45, G + 2.0, -30.7], [-60, -40]),
  t('A5', 'rekomendasi', 'Poster toilet & musala', 'Bingkai poster di dinding antar pintu.', [-11.5, G + 2.2, -35.95], [-50, -50]),
  t('A6', 'rekomendasi', 'Area mobilitas & EV', 'Booth mitra (Grab) dan layar SPKLU bila ada.', [8.2, G + 3.2, 2.6], [60, 40]),

  // --- Terbatas -----------------------------------------------------------------------------
  t('B1', 'terbatas', 'Fasia kanopi', 'Khusus identitas Pertamina.', [-32.1, G + 6.3, -8], [-60, -50]),
  t('B2', 'terbatas', 'Pulau pompa', 'Materi Pertamina statis; digital wajib Ex-rated.', [-13.5, G + 3.7, -5], [50, -50]),
  t('B3', 'terbatas', 'Pylon SPBU', 'Identitas dan harga BBM; co-branding seizin Pertamina.', [-22, G + 8.4, 13], [-60, -40]),
  t('B4', 'terbatas', 'Gudang LPG', 'Media non-listrik; ventilasi dan rambu tidak tertutup.', [10.5, G + 3.4, 7.2], [60, 40]),
  t('B5', 'terbatas', 'Segitiga pandang', 'Mulut jalur masuk/keluar: media rendah di bawah 1 m.', [-2.0, G + 0.2, 14.3], [50, 40]),
  t('B6', 'terbatas', 'Lahan OU-012', 'Sebagian dalam radius 6 m: statis, tunggu kajian HSSE.', [-4.6, G + 0.2, 2.2], [-50, 50]),

  // --- Tanpa iklan --------------------------------------------------------------------------
  t('C1', 'larangan', 'Zona dispenser 6 m', 'Uap BBM sampai 0,45 m dari lantai; tanpa listrik non-Ex.', [-31.6, G + 0.45, -16], [-60, 40]),
  t('C2', 'larangan', 'Isi tangki & bongkar BBM', 'Radius 3 m; area truk tangki kosong saat bongkar.', [-27.5, G + 0.1, -23.6], [-60, -40]),
  t('C3', 'larangan', 'Pipa ventilasi 3 m', 'Zona uap di sekitar ujung pipa, ±4,5 m di atas tanah.', [-36.6, G + 4.6, -41], [-60, -40]),
  t('C4', 'larangan', 'Jalur kendaraan', 'Masuk, sirkulasi, keluar: tanpa media berdiri.', [-40.5, G + 0.1, 2], [-60, 40]),
  t('C5', 'larangan', 'Evakuasi & titik kumpul', 'Termasuk teras tenant; media tidak boleh menjorok.', [9.4, G + 0.1, -22], [-60, 40]),
  t('C6', 'larangan', 'APAR, tombol darurat, rambu', 'Ruang bebas ±1 m; rambu terlihat dari jalur.', [-21.9, G + 0.75, -5], [-60, 50]),
];

// ---------------------------------------------------------------------------------------
// Peralatan dan titik keselamatan (digambar di adegan dan diberi ikon)
// ---------------------------------------------------------------------------------------

export type JenisK3 = 'apar' | 'esd' | 'rambu' | 'isi' | 'ventilasi' | 'kumpul';

export const JENIS_K3: Record<JenisK3, string> = {
  apar: 'APAR',
  esd: 'Tombol darurat',
  rambu: 'Rambu keselamatan',
  isi: 'Titik isi tangki',
  ventilasi: 'Pipa ventilasi',
  kumpul: 'Titik kumpul',
};

const islandTop = G + ISLAND.height;

/** APAR: satu di setiap pulau pompa (di antara dispenser dan bollard), plus di setiap bangunan. */
export const APAR: XZ[] = [
  ...ISLAND_ROWS.flatMap(({ z }) => ISLAND.xs.map((x): XZ => [x + ISLAND_APAR_DX, z])),
  [9.78, -12.1],
  [9.78, -29.6],
  [10.12, 5.7],
  [9.6, -37.2],
  [-32.4, -27],
];

/** Tombol darurat (emergency shutdown): di tiang pulau 7 dan di fasad Bright Store. */
export const ESD: Array<{ at: V3; hadap: number }> = [
  { at: [-13.5, islandTop + 1.25, -9.72], hadap: 0 },
  { at: [9.86, G + 1.45, -6.6], hadap: -Math.PI / 2 },
];

/** Rambu keselamatan: dilarang merokok, matikan mesin, dilarang menelepon; dan rambu area tangki. */
export const RAMBU: Array<{ at: XZ; hadap: number; teks: [string, string] }> = [
  { at: [-33.6, 0.3], hadap: -Math.PI / 2, teks: ['DILARANG MEROKOK', 'Matikan mesin · Tanpa ponsel'] },
  { at: [-5.4, 0.3], hadap: Math.PI / 2, teks: ['DILARANG MEROKOK', 'Matikan mesin · Tanpa ponsel'] },
  { at: [-31.8, -28.6], hadap: 0, teks: ['AREA TANGKI BBM', 'Bahaya mudah terbakar'] },
];

/** Tangki pendam, lubang isinya (warna tutup per produk), dan area parkir truk tangki saat bongkar. */
export const TANGKI = rect(-31, -34, -18, -28.6);
export const TITIK_ISI: Array<{ at: XZ; warna: string }> = [
  { at: [-29, -27], warna: '#e11d2e' },
  { at: [-26, -27], warna: '#1f5fbf' },
  { at: [-23, -27], warna: '#1d2632' },
  { at: [-20, -27], warna: '#2f8f3a' },
];
export const RADIUS_ISI = 3;
export const AREA_BONGKAR = rect(-31.5, -24.9, -17.5, -22.3);

/** Pipa ventilasi tangki di pagar belakang, ujungnya 4,6 m di atas tanah. */
export const VENTILASI = { pipa: [-36.4, -35.8, -35.2, -34.6].map((x): XZ => [x, -41]), tinggi: 4.6, radius: 3 };

/** Zona dispenser: 6 m dari tepi pulau pompa (gabungannya satu persegi bersudut bulat), 0,45 m tingginya. */
export const ZONA_DISPENSER = { r: rect(-33.5, -21.6, -4.5, 1.6), radius: 6, tinggi: 0.45 };

/** Inti zona dispenser: pulau pompa diperluas 1,2 m (nozzle dan selang). */
export const ISLAND_RECTS_PAD: Rect[] = ISLAND_RECTS.map((r) => rect(r.x0 - 1.2, r.z0 - 1.2, r.x1 + 1.2, r.z1 + 1.2));

/** Jalur kendaraan aktif. Lajur di bawah kanopi sudah termasuk zona dispenser. */
export const JALUR_KENDARAAN: Rect[] = [
  ENTRY_LANE,
  rect(-44, -21.6, -33.5, -1),
  rect(-44, -25.2, -31.5, -21.6),
  rect(-4.5, -21.6, 7, -1),
  EXIT_LANE,
];
/** Panah alur kendaraan: masuk dari utara, keluar ke selatan lalu ke jalan raya. */
export const ALUR: XZ[][] = [
  [
    [-40.5, 13.6],
    [-40.5, -9.5],
    [-34.6, -9.5],
  ],
  [
    [-3.6, -9.5],
    [3.5, -9.5],
    [3.5, 13.6],
  ],
];

/** Jalur evakuasi menuju titik kumpul di depan gudang Bright Gas. */
export const JALUR_EVAKUASI: XZ[][] = [
  [
    [9.4, -34.4],
    [9.4, 0.6],
    [10.1, 1.3],
    [10.1, 3.8],
    [8.4, 5.2],
    [8.4, 8.6],
  ],
  [
    [-14, -34.4],
    [9.4, -34.4],
  ],
  [
    [-4.2, -12.5],
    [9.4, -12.5],
  ],
];
export const TITIK_KUMPUL = { r: rect(7.2, 8.6, 9.5, 13.4), papan: [8.33, 10.8] as XZ };

/** Segitiga pandang di mulut jalur masuk dan keluar (sisi taman). */
export const SEGITIGA_PANDANG: XZ[][] = [
  [
    [-37, 15],
    [-37, 12.8],
    [-31, 15],
  ],
  [
    [0, 15],
    [0, 12.8],
    [-6, 15],
  ],
];

const pad = (r: Rect, d: number) => rect(r.x0 - d, r.z0 - d, r.x1 + d, r.z1 + d);
const gabung = (a: Rect, b: Rect) => rect(Math.min(a.x0, b.x0), Math.min(a.z0, b.z0), Math.max(a.x1, b.x1), Math.max(a.z1, b.z1));

export const PARKIR = { r: rect(3.2, -33.4, 8.6, -28.0), petak: [-33.4, -30.7, -28.0] };

/** Zona tanah berwarna per tingkat (selain bentuk khusus di atas). */
export const ZONA_TANAH: Array<{ tingkat: Tingkat; r: Rect }> = [
  { tingkat: 'rekomendasi', r: rect(10.2, 13.2, 19.0, 14.9) },
  { tingkat: 'rekomendasi', r: footprint(STORE) },
  { tingkat: 'rekomendasi', r: rect(2.0, -33.4, 8.6, -28.0) },
  { tingkat: 'rekomendasi', r: rect(6.4, 0.9, 9.7, 4.3) },
  { tingkat: 'rekomendasi', r: rect(-20, -36, -8, -35.1) },
  { tingkat: 'terbatas', r: rect(9.6, 4.3, 17.6, 12.9) },
  { tingkat: 'terbatas', r: pad(gabung(footprint(LPG3), footprint(LPG3_TENT)), 0.8) },
  { tingkat: 'terbatas', r: LAHAN_KOSONG },
];

// ---------------------------------------------------------------------------------------
// Label orientasi
// ---------------------------------------------------------------------------------------

export const ORIENTASI: Array<{ teks: string; at: V3; jenis: 'jalan' | 'masuk' | 'keluar' }> = [
  { teks: 'Jl. Raya Jakarta–Bogor', at: [-20, 0, 24], jenis: 'jalan' },
  { teks: 'Masuk', at: [-40.5, 0, 12], jenis: 'masuk' },
  { teks: 'Keluar', at: [3.5, 0, 12], jenis: 'keluar' },
];

/** Jangkar ikon peralatan keselamatan di peta. */
export const IKON_K3: Array<{ jenis: JenisK3; at: V3 }> = [
  ...APAR.slice(0, 6).map(([x, z]): { jenis: JenisK3; at: V3 } => ({ jenis: 'apar', at: [x, islandTop + 0.9, z] })),
  ...APAR.slice(6).map(([x, z]): { jenis: JenisK3; at: V3 } => ({ jenis: 'apar', at: [x, G + 1.0, z] })),
  ...ESD.map(({ at }) => ({ jenis: 'esd' as const, at: [at[0], at[1] + 0.2, at[2]] as V3 })),
  ...RAMBU.map(({ at }) => ({ jenis: 'rambu' as const, at: [at[0], G + 2.4, at[1]] as V3 })),
  { jenis: 'isi', at: [-24.5, G + 0.2, -27] },
  { jenis: 'ventilasi', at: [-35.5, G + VENTILASI.tinggi + 0.3, -41] },
  { jenis: 'kumpul', at: [TITIK_KUMPUL.papan[0], G + 2.8, TITIK_KUMPUL.papan[1]] },
];
