"use client";

import * as React from "react";
import { n, pct } from "@/lib/format";
import { KATEGORI, WARNA_KATEGORI, type BarisKategori, type Kategori, type Merek } from "@/lib/mitra";

const WILAYAH = ["Jawa", "Sumatera", "Sulawesi", "Bali dan Nusa Tenggara", "Kalimantan", "Maluku, Papua, dan lainnya"];
const LABEL_WILAYAH: Record<string, string> = { "Bali dan Nusa Tenggara": "Bali & Nusa Tenggara", "Maluku, Papua, dan lainnya": "Maluku, Papua, dll." };
const JENIS = [
  { k: "COCO", label: "COCO", warna: "var(--seq-600)" },
  { k: "CODO", label: "CODO", warna: "var(--seq-400)" },
  { k: "DODO", label: "DODO", warna: "var(--seq-200)" },
] as const;

/** Daftar merek mitra per kategori bisnis, dengan pencarian dan panel detail sebaran satu merek. */
export function PenjelajahMerek({ merek, kategori, spbuTersewa, awal = "F&B / Kuliner" }: {
  merek: Merek[]; kategori: BarisKategori[]; spbuTersewa: number; awal?: Kategori;
}) {
  const [kat, setKat] = React.useState<Kategori>(awal);
  const [cari, setCari] = React.useState("");
  const [pilih, setPilih] = React.useState<string | null>(null);
  const q = cari.trim().toLowerCase();

  const daftar = React.useMemo(
    () => (q ? merek.filter((m) => m.merek.toLowerCase().includes(q)) : merek.filter((m) => m.kategori === kat)),
    [merek, kat, q],
  );
  const aktif = daftar.find((m) => m.merek === pilih) ?? daftar[0];
  const maks = Math.max(1, ...daftar.map((m) => m.spbu));
  const infoKat = kategori.find((k) => k.kategori === kat);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-wrap gap-1.5 text-xs" role="group" aria-label="Kategori bisnis">
          {KATEGORI.map((k) => {
            const jml = merek.filter((m) => m.kategori === k).length;
            const on = !q && kat === k;
            return (
              <button key={k} type="button" aria-pressed={on} onClick={() => { setKat(k); setCari(""); setPilih(null); }}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2 py-1 ${on ? "border-accent bg-plane font-semibold" : "border-grid text-ink-2 hover:bg-plane"}`}>
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: WARNA_KATEGORI[k] }} aria-hidden />
                {k}<span className="tnum text-ink-3">{jml}</span>
              </button>
            );
          })}
        </div>
        <div className="lg:w-64">
          <label htmlFor="cari-merek" className="mb-1 block text-xs font-medium text-ink-2">Cari merek</label>
          <input id="cari-merek" type="search" autoComplete="off" spellCheck={false} value={cari}
            onChange={(e) => { setCari(e.target.value); setPilih(null); }} placeholder="mis. Indomaret"
            className="w-full rounded-md border border-grid bg-surface px-3 py-2 text-sm placeholder:text-ink-3" />
        </div>
      </div>

      <p className="text-xs text-ink-2">
        {q
          ? `${n(daftar.length)} merek cocok dengan “${cari.trim()}” di semua kategori.`
          : infoKat && `${kat}: ${n(infoKat.ruang)} ruang di ${n(infoKat.spbu)} SPBU. ${pct((100 * infoKat.ruang_bermerek) / Math.max(1, infoKat.ruang), 0)} ruang dikelola ${n(infoKat.merek)} merek yang dikenali; ${n(infoKat.ruang_lokal)} ruang lainnya dikelola usaha lokal tanpa merek dagang nasional.`}
      </p>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="rounded-md border border-grid bg-surface">
          <div className="flex justify-between border-b border-grid px-3 py-2 text-xs font-medium uppercase tracking-wide text-ink-3">
            <span>Merek</span><span>SPBU · ruang</span>
          </div>
          {daftar.length ? (
            <ul className="max-h-[30rem] divide-y divide-grid overflow-y-auto overscroll-contain">
              {daftar.map((m) => {
                const on = aktif?.merek === m.merek;
                return (
                  <li key={m.merek}>
                    <button type="button" onClick={() => setPilih(m.merek)} aria-pressed={on}
                      className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-plane ${on ? "bg-plane" : ""}`}>
                      <span className={`w-36 shrink-0 truncate ${on ? "font-semibold" : ""}`}>{m.merek}</span>
                      <span className="h-2.5 min-w-0 flex-1 rounded-sm bg-[var(--grid)]/50" aria-hidden>
                        <span className="block h-2.5 rounded-sm" style={{ width: `${Math.max(1.5, (100 * m.spbu) / maks)}%`, background: WARNA_KATEGORI[m.kategori] }} />
                      </span>
                      <span className="tnum w-24 shrink-0 text-right text-xs text-ink-2">{n(m.spbu)} · {n(m.ruang)}</span>
                      <span className="text-ink-3" aria-hidden>›</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-3 py-6 text-sm text-ink-2">
              Tidak ada merek yang cocok. Coba ejaan lain; usaha lokal tanpa merek dagang tidak tercatat sebagai merek.
            </p>
          )}
        </div>

        {aktif && <DetailMerek m={aktif} spbuTersewa={spbuTersewa} />}
      </div>
    </div>
  );
}

function DetailMerek({ m, spbuTersewa }: { m: Merek; spbuTersewa: number }) {
  const warna = WARNA_KATEGORI[m.kategori];
  const totJenis = JENIS.reduce((a, j) => a + m.jenis[j.k], 0) || 1;
  const maksWil = Math.max(1, ...Object.values(m.wilayah));
  return (
    <section className="card flex flex-col gap-4 p-4" aria-live="polite" aria-label={`Detail ${m.merek}`}>
      <div>
        <div className="flex items-center gap-1.5 text-xs text-ink-3">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: warna }} aria-hidden />
          {m.kategori}{m.kelompok_bank ? ` · ${m.kelompok_bank}` : ""}
        </div>
        <h3 className="mt-0.5 text-lg font-semibold">{m.merek}</h3>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-sm">
        <Angka k="SPBU" v={n(m.spbu)} />
        <Angka k="Ruang disewa" v={n(m.ruang)} />
        <Angka k="Provinsi" v={n(m.provinsi)} />
        <Angka k="Cakupan SPBU tersewa" v={pct((100 * m.spbu) / spbuTersewa)} />
      </dl>

      <div>
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-3">Jenis SPBU</h4>
        <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-sm" aria-hidden>
          {JENIS.map((j) => m.jenis[j.k] > 0 && <span key={j.k} style={{ width: `${(100 * m.jenis[j.k]) / totJenis}%`, background: j.warna }} />)}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-2">
          {JENIS.map((j) => (
            <span key={j.k} className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm" style={{ background: j.warna }} aria-hidden />{j.label} <span className="tnum">{n(m.jenis[j.k])}</span></span>
          ))}
        </div>
      </div>

      <div>
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-3">SPBU per wilayah</h4>
        <ul className="flex flex-col gap-1 text-xs">
          {WILAYAH.map((w) => {
            const v = m.wilayah[w] ?? 0;
            return (
              <li key={w} className="flex items-center gap-2">
                <span className="w-36 shrink-0 truncate text-ink-2" title={w}>{LABEL_WILAYAH[w] ?? w}</span>
                <span className="h-2 min-w-0 flex-1" aria-hidden>
                  {v > 0 && <span className="block h-2 rounded-sm" style={{ width: `${Math.max(2, (100 * v) / maksWil)}%`, background: warna }} />}
                </span>
                <span className="tnum w-10 shrink-0 text-right">{n(v)}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-3">Provinsi teratas</h4>
        <ol className="flex flex-col gap-0.5 text-sm">
          {m.provinsi_teratas.map((p) => (
            <li key={p.provinsi} className="flex justify-between gap-2"><span className="truncate">{p.provinsi}</span><span className="tnum text-ink-2">{n(p.spbu)} SPBU</span></li>
          ))}
        </ol>
      </div>

      {m.cobrand_spbu > 0 && (
        <p className="rounded-md bg-plane px-3 py-2 text-xs text-ink-2">
          {n(m.cobrand_spbu)} SPBU memakai format co-brand Bright (mis. Bright by {m.merek}). Dihitung sebagai pihak lain; status ini masih menunggu keputusan tim.
        </p>
      )}
    </section>
  );
}

function Angka({ k, v }: { k: string; v: string }) {
  return (
    <div className="min-w-0 rounded-md bg-plane px-2 py-1.5">
      <dt className="truncate text-xs text-ink-3">{k}</dt>
      <dd className="tnum truncate font-semibold">{v}</dd>
    </div>
  );
}
