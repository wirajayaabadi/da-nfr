'use client';

import { useEffect, useRef, useState } from 'react';
import { PUMP_BAYS, VEHICLES, type VehicleKind } from '@/lib/simulasi/world';

interface Props {
  pulau: number;
  products: string[];
  kind: VehicleKind;
  /** Isi tangki saat panel dibuka (0..1). */
  fuel: number;
  reducedMotion: boolean;
  /** Angka survei "langsung pergi setelah isi BBM", ditampilkan setelah tangki penuh. */
  langsungPergi: { value: string; note?: string } | null;
  onFill: () => void;
  onShowBbm: () => void;
  onClose: () => void;
}

type Step = 'pilih' | 'isi' | 'selesai';

const liter = (n: number) => n.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nama = (p: string) => p.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

/**
 * Simulasi mengisi BBM di lajur pompa: pilih produk yang cocok dengan mesin, isi penuh dengan
 * penghitung liter, lalu satu angka survei tentang apa yang dilakukan pelanggan sesudahnya.
 * Tanpa harga: tarif BBM berubah berkala dan tidak ada di data Brightspace.
 */
export default function RefuelPanel({ pulau, products, kind, fuel, reducedMotion, langsungPergi, onFill, onShowBbm, onClose }: Props) {
  const spec = VEHICLES[kind];
  const cocok = products.filter((p) => spec.bbm.includes(p));
  const [step, setStep] = useState<Step>('pilih');
  const [produk, setProduk] = useState<string | null>(cocok[0] ?? null);
  const [terisi, setTerisi] = useState(0);
  const [awal] = useState(fuel);
  const butuh = Math.max(0, (1 - awal) * spec.tank);
  const level = Math.min(1, awal + terisi / spec.tank);
  const firstRef = useRef<HTMLButtonElement>(null);
  const onFillRef = useRef(onFill);
  useEffect(() => {
    onFillRef.current = onFill;
  }, [onFill]);

  useEffect(() => {
    firstRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (step !== 'isi') return;
    // Mobil ±4 detik, motor ±2 detik: dipercepat agar tetap enak ditonton saat presentasi.
    const dur = reducedMotion ? 0 : kind === 'mobil' ? 4200 : 2200;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = dur ? Math.min(1, (now - t0) / dur) : 1;
      setTerisi(butuh * t);
      if (t < 1) raf = requestAnimationFrame(tick);
      else {
        onFillRef.current();
        setStep('selesai');
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step, butuh, kind, reducedMotion]);

  const pulauCocok = [...new Set(PUMP_BAYS.filter((b) => b.products.some((p) => spec.bbm.includes(p))).map((b) => b.pulau))].sort((a, b) => a - b);
  const penuh = awal >= 0.99;

  return (
    <section
      role="dialog"
      aria-labelledby="judul-isi-bbm"
      className="pointer-events-auto w-full max-w-sm rounded-3xl bg-white p-5 shadow-[0_20px_60px_rgb(6_11_20/0.3)] ring-1 ring-black/5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.12em] text-brand-red-strong uppercase">Pulau pompa {pulau}</p>
          <h2 id="judul-isi-bbm" className="mt-1 text-lg font-extrabold tracking-[-0.02em]">
            {step === 'selesai' ? 'Tangki penuh' : `Isi BBM ${spec.nama.toLowerCase()}`}
          </h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-canvas">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M3 3l8 8M11 3l-8 8" />
          </svg>
        </button>
      </div>

      <Gauge level={level} />

      {step === 'pilih' && penuh && (
        <>
          <p className="mt-4 text-sm text-muted">Tangki {spec.nama.toLowerCase()} sudah penuh.</p>
          <button ref={firstRef} type="button" onClick={onClose} className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#101828] px-4 font-semibold text-white">
            Lanjut berkendara
          </button>
        </>
      )}

      {step === 'pilih' && !penuh && cocok.length === 0 && (
        <>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Pulau {pulau} hanya melayani {products.map(nama).join(' dan ')} untuk mesin diesel dan truk. {spec.nama} memakai bensin: pindah ke pulau{' '}
            {pulauCocok.join(', ')}.
          </p>
          <button ref={firstRef} type="button" onClick={onClose} className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#101828] px-4 font-semibold text-white">
            Mengerti
          </button>
        </>
      )}

      {step === 'pilih' && !penuh && cocok.length > 0 && (
        <>
          <fieldset className="mt-4">
            <legend className="text-sm font-semibold">Pilih BBM</legend>
            <div className="mt-2 grid gap-2">
              {products.map((p) => {
                const ok = spec.bbm.includes(p);
                const on = produk === p;
                return (
                  <button
                    key={p}
                    type="button"
                    disabled={!ok}
                    aria-pressed={on}
                    onClick={() => setProduk(p)}
                    className={`flex min-h-11 items-center justify-between gap-3 rounded-xl px-3.5 text-left text-sm font-semibold ring-1 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      on ? 'bg-brand-red-soft text-brand-red-deep ring-brand-red' : 'ring-line hover:bg-canvas'
                    }`}
                  >
                    {nama(p)}
                    <span className="text-xs font-medium text-subtle">{ok ? (on ? 'Dipilih' : '') : 'Untuk mesin diesel'}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
          <p className="mt-3 text-xs text-subtle">
            Perlu ± {liter(butuh)} L untuk penuh (tangki {liter(spec.tank)} L).
          </p>
          <button
            ref={firstRef}
            type="button"
            disabled={!produk}
            onClick={() => setStep('isi')}
            className="mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-brand-red-strong px-5 font-semibold text-white hover:bg-brand-red-deep disabled:opacity-60"
          >
            Isi penuh
          </button>
        </>
      )}

      {step === 'isi' && (
        <div className="mt-4" role="status" aria-live="polite">
          <p className="text-sm text-muted">{produk ? nama(produk) : ''}</p>
          <p className="tnum mt-1 text-4xl font-extrabold tracking-[-0.03em]">
            {liter(terisi)} <span className="text-lg font-bold text-subtle">L</span>
          </p>
          <p className="mt-1 text-xs text-subtle">Petugas sedang mengisi…</p>
        </div>
      )}

      {step === 'selesai' && (
        <>
          <p className="mt-4 text-sm text-muted">
            {liter(butuh)} L {produk ? nama(produk) : ''} masuk ke tangki.
          </p>
          {langsungPergi && (
            <div className="mt-4 rounded-2xl bg-brand-red-soft p-4">
              <p className="tnum text-2xl font-extrabold text-brand-red-deep">{langsungPergi.value}</p>
              <p className="mt-1 text-sm leading-relaxed text-[#101828]">
                pelanggan langsung pergi setelah isi BBM{langsungPergi.note ? ` (${langsungPergi.note})` : ''}. Momen ini yang diperebutkan tenant NFR: mampir ke tenant
                sebelum kembali ke jalan?
              </p>
            </div>
          )}
          <div className="mt-4 flex gap-2">
            <button ref={firstRef} type="button" onClick={onClose} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-[#101828] px-4 font-semibold text-white">
              Lanjut
            </button>
            <button type="button" onClick={onShowBbm} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full px-4 font-semibold ring-1 ring-line hover:bg-canvas">
              Lihat data pompa
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function Gauge({ level }: { level: number }) {
  const pct = Math.round(level * 100);
  return (
    <div className="mt-4">
      <div className="flex items-baseline justify-between text-xs font-semibold text-subtle">
        <span>Isi tangki</span>
        <span className="tnum text-[#101828]">{pct}%</span>
      </div>
      <div
        role="meter"
        aria-label="Isi tangki"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-canvas ring-1 ring-line"
      >
        <div className={`h-full rounded-full ${level < 0.25 ? 'bg-brand-red' : 'bg-brand-green'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
