import type { Metadata } from "next";
import RekamSpbu from "@/components/simulasi/RekamSpbu";

export const metadata: Metadata = {
  title: "Rekam Simulasi SPBU — Pertamina NFR Analytics",
  description: "Kanvas 3D tanpa antarmuka untuk merekam video simulasi BrightMatch dan BrightAds bingkai per bingkai.",
  robots: { index: false },
};

/**
 * Panggung perekaman video: hanya kanvas 3D dan lapisan teks, dikendalikan skrip perekam lewat
 * `window.__rekam`. Dijaga proxy seperti halaman simulasi lain (lihat src/lib/akses.ts).
 */
export default function Page() {
  return <RekamSpbu />;
}
