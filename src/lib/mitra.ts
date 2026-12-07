import raw from "@/data/mitra.json";

/**
 * Data halaman "Mitra bisnis". Dibuat oleh data_analytics/dasbor_mitra.py dari ekspor Bright Match;
 * klasifikasi Pertamina dan pihak lain mengikuti data_analytics/portofolio.py (berbasis produk/merek).
 */

/** Kelompok kategori dominan per SPBU; urutan = urutan legenda dan indeks `d` di /mitra/titik.json. */
export const DOMINAN = [
  "Perbankan & ATM", "F&B / Kuliner", "Minimarket & Ritel", "Nitrogen & Perawatan", "Kategori lain", "Seri (campuran)", "Tanpa pihak lain",
] as const;
export type Dominan = (typeof DOMINAN)[number];

export const KATEGORI = [
  "Perbankan & ATM", "F&B / Kuliner", "Minimarket & Ritel", "Nitrogen & Perawatan", "Otomotif & Pameran",
  "Energi Baru (EV/PLTS)", "Logistik & Ekspedisi", "Jasa & lainnya",
] as const;
export type Kategori = (typeof KATEGORI)[number];

export const KELOMPOK_BANK = ["Bank BUMN", "Bank swasta nasional", "Bank daerah (BPD) dan BPR"] as const;
export type KelompokBank = (typeof KELOMPOK_BANK)[number];

/** Warna mengikuti entitas: kategori yang sama berwarna sama di semua grafik halaman ini. */
export const WARNA_KATEGORI: Record<Kategori, string> = {
  "Perbankan & ATM": "var(--series-1)",
  "F&B / Kuliner": "var(--series-2)",
  "Minimarket & Ritel": "var(--series-3)",
  "Nitrogen & Perawatan": "var(--series-4)",
  "Otomotif & Pameran": "var(--series-5)",
  "Energi Baru (EV/PLTS)": "var(--series-6)",
  "Logistik & Ekspedisi": "var(--series-8)",
  "Jasa & lainnya": "var(--series-7)",
};
export const WARNA_DOMINAN: Record<Dominan, string> = {
  "Perbankan & ATM": WARNA_KATEGORI["Perbankan & ATM"],
  "F&B / Kuliner": WARNA_KATEGORI["F&B / Kuliner"],
  "Minimarket & Ritel": WARNA_KATEGORI["Minimarket & Ritel"],
  "Nitrogen & Perawatan": WARNA_KATEGORI["Nitrogen & Perawatan"],
  "Kategori lain": "var(--series-7)",
  "Seri (campuran)": "var(--ink-3)",
  "Tanpa pihak lain": "var(--muted-mark)",
};
/** Satu rona biru (semua kelompok sama-sama bank), dari gelap ke terang. */
export const WARNA_BANK: Record<KelompokBank, string> = {
  "Bank BUMN": "var(--seq-600)",
  "Bank swasta nasional": "var(--seq-400)",
  "Bank daerah (BPD) dan BPR": "var(--seq-200)",
};
export const SINGKAT: Record<Kategori, string> = {
  "Perbankan & ATM": "Bank & ATM",
  "F&B / Kuliner": "F&B",
  "Minimarket & Ritel": "Minimarket",
  "Nitrogen & Perawatan": "Nitrogen",
  "Otomotif & Pameran": "Otomotif",
  "Energi Baru (EV/PLTS)": "Energi baru",
  "Logistik & Ekspedisi": "Logistik",
  "Jasa & lainnya": "Jasa & lain",
};

export type Merek = {
  merek: string; kategori: Kategori; kelompok_bank: KelompokBank | null; spbu: number; ruang: number; provinsi: number;
  cobrand_spbu: number; jenis: Record<"COCO" | "CODO" | "DODO", number>; wilayah: Record<string, number>;
  provinsi_teratas: { provinsi: string; spbu: number }[];
};
export type BarisKategori = { kategori: Kategori; ruang: number; spbu: number; persen: number; merek: number; ruang_bermerek: number; ruang_lokal: number };
export type BarisProvinsi = { provinsi: string; spbu: number; spbu_tanpa_pihak_lain: number; tersewa: number; pihak_lain: number; pihak_lain_pct: number } & Record<Kategori, number>;
export type BarisWilayah = { wilayah: string; spbu: number } & Record<Dominan, number>;

export type Mitra = {
  sumber: string;
  ringkasan: {
    tersewa: number; spbu_tersewa: number; pertamina: number; pihak_lain: number; pihak_lain_pct: number; top3: string[]; top3_pct: number;
    cobrand_ruang: number; cobrand_spbu: number; spbu_tanpa_pihak_lain: number; spbu_maks1: number; merek: number; nonbank_ruang: number;
    nonbank_bermerek_pct: number; operator_grup_pertamina: number;
  };
  komposisi: { milik: "Pertamina" | "Pihak lain"; bagian: string; ruang: number }[];
  kategori: BarisKategori[];
  sebaran: { jumlah: string; spbu: number }[];
  dominan: { kelompok: Dominan; spbu: number }[];
  dominan_wilayah: BarisWilayah[];
  bank: { ruang: number; spbu: number; bank: number; tanpa_nama: number; spbu_tanpa_bank: number; kelompok: { kelompok: KelompokBank; ruang: number; spbu: number; bank: number }[] };
  merek: Merek[];
  provinsi: BarisProvinsi[];
};

/** Satu SPBU di peta: d = indeks DOMINAN, w = indeks dominan_wilayah, pl = ruang pihak lain, pt = ruang Pertamina. */
export type Titik = { no: string; kota: string; prov: string; lat: number; lng: number; d: number; w: number; pl: number; pt: number };

export const mitra = raw as unknown as Mitra;
