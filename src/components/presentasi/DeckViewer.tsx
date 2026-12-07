'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { DECK, SLIDES } from '@/lib/presentasi/deck';

const TOTAL = SLIDES.length;

/* Slide aktif disimpan di hash (#12) agar bisa ditautkan dan bertahan saat dimuat ulang. */
const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const hashNow = () => window.location.hash;
const hashServer = () => '';

function indexDari(hash: string): number {
  const n = Number.parseInt(hash.slice(1), 10);
  return Number.isFinite(n) && n >= 1 && n <= TOTAL ? n - 1 : 0;
}

/** Penampil deck: satu slide besar, tombol dan keyboard untuk berpindah, strip thumbnail, layar penuh. */
export default function DeckViewer() {
  const rootRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLOListElement>(null);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const i = indexDari(useSyncExternalStore(subscribeHash, hashNow, hashServer));
  const [fullscreen, setFullscreen] = useState(false);
  const slide = SLIDES[i];

  const go = useCallback(
    (n: number) => {
      const k = Math.max(0, Math.min(TOTAL - 1, n));
      // replace: berpindah slide tidak menumpuk riwayat, tombol Kembali tetap keluar dari deck.
      if (k !== i) window.location.replace(`#${k + 1}`);
    },
    [i],
  );

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen?.().catch(() => {});
  }, []);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const el = e.target as HTMLElement | null;
      // Spasi/Enter pada tombol atau tautan yang fokus menjalankan tombol itu sendiri.
      if ((e.key === ' ' || e.key === 'Enter') && el?.closest('button, a')) return;
      const next = ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'];
      const prev = ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'];
      if (next.includes(e.key)) go(i + 1);
      else if (prev.includes(e.key)) go(i - 1);
      else if (e.key === 'Home') go(0);
      else if (e.key === 'End') go(TOTAL - 1);
      else if (e.key === 'f' || e.key === 'F') toggleFullscreen();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, i, toggleFullscreen]);

  // Muat lebih dulu slide di sekitarnya agar perpindahan langsung tampil.
  useEffect(() => {
    for (const k of [i + 1, i - 1, i + 2]) {
      if (k >= 0 && k < TOTAL) new window.Image().src = SLIDES[k].src;
    }
  }, [i]);

  useEffect(() => {
    const item = stripRef.current?.children[i] as HTMLElement | undefined;
    item?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [i]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') swipeRef.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - start.y)) go(dx < 0 ? i + 1 : i - 1);
  };

  const pill =
    'inline-flex min-h-10 items-center gap-2 rounded-full bg-white/8 px-3.5 text-sm font-semibold text-alp-bone ring-1 ring-alp-bone/25 transition-colors hover:bg-white/16';

  return (
    <div ref={rootRef} className="flex h-dvh flex-col overflow-hidden bg-alp-ink text-alp-bone">
      {!fullscreen && (
        <header className="flex shrink-0 items-center gap-3 border-b border-white/8 px-3 py-2.5 sm:px-5">
          <Link href="/" className={pill}>
            <span aria-hidden="true">←</span> Beranda
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-bold sm:text-base">{DECK.judul}</h1>
            <p className="truncate text-xs text-alp-bone/60">
              {DECK.versi} · {TOTAL} slide
            </p>
          </div>
          <p className="tnum shrink-0 text-sm font-semibold" aria-hidden="true">
            {i + 1} <span className="text-alp-bone/50">/ {TOTAL}</span>
          </p>
          <Link href="/simulasi" className={`${pill} hidden md:inline-flex`}>
            Simulasi 3D
          </Link>
          <a href={DECK.berkas} download={DECK.namaBerkas} className={pill} aria-label="Unduh file PPTX">
            <DownloadIcon />
            <span className="hidden sm:inline">PPTX</span>
          </a>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Layar penuh (F)"
            title="Layar penuh (F)"
            className={`${pill} hidden size-10 justify-center px-0 sm:inline-flex`}
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M2.5 6V2.5H6M13.5 6V2.5H10M2.5 10v3.5H6M13.5 10v3.5H10" />
            </svg>
          </button>
        </header>
      )}

      <main
        className="relative min-h-0 flex-1 touch-pan-y select-none"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipeRef.current = null)}
      >
        <div className={`absolute flex items-center justify-center ${fullscreen ? 'inset-0' : 'inset-3 sm:inset-x-20 sm:inset-y-5'}`}>
          <Image
            key={slide.src}
            src={slide.src}
            alt={`Slide ${i + 1}: ${slide.judul}`}
            width={DECK.lebar}
            height={DECK.tinggi}
            unoptimized
            priority
            draggable={false}
            className={`h-auto max-h-full w-auto max-w-full bg-white object-contain ${fullscreen ? '' : 'rounded-md shadow-[0_24px_60px_-20px_rgb(0_0_0/0.8)]'}`}
          />
        </div>

        <NavButton side="left" disabled={i === 0} onClick={() => go(i - 1)} dim={fullscreen} />
        <NavButton side="right" disabled={i === TOTAL - 1} onClick={() => go(i + 1)} dim={fullscreen} />

        {fullscreen && (
          <p className="tnum pointer-events-none absolute right-4 bottom-3 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white/85" aria-hidden="true">
            {i + 1} / {TOTAL}
          </p>
        )}
        <p className="sr-only" aria-live="polite">
          Slide {i + 1} dari {TOTAL}: {slide.judul}
        </p>
      </main>

      {!fullscreen && (
        <nav aria-label="Daftar slide" className="shrink-0 border-t border-white/8">
          <ol ref={stripRef} className="flex gap-2 overflow-x-auto px-3 py-3 sm:px-5 [scrollbar-width:thin]">
            {SLIDES.map((s, k) => (
              <li key={s.src} className="shrink-0">
                <button
                  type="button"
                  onClick={() => go(k)}
                  aria-label={`Slide ${k + 1}: ${s.judul}`}
                  aria-current={k === i ? 'true' : undefined}
                  title={`${k + 1}. ${s.judul}`}
                  className={`relative block overflow-hidden rounded ring-2 transition ${k === i ? 'ring-brand-red' : 'opacity-60 ring-transparent hover:opacity-100'}`}
                >
                  <Image src={s.kecil} alt="" width={128} height={72} unoptimized loading="lazy" className="block h-[54px] w-24 bg-white object-cover sm:h-[72px] sm:w-32" />
                  <span className="tnum absolute bottom-0.5 left-0.5 rounded bg-black/65 px-1 text-[10px] leading-4 font-semibold text-white">{k + 1}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="hidden px-5 pb-2.5 text-xs text-alp-bone/50 lg:block">
            ← → atau PgUp/PgDn untuk berpindah · F layar penuh · Home/End ke awal/akhir
          </p>
        </nav>
      )}
    </div>
  );
}

function NavButton({ side, disabled, onClick, dim }: { side: 'left' | 'right'; disabled: boolean; onClick: () => void; dim: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={side === 'left' ? 'Slide sebelumnya' : 'Slide berikutnya'}
      className={`absolute top-1/2 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 transition hover:bg-white/20 disabled:pointer-events-none disabled:opacity-0 sm:inline-flex ${
        side === 'left' ? 'left-4' : 'right-4'
      } ${dim ? 'opacity-0 hover:opacity-100 focus-visible:opacity-100' : ''}`}
    >
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={side === 'left' ? 'M12.5 4.5 7 10l5.5 5.5' : 'M7.5 4.5 13 10l-5.5 5.5'} />
      </svg>
    </button>
  );
}

function DownloadIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 2.5v8m0 0 3.2-3.2M8 10.5 4.8 7.3M2.5 13.5h11" />
    </svg>
  );
}
