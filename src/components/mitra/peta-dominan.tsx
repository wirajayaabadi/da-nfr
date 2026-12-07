"use client";

import * as React from "react";
import geo from "@/data/provinces-geo.json";
import { n, pct } from "@/lib/format";
import { DOMINAN, WARNA_DOMINAN, type BarisWilayah, type Titik } from "@/lib/mitra";

/* ----------------------------------------------------------------------------
 * Peta kategori pihak lain dominan per SPBU.
 * Satu titik = satu SPBU yang punya ruang tersewa, diwarnai kategori pihak lain dengan ruang terbanyak.
 * Klik kategori di legenda untuk menyorot; klik wilayah di panel kanan untuk zoom.
 * Titik dimuat dari /mitra/titik.json (dijaga proxy, harus masuk).
 * -------------------------------------------------------------------------- */

type ProvinceGeo = { name: string; d: string };
type Box = [number, number, number, number];
const GEO = geo as unknown as { view: [number, number]; bounds: { lng0: number; lng1: number; lat0: number; lat1: number }; provinces: ProvinceGeo[] };
const [W, H] = GEO.view;
const B = GEO.bounds;
const px = (lng: number) => ((lng - B.lng0) / (B.lng1 - B.lng0)) * W;
const py = (lat: number) => ((B.lat0 - lat) / (B.lat0 - B.lat1)) * H;
const PENUH: Box = [0, 0, W, H];
const SERI = DOMINAN.indexOf("Seri (campuran)");
const TANPA = DOMINAN.indexOf("Tanpa pihak lain");
/** Urutan gambar: SPBU tanpa pihak lain dan seri di bawah, kategori kecil di atas agar tidak tertutup. */
const LAPIS = [TANPA, SERI, 0, 1, 2, 3, 4];

/** Kotak titik (persentil 2 sampai 98 agar koordinat salah input tidak melebarkan zoom), disesuaikan ke rasio peta. */
function kotak(pts: Titik[]): Box {
  const xs = pts.map((p) => px(p.lng)).sort((a, b) => a - b), ys = pts.map((p) => py(p.lat)).sort((a, b) => a - b);
  const q = (a: number[], f: number) => a[Math.round(f * (a.length - 1))];
  const [x0, x1, y0, y1] = [q(xs, 0.02), q(xs, 0.98), q(ys, 0.02), q(ys, 0.98)];
  let w = Math.max(x1 - x0, 40) * 1.15, h = Math.max(y1 - y0, 40 * (H / W)) * 1.15;
  if (w / h > W / H) h = w * (H / W); else w = h * (W / H);
  return [(x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - h / 2, w, h];
}

function Ayunan({ warna, seri }: { warna: string; seri?: boolean }) {
  return seri
    ? <span className="h-2.5 w-2.5 shrink-0 rounded-full border-[1.5px] bg-surface" style={{ borderColor: warna }} aria-hidden />
    : <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: warna }} aria-hidden />;
}

export function PetaDominan({ wilayah, jumlah, spbuTersewa, url = "/mitra/titik.json" }: {
  wilayah: BarisWilayah[]; jumlah: { kelompok: string; spbu: number }[]; spbuTersewa: number; url?: string;
}) {
  const [titik, setTitik] = React.useState<Titik[] | null>(null);
  const [gagal, setGagal] = React.useState(false);
  const [fokus, setFokus] = React.useState<number | null>(null);
  const [wil, setWil] = React.useState<number | null>(null);
  const [hover, setHover] = React.useState<{ x: number; y: number; w: number; i: number } | null>(null);
  const wrapRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let hidup = true;
    fetch(url).then((r) => (r.ok ? r.json() : Promise.reject())).then((t: Titik[]) => hidup && setTitik(t)).catch(() => hidup && setGagal(true));
    return () => { hidup = false; };
  }, [url]);

  const vb = React.useMemo<Box>(() => (wil === null || !titik ? PENUH : kotak(titik.filter((t) => t.w === wil))), [wil, titik]);
  const unit = vb[2] / W;

  // Kelompok yang disorot digambar paling atas.
  const urut = React.useMemo(() => {
    if (!titik) return [];
    const lapis = (d: number) => (d === fokus ? LAPIS.length : LAPIS.indexOf(d));
    return titik.map((_, i) => i).sort((a, b) => lapis(titik[a].d) - lapis(titik[b].d));
  }, [titik, fokus]);
  const lingkaran = React.useMemo(() => {
    if (!titik) return null;
    const r = 2.4 * unit;
    return urut.map((i) => {
      const t = titik[i];
      const seri = t.d === SERI;
      const redup = fokus !== null && fokus !== t.d;
      return (
        <circle key={i} data-i={i} cx={px(t.lng)} cy={py(t.lat)} r={fokus !== null && !redup ? r * 1.25 : r}
          fill={seri ? "var(--surface-1)" : t.d === TANPA && fokus === TANPA ? "var(--ink-2)" : WARNA_DOMINAN[DOMINAN[t.d]]}
          stroke={seri ? "var(--ink-3)" : "var(--surface-1)"}
          strokeWidth={seri ? 1.2 : 0.5} vectorEffect="non-scaling-stroke" opacity={redup ? 0.07 : 0.95} />
      );
    });
  }, [titik, urut, fokus, unit]);

  const onGerak = (e: React.PointerEvent) => {
    const i = (e.target as Element).getAttribute("data-i");
    const r = wrapRef.current?.getBoundingClientRect();
    if (i === null || !r) return setHover(null);
    setHover({ x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, i: Number(i) });
  };
  const t = hover && titik ? titik[hover.i] : null;
  const terpeta = titik?.length ?? 0;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs" role="group" aria-label="Sorot kategori dominan">
          {DOMINAN.map((k, i) => (
            <button key={k} type="button" aria-pressed={fokus === i} onClick={() => setFokus(fokus === i ? null : i)}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2 py-1 ${fokus === i ? "border-accent bg-plane font-semibold" : "border-grid text-ink-2 hover:bg-plane"}`}>
              <Ayunan warna={WARNA_DOMINAN[k]} seri={i === SERI} />
              {k}
              <span className="tnum text-ink-3">{n(jumlah.find((j) => j.kelompok === k)?.spbu ?? 0)}</span>
            </button>
          ))}
        </div>

        <div ref={wrapRef} className="relative overflow-hidden rounded-md border border-grid bg-plane">
          <svg viewBox={vb.join(" ")} className="block h-auto w-full" role="img"
            aria-label={`Peta ${n(terpeta)} SPBU menurut kategori pihak lain dominan. Rincian angka per wilayah ada di panel samping.`}
            onPointerMove={onGerak} onPointerLeave={() => setHover(null)}>
            {GEO.provinces.map((g) => (
              <path key={g.name} d={g.d} fill="var(--surface-1)" fillRule="evenodd" stroke="var(--axis)" strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
            ))}
            {lingkaran}
          </svg>
          {t && hover && (
            <div className="pointer-events-none absolute z-10 card px-3 py-2 text-xs shadow-sm" style={{ left: Math.min(hover.x + 12, hover.w - 220), top: hover.y + 12, width: 208 }}>
              <div className="font-semibold">SPBU {t.no}</div>
              <div className="mb-1 text-ink-3">{t.kota}, {t.prov}</div>
              <div className="flex justify-between gap-3"><span className="text-ink-2">Dominan</span><span className="text-right">{DOMINAN[t.d]}</span></div>
              <div className="flex justify-between gap-3"><span className="text-ink-2">Ruang pihak lain</span><span className="tnum">{n(t.pl)}</span></div>
              <div className="flex justify-between gap-3"><span className="text-ink-2">Ruang Pertamina</span><span className="tnum">{n(t.pt)}</span></div>
            </div>
          )}
          {!titik && (
            <div className="absolute inset-0 grid place-items-center text-xs text-ink-3" aria-live="polite">
              {gagal ? "Titik SPBU gagal dimuat. Jalankan data_analytics/dasbor_mitra.py bila public/mitra/titik.json belum ada." : "Memuat titik SPBU…"}
            </div>
          )}
        </div>
        <p className="mt-2 text-xs text-ink-3">
          {titik ? `${n(terpeta)} dari ${n(spbuTersewa)} SPBU tampil; ${n(spbuTersewa - terpeta)} SPBU tanpa koordinat yang valid tidak dipetakan. ` : ""}
          Seri = dua kategori atau lebih punya jumlah ruang yang sama banyak.
        </p>
      </div>

      <aside className="flex min-w-0 flex-col gap-2" aria-label="Kategori dominan per wilayah">
        <div className="flex items-baseline justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-3">Per wilayah</h3>
          {wil !== null && (
            <button type="button" onClick={() => setWil(null)} className="rounded-md border border-grid px-2 py-0.5 text-xs text-ink-2 hover:bg-plane">Seluruh Indonesia</button>
          )}
        </div>
        <ul className="flex flex-col gap-1">
          {wilayah.map((w, i) => {
            const nilaiFokus = fokus !== null ? w[DOMINAN[fokus]] : null;
            return (
              <li key={w.wilayah}>
                <button type="button" onClick={() => setWil(wil === i ? null : i)} aria-pressed={wil === i}
                  className={`w-full rounded-md px-2 py-1.5 text-left hover:bg-plane ${wil === i ? "bg-plane ring-1 ring-accent" : ""}`}>
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate">{w.wilayah}</span>
                    <span className="tnum shrink-0 text-xs text-ink-2">
                      {nilaiFokus !== null ? `${n(nilaiFokus)} dari ${n(w.spbu)} SPBU (${pct((100 * nilaiFokus) / w.spbu, 0)})` : `${n(w.spbu)} SPBU`}
                    </span>
                  </span>
                  <span className="mt-1 flex h-3 w-full gap-[2px] overflow-hidden rounded-sm" aria-hidden>
                    {DOMINAN.map((k, j) => w[k] > 0 && (
                      <span key={k} title={`${k}: ${n(w[k])} SPBU`} style={{
                        width: `${(100 * w[k]) / w.spbu}%`, opacity: fokus !== null && fokus !== j ? 0.18 : 1,
                        background: j === SERI ? "var(--ink-3)" : WARNA_DOMINAN[k],
                      }} />
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-ink-3">Klik wilayah untuk memperbesar peta. Klik kategori di atas peta untuk menyorot dan melihat jumlahnya per wilayah.</p>
      </aside>
    </div>
  );
}
