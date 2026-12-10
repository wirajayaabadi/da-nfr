'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { site } from '@/config/site';
import type { AdMapController } from '@/lib/simulasi/iklan-scene';
import { IKON_K3, JENIS_K3, ORIENTASI, TINGKAT, TITIK, type JenisK3, type Tingkat, type TitikIklan } from '@/lib/simulasi/iklan';

const FONT = '"Plus Jakarta Sans Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
const SLIDE_W = 1920;
const SLIDE_H = 1080;
const URUTAN: Tingkat[] = ['rekomendasi', 'terbatas', 'larangan'];
const INK = '#101828';
const MUTED = '#475467';
/** Tata letak slide (px). */
const PETA = { left: 48, top: 168, width: 1236, height: 800 };
const PANEL = { left: 1308, top: 168, width: 564, height: 800 };
/** Kartu legenda elemen keselamatan di pojok kiri atas peta. */
const LEGENDA = { left: 14, top: 14, width: 552, height: 118 };

type XY = [number, number];
interface Posisi {
  titik: XY[];
  k3: XY[];
  orientasi: XY[];
}

const PRINSIP = [
  'Rambu, APAR, dan tombol darurat tetap terlihat',
  'Pandangan pengemudi terbuka',
  'Alur kendaraan lancar',
  'Layar digital di zona bahaya wajib Ex-rated',
  'Tidak menahan pelanggan di lajur pompa',
];

/**
 * Satu slide 16:9 (1920 × 1080, diskalakan ke layar): peta konsep penempatan media iklan di atas
 * model 3D SPBU 31.137.01 Gandaria, dengan zona HSSE, penanda bernomor, legenda, dan catatan.
 */
export default function PetaIklan() {
  const stageRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [pos, setPos] = useState<Posisi | null>(null);
  const [aktif, setAktif] = useState<string | null>(null);

  // Skala slide mengikuti ruang yang tersedia.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const ro = new ResizeObserver(() => setScale(Math.min(stage.clientWidth / SLIDE_W, stage.clientHeight / SLIDE_H)));
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let cancelled = false;
    let controller: AdMapController | null = null;
    (async () => {
      try {
        await document.fonts.ready;
        const { createAdMap } = await import('@/lib/simulasi/iklan-scene');
        if (cancelled) return;
        controller = createAdMap(mount, {
          fontFamily: FONT,
          logoSrc: site.brand.logoSrc,
          onFrame: () => {
            if (cancelled || !controller) return;
            const c = controller;
            setPos({
              titik: c.project(TITIK.map((t) => t.at)),
              k3: c.project(IKON_K3.map((k) => k.at)),
              orientasi: c.project(ORIENTASI.map((o) => o.at)),
            });
            setStatus('ready');
          },
          onContextLost: () => !cancelled && setStatus('error'),
        });
      } catch (error) {
        if (cancelled) return;
        console.error('Peta iklan: adegan gagal dimulai', error);
        setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
      controller?.dispose();
    };
  }, []);

  const hover = useCallback((id: string | null) => setAktif(id), []);

  return (
    <div className="flex h-dvh flex-col bg-[#0b1220]">
      <nav aria-label="Navigasi peta iklan" className="flex shrink-0 items-center gap-2 px-3 py-2 text-sm text-white/85 sm:px-5">
        <Link href="/simulasi" className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 font-semibold ring-1 ring-white/20 hover:bg-white/10">
          <span aria-hidden="true">←</span> Simulasi 3D
        </Link>
        <a href="/presentasi" className="inline-flex min-h-9 items-center rounded-full px-3 font-semibold ring-1 ring-white/20 hover:bg-white/10">
          Presentasi
        </a>
        <a
          href="/deck/peta-iklan-spbu.png"
          download="Peta penempatan iklan SPBU 31.137.01.png"
          className="inline-flex min-h-9 items-center rounded-full px-3 font-semibold ring-1 ring-white/20 hover:bg-white/10"
        >
          Unduh PNG
        </a>
        <p className="ml-auto hidden text-xs text-white/55 sm:block">Arahkan kursor ke daftar untuk menyorot titiknya di peta</p>
      </nav>

      <div ref={stageRef} className="relative min-h-0 flex-1">
        <div className="absolute top-1/2 left-1/2" style={{ width: SLIDE_W * scale, height: SLIDE_H * scale, transform: 'translate(-50%, -50%)' }}>
          <article
            id="slide-peta-iklan"
            aria-labelledby="judul-peta-iklan"
            className="absolute top-0 left-0 origin-top-left overflow-hidden bg-white"
            style={{ width: SLIDE_W, height: SLIDE_H, transform: `scale(${scale})`, color: INK, fontFamily: FONT }}
          >
            <Header />

            {/* Peta 3D */}
            <div className="absolute overflow-hidden rounded-[18px] bg-[#eef2f5] ring-1 ring-[#e4e7ec]" style={PETA}>
              <div ref={mountRef} className="absolute inset-0" />
              {status === 'loading' && <p className="absolute inset-0 grid place-items-center text-lg font-semibold text-[#667085]">Memuat model 3D…</p>}
              {status === 'error' && (
                <p className="absolute inset-0 grid place-items-center px-10 text-center text-lg font-semibold text-[#667085]">
                  Model 3D tidak dapat ditampilkan di perangkat ini. Daftar lokasi di samping tetap berlaku.
                </p>
              )}
              {pos && <Overlay pos={pos} aktif={aktif} onHover={hover} />}
              <LegendaK3 />
            </div>

            <Daftar aktif={aktif} onHover={hover} />
            <Footer />
          </article>
        </div>
      </div>
    </div>
  );
}

function Header() {
  return (
    <header className="absolute flex items-end justify-between gap-10" style={{ left: 48, top: 36, width: 1824, height: 112 }}>
      <div className="min-w-0">
        <p className="text-[15px] font-bold tracking-[0.14em] text-[#d0142b] uppercase">Konsep penempatan media iklan · SPBU COCO 31.137.01 Gandaria</p>
        <h1 id="judul-peta-iklan" className="mt-2 text-[40px] leading-[1.1] font-extrabold tracking-[-0.025em]">
          Iklan ditempatkan di luar zona bahaya, jalur kendaraan, dan jalur evakuasi
        </h1>
        <p className="mt-2 text-[18px]" style={{ color: MUTED }}>
          Perimeter, fasad, dan bagian dalam toko menjadi ruang iklan utama. Area pompa, tangki, dan ventilasi tetap bersih dari media.
        </p>
      </div>
      <ul aria-label="Legenda warna" className="flex shrink-0 flex-col gap-1.5 pb-1">
        {URUTAN.map((t) => (
          <li key={t} className="flex items-center gap-2.5 text-[15px] font-semibold">
            <span aria-hidden="true" className="size-4 rounded-[5px] ring-2" style={{ background: TINGKAT[t].lembut, ['--tw-ring-color' as string]: TINGKAT[t].warna }} />
            <span style={{ color: TINGKAT[t].tegas }}>{TINGKAT[t].en}</span>
            <span className="font-medium" style={{ color: MUTED }}>
              {TINGKAT[t].judul}
            </span>
          </li>
        ))}
      </ul>
    </header>
  );
}

function Badge({ t, size = 26, aktif = false }: { t: TitikIklan; size?: number; aktif?: boolean }) {
  const c = TINGKAT[t.tingkat];
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full font-extrabold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.44,
        background: t.tingkat === 'terbatas' ? '#d79a00' : c.warna,
        boxShadow: aktif ? `0 0 0 4px #ffffff, 0 0 0 7px ${c.warna}` : '0 0 0 2px #ffffff, 0 2px 6px rgb(16 24 40 / 0.25)',
      }}
    >
      {t.id}
    </span>
  );
}

type Box = [number, number, number, number];
const tabrak = (a: Box, b: Box, pad = 4) => a[0] < b[0] + b[2] + pad && b[0] < a[0] + a[2] + pad && a[1] < b[1] + b[3] + pad && b[1] < a[1] + a[3] + pad;

/**
 * Menata label penanda agar tidak saling menutupi: arah yang diutamakan dicoba lebih dulu, lalu
 * delapan arah pada beberapa jarak. Penghalang: titik jangkar, ikon keselamatan, label orientasi,
 * kartu legenda, dan label yang sudah ditempatkan.
 */
function tataLabel(pos: Posisi): XY[] {
  const ctx = document.createElement('canvas').getContext('2d');
  if (ctx) ctx.font = `700 14px ${FONT}`;
  const lebar = (s: string) => 26 + 6 + (ctx ? ctx.measureText(s).width : s.length * 8) + 16;
  const H = 28;
  const terisi: Box[] = [
    [LEGENDA.left, LEGENDA.top, LEGENDA.width, LEGENDA.height],
    ...pos.titik.map(([x, y]): Box => [x - 6, y - 6, 12, 12]),
    ...pos.k3.map(([x, y]): Box => [x - 12, y - 12, 24, 24]),
    ...pos.orientasi.map(([x, y], i): Box => {
      const w = ORIENTASI[i].teks.length * 9 + 24;
      return [x - w / 2, y - 14, w, 28];
    }),
  ];
  const arah = [-90, -45, -135, 0, 180, 45, 135, 90].map((d) => (d * Math.PI) / 180);
  return TITIK.map((t, i) => {
    const [x, y] = pos.titik[i];
    const w = lebar(t.label);
    const kotak = ([dx, dy]: XY): Box => (dx < 0 ? [x + dx + 13 - w, y + dy - H / 2, w, H] : [x + dx - 13, y + dy - H / 2, w, H]);
    const calon: XY[] = [t.geser];
    for (const r of [52, 80, 112, 150]) for (const a of arah) calon.push([Math.round(Math.cos(a) * r * 1.3), Math.round(Math.sin(a) * r)]);
    const muat = (b: Box) => b[0] > 8 && b[1] > 8 && b[0] + b[2] < PETA.width - 8 && b[1] + b[3] < PETA.height - 8;
    const sendiri: Box = [x - 6, y - 6, 12, 12];
    const pilih =
      calon.find((g) => {
        const b = kotak(g);
        return muat(b) && terisi.every((o) => (o[0] === sendiri[0] && o[1] === sendiri[1]) || !tabrak(b, o));
      }) ?? t.geser;
    terisi.push(kotak(pilih));
    return pilih;
  });
}

function Overlay({ pos, aktif, onHover }: { pos: Posisi; aktif: string | null; onHover: (id: string | null) => void }) {
  const geser = useMemo(() => tataLabel(pos), [pos]);
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full overflow-visible">
        {TITIK.map((t, i) => {
          const [x, y] = pos.titik[i];
          const c = TINGKAT[t.tingkat];
          return (
            <g key={t.id} opacity={aktif && aktif !== t.id ? 0.35 : 1}>
              <line x1={x} y1={y} x2={x + geser[i][0]} y2={y + geser[i][1]} stroke={INK} strokeOpacity={0.55} strokeWidth={1.5} />
              <circle cx={x} cy={y} r={5} fill={c.warna} stroke="#ffffff" strokeWidth={2} />
            </g>
          );
        })}
      </svg>

      {IKON_K3.map((k, i) => {
        const [x, y] = pos.k3[i];
        return (
          <span key={i} className="absolute" style={{ left: x - 11, top: y - 11 }}>
            <IkonK3 jenis={k.jenis} />
          </span>
        );
      })}

      {ORIENTASI.map((o, i) => {
        const [x, y] = pos.orientasi[i];
        const jalan = o.jenis === 'jalan';
        return (
          <span
            key={o.teks}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-md px-2.5 py-1 text-[13px] font-bold tracking-wide whitespace-nowrap uppercase ${
              jalan ? 'bg-[#1d2632]/85 text-white' : 'bg-white text-[#101828] shadow-[0_1px_4px_rgb(16_24_40/0.25)]'
            }`}
            style={{ left: x, top: y }}
          >
            {o.jenis === 'masuk' ? '↓ ' : o.jenis === 'keluar' ? '↑ ' : ''}
            {o.teks}
          </span>
        );
      })}

      {TITIK.map((t, i) => {
        const [x, y] = pos.titik[i];
        const [dx, dy] = geser[i];
        const kiri = dx < 0;
        const on = aktif === t.id;
        return (
          <span
            key={t.id}
            className={`pointer-events-auto absolute flex items-center gap-1.5 ${kiri ? 'flex-row-reverse' : ''}`}
            style={{
              left: x + dx,
              top: y + dy,
              transform: `translate(${kiri ? 'calc(-100% + 13px)' : '-13px'}, -50%)`,
              opacity: aktif && !on ? 0.35 : 1,
              zIndex: on ? 2 : 1,
            }}
            onMouseEnter={() => onHover(t.id)}
            onMouseLeave={() => onHover(null)}
          >
            <Badge t={t} aktif={on} />
            <span
              className="rounded-md bg-white/95 px-2 py-[3px] text-[14px] leading-tight font-bold whitespace-nowrap shadow-[0_1px_4px_rgb(16_24_40/0.2)]"
              style={{ color: TINGKAT[t.tingkat].tegas }}
            >
              {t.label}
            </span>
          </span>
        );
      })}
    </div>
  );
}

function Daftar({ aktif, onHover }: { aktif: string | null; onHover: (id: string | null) => void }) {
  return (
    <aside aria-label="Daftar lokasi media" className="absolute flex flex-col justify-between" style={PANEL}>
      {URUTAN.map((t) => {
        const c = TINGKAT[t];
        const items = TITIK.filter((x) => x.tingkat === t);
        return (
          <section key={t} className="rounded-[14px] px-4 pt-3 pb-2.5" style={{ background: c.lembut }}>
            <h2 className="flex items-baseline gap-2 text-[17px] font-extrabold" style={{ color: c.tegas }}>
              <span aria-hidden="true" className="inline-block size-3 rounded-full" style={{ background: c.warna }} />
              {c.en}
              <span className="text-[14px] font-semibold" style={{ color: MUTED }}>
                {c.judul}
              </span>
            </h2>
            <ul className="mt-1.5 flex flex-col gap-[3px]">
              {items.map((x) => (
                <li
                  key={x.id}
                  className="flex items-start gap-2.5 rounded-lg px-1 py-[3px] transition-colors"
                  style={{ background: aktif === x.id ? '#ffffff' : undefined }}
                  onMouseEnter={() => onHover(x.id)}
                  onMouseLeave={() => onHover(null)}
                >
                  <Badge t={x} size={24} />
                  <p className="min-w-0 pt-[3px] text-[13.5px] leading-[1.32]" style={{ color: MUTED }}>
                    <span className="text-[14.5px] font-bold" style={{ color: INK }}>
                      {x.label}.
                    </span>{' '}
                    {x.catatan}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </aside>
  );
}

function Footer() {
  return (
    <footer className="absolute" style={{ left: 48, top: 986, width: 1824 }}>
      <ul className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[14.5px] font-semibold">
        <li className="font-extrabold text-[#d0142b]">Prinsip HSSE</li>
        {PRINSIP.map((p) => (
          <li key={p} className="flex items-center gap-1.5">
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#1f9d55" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8.5 6.5 12 13 4.5" />
            </svg>
            {p}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[13px] leading-snug" style={{ color: '#667085' }}>
        Visual konseptual. Jarak zona indikatif (rujukan NFPA 30A: 6 m dari dispenser, 3 m dari lubang isi dan ujung ventilasi); letak titik isi tangki,
        ventilasi, APAR, dan jalur evakuasi masih perkiraan. Penempatan final wajib melalui validasi HSSE, kajian teknis (struktur dan kelistrikan),
        persetujuan Pertamina, serta izin reklame dan pajak daerah yang berlaku.
      </p>
    </footer>
  );
}

function LegendaK3() {
  const items: Array<[React.ReactNode, string]> = [
    ...(Object.keys(JENIS_K3) as JenisK3[]).map((j): [React.ReactNode, string] => [<IkonK3 key={j} jenis={j} />, JENIS_K3[j]]),
    [<SwatchEvakuasi key="evak" />, 'Jalur evakuasi'],
    [<SwatchJalur key="jalur" />, 'Jalur kendaraan'],
    [<SwatchMedia key="media" />, 'Mockup media iklan'],
  ];
  return (
    <div className="absolute rounded-xl bg-white/92 px-3.5 py-2.5 shadow-[0_2px_10px_rgb(16_24_40/0.12)] ring-1 ring-black/5" style={LEGENDA}>
      <p className="text-[12px] font-extrabold tracking-[0.1em] text-[#667085] uppercase">Elemen keselamatan</p>
      <ul className="mt-1.5 grid grid-cols-3 gap-x-4 gap-y-1.5">
        {items.map(([icon, label]) => (
          <li key={label} className="flex items-center gap-2 text-[13px] font-semibold whitespace-nowrap">
            {icon}
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SwatchEvakuasi() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22">
      <rect x="1" y="7" width="20" height="8" rx="1.5" fill="#e5484d" fillOpacity="0.6" />
      <path d="M6 8.5 9.5 11 6 13.5M12 8.5 15.5 11 12 13.5" stroke="#fff" strokeWidth="1.6" fill="none" />
    </svg>
  );
}

function SwatchJalur() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22">
      <defs>
        <pattern id="arsir" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="2.2" height="5" fill="#e5484d" fillOpacity="0.7" />
        </pattern>
      </defs>
      <rect x="1" y="4" width="20" height="14" rx="2" fill="url(#arsir)" stroke="#e5484d" strokeOpacity="0.6" />
    </svg>
  );
}

function SwatchMedia() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22">
      <rect x="2" y="5" width="18" height="12" rx="1.5" fill="#fff" stroke="#1f9d55" strokeWidth="2" strokeDasharray="4 2" />
    </svg>
  );
}

function IkonK3({ jenis }: { jenis: JenisK3 }) {
  const ring = 'drop-shadow(0 1px 2px rgb(16 24 40 / 0.35))';
  const box = (bg: string, children: React.ReactNode, stroke = '#ffffff') => (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" style={{ filter: ring, flexShrink: 0 }}>
      <circle cx="11" cy="11" r="10" fill={bg} stroke={stroke} strokeWidth="1.6" />
      {children}
    </svg>
  );
  switch (jenis) {
    case 'apar':
      return box(
        '#d7262e',
        <>
          <rect x="8.4" y="8" width="5.2" height="9" rx="1.6" fill="#fff" />
          <path d="M11 8V5.6h3.2M14.2 5.6l1.6 1.6" stroke="#fff" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </>,
      );
    case 'esd':
      return box('#f2c200', <circle cx="11" cy="11" r="4.4" fill="#d7262e" stroke="#7a1015" strokeWidth="1" />);
    case 'rambu':
      return box(
        '#ffffff',
        <>
          <path d="M11 4.6 17.2 15.6H4.8Z" fill="#f2c200" stroke="#101828" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M11 8.6v3.6M11 13.8v.2" stroke="#101828" strokeWidth="1.6" strokeLinecap="round" />
        </>,
        '#101828',
      );
    case 'isi':
      return box(
        '#3d4450',
        <>
          <circle cx="11" cy="11" r="5" fill="none" stroke="#fff" strokeWidth="1.5" />
          <circle cx="11" cy="11" r="2" fill="#fff" />
        </>,
      );
    case 'ventilasi':
      return box(
        '#5b6168',
        <path d="M11 17V7M7.5 6.5h7M8.5 4.8h5" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" fill="none" />,
      );
    case 'kumpul':
      return box(
        '#1f8a4c',
        <path d="M5.5 5.5l3 3M16.5 5.5l-3 3M5.5 16.5l3-3M16.5 16.5l-3-3M8.5 6.8v1.7H6.8M13.5 6.8v1.7h1.7M8.5 15.2v-1.7H6.8M13.5 15.2v-1.7h1.7" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" fill="none" />,
      );
  }
}
