import { DISPENSER, DISPENSER_FACE, DISPENSER_SIDE, ISLAND, ISLAND_ROWS, type FaceRect } from './world';

/**
 * BrightAds Forecourt Media: konsep media iklan di dispenser BBM yang tetap menjaga keselamatan.
 *
 * Semua konfigurasi bersifat konseptual. Status di sini adalah kelayakan awal di simulasi, bukan
 * persetujuan teknis. Zona area berbahaya hanya digambar bila data klasifikasi yang sudah divalidasi
 * dimasukkan ke `KLASIFIKASI_AREA`; tidak ada jarak zona yang diasumsikan.
 */

export type Status = 'kandidat' | 'bersyarat' | 'dibatasi';

export const STATUS: Record<Status, { judul: string; en: string; warna: string; tegas: string; lembut: string }> = {
  kandidat: { judul: 'Kandidat, menunggu persetujuan', en: 'Candidate', warna: '#1f9d55', tegas: '#13723c', lembut: '#e5f5ec' },
  bersyarat: { judul: 'Bersyarat, perlu kajian teknis', en: 'Conditional', warna: '#e5a50a', tegas: '#8a5d00', lembut: '#fdf3d8' },
  dibatasi: { judul: 'Dibatasi, area keselamatan', en: 'Restricted', warna: '#e5484d', tegas: '#b4232a', lembut: '#fdeceb' },
};
const RANK: Record<Status, number> = { kandidat: 0, bersyarat: 1, dibatasi: 2 };
const terburuk = (a: Status, b: Status): Status => (RANK[a] >= RANK[b] ? a : b);

// ---------------------------------------------------------------------------------------
// Komponen yang dilindungi dari halangan media
// ---------------------------------------------------------------------------------------

export type ProtectedId = 'layar' | 'harga' | 'jenis' | 'nozzle' | 'selang' | 'esd' | 'instruksi' | 'tera' | 'akses' | 'ventilasi' | 'apar' | 'jalur';

export const TERLINDUNGI: Record<ProtectedId, string> = {
  layar: 'Layar transaksi',
  harga: 'Indikator harga & volume',
  jenis: 'Identitas jenis BBM',
  nozzle: 'Nozzle',
  selang: 'Selang & ruang geraknya',
  esd: 'Tombol berhenti darurat',
  instruksi: 'Instruksi keselamatan',
  tera: 'Segel tera & label sertifikasi',
  akses: 'Panel akses perawatan',
  ventilasi: 'Kisi ventilasi',
  apar: 'APAR',
  jalur: 'Jalur kendaraan & evakuasi',
};

export type Permukaan = 'depan' | 'samping';

/** Area terlindungi di muka dispenser (koordinat muka, lihat DISPENSER_FACE). */
export const AREA_TERLINDUNGI: Array<{ id: ProtectedId; permukaan: Permukaan; r: FaceRect }> = [
  ...(Object.entries(DISPENSER_FACE) as Array<[ProtectedId, readonly FaceRect[]]>).flatMap(([id, rs]) => rs.map((r) => ({ id, permukaan: 'depan' as const, r }))),
  ...(Object.entries(DISPENSER_SIDE) as Array<[ProtectedId, readonly FaceRect[]]>).flatMap(([id, rs]) => rs.map((r) => ({ id, permukaan: 'samping' as const, r }))),
];

const tumpang = (a: FaceRect, b: FaceRect) => a.u0 < b.u1 && b.u0 < a.u1 && a.v0 < b.v1 && b.v0 < a.v1;

// ---------------------------------------------------------------------------------------
// Format media
// ---------------------------------------------------------------------------------------

export type FormatStatis = 'topper' | 'skirt' | 'samping';
export type FormatId = FormatStatis | 'digital';
export type Varian = 'mati' | 'standar' | 'diperluas';

const { height: H } = DISPENSER;
const fr = (u0: number, u1: number, v0: number, v1: number): FaceRect => ({ u0, u1, v0, v1 });

export interface FormatDef {
  nama: string;
  en: string;
  ringkas: string;
  permukaan: Permukaan;
  varian: Record<Exclude<Varian, 'mati'>, { label: string; r: FaceRect }>;
}

export const FORMAT: Record<FormatStatis, FormatDef> = {
  topper: {
    nama: 'Pump topper',
    en: 'Pump Topper',
    ringkas: 'Papan statis tanpa lampu di atas dispenser, dudukan sesuai pabrikan.',
    permukaan: 'depan',
    varian: {
      standar: { label: 'Dalam lebar dispenser', r: fr(-0.38, 0.38, H + 0.06, H + 0.44) },
      diperluas: { label: 'Lebar, melewati sisi', r: fr(-0.66, 0.66, H + 0.06, H + 0.5) },
    },
  },
  skirt: {
    nama: 'Pump skirt',
    en: 'Pump Skirt',
    ringkas: 'Grafis statis di panel bawah (plinth) yang memenuhi syarat.',
    permukaan: 'depan',
    varian: {
      standar: { label: 'Panel plinth', r: fr(-0.45, 0.45, 0.04, 0.38) },
      diperluas: { label: 'Sampai pintu servis', r: fr(-0.45, 0.45, 0.04, 0.64) },
    },
  },
  samping: {
    nama: 'Panel samping',
    en: 'Side Panel',
    ringkas: 'Grafis di permukaan luar yang diizinkan pabrikan; ventilasi dan akses tetap terbuka.',
    permukaan: 'samping',
    varian: {
      standar: { label: 'Area izin pabrikan', r: fr(-0.18, 0.18, 0.48, 1.42) },
      diperluas: { label: 'Seluruh sisi', r: fr(-0.25, 0.25, 0.04, 1.62) },
    },
  },
};

/** Layar multimedia terintegrasi OEM di kepala dispenser (unit konseptual terpisah). */
export const DIGITAL = {
  nama: 'Media digital terintegrasi',
  en: 'Integrated Digital Media',
  ringkas: 'Unit dispenser dengan layar multimedia bawaan pabrikan: tanpa layar LED tambahan, kabel terbuka, atau modifikasi listrik.',
  /** Kepala tambahan unit OEM dan layarnya (koordinat muka unit tersebut). */
  kepala: 0.52,
  layar: fr(-0.39, 0.39, H + 0.08, H + 0.46),
  syarat: [
    'Sertifikasi peralatan dari pabrikan untuk area berbahaya',
    'Kesesuaian dengan klasifikasi area berbahaya yang tervalidasi',
    'Persetujuan HSSE dan kepatuhan metrologi',
    'Tanpa modifikasi kelistrikan di lapangan',
  ],
};

// ---------------------------------------------------------------------------------------
// Dispenser
// ---------------------------------------------------------------------------------------

export interface DispenserInfo {
  id: string;
  pulau: number;
  baris: number;
  sisi: -1 | 1;
  /** Muka yang dilihat kamera saat dispenser dipilih: lajur yang tidak terhalang kendaraan parkir. */
  muka: -1 | 1;
}

/** Lajur kosong per pulau untuk sudut pandang dekat (mobil dan truk parkir di lajur lain). */
const MUKA_KAMERA: Record<number, -1 | 1> = { 1: 1, 3: -1, 5: -1, 7: 1, 9: 1, 11: -1 };

export const DISPENSERS: DispenserInfo[] = ISLAND_ROWS.flatMap((row, baris) =>
  ISLAND.xs.flatMap((_, k) =>
    ([-1, 1] as const).map((sisi) => ({
      id: `${row.nos[k]}${sisi < 0 ? 'A' : 'B'}`,
      pulau: row.nos[k],
      baris,
      sisi,
      muka: MUKA_KAMERA[row.nos[k]] ?? 1,
    })),
  ),
);
export const DISPENSER_BY_ID = new Map(DISPENSERS.map((d) => [d.id, d]));

/** Kelayakan dasar dispenser sebelum format apa pun dipasang. */
export function kelayakan(d: DispenserInfo): { status: Status; alasan: string } {
  if (d.baris === 2)
    return { status: 'bersyarat', alasan: 'Lajur truk dan diesel: perlu kajian jarak pandang pengemudi truk dan ruang manuver.' };
  return { status: 'kandidat', alasan: 'Lajur kendaraan pribadi. Menunggu persetujuan pabrikan, HSSE, dan metrologi.' };
}

export interface Penilaian {
  status: Status;
  /** Komponen terlindungi yang tertutup varian ini. */
  konflik: ProtectedId[];
  catatan: string[];
}

/** Menilai satu format (dengan variannya) di satu dispenser. */
export function nilai(d: DispenserInfo, format: FormatId, varian: Varian): Penilaian | null {
  const dasar = kelayakan(d).status;
  if (format === 'digital') return { status: terburuk(dasar, 'bersyarat'), konflik: [], catatan: DIGITAL.syarat };
  if (varian === 'mati') return null;
  const def = FORMAT[format];
  const r = def.varian[varian].r;
  const konflik = [...new Set(AREA_TERLINDUNGI.filter((a) => a.permukaan === def.permukaan && tumpang(a.r, r)).map((a) => a.id))];
  const catatan: string[] = [];
  if (format === 'samping' && sisiTerpasang(d).length < 2)
    catatan.push('Sisi yang menghadap APAR tidak dipasang: APAR harus tetap terlihat dan mudah dijangkau.');
  if (format === 'topper') catatan.push('Statis dan tanpa lampu; tidak boleh menutupi papan nomor pulau dan produk.');
  return { status: konflik.length ? 'dibatasi' : dasar, konflik, catatan };
}

/** Sisi samping (−1 = −x, 1 = +x) yang boleh diberi panel: sisi luar dispenser B menghadap APAR pulau. */
export function sisiTerpasang(d: DispenserInfo): Array<-1 | 1> {
  return d.sisi === 1 ? [-1] : [-1, 1];
}

/** Status gabungan semua format aktif di satu dispenser. */
export function statusDispenser(d: DispenserInfo, cfg: Pick<BrightAdsView, 'konfigurasi' | 'varian'>): Status {
  if (cfg.konfigurasi === 'digital') return nilai(d, 'digital', 'standar')!.status;
  let s = kelayakan(d).status;
  for (const f of Object.keys(FORMAT) as FormatStatis[]) {
    const n = nilai(d, f, cfg.varian[f]);
    if (n) s = terburuk(s, n.status);
  }
  return s;
}

// ---------------------------------------------------------------------------------------
// Persetujuan, klasifikasi area, materi kreatif
// ---------------------------------------------------------------------------------------

/** Gerbang persetujuan. Di simulasi semuanya belum diajukan: konsep belum diuji di lapangan. */
export const PERSETUJUAN = [
  'Persetujuan pabrikan dispenser',
  'Verifikasi klasifikasi area berbahaya',
  'Kajian HSSE',
  'Kepatuhan metrologi (tera)',
  'Izin dan regulasi yang berlaku',
];

export interface ZonaBerbahaya {
  /** Lingkaran atau persegi di tanah (dunia), dengan tinggi zona. */
  bentuk: { pusat: [number, number]; radius: number } | { x0: number; z0: number; x1: number; z1: number };
  tinggi: number;
  kelas: string;
  sumber: string;
}

/**
 * Klasifikasi area berbahaya yang sudah divalidasi untuk SPBU ini. Kosong: datanya belum tersedia,
 * sehingga simulasi tidak menggambar zona apa pun. Isi dari dokumen klasifikasi resmi bila ada.
 */
export const KLASIFIKASI_AREA: { tervalidasi: boolean; zona: ZonaBerbahaya[] } = { tervalidasi: false, zona: [] };

export type KreatifId = 'wondr' | 'bright-store' | 'fastron' | 'mypertamina' | 'mitra';

export interface Kreatif {
  id: KreatifId;
  merek: string;
  judul: string;
  sub: string;
  bg: string;
  fg: string;
  aksen: string;
  /** false: nama merek ditulis apa adanya (mis. wordmark huruf kecil), bukan huruf kapital. */
  kapital?: boolean;
}

/** Contoh materi: pengiklan mitra (wondr by BNI), produk ekosistem Pertamina, dan satu slot mitra generik. */
export const KREATIF: Kreatif[] = [
  // Warna mendekati palet BNI (teal tua dan oranye), bukan dari aset resmi wondr.
  { id: 'wondr', merek: 'wondr by BNI', judul: 'Bayar pakai wondr', sub: 'Scan QRIS di pompa ini', bg: '#0b4a5a', fg: '#ffffff', aksen: '#f37021', kapital: false },
  { id: 'bright-store', merek: 'Bright Store', judul: 'Mampir sebentar?', sub: 'Kopi, roti, kebutuhan harian', bg: '#e4202f', fg: '#ffffff', aksen: '#ffd23f' },
  { id: 'fastron', merek: 'Fastron', judul: 'Ganti oli di sini', sub: 'Bengkel pelumas di SPBU ini', bg: '#0d2b5a', fg: '#ffffff', aksen: '#f2b51c' },
  { id: 'mypertamina', merek: 'MyPertamina', judul: 'Bayar non-tunai', sub: 'Transaksi cepat di pompa', bg: '#0a5cb8', fg: '#ffffff', aksen: '#acc42a' },
  { id: 'mitra', merek: 'Mitra BrightAds', judul: 'Ruang iklan mitra', sub: 'Materi disetujui Pertamina', bg: '#ffffff', fg: '#101828', aksen: '#1f9d55' },
];

// ---------------------------------------------------------------------------------------
// Keadaan tampilan (dibagi UI ↔ adegan)
// ---------------------------------------------------------------------------------------

export interface BrightAdsView {
  /** Mode BrightAds sedang aktif (lapisan HSSE, pemilihan dispenser, penanda). */
  aktif: boolean;
  iklan: boolean;
  hsse: boolean;
  inspeksi: boolean;
  konfigurasi: 'statis' | 'digital';
  kreatif: KreatifId;
  varian: Record<FormatStatis, Varian>;
  terpasang: string[];
  dipilih: string | null;
}

export const ADS_AWAL: BrightAdsView = {
  aktif: false,
  iklan: false,
  hsse: true,
  inspeksi: false,
  konfigurasi: 'statis',
  kreatif: 'wondr',
  varian: { topper: 'standar', skirt: 'standar', samping: 'standar' },
  // Satu dispenser per pulau depan dan tengah, berselang-seling, agar tidak berlebihan.
  terpasang: ['1A', '3B', '5B', '7A'],
  dipilih: null,
};

export const PESAN = 'Monetizing the refueling experience without compromising operational safety.';
export const PERINGATAN = 'Restricted Placement — HSSE Review Required';
export const DISCLAIMER =
  'Semua konfigurasi iklan bersifat konseptual dan bukan persetujuan rekayasa. Implementasi final memerlukan persetujuan pabrikan peralatan, verifikasi klasifikasi area berbahaya, kajian HSSE, kepatuhan metrologi, dan persetujuan regulasi yang berlaku.';
