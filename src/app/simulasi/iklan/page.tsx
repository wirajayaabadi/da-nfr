import type { Metadata } from "next";
import PetaIklan from "@/components/simulasi/PetaIklan";

export const metadata: Metadata = {
  title: "Peta Penempatan Iklan SPBU — Pertamina NFR Analytics",
  description: "Konsep penempatan media iklan di SPBU 31.137.01 Gandaria berbasis model simulasi 3D, dengan zona HSSE.",
};

/** Satu slide konsep: lokasi iklan yang aman, terbatas, dan terlarang di atas model 3D SPBU. Dijaga proxy (src/lib/akses.ts). */
export default function Page() {
  return <PetaIklan />;
}
