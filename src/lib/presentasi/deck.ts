/**
 * Deck coaching ALP Kelompok 13 (v5) yang ditampilkan di /presentasi.
 *
 * Sumber: public/v5_Coaching Pertamina.pptx. Tiap slide diekspor lewat PowerPoint ke PDF lalu dirender
 * 1920×1080 ke public/deck/v5/NN.webp (thumbnail 400 px: NN-kecil.webp). Slide 6 (kosong) dan 34–35
 * (hanya logo dan nomor halaman) tidak ditampilkan. Judul diambil dari judul slide di PPTX.
 * Bila deck diperbarui, ekspor ulang gambarnya dan perbarui daftar ini.
 */

export interface Slide {
  /** Nomor slide di file PPTX. */
  no: number;
  judul: string;
  src: string;
  kecil: string;
}

export const DECK = {
  judul: 'Deck Coaching ALP Kelompok 13',
  versi: 'v5',
  /** File asli untuk diunduh; dijaga proxy seperti halaman dasbor. */
  berkas: '/v5_Coaching%20Pertamina.pptx',
  namaBerkas: 'v5_Coaching Pertamina.pptx',
  lebar: 1920,
  tinggi: 1080,
} as const;

const s = (no: number, judul: string): Slide => {
  const nn = String(no).padStart(2, '0');
  return { no, judul, src: `/deck/v5/${nn}.webp`, kecil: `/deck/v5/${nn}-kecil.webp` };
};

export const SLIDES: readonly Slide[] = [
  s(1, "Deck Pemetaan Business Immersion"),
  s(2, "Unlocking Sustainable Economic Value Beyond Conventional Rental Income"),
  s(3, "SPBU Type"),
  s(4, "How can Pertamina design a more targeted and scalable commercial approach to unlock greater value across its SPBU network?"),
  s(5, "Commercial Opportunities Exist Beyond Conventional NFR Categories"),
  s(7, "Terima Kasih"),
  s(8, "C. Ideasi - 2"),
  s(9, "SPBU Type"),
  s(10, "Beyond Occupancy: Creating and Capturing Sustainable Economic Value"),
  s(11, "Sustainable Commercial Growth Requires Protecting and Optimizing Existing Contracts"),
  s(12, "Making Better Use of Pertamina’s Commercial Spaces"),
  s(13, "Unlocking Sustainable Economic Value Beyond Conventional Rental Income"),
  s(14, "Transforming the SPBU Network into a Strategic Commercial Growth Platform"),
  s(15, "Prioritizing Commercial Partnerships Based on Sustainable Economic Value"),
  s(16, "Brightmatch: Two-Way Matching Feature for Brightspace"),
  s(17, "Brightmatch: Two-Way Commercial Matching Feature for Brightspace"),
  s(18, "Measuring Brightmatch Success Through Sustainable Economic Value"),
  s(19, "BrightAds A New Revenue Growth Engine for Pertamina"),
  s(20, "Beyond Commercial Spaces: Pertamina Has Access to a Nationwide Consumer Ecosystem"),
  s(21, "Monetizing Consumer Attention Beyond Conventional Rental Income"),
  s(22, "BrightAds — Data-Driven Retail & Mobility Media Network"),
  s(23, "Turning SPBU Customer Touchpoints into Monetizable Media Inventory"),
  s(24, "Lapisan pencocokan di atas Brightspace: data lokasi, aset, dan pasar untuk menarik, menyepakati, mempertahankan, dan menghubungkan tenant NFR."),
  s(25, "Mengolah dan mengintegrasikan data multi-sumber untuk menghasilkan insight komersial sebagai dasar rekomendasi tenant yang tepat."),
  s(26, "Mengubah hasil analisis data menjadi rekomendasi tenant dan urutan prioritas pengembangan lokasi melalui proses penilaian yang terstruktur."),
  s(27, "C. Ideasi - 2"),
  s(28, "C. Ideasi - 2"),
  s(29, "C. Ideasi - 2"),
  s(30, "C. Ideasi - 3"),
  s(31, "C. Ideasi - 3"),
  s(32, "C. Ideasi - 3"),
  s(33, "C. Ideasi - 3"),
  s(36, "A matching layer on top of Brightspace: location, asset, and market data to attract, secure, retain, and connect NFR tenants."),
  s(37, "Processing and integrating multi-source data to generate commercial insight as the basis for the right tenant recommendations."),
];
