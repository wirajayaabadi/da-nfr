"use client";

import { n, pct } from "@/lib/format";
import { ChartCard, DataTable, Insight, PageHeader, StatTile } from "@/components/ui";
import { Columns, Heatmap, RankedBars, SegmentedBar } from "@/components/charts";
import { PetaDominan } from "@/components/mitra/peta-dominan";
import { PenjelajahMerek } from "@/components/mitra/penjelajah-merek";
import { KATEGORI, KELOMPOK_BANK, SINGKAT, WARNA_BANK, WARNA_KATEGORI, mitra, type Kategori, type Merek } from "@/lib/mitra";

const UTAMA: Kategori[] = ["Perbankan & ATM", "F&B / Kuliner", "Minimarket & Ritel", "Nitrogen & Perawatan"];

export default function Page() {
  const { ringkasan: r, komposisi, kategori, bank } = mitra;
  const ruangLain = (k: string) => komposisi.find((c) => c.milik === "Pihak lain" && c.bagian === k)?.ruang ?? 0;
  const bankMerek = mitra.merek.filter((m) => m.kategori === "Perbankan & ATM");
  const bankNasional = bankMerek.filter((m) => m.kelompok_bank !== "Bank daerah (BPD) dan BPR");
  const bankDaerah = bankMerek.filter((m) => m.kelompok_bank === "Bank daerah (BPD) dan BPR");
  const nonbankMerek = mitra.merek.filter((m) => m.kategori !== "Perbankan & ATM");
  const [b1, b2] = bankNasional;
  const tanpaPct = (100 * r.spbu_tanpa_pihak_lain) / r.spbu_tersewa;
  const dominanBank = mitra.dominan.find((d) => d.kelompok === "Perbankan & ATM")?.spbu ?? 0;
  const seri = mitra.dominan.find((d) => d.kelompok === "Seri (campuran)")?.spbu ?? 0;
  const katLokal = [...kategori].filter((k) => k.kategori !== "Perbankan & ATM").sort((a, b) => b.ruang_lokal / b.ruang - a.ruang_lokal / a.ruang);

  const heat = mitra.provinsi.slice(0, 15).map((p) => ({
    provinsi: p.provinsi, total: p.pihak_lain, ...Object.fromEntries(KATEGORI.map((k) => [SINGKAT[k], p[k]])),
  }));

  return (
    <>
      <PageHeader
        title="Mitra bisnis"
        lead={<>Siapa saja mitra di luar Pertamina yang menyewa ruang di SPBU, di mana mereka berada, dan merek apa saja yang bekerja sama. Ruang dikelompokkan menurut produk atau merek yang dijual: LPG, pelumas, PLTS, dan Bright Store/Cafe dihitung bisnis Pertamina; sisanya mitra pihak lain. Sumber: {mitra.sumber}. Untuk internal: memuat nama merek mitra.</>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Ruang mitra pihak lain" value={n(r.pihak_lain)} sub={`${pct(r.pihak_lain_pct)} dari ${n(r.tersewa)} ruang tersewa`} />
        <StatTile label="Merek mitra dikenali" value={n(r.merek)} sub={`${n(bankMerek.length)} bank, ${n(nonbankMerek.length)} merek non-bank`} />
        <StatTile label="Perbankan & ATM" value={n(bank.ruang)} sub={`ruang di ${n(bank.spbu)} SPBU, kategori mitra terbesar`} />
        <StatTile label="SPBU tanpa mitra pihak lain" value={n(r.spbu_tanpa_pihak_lain)} sub={`${pct(tanpaPct)} dari ${n(r.spbu_tersewa)} SPBU tersewa`} tone="warn" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <ChartCard className="lg:col-span-3" title="Siapa yang mengisi ruang tersewa"
          note={`Baris atas: bisnis Pertamina dibanding mitra pihak lain. Baris bawah: ${n(r.pihak_lain)} ruang mitra pihak lain menurut kategori.`}
          table={<DataTable rows={komposisi} columns={[{ key: "milik", label: "Pemilik bisnis" }, { key: "bagian", label: "Bagian" }, { key: "ruang", label: "Ruang", align: "right", render: (c) => n(c.ruang) }, { key: "pct", label: "% tersewa", align: "right", render: (c) => pct((100 * c.ruang) / r.tersewa) }]} />}>
          <div className="flex flex-col gap-5">
            <SegmentedBar total={r.tersewa} parts={[
              { label: "Bisnis Pertamina", value: r.pertamina, color: "var(--ink-3)" },
              { label: "Mitra pihak lain", value: r.pihak_lain, color: "var(--seq-500)" },
            ]} />
            <SegmentedBar total={r.pihak_lain} parts={[
              ...UTAMA.map((k) => ({ label: k, value: ruangLain(k), color: WARNA_KATEGORI[k] })),
              { label: "Kategori lain", value: ruangLain("Kategori lain"), color: "var(--series-7)" },
            ]} />
            <p className="text-xs text-ink-2">
              Tiga kategori terbesar ({r.top3.join(", ")}) mengisi {pct(r.top3_pct)} ruang mitra. Termasuk di dalamnya {n(r.cobrand_ruang)} ruang co-brand Bright (Bright by Alfamart/Indomaret) di {n(r.cobrand_spbu)} SPBU.
            </p>
          </div>
        </ChartCard>

        <ChartCard className="lg:col-span-2" title="Ragam mitra dalam satu SPBU"
          note="Jumlah kategori bisnis pihak lain di tiap SPBU tersewa. 0 = hanya diisi bisnis Pertamina."
          table={<DataTable rows={mitra.sebaran} columns={[{ key: "jumlah", label: "Kategori pihak lain" }, { key: "spbu", label: "SPBU", align: "right", render: (s) => n(s.spbu) }, { key: "pct", label: "%", align: "right", render: (s) => pct((100 * s.spbu) / r.spbu_tersewa) }]} />}>
          <Columns rows={mitra.sebaran} label="jumlah" value="spbu" color="var(--seq-500)" height={240}
            tip={(s) => [{ label: "SPBU", value: n(s.spbu) }, { label: "% SPBU tersewa", value: pct((100 * s.spbu) / r.spbu_tersewa) }]} />
          <p className="mt-2 text-xs text-ink-2">{pct((100 * r.spbu_maks1) / r.spbu_tersewa)} SPBU punya paling banyak satu kategori mitra pihak lain.</p>
        </ChartCard>
      </div>

      <div className="mt-4">
        <ChartCard title="Kategori bisnis mitra" note="Ruang tersewa per kategori. Merek yang tercatat di kategori “Lainnya” (mis. Circle K, McDonald's, Honda) dipindah ke kategori bisnisnya, jadi angkanya sedikit berbeda dari menu Segmen tenant."
          table={<DataTable rows={kategori} columns={[{ key: "kategori", label: "Kategori" }, { key: "ruang", label: "Ruang", align: "right", render: (k) => n(k.ruang) }, { key: "persen", label: "% ruang mitra", align: "right", render: (k) => pct(k.persen) }, { key: "spbu", label: "SPBU", align: "right", render: (k) => n(k.spbu) }, { key: "merek", label: "Merek", align: "right", render: (k) => n(k.merek) }, { key: "ruang_lokal", label: "Ruang usaha lokal", align: "right", render: (k) => `${n(k.ruang_lokal)} (${pct((100 * k.ruang_lokal) / k.ruang, 0)})` }]} />}>
          <RankedBars rows={kategori} label="kategori" value="ruang" colorOf={(k) => WARNA_KATEGORI[k.kategori]}
            tip={(k) => [{ label: "Ruang", value: n(k.ruang) }, { label: "% ruang mitra", value: pct(k.persen) }, { label: "SPBU", value: n(k.spbu) }, { label: "Merek dikenali", value: n(k.merek) }, { label: "Ruang usaha lokal", value: n(k.ruang_lokal) }]} />
        </ChartCard>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <Insight>Lebih dari separuh ruang tersewa ({pct(r.pihak_lain_pct)}) sudah diisi mitra pihak lain, dan tiga kategori menguasai {pct(r.top3_pct)} di antaranya. Portofolio mitra masih bertumpu pada bank, kuliner, dan minimarket.</Insight>
        <Insight tone="warn">{n(r.spbu_tanpa_pihak_lain)} SPBU ({pct(tanpaPct)}) punya ruang tersewa tetapi hanya untuk bisnis Pertamina. Ini kumpulan SPBU paling jelas untuk ditawarkan ke mitra baru.</Insight>
        <Insight tone="good">Bank menjadi kategori dominan di {n(dominanBank)} SPBU. Di {n(seri)} SPBU lain tidak ada kategori yang unggul karena tiap SPBU rata-rata hanya punya sedikit ruang mitra.</Insight>
      </div>

      <h2 className="mt-10 text-lg font-semibold">Sebaran mitra di peta</h2>
      <p className="mt-1 max-w-3xl text-sm text-ink-2">Setiap titik adalah SPBU yang punya ruang tersewa, diwarnai menurut kategori mitra pihak lain dengan ruang terbanyak di SPBU itu.</p>
      <div className="card mt-3 p-4">
        <PetaDominan wilayah={mitra.dominan_wilayah} jumlah={mitra.dominan} spbuTersewa={r.spbu_tersewa} />
      </div>

      <h2 className="mt-10 text-lg font-semibold">Perbankan & ATM</h2>
      <p className="mt-1 max-w-3xl text-sm text-ink-2">{n(bank.bank)} bank menyewa {n(bank.ruang)} ruang di {n(bank.spbu)} SPBU. {n(bank.tanpa_nama)} ruang ATM lain tidak mencantumkan nama bank.</p>
      <div className="mt-3 grid gap-4 lg:grid-cols-5">
        <ChartCard className="lg:col-span-2" title="Kelompok bank" note="Ruang tersewa per kelompok. BSI dihitung bank BUMN."
          table={<DataTable rows={bank.kelompok} columns={[{ key: "kelompok", label: "Kelompok" }, { key: "bank", label: "Bank", align: "right", render: (k) => n(k.bank) }, { key: "ruang", label: "Ruang", align: "right", render: (k) => n(k.ruang) }, { key: "spbu", label: "SPBU", align: "right", render: (k) => n(k.spbu) }]} />}>
          <SegmentedBar total={bank.ruang - bank.tanpa_nama} parts={bank.kelompok.map((k) => ({ label: k.kelompok, value: k.ruang, color: WARNA_BANK[k.kelompok] }))} />
          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
            {bank.kelompok.map((k) => (
              <div key={k.kelompok} className="rounded-md bg-plane px-3 py-2">
                <dt className="text-xs text-ink-3">{k.kelompok}</dt>
                <dd className="tnum font-semibold">{n(k.spbu)} SPBU <span className="font-normal text-ink-2">· {n(k.bank)} bank</span></dd>
              </div>
            ))}
            <div className="rounded-md bg-plane px-3 py-2">
              <dt className="text-xs text-ink-3">SPBU tersewa tanpa bank</dt>
              <dd className="tnum font-semibold text-critical">{n(bank.spbu_tanpa_bank)} SPBU</dd>
            </div>
          </dl>
          <div className="mt-4">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-3">Bank daerah dan BPR</h3>
            <ul className="flex flex-wrap gap-1.5 text-xs">
              {bankDaerah.map((m) => (
                <li key={m.merek} className="rounded-md border border-grid px-2 py-0.5">{m.merek} <span className="tnum text-ink-3">{n(m.spbu)}</span></li>
              ))}
            </ul>
          </div>
        </ChartCard>

        <ChartCard className="lg:col-span-3" title="Bank nasional menurut jumlah SPBU" note="Arahkan kursor ke batang untuk melihat jumlah ruang dan provinsi."
          table={<TabelMerek rows={bankMerek} />}>
          <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
            {KELOMPOK_BANK.slice(0, 2).map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: WARNA_BANK[k] }} aria-hidden />{k}</span>
            ))}
          </div>
          <RankedBars rows={bankNasional} label="merek" value="spbu" colorOf={(m) => WARNA_BANK[m.kelompok_bank ?? "Bank BUMN"]}
            tip={(m) => [{ label: "SPBU", value: n(m.spbu) }, { label: "Ruang", value: n(m.ruang) }, { label: "Provinsi", value: n(m.provinsi) }, { label: "Kelompok", value: m.kelompok_bank ?? "–" }]} />
        </ChartCard>
      </div>
      {b1 && b2 && (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <Insight>{b1.merek} dan {b2.merek} paling luas jaringannya ({n(b1.spbu)} dan {n(b2.spbu)} SPBU). Keduanya mitra acuan untuk perluasan layanan perbankan di SPBU.</Insight>
          <Insight tone="warn">{n(bank.spbu_tanpa_bank)} SPBU tersewa belum punya ATM atau layanan bank. Bank daerah baru hadir di {n(bank.kelompok[2]?.spbu ?? 0)} SPBU: ruang tawar untuk BPD di provinsi masing-masing.</Insight>
        </div>
      )}

      <h2 className="mt-10 text-lg font-semibold">Jelajahi merek mitra</h2>
      <p className="mt-1 max-w-3xl text-sm text-ink-2">
        Pilih kategori atau cari nama merek, lalu klik merek untuk melihat sebarannya. {pct(r.nonbank_bermerek_pct)} ruang mitra non-bank dikelola merek yang dikenali; sisanya usaha lokal.
        Porsi usaha lokal paling besar ada di {katLokal.slice(0, 2).map((k) => `${k.kategori} (${pct((100 * k.ruang_lokal) / k.ruang, 0)})`).join(" dan ")}.
      </p>
      <div className="card mt-3 p-4">
        <PenjelajahMerek merek={mitra.merek} kategori={kategori} spbuTersewa={r.spbu_tersewa} />
      </div>

      <div className="mt-4">
        <ChartCard title="Ruang mitra per provinsi dan kategori" note="15 provinsi dengan ruang mitra pihak lain terbanyak. Warna = jumlah ruang (skala log, satu rona biru). Tombol Tabel menampilkan semua provinsi."
          table={<DataTable max={60} rows={mitra.provinsi} columns={[
            { key: "provinsi", label: "Provinsi" },
            { key: "spbu", label: "SPBU tersewa", align: "right", render: (p) => n(p.spbu) },
            { key: "pihak_lain", label: "Ruang mitra", align: "right", render: (p) => n(p.pihak_lain) },
            { key: "pihak_lain_pct", label: "% ruang tersewa", align: "right", render: (p) => pct(p.pihak_lain_pct) },
            { key: "spbu_tanpa_pihak_lain", label: "SPBU tanpa mitra", align: "right", render: (p) => n(p.spbu_tanpa_pihak_lain) },
            ...KATEGORI.map((k) => ({ key: k, label: SINGKAT[k], align: "right" as const, render: (p: (typeof mitra.provinsi)[number]) => n(p[k]) })),
          ]} />}>
          <Heatmap rows={heat} rowKey="provinsi" columns={KATEGORI.map((k) => SINGKAT[k])} totalKey="total" />
        </ChartCard>
      </div>

      <section className="card mt-4 p-4 text-sm leading-6 text-ink-2">
        <h2 className="mb-2 text-sm font-semibold text-ink">Cara membaca dan batasan data</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Dasar hitungan: {n(r.tersewa)} ruang tersewa di {n(r.spbu_tersewa)} SPBU, sama dengan menu lain di dasbor. Pembagian Pertamina dan pihak lain mengikuti produk atau merek yang dijual, bukan badan usaha penyewa. Hanya {n(r.operator_grup_pertamina)} ruang yang penyewanya tercatat sebagai entitas grup Pertamina.</li>
          <li>Co-brand Bright (Bright by Alfamart/Indomaret) dihitung pihak lain karena dikelola mitra ritel. Keputusan akhir klasifikasinya masih menunggu tim.</li>
          <li>Merek dikenali dari nama outlet dan nama penyewa. Ruang tanpa merek dagang yang dikenali dihitung usaha lokal; sebagian bisa saja waralaba kecil yang belum ada di daftar.</li>
          <li>Kategori dominan = kategori pihak lain dengan ruang terbanyak di satu SPBU. Bila sama banyak, SPBU masuk kelompok Seri.</li>
          <li>Halaman ini memuat nama merek mitra dan hanya angka agregat (tanpa nama perusahaan penyewa, tarif, atau tanggal kontrak). Tetap untuk penggunaan internal. Data dibuat ulang dengan <code>python3 dasbor_mitra.py</code> di folder data_analytics.</li>
        </ul>
      </section>
    </>
  );
}

function TabelMerek({ rows }: { rows: Merek[] }) {
  return (
    <DataTable max={100} rows={rows} columns={[
      { key: "merek", label: "Merek" },
      { key: "kelompok_bank", label: "Kelompok", render: (m) => m.kelompok_bank ?? m.kategori },
      { key: "spbu", label: "SPBU", align: "right", render: (m) => n(m.spbu) },
      { key: "ruang", label: "Ruang", align: "right", render: (m) => n(m.ruang) },
      { key: "provinsi", label: "Provinsi", align: "right", render: (m) => n(m.provinsi) },
    ]} />
  );
}
