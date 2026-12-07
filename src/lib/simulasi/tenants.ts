import { readFileSync } from 'node:fs';
import path from 'node:path';
import { data, type SegmentRow } from '@/lib/data';
import type { Lahan, Meta, Spbu } from '@/lib/eksplorasi';
import { n, pct, rp } from '@/lib/format';
import { survei, type Dist } from '@/lib/perilaku';
import type { SimulasiSumber, Stop, StopStat } from './types';

/**
 * Isi kartu setiap titik kunjungan di SPBU COCO 31.137.01 Gandaria. Angka dibaca dari data dasbor:
 * lahan SPBU ini (public/eksplorasi, hasil eksplorasi.py), angka nasional Brightspace
 * (analytics.json), dan survei konsumen (perilaku.json). Tidak ada angka yang ditulis tangan.
 * Hanya dipanggil dari server component.
 */

const NOMOR = '3113701';
const N_SURVEI = `Survei konsumen, n = ${survei.n}`;

function bacaJson<T>(...parts: string[]): T {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'public', 'eksplorasi', ...parts), 'utf8')) as T;
}

/** Profil dan seluruh baris lahan SPBU 31.137.01 di penjelajah data. */
function spbuIni() {
  const spbu = bacaJson<Spbu[]>('spbu.json').find((s) => s.no === NOMOR);
  if (!spbu) throw new Error(`Simulasi SPBU: SPBU ${NOMOR} tidak ada di spbu.json`);
  const prov = bacaJson<Meta>('meta.json').provinsi.find((p) => p.nama === spbu.prov);
  if (!prov) throw new Error(`Simulasi SPBU: provinsi ${spbu.prov} tidak ada di meta.json`);
  const lahan = bacaJson<Lahan[]>('lahan', `${prov.slug}.json`).filter((l) => l.no === NOMOR);
  return { spbu, lahan };
}

function segmen(nama: string): SegmentRow {
  const row = data.by_segment.find((s) => s.segmen === nama);
  if (!row) throw new Error(`Simulasi SPBU: segmen "${nama}" tidak ada di analytics.json`);
  return row;
}

/** Tiga angka nasional baku untuk satu segmen tenant. */
function nasional(s: SegmentRow): StopStat[] {
  return [
    { label: 'Lahan tersewa segmen ini', value: n(s.lahan), note: 'nasional' },
    { label: 'Porsi lahan tersewa', value: pct(s.share_tersewa_pct) },
    { label: 'Tarif sewa median', value: `${rp(s.harga_median)}/th`, note: 'nasional' },
  ];
}

function mitra(nama: string, max = 6) {
  return data.top_brands
    .filter((b) => b.segmen === nama)
    .slice(0, max)
    .map((b) => ({ nama: b.brand, lahan: `${n(b.lahan)} lahan` }));
}

/** Persentase satu pilihan survei berdasarkan labelnya. */
function p(list: Dist[], label: string) {
  return pct(list.find((d) => d.label === label)?.pct);
}

function bocor(kategori: string) {
  const row = survei.kebocoran.find((k) => k.kategori === kategori);
  return { luar: pct(row?.luar), spbu: pct(row?.spbu) };
}

function alternatif(id: string) {
  const a = data.alternatives.find((x) => x.id === id);
  if (!a) throw new Error(`Simulasi SPBU: alternatif ${id} tidak ada di analytics.json`);
  return `${a.id} · ${a.nama} (${a.kuadran})`;
}

export function buildStops(): Stop[] {
  const { spbu, lahan } = spbuIni();
  const o = data.overview;
  const r = survei.ringkasan;
  const kenal = survei.nonbbm.diketahui;
  const manfaat = survei.permintaan.bermanfaat;

  // Satu kode lahan bisa tercatat di beberapa baris; petak yang dipilih: luas terbesar,
  // utamakan kode yang tidak dipakai baris lain.
  const pakaiKode = new Map<string, number>();
  for (const l of lahan) pakaiKode.set(l.k, (pakaiKode.get(l.k) ?? 0) + 1);
  const kodeGanda = [...pakaiKode.values()].filter((v) => v > 1).length;
  const kode = (l: Lahan) => l.k.replace(`${NOMOR}-`, '');
  function petak(cocok: (l: Lahan) => boolean, apa: string) {
    const rows = lahan.filter(cocok);
    if (!rows.length) throw new Error(`Simulasi SPBU: lahan "${apa}" tidak ada di SPBU ${NOMOR}`);
    const luas = Math.max(...rows.map((l) => l.lu ?? 0));
    const terbesar = rows.filter((l) => (l.lu ?? 0) === luas);
    const pilih = terbesar.find((l) => pakaiKode.get(l.k) === 1) ?? terbesar[0];
    return { luas, kode: kode(pilih), status: pilih.st };
  }
  const outlet = (nama: string) => (l: Lahan) => l.o === nama && l.st === 'Tersewa';
  const statPetak = (label: string, x: ReturnType<typeof petak>): StopStat => ({ label, value: `${n(x.luas)} m²`, note: x.kode });

  const tersewa = lahan.filter((l) => l.st === 'Tersewa');
  const merek = new Set(tersewa.map((l) => l.o).filter((nama) => nama && nama !== '-' && !nama.startsWith('Belum ada')));
  const segmenAda = new Set(tersewa.map((l) => l.seg).filter((s) => !['Tidak terklasifikasi', 'Lainnya', 'Kosong (Tersedia)'].includes(s)));
  const mall = [...spbu.area].filter((a) => a.k === 'mall' && a.km != null).sort((a, b) => (a.km ?? 0) - (b.km ?? 0))[0];
  const toiletTercatat = spbu.fas.includes('Toilet');

  const tomoro = petak(outlet('Tomoro Coffee'), 'Tomoro Coffee');
  const bright = petak(outlet('Bright Store'), 'Bright Store');
  const kopken = petak(outlet('Kopi Kenangan'), 'Kopi Kenangan');
  const rotio = petak(outlet("Roti'O"), "Roti'O");
  const grab = petak(outlet('Booth Pameran Grab'), 'Booth Grab');
  const olimart = petak(outlet('Bright Olimart'), 'Bright Olimart');
  const npso = petak(outlet('LPG Non PSO'), 'LPG Non PSO');
  const lpg3 = petak(outlet('LPG 3 Kg'), 'LPG 3 Kg');
  // IN-006 tercatat dua baris: "PLTS Ex. PPI" (luas 0) dan "Solar Panel (PLTS)" (24 m²); ambil keduanya.
  const plts = petak((l) => l.st === 'Tersewa' && (l.seg === 'Energi Baru (EV/PLTS)' || /PLTS/i.test(l.ds)), 'PLTS');
  const pltsUnused = petak((l) => l.st === 'Tersedia' && /PLTS/i.test(l.ds), 'PLTS tersedia');
  const bengkel = petak((l) => kode(l) === 'IN-004', 'IN-004');
  const kosong = petak((l) => kode(l) === 'OU-012', 'OU-012');
  const bank = [...new Set(tersewa.filter((l) => l.seg === 'Perbankan & ATM').map((l) => l.o.replace(/^Bank\s+/i, '')))];
  const olimartSeg = tersewa.find((l) => l.o === 'Bright Olimart')?.seg ?? '';
  const perawatanDiSini = [...new Set(tersewa.filter((l) => l.seg === 'Nitrogen & Perawatan').map((l) => l.o.replace(/^Other Services - /, '')))];

  const lpg = segmen('LPG & Bright Gas');
  const atm = segmen('Perbankan & ATM');
  const oli = segmen('Pelumas & Oli');
  const fnb = segmen('F&B / Kuliner');
  const ritel = segmen('Minimarket & Ritel');
  const nitro = segmen('Nitrogen & Perawatan');
  const pameran = segmen('Pameran & Promosi');
  const ev = segmen('Energi Baru (EV/PLTS)');
  const kosongSeg = segmen('Kosong (Tersedia)');

  const antreLama = survei.kunjungan.antre
    .filter((d) => d.label === '11–20 menit' || d.label === '> 20 menit')
    .reduce((a, d) => a + d.pct, 0);
  const kecil = data.vacancy.by_luas.find((b) => b.bucket === '< 10 m²')?.lahan ?? 0;
  const fasilitas = (nama: string) => data.facilities.coverage.find((f) => f.fasilitas === nama)?.pct;
  const ban = bocor('Ban/angin/nitrogen');
  const kopi = bocor('Kopi/minuman');
  const harian = bocor('Kebutuhan harian');
  const bayar = bocor('Pembayaran');

  const stops: Omit<Stop, 'no'>[] = [
    {
      id: 'spbu',
      nama: 'SPBU COCO 31.137.01 Gandaria',
      kind: 'Gambaran umum',
      segmen: null,
      pengalaman: `SPBU milik dan dikelola Pertamina (COCO) di Jl. Raya Jakarta–Bogor, Pekayon, Pasar Rebo, Jakarta Timur${mall ? `, ${n(mall.km, 1)} km dari ${mall.n}` : ''}. Kendaraan masuk dari utara, mengisi BBM di bawah kanopi, lalu keluar lewat deretan tenant di selatan.`,
      stats: [
        { label: 'Lahan tercatat', value: n(spbu.lahan), note: 'Brightspace' },
        { label: 'Lahan tersewa', value: n(spbu.tersewa) },
        { label: 'Lahan tersedia', value: n(spbu.kosong) },
        { label: 'Okupansi SPBU ini', value: pct((spbu.tersewa / spbu.lahan) * 100), note: `nasional ${pct(o.okupansi_pct)}` },
      ],
      mitra: [],
      suara: `${pct(r.langsung_pergi_pct)} responden langsung pergi setelah isi BBM (${N_SURVEI}). Tenant di sini bersaing dengan keinginan itu.`,
      insight: `${n(merek.size)} merek tenant dari ${n(segmenAda.size)} segmen di satu SPBU. Datanya perlu dirapikan: ${n(kodeGanda)} kode lahan dipakai lebih dari satu baris, dan petak bengkel masih tercatat Tersedia.`,
      tautan: { href: `/data/spbu/${spbu.id}`, label: 'Profil SPBU di penjelajah data' },
    },
    {
      id: 'bbm',
      nama: 'Pulau pompa BBM',
      kind: 'Bisnis inti',
      segmen: null,
      pengalaman: 'Enam pulau pompa di bawah satu kanopi panjang; baris paling belakang melayani truk. Selama antre, pelanggan melihat deretan tenant di ujung kanopi: inilah momen menarik mereka mampir.',
      stats: [
        { label: 'Pengendara sepeda motor', value: p(survei.profil.kendaraan, 'Sepeda motor'), note: N_SURVEI },
        { label: 'Antre lebih dari 10 menit', value: pct(antreLama) },
        { label: 'Langsung pergi', value: pct(r.langsung_pergi_pct) },
        { label: 'Tak mau tambah waktu', value: pct(r.tidak_mau_tambah_waktu_pct) },
      ],
      mitra: [],
      insight: 'Tenant NFR bersaing dengan keinginan pelanggan untuk segera pergi. Yang menang adalah layanan yang cepat, terlihat dari jalur antre, dan relevan untuk pemotor.',
      tautan: { href: '/perilaku', label: 'Perilaku konsumen' },
    },
    {
      id: 'fasilitas',
      nama: 'Toilet & musala',
      kind: 'Fasilitas',
      segmen: null,
      pengalaman: 'Di belakang kanopi, dekat area tangki. Bagi banyak pengemudi, toilet dan musala adalah alasan berhenti lebih lama.',
      stats: [
        { label: 'Fasilitas tercatat di SPBU ini', value: n(spbu.fas.length), note: toiletTercatat ? undefined : 'toilet tidak tercatat' },
        { label: 'SPBU mencatat toilet', value: pct(fasilitas('Toilet')), note: 'nasional' },
        { label: 'SPBU mencatat musala', value: pct(fasilitas('Mushola')), note: 'nasional' },
        { label: 'Menilai tempat istirahat bermanfaat', value: p(manfaat, 'Tempat istirahat'), note: N_SURVEI },
      ],
      mitra: [],
      suara: `${p(survei.kunjungan.setelah_isi, 'Toilet/musala/istirahat')} responden memakai toilet, musala, atau tempat istirahat setelah isi BBM (${N_SURVEI}).`,
      insight: `${toiletTercatat ? 'Profil SPBU ini mencatat toilet dan musala.' : 'Profil SPBU ini mencatat musala tetapi tidak mencatat toilet, padahal toiletnya ada.'} Melengkapi profil fasilitas adalah ${alternatif('A9')}.`,
      tautan: { href: '/lokasi', label: 'Lokasi & fasilitas' },
    },
    {
      id: 'plts',
      nama: 'PLTS atap kantor',
      kind: 'Tenant NFR',
      segmen: ev.segmen,
      pengalaman: 'Panel surya terpasang di atap kantor SPBU dan tercatat sebagai lahan sewa. Lihat dari atas: dua baris panel di kedua sisi atap.',
      stats: [statPetak('PLTS terpasang', plts), { label: 'Atap kantor masih tersedia', value: `${n(pltsUnused.luas)} m²`, note: pltsUnused.kode }, ...nasional(ev).slice(0, 2)],
      mitra: mitra(ev.segmen),
      suara: `Baru ${p(kenal, 'Charging EV')} responden tahu ada layanan charging EV di SPBU (${N_SURVEI}).`,
      insight: `Segmen energi baru baru ${n(ev.lahan)} lahan secara nasional. Atap dan kanopi SPBU bisa disewakan sebagai ${alternatif('A12')}.`,
      tautan: { href: '/rekomendasi#A12', label: 'Rekomendasi A12' },
    },
    {
      id: 'pelumas',
      nama: 'Bengkel Fastron & Enduro',
      kind: 'Tenant NFR',
      segmen: oli.segmen,
      pengalaman: 'Bengkel ganti oli dan servis ringan dengan pelumas Pertamina, buka di antara kantor SPBU dan Tomoro Coffee.',
      stats: [{ label: 'Petak bengkel di data', value: `${n(bengkel.luas)} m²`, note: `${bengkel.kode} · tercatat ${bengkel.status}` }, ...nasional(oli)],
      mitra: mitra(oli.segmen),
      suara: `Hanya ${p(kenal, 'Ganti oli')} responden tahu ada layanan ganti oli di SPBU; ${p(manfaat, 'Servis ringan')} menilai servis ringan bermanfaat (${N_SURVEI}).`,
      insight: `Brightspace mencatat petak ${bengkel.kode} ${bengkel.status}, padahal foto lahannya menunjukkan bengkel ini: contoh data yang perlu diperbarui. Arah pengembangan: ${alternatif('A8')}.`,
      tautan: { href: '/rekomendasi#A8', label: 'Rekomendasi A8' },
    },
    {
      id: 'tomoro',
      nama: 'Tomoro Coffee',
      kind: 'Tenant NFR',
      segmen: fnb.segmen,
      pengalaman: 'Kedai kopi dengan tempat duduk, bersebelahan dengan bengkel: pelanggan yang menunggu servis bisa ngopi.',
      stats: [statPetak('Luas di SPBU ini', tomoro), ...nasional(fnb)],
      mitra: mitra(fnb.segmen),
      suara: `Kopi/minuman dibeli ${kopi.luar} di luar SPBU, hanya ${kopi.spbu} di SPBU (${N_SURVEI}).`,
      insight: `Dua merek kopi berbagi deretan ini (Tomoro dan Kopi Kenangan), dipisah Bright Store. Format besar cocok untuk SPBU ramai; untuk SPBU kecil arahnya ${alternatif('A3')}.`,
      tautan: { href: '/rekomendasi#A3', label: 'Rekomendasi A3' },
    },
    {
      id: 'bright-store',
      nama: 'Bright Store',
      kind: 'Tenant NFR',
      segmen: ritel.segmen,
      pengalaman: 'Minimarket SPBU dengan pojok kopi, ATM di dalam, dan rak kecil seven wax di depan kaca. Silakan masuk dan lihat-lihat.',
      stats: [statPetak('Luas di SPBU ini', bright), ...nasional(ritel)],
      mitra: mitra(ritel.segmen),
      suara: `${p(kenal, 'Bright Store')} responden tahu Bright Store. Kebutuhan harian dibeli ${harian.luar} di luar SPBU, hanya ${harian.spbu} di SPBU (${N_SURVEI}).`,
      insight: `Tarif sewa median segmen ini tertinggi (${rp(ritel.harga_median)}/th). Tantangannya merebut belanja harian yang masih ke minimarket di luar SPBU.`,
      tautan: { href: '/segmen', label: 'Segmen tenant' },
    },
    {
      id: 'atm',
      nama: `ATM ${bank.join(' & ')}`,
      kind: 'Tenant NFR',
      segmen: atm.segmen,
      pengalaman: 'Mesin ATM di dalam Bright Store, dekat pintu: tarik tunai tanpa keluar dari jalur perjalanan.',
      stats: [{ label: 'Bank di SPBU ini', value: n(bank.length), note: `${bank.join(', ')} · di Bright Store` }, ...nasional(atm)],
      mitra: mitra(atm.segmen),
      suara: `${p(kenal, 'ATM/pembayaran')} responden tahu ada ATM di SPBU. Layanan pembayaran dibeli ${bayar.luar} di luar SPBU, ${bayar.spbu} di SPBU (${N_SURVEI}).`,
      insight: `Tenant bernilai sewa tinggi dengan lahan kecil, tetapi berisiko seiring pembayaran nontunai. Arah: ${alternatif('A10')}.`,
      tautan: { href: '/rekomendasi#A10', label: 'Rekomendasi A10' },
    },
    {
      id: 'kopi-kenangan',
      nama: 'Kopi Kenangan',
      kind: 'Tenant NFR',
      segmen: fnb.segmen,
      pengalaman: 'Gerai kopi di ujung barat deretan, dengan parkir motor dan mobil tepat di depannya.',
      stats: [statPetak('Luas di SPBU ini', kopken), ...nasional(fnb)],
      mitra: mitra(fnb.segmen),
      suara: `${p(manfaat, 'Makanan/minuman cepat')} responden menginginkan makanan dan minuman cepat di SPBU (${N_SURVEI}).`,
      insight: `Kopi Kenangan termasuk merek F&B dengan lahan SPBU terbanyak. Permintaan ada; formatnya harus cepat: ${alternatif('A3')}.`,
      tautan: { href: '/segmen', label: 'Segmen tenant' },
    },
    {
      id: 'grab',
      nama: 'Booth Grab',
      kind: 'Tenant NFR',
      segmen: pameran.segmen,
      pengalaman: 'Tenda pendaftaran mitra pengemudi GrabCar di depan Kopi Kenangan, disewa per bulan.',
      stats: [statPetak('Luas di SPBU ini', grab), ...nasional(pameran)],
      mitra: mitra(pameran.segmen),
      suara: `${p(manfaat, 'Area kurir/ojol')} responden menginginkan area kurir/ojol di SPBU (${N_SURVEI}).`,
      insight: `Lahan kecil di area parkir dijual sebagai ruang promosi jangka pendek. Ruang serupa bisa menjadi media iklan: ${alternatif('A7')}.`,
      tautan: { href: '/rekomendasi#A7', label: 'Rekomendasi A7' },
    },
    {
      id: 'lpg',
      nama: 'Gudang Bright Gas & LPG 3 kg',
      kind: 'Tenant NFR',
      segmen: lpg.segmen,
      pengalaman: 'Gudang LPG nonsubsidi (Bright Gas 5,5 kg dan 12 kg) di jalur keluar. Pangkalan LPG 3 kg ada di samping kantor SPBU.',
      stats: [statPetak('Gudang Bright Gas', npso), statPetak('Pangkalan LPG 3 kg', lpg3), ...nasional(lpg).filter((_, i) => i !== 1)],
      mitra: mitra(lpg.segmen),
      insight: `Segmen terbesar (${pct(lpg.share_tersewa_pct)} lahan tersewa nasional) tetapi tarif median paling rendah, ${rp(lpg.harga_median)}/th: volume tinggi, nilai sewa rendah.`,
      tautan: { href: '/harga', label: 'Harga sewa' },
    },
    {
      id: 'nitrogen',
      nama: 'Bright OliMart: isi nitrogen',
      kind: 'Tenant NFR',
      segmen: nitro.segmen,
      pengalaman: 'Kios merah di bawah pohon besar, tepat di jalur keluar: cek tekanan dan isi nitrogen ban sebelum kembali ke jalan.',
      stats: [{ label: 'Luas di SPBU ini', value: `${n(olimart.luas)} m²`, note: `${olimart.kode} · tercatat ${olimartSeg}` }, ...nasional(nitro)],
      mitra: mitra(nitro.segmen),
      suara: `${p(kenal, 'Nitrogen/ban')} responden tahu layanan ini, tertinggi di antara layanan non-BBM. ${ban.luar} membeli layanan ban di luar SPBU, hanya ${ban.spbu} di SPBU (${N_SURVEI}).`,
      insight: `Di data, kios nitrogen ini masuk segmen ${olimartSeg}, sedangkan segmen ${nitro.segmen} di SPBU ini diisi ${perawatanDiSini.join(' dan ')}. Klasifikasi merek perlu diseragamkan.`,
      tautan: { href: '/segmen', label: 'Segmen tenant' },
    },
    {
      id: 'roti-o',
      nama: "Roti'O",
      kind: 'Tenant NFR',
      segmen: fnb.segmen,
      pengalaman: 'Kios roti dan kopi di taman jalur keluar: beli sambil lewat, tanpa parkir lama.',
      stats: [statPetak('Luas di SPBU ini', rotio), ...nasional(fnb)],
      mitra: mitra(fnb.segmen),
      suara: `Kopi/minuman dibeli ${kopi.luar} di luar SPBU, ${kopi.spbu} di SPBU (${N_SURVEI}).`,
      insight: `Kios terbuka di lahan luar, mendekati format ${alternatif('A3')}.`,
      tautan: { href: '/rekomendasi#A3', label: 'Rekomendasi A3' },
    },
    {
      id: 'lahan-kosong',
      nama: 'Petak tersedia di jalur keluar',
      kind: 'Peluang',
      segmen: kosongSeg.segmen,
      pengalaman: 'Petak di samping kios nitrogen ini belum bertenant, padahal dilewati setiap kendaraan yang keluar.',
      stats: [
        statPetak('Petak ini', kosong),
        { label: 'Lahan tersedia di SPBU ini', value: n(spbu.kosong) },
        { label: 'Lahan kosong nasional', value: n(o.lahan_tersedia) },
        { label: 'Lahan kosong < 10 m²', value: pct((kecil / o.lahan_tersedia) * 100, 0), note: `${n(kecil)} lahan` },
      ],
      mitra: [],
      insight: `Potensi sewa lahan kosong nasional sekitar ${rp(o.pendapatan_idle_estimasi)}/th. Sebagian besar kecil, cocok untuk format mikro (kopi, loker paket, nitrogen). Langkah pertama: ${alternatif('A1')}.`,
      tautan: { href: '/rekomendasi#A1', label: 'Rekomendasi A1' },
    },
  ];

  return stops.map((s, i) => ({ ...s, no: i }));
}

export function sumber(): SimulasiSumber {
  return { analitik: data.generated_from, survei: `${survei.sumber}, n = ${survei.n}` };
}
