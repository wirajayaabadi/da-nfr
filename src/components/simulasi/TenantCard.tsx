'use client';

import Link from 'next/link';
import type { Stop, StopKind } from '@/lib/simulasi/types';

const KIND_STYLE: Record<StopKind, string> = {
  'Gambaran umum': 'bg-brand-blue-soft text-brand-blue-strong',
  'Bisnis inti': 'bg-brand-red-soft text-brand-red-deep',
  'Tenant NFR': 'bg-brand-green-soft text-brand-green-strong',
  Fasilitas: 'bg-[#e3f2ef] text-[#1f6b61]',
  Peluang: 'bg-[#fdf3dc] text-[#8a5a00]',
};

interface Props {
  stop: Stop;
  tour: { index: number; total: number; onPrev: () => void; onNext: () => void; onEnd: () => void } | null;
  onClose: () => void;
}

/** Kartu data satu titik kunjungan: pengalaman pelanggan, angka, mitra, dan pesan utama. */
export default function TenantCard({ stop, tour, onClose }: Props) {
  const titleId = `kartu-${stop.id}`;
  const last = tour ? tour.index === tour.total - 1 : false;
  return (
    <aside
      aria-labelledby={titleId}
      className="pointer-events-auto flex max-h-full flex-col overflow-hidden rounded-2xl bg-white shadow-[0_12px_40px_rgb(16_24_40/0.22)] ring-1 ring-black/5"
    >
      <div className="flex items-start gap-3 border-b border-line px-5 pt-4 pb-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className={`rounded-full px-2.5 py-1 ${KIND_STYLE[stop.kind]}`}>{stop.kind}</span>
            {stop.no > 0 && <span className="text-subtle">Titik {stop.no}</span>}
          </div>
          <h2 id={titleId} className="mt-2 text-xl leading-tight font-extrabold tracking-[-0.02em] text-[#101828]">
            {stop.nama}
          </h2>
          {stop.segmen && <p className="mt-0.5 text-sm text-subtle">Segmen: {stop.segmen}</p>}
        </div>
        {!tour && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kartu"
            className="-mr-1 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-subtle hover:bg-canvas hover:text-[#101828]"
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M3.5 3.5l9 9m0-9l-9 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <p className="text-[15px] leading-relaxed text-muted">{stop.pengalaman}</p>

        <dl className="mt-4 grid grid-cols-2 gap-2">
          {stop.stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse justify-end rounded-xl bg-canvas px-3 py-2.5">
              <dt className="text-xs leading-snug text-muted">
                {s.label}
                {s.note && <span className="block text-subtle">{s.note}</span>}
              </dt>
              <dd className="tnum text-lg font-extrabold tracking-[-0.02em] text-[#101828]">{s.value}</dd>
            </div>
          ))}
        </dl>

        {stop.mitra.length > 0 && (
          <section className="mt-4">
            <h3 className="text-xs font-bold tracking-[0.08em] text-subtle uppercase">Mitra yang sudah bekerja sama</h3>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {stop.mitra.map((m) => (
                <li key={m.nama} className="rounded-full border border-line px-2.5 py-1 text-xs">
                  <span className="font-semibold text-[#101828]">{m.nama}</span> <span className="tnum text-subtle">· {m.lahan}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {stop.mitra.length === 0 && (stop.kind === 'Tenant NFR' || stop.segmen === 'Logistik & Ekspedisi') && (
          <p className="mt-4 text-xs text-subtle">Belum ada mitra segmen ini di daftar 25 brand terbesar.</p>
        )}

        {stop.suara && (
          <section className="mt-4 border-l-3 border-brand-blue pl-3">
            <h3 className="text-xs font-bold tracking-[0.08em] text-subtle uppercase">Suara pelanggan</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted">{stop.suara}</p>
          </section>
        )}

        <section className="mt-4 rounded-xl bg-brand-red-soft px-3.5 py-3">
          <h3 className="text-xs font-bold tracking-[0.08em] text-brand-red-deep uppercase">Pesan utama</h3>
          <p className="mt-1 text-sm leading-relaxed text-[#101828]">{stop.insight}</p>
        </section>

        <Link
          href={stop.tautan.href}
          target="_blank"
          rel="noopener"
          className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand-blue-strong hover:underline"
        >
          Buka di dasbor: {stop.tautan.label}
          <span aria-hidden="true">↗</span>
        </Link>
      </div>

      {tour && (
        <div className="flex items-center gap-2 border-t border-line px-4 py-3">
          <button
            type="button"
            onClick={tour.onPrev}
            disabled={tour.index === 0}
            className="inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-semibold text-[#101828] ring-1 ring-line hover:bg-canvas disabled:opacity-40"
          >
            <span aria-hidden="true">←</span>&nbsp;Sebelumnya
          </button>
          <span className="tnum flex-1 text-center text-xs font-semibold text-subtle" aria-live="polite">
            {tour.index + 1} / {tour.total}
          </span>
          <button
            type="button"
            onClick={last ? tour.onEnd : tour.onNext}
            className="inline-flex min-h-10 items-center rounded-full bg-brand-red-strong px-4 text-sm font-semibold text-white hover:bg-brand-red-deep"
          >
            {last ? 'Jelajahi sendiri' : 'Berikutnya'}&nbsp;<span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </aside>
  );
}
