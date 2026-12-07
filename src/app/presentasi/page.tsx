import type { Metadata } from "next";
import DeckViewer from "@/components/presentasi/DeckViewer";

export const metadata: Metadata = {
  title: "Presentasi — Deck Coaching ALP Kelompok 13",
  description: "Deck coaching ALP Kelompok 13 (v5) tentang Non Fuel Retail SPBU Pertamina, ditampilkan per slide.",
};

/**
 * Penampil deck presentasi, layar penuh di luar kerangka dasbor seperti /simulasi. Gambar slide ada di
 * public/deck/v5 (lihat src/lib/presentasi/deck.ts). Dijaga proxy seperti halaman dasbor lain.
 */
export default function Page() {
  return <DeckViewer />;
}
