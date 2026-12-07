import type { Metadata } from "next";
import SimulasiSpbu from "@/components/simulasi/SimulasiSpbu";
import { buildStops, sumber } from "@/lib/simulasi/tenants";

export const metadata: Metadata = {
  title: "Simulasi SPBU 3D — Pertamina NFR Analytics",
  description: "Simulasi kunjungan pelanggan ke SPBU dengan tenant NFR mitra Pertamina, untuk presentasi.",
};

/**
 * Materi presentasi 3D: pelanggan mengunjungi SPBU dan tenant NFR-nya. Tampil layar penuh di luar
 * kerangka dasbor. Angka kartu dihitung di sini (server) agar data mentah tidak terbundel ke klien.
 * Dijaga proxy seperti halaman dasbor lain (lihat src/lib/akses.ts).
 */
export default function Page() {
  return <SimulasiSpbu stops={buildStops()} sumber={sumber()} />;
}
