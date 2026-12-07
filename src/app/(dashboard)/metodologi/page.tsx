import { data } from "@/lib/data";
import { mitra } from "@/lib/mitra";
import { n, rp } from "@/lib/format";
import { PageHeader } from "@/components/ui";

function Section({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="prose-sm mt-2 space-y-2 text-sm leading-6 text-ink-1">{children}</div>
    </section>
  );
}

export default function Page() {
  const o = data.overview, r = data.rules, m = mitra.ringkasan;
  return (
    <>
      <PageHeader title="Metodologi & kualitas data" lead="Bagaimana data dikumpulkan, dibersihkan, dan diubah menjadi skor rekomendasi. Semua langkah dapat direproduksi dengan skrip di repositori (brightspace_scraper.py dan analytics.py)." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Sumber data">
          <p>Marketplace publik <strong>brightspace.pertamina.com</strong> (Pertamina Patra Niaga), diambil pada 14 November 2026 tanpa login: daftar SPBU per kota (endpoint JSON), halaman detail SPBU (alamat, koordinat, fasilitas, area sekitar) dan daftar lahan per SPBU (kode, status, luas, daya, tarif, spesifikasi, outlet).</p>
          <p>Cakupan: {n(o.spbu)} SPBU, {n(o.lahan)} lahan, {n(o.area_sekitar_titik)} titik area sekitar, {n(o.kota)} kota/kabupaten. Data merefleksikan apa yang dipublikasikan pengelola SPBU di marketplace, bukan seluruh aset NFR Pertamina.</p>
        </Section>
        <Section title="Pembersihan">
          <ul className="list-disc space-y-1 pl-5">
            {o.lahan_ganda_dibuang > 0 && (
              <li>{n(o.lahan_ganda_dibuang)} lahan muncul dua kali di halaman SPBU yang sama dengan isi yang sama persis. Tiap lahan dihitung sekali, sama seperti di Bright Match.</li>
            )}
            <li>Tarif bulanan disetahunkan (×12). Tarif di luar {rp(r.price_min)}–{rp(r.price_max)}/tahun ({n(data.price.outlier_dikeluarkan)} lahan) dianggap salah input dan dikeluarkan dari statistik harga; {n(data.price.tanpa_harga)} lahan tidak mencantumkan tarif.</li>
            <li>Luas &gt; {n(r.luas_max)} m² dikeluarkan dari statistik luas (salah satuan).</li>
            <li>Koordinat yang tersimpan tanpa titik desimal/tertukar ({n(o.koordinat_diperbaiki)} SPBU) direkonstruksi dengan kotak pembatas Indonesia dan ditandai.</li>
            <li>Provinsi diambil dari segmen terakhir alamat; {n(data.by_province.find((p) => p.provinsi === "Tidak diketahui")?.spbu ?? 0)} SPBU tanpa provinsi dikelompokkan sebagai “Tidak diketahui”.</li>
            <li>Deskripsi yang terenkripsi/acak di sumber dikosongkan.</li>
          </ul>
        </Section>
        <Section title="Segmentasi tenant">
          <p>Nama outlet (1.800+ variasi ejaan) dipetakan ke segmen lewat kata kunci, aturan pertama yang cocok menang, urutan: {r.segments.join(" → ")}. Lahan berstatus “Tersedia” menjadi “Kosong”; nama kosong/“Region X”/“Belum ada informasi brand” menjadi “Tidak terklasifikasi”; sisanya “Lainnya”.</p>
        </Section>
        <Section title="Skor Impact-Effort">
          <p><strong>Dampak (1–10)</strong> = 1 + 9 × (0,4 × skala + 0,3 × harga + 0,3 × strategis/10), dengan <em>skala</em> = log₁₀(jumlah lahan/SPBU terjangkau)/log₁₀(6.000), <em>harga</em> = level tarif relevan dibagi 3× median nasional (dibatasi 1), dan <em>strategis</em> = penilaian 1–10 atas kesesuaian dengan arah transisi energi, diversifikasi portofolio, dan daya ungkit jaringan.</p>
          <p><strong>Usaha (1–10)</strong> = 1 + 9 × (Σ komponen − 4)/8, dari empat komponen masing-masing 1 (ringan) – 3 (berat): capex, regulasi/perizinan, ketergantungan mitra, perubahan proses internal.</p>
          <p>Kuadran: dampak ≥ 6,5 dan usaha &lt; 5,5 = Quick Win; dampak ≥ 6,5 dan usaha ≥ 5,5 = Major Project; dampak &lt; 6,5 dan usaha &lt; 5,5 = Fill-in; sisanya Thankless Task. Komponen skala dan harga dihitung dari data; komponen strategis dan usaha adalah penilaian konsultan yang sengaja dibuat eksplisit agar bisa diperdebatkan dan dikalibrasi tim.</p>
        </Section>
        <Section title="Menu Mitra bisnis" className="lg:col-span-2">
          <p>Sumber: ekspor basis data Bright Match ({mitra.sumber}). Dasar hitungan sama dengan menu lain: {n(m.tersewa)} ruang tersewa di {n(m.spbu_tersewa)} SPBU.</p>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Pertamina atau pihak lain</strong> ditentukan dari produk atau merek yang dijual di ruang itu, bukan dari badan usaha penyewa. Bisnis Pertamina: LPG &amp; Bright Gas, pelumas (Enduro, Pertamina Lubricants, Bright Olimart, Fastron), Bright Store/Bright Cafe, dan PLTS Pertamina Power Indonesia. Sisanya mitra pihak lain ({n(m.pihak_lain)} ruang). Dasar badan usaha tidak dipakai karena hanya {n(m.operator_grup_pertamina)} ruang yang penyewanya tercatat sebagai entitas grup Pertamina.</li>
            <li><strong>Co-brand Bright</strong> (Bright by Alfamart/Indomaret, {n(m.cobrand_ruang)} ruang di {n(m.cobrand_spbu)} SPBU) dihitung pihak lain karena dikelola mitra ritel. Klasifikasi ini masih menunggu keputusan tim.</li>
            <li><strong>Kategori</strong> mengikuti segmen Bright Match. Ruang “Tidak terklasifikasi” dipetakan ulang lewat kata kunci nama outlet. Untuk tampilan merek, merek yang tercatat di “Lainnya” (mis. Circle K, McDonald&apos;s, Honda) dipindah ke kategori bisnisnya, sehingga angka per kategori sedikit berbeda dari menu Segmen tenant.</li>
            <li><strong>Merek</strong> ({n(m.merek)} merek, termasuk {n(mitra.bank.bank)} bank) dikenali dari pola nama outlet dan nama penyewa. Pola bank hanya berlaku untuk ruang kategori Perbankan &amp; ATM, dan pola nama penyewa hanya di kategori yang sama, agar nama perusahaan yang kebetulan mirip tidak terhitung sebagai bank. Bank dikelompokkan menjadi {mitra.bank.kelompok.map((k) => k.kelompok).join(", ")}; BSI masuk BUMN. Ruang tanpa merek yang dikenali dihitung usaha lokal.</li>
            <li><strong>Kategori dominan</strong> per SPBU = kategori pihak lain dengan ruang terbanyak. Empat kategori terbesar tampil sendiri, sisanya digabung “Kategori lain”. Bila dua kategori atau lebih sama banyak, SPBU masuk “Seri”; SPBU tanpa ruang pihak lain masuk “Tanpa pihak lain”. Wilayah dikelompokkan dari provinsi; SPBU tanpa koordinat yang valid tidak dipetakan.</li>
            <li>Halaman ini memuat nama merek mitra dan angka agregat saja, tanpa nama perusahaan penyewa, tarif, atau tanggal kontrak. Tetap untuk penggunaan internal.</li>
          </ul>
        </Section>
        <Section title="Keterbatasan">
          <ul className="list-disc space-y-1 pl-5">
            <li>Potensi pendapatan idle untuk lahan tanpa tarif memakai median nasional: estimasi kasar, bukan proyeksi keuangan.</li>
            <li>Status “Tersewa/Tersedia” bergantung pada kedisiplinan pengelola memperbarui marketplace.</li>
            <li>Perbandingan okupansi dengan/tanpa data fasilitas dan area sekitar adalah korelasi; SPBU yang rajin mengisi data mungkin memang dikelola lebih baik.</li>
            <li>Pengenalan merek di menu Mitra bisnis berbasis pola nama. Waralaba kecil yang belum ada di daftar pola terhitung usaha lokal, jadi porsi merek dikenali cenderung sedikit lebih rendah dari kenyataan.</li>
            <li>Tidak ada data traffic kendaraan, omzet tenant, atau biaya operasi; skor dampak karenanya berbasis sisi pasokan.</li>
          </ul>
        </Section>
        <Section title="Reproduksi">
          <pre className="overflow-x-auto rounded-md bg-plane p-3 text-xs">{`python brightspace_scraper.py        # scrape -> out/data.json
python analytics.py                  # agregasi -> nfr-dashboard/src/data/analytics.json
(cd data_analytics && python3 dasbor_mitra.py)  # menu Mitra bisnis -> src/data/mitra.json, public/mitra/titik.json
cd nfr-dashboard && npm run dev      # dashboard`}</pre>
        </Section>
      </div>
    </>
  );
}
