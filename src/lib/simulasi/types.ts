/**
 * Tipe bersama simulasi kunjungan SPBU. Sengaja tanpa impor data: isi kartu dihitung di server
 * (src/lib/simulasi/tenants.ts) lalu dikirim ke klien sebagai props, sehingga analytics.json dan
 * perilaku.json tidak ikut terbundel ke peramban.
 */

/** Titik kunjungan di SPBU COCO 31.137.01 Gandaria, urut seperti alur pelanggan. */
export type StopId =
  | 'spbu'
  | 'bbm'
  | 'fasilitas'
  | 'plts'
  | 'pelumas'
  | 'tomoro'
  | 'bright-store'
  | 'atm'
  | 'kopi-kenangan'
  | 'grab'
  | 'lpg'
  | 'nitrogen'
  | 'roti-o'
  | 'lahan-kosong';

export type StopKind = 'Gambaran umum' | 'Bisnis inti' | 'Tenant NFR' | 'Fasilitas' | 'Peluang';

export interface StopStat {
  label: string;
  value: string;
  note?: string;
}

/** Satu titik kunjungan: tenant, fasilitas, atau peluang, beserta angka pendukungnya. */
export interface Stop {
  id: StopId;
  /** Nomor urut di peta dan tur (0 = gambaran umum). */
  no: number;
  nama: string;
  kind: StopKind;
  /** Segmen NFR di data (null bila bukan tenant). */
  segmen: string | null;
  /** Apa yang dialami pelanggan di titik ini. */
  pengalaman: string;
  stats: StopStat[];
  /** Mitra yang sudah menyewa lahan, dengan jumlah lahannya secara nasional. */
  mitra: { nama: string; lahan: string }[];
  /** Kutipan angka survei konsumen, bila ada. */
  suara?: string;
  /** Pesan utama untuk presentasi. */
  insight: string;
  tautan: { href: string; label: string };
}

export interface SimulasiSumber {
  analitik: string;
  survei: string;
}
