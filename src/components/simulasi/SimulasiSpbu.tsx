'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import StationFallback from '@/components/station/StationFallback';
import { site } from '@/config/site';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { ADS_AWAL, type BrightAdsView } from '@/lib/simulasi/brightads';
import type { DriveState, SimSceneController } from '@/lib/simulasi/scene';
import type { SimulasiSumber, Stop, StopId } from '@/lib/simulasi/types';
import { PLAYER_START, VEHICLES } from '@/lib/simulasi/world';
import { DASHBOARD_HOME } from '@/lib/routes';
import BrightAdsPanel from './BrightAdsPanel';
import DriveHud from './DriveHud';
import Joystick from './Joystick';
import MiniMap, { createPoseStore } from './MiniMap';
import RefuelPanel from './RefuelPanel';
import TenantCard from './TenantCard';

type Status = 'loading' | 'ready' | 'error';
type Phase = 'intro' | 'walk' | 'tour' | 'iklan';
type Action = 'isi' | 'tenant' | 'kendaraan' | 'naik-mobil' | 'naik-motor';

const MODES = [
  ['tour', 'Tur terpandu', 'Tur'],
  ['walk', 'Jelajah bebas', 'Bebas'],
  ['iklan', 'BrightAds', 'Iklan'],
] as const;

const NO_DRIVE: DriveState = { riding: null, canBoard: [], pump: null, moving: false, fuel: 0 };

const FONT = '"Plus Jakarta Sans Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
const SCENE_LABEL =
  "Simulasi 3D SPBU COCO 31.137.01 Gandaria, Jl. Raya Jakarta–Bogor, dari sudut pandang pelanggan: pulau pompa BBM, toilet dan musala, PLTS atap kantor, bengkel Fastron dan Enduro, Tomoro Coffee, Bright Store dengan ATM BCA dan BSI, Kopi Kenangan, booth Grab, gudang Bright Gas, kios nitrogen Bright OliMart, Roti'O, dan petak lahan yang masih tersedia. Semua titik juga tersedia lewat tombol Direktori.";

function subscribeCoarse(fn: () => void) {
  const mql = window.matchMedia('(pointer: coarse)');
  mql.addEventListener('change', fn);
  return () => mql.removeEventListener('change', fn);
}
const useCoarsePointer = () =>
  useSyncExternalStore(subscribeCoarse, () => window.matchMedia('(pointer: coarse)').matches, () => false);

interface Props {
  stops: Stop[];
  sumber: SimulasiSumber;
}

/**
 * Simulasi kunjungan SPBU: pelanggan berjalan bebas atau mengikuti tur terpandu melewati
 * setiap tenant NFR. Adegan three.js dimuat terpisah (dynamic import); halaman ini hanya
 * mengatur mode, kartu data, dan kontrol.
 */
export default function SimulasiSpbu({ stops, sumber }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<SimSceneController | null>(null);
  const reducedMotion = useReducedMotion();
  const reducedRef = useRef(reducedMotion);
  const coarse = useCoarsePointer();

  const [status, setStatus] = useState<Status>('loading');
  const [contextLost, setContextLost] = useState(false);
  const [phase, setPhase] = useState<Phase>('intro');
  const [tourIndex, setTourIndex] = useState(0);
  const [openId, setOpenId] = useState<StopId | null>(null);
  const [near, setNear] = useState<StopId | null>(null);
  const [dirOpen, setDirOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [drive, setDrive] = useState<DriveState>(NO_DRIVE);
  const [refuel, setRefuel] = useState<{ pulau: number; products: string[]; fuel: number } | null>(null);
  const [ads, setAds] = useState<BrightAdsView>(ADS_AWAL);
  const updateAds = useCallback((patch: Partial<BrightAdsView>) => setAds((a) => ({ ...a, ...patch })), []);
  const poseStore = useMemo(() => createPoseStore({ x: PLAYER_START.at[0], z: PLAYER_START.at[1], yaw: PLAYER_START.yaw }), []);

  const byId = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);
  const openStop = openId ? byId.get(openId) ?? null : null;
  const nearStop = near ? byId.get(near) ?? null : null;
  const langsungPergi = useMemo(() => {
    const bbm = byId.get('bbm');
    const stat = bbm?.stats.find((s) => s.label === 'Langsung pergi');
    return stat ? { value: stat.value, note: bbm?.stats.find((s) => s.note?.startsWith('Survei'))?.note } : null;
  }, [byId]);

  // --- Aksi ---------------------------------------------------------------------------------
  const goStep = useCallback(
    (i: number) => {
      const index = Math.max(0, Math.min(stops.length - 1, i));
      setTourIndex(index);
      setOpenId(stops[index].id);
      controllerRef.current?.flyTo(stops[index].id);
    },
    [stops],
  );

  const startTour = useCallback(
    (from = 0) => {
      setPhase('tour');
      setDirOpen(false);
      setRefuel(null);
      controllerRef.current?.setMode('tour');
      goStep(from);
    },
    [goStep],
  );

  const startAds = useCallback(() => {
    setPhase('iklan');
    setOpenId(null);
    setDirOpen(false);
    setRefuel(null);
    setAds((a) => ({ ...a, iklan: true, dipilih: null }));
    controllerRef.current?.setMode('iklan');
  }, []);

  const startWalk = useCallback(() => {
    setPhase('walk');
    setOpenId(null);
    setDirOpen(false);
    setRefuel(null);
    controllerRef.current?.setMode('walk');
    controllerRef.current?.flyTo('spawn');
  }, []);

  /** Menuju satu titik dari klik di adegan, peta mini, atau direktori. */
  const visit = useCallback(
    (id: StopId) => {
      setDirOpen(false);
      setRefuel(null);
      const index = stops.findIndex((s) => s.id === id);
      if (phase === 'tour') return goStep(index);
      if (phase === 'intro') {
        setPhase('walk');
        controllerRef.current?.setMode('walk');
      }
      setOpenId(id);
      controllerRef.current?.flyTo(id);
    },
    [phase, stops, goStep],
  );

  const visitRef = useRef(visit);
  useEffect(() => {
    visitRef.current = visit;
  }, [visit]);

  // --- Adegan 3D ------------------------------------------------------------------------------
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let cancelled = false;
    let controller: SimSceneController | null = null;

    (async () => {
      try {
        await document.fonts.ready;
        const { createSimulationScene } = await import('@/lib/simulasi/scene');
        if (cancelled) return;
        controller = createSimulationScene(mount, {
          fontFamily: FONT,
          logoSrc: site.brand.logoSrc,
          reducedMotion: reducedRef.current,
          markers: stops.map((s) => ({ id: s.id, no: s.no })),
          onReady: () => !cancelled && setStatus('ready'),
          onContextLost: () => {
            if (cancelled) return;
            setContextLost(true);
            setStatus('error');
          },
          onContextRestored: () => {
            if (cancelled) return;
            setContextLost(false);
            setStatus('ready');
          },
          onNear: (id) => !cancelled && setNear(id),
          onPose: (pose) => poseStore.set(pose),
          onSelect: (id) => visitRef.current(id),
          onArrive: () => {},
          onDrive: (state) => !cancelled && setDrive(state),
          onPickDispenser: (id) => !cancelled && setAds((a) => ({ ...a, dipilih: id })),
        });
        controllerRef.current = controller;
      } catch (error) {
        if (cancelled) return;
        console.error('Simulasi SPBU: adegan gagal dimulai', error);
        setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      controller?.dispose();
      controllerRef.current = null;
    };
  }, [stops, poseStore]);

  useEffect(() => {
    reducedRef.current = reducedMotion;
    controllerRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  const toggleVehicle = useCallback(() => controllerRef.current?.toggleVehicle(), []);

  const openRefuel = useCallback(() => {
    if (!drive.pump || !drive.riding) return;
    setOpenId(null);
    setRefuel({ ...drive.pump, fuel: drive.fuel });
  }, [drive]);

  const runAction = useCallback(
    (id: Action) => {
      if (id === 'isi') openRefuel();
      else if (id === 'kendaraan') toggleVehicle();
      else if (id === 'naik-mobil') controllerRef.current?.toggleVehicle('mobil');
      else if (id === 'naik-motor') controllerRef.current?.toggleVehicle('motor');
      else setOpenId(near);
    },
    [openRefuel, toggleVehicle, near],
  );

  // Kendaraan dikunci selama dialog isi BBM terbuka.
  useEffect(() => {
    controllerRef.current?.setLocked(refuel !== null);
  }, [refuel]);

  // Lapisan BrightAds: aktif (HSSE, pemilihan) hanya di mode BrightAds; iklan tetap tampil di mode lain bila dinyalakan.
  useEffect(() => {
    if (status === 'ready') controllerRef.current?.setBrightAds({ ...ads, aktif: phase === 'iklan' });
  }, [ads, phase, status]);

  const panelOpen = (Boolean(openId) || refuel !== null || phase === 'iklan') && phase !== 'intro';
  useEffect(() => {
    controllerRef.current?.setHighlight(openId);
    controllerRef.current?.setPanelOpen(panelOpen);
  }, [openId, panelOpen]);

  // --- Keyboard: E untuk membuka tenant terdekat, panah/PageDown untuk tur, Esc menutup -----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        if (dirOpen) setDirOpen(false);
        else if (phase === 'iklan') setAds((a) => ({ ...a, dipilih: null }));
        else if (refuel) setRefuel(null);
        else if (phase === 'walk') setOpenId(null);
        return;
      }
      if (phase === 'tour') {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          e.preventDefault();
          if (tourIndex === stops.length - 1) startWalk();
          else goStep(tourIndex + 1);
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          goStep(tourIndex - 1);
        }
        return;
      }
      if (phase !== 'walk' || refuel) return;
      if (e.code === 'KeyF') {
        e.preventDefault();
        toggleVehicle();
      } else if (e.code === 'KeyE' || (e.key === 'Enter' && t === document.body)) {
        if (drive.pump && drive.riding) {
          e.preventDefault();
          openRefuel();
        } else if (near) {
          e.preventDefault();
          setOpenId(near);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, tourIndex, stops.length, near, dirOpen, refuel, drive, goStep, startWalk, openRefuel, toggleVehicle]);

  // --- Layar penuh ----------------------------------------------------------------------------
  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen?.().catch(() => {});
  };

  const ready = status === 'ready';
  const failed = status === 'error';
  const tour =
    phase === 'tour'
      ? { index: tourIndex, total: stops.length, onPrev: () => goStep(tourIndex - 1), onNext: () => goStep(tourIndex + 1), onEnd: startWalk }
      : null;
  const showPrompt = phase === 'walk' && nearStop && openId !== near && !refuel;
  // Aksi berupa data; tombolnya memanggil `runAction` agar tidak ada fungsi pembaca ref yang dibuat saat render.
  const actions: Array<{ id: Action; key: string; label: string; disabled?: boolean; primary?: boolean }> = [];
  if (phase === 'walk' && !refuel) {
    if (drive.pump && drive.riding) actions.push({ id: 'isi', key: 'E', label: `Isi BBM di pulau ${drive.pump.pulau}`, primary: true });
    else if (showPrompt) actions.push({ id: 'tenant', key: 'E', label: `Lihat ${nearStop.nama}` });
    if (drive.riding)
      actions.push({
        id: 'kendaraan',
        key: 'F',
        label: drive.moving ? 'Berhenti dulu untuk turun' : `Turun dari ${VEHICLES[drive.riding].nama.toLowerCase()}`,
        disabled: drive.moving,
      });
    else
      drive.canBoard.forEach((kind, i) =>
        actions.push({ id: kind === 'mobil' ? 'naik-mobil' : 'naik-motor', key: i === 0 ? 'F' : '', label: `Naik ${VEHICLES[kind].nama.toLowerCase()}`, primary: i === 0 }),
      );
  }
  const tenantCount = stops.filter((s) => s.kind === 'Tenant NFR').length;

  return (
    <div ref={rootRef} className="fixed inset-0 overflow-hidden bg-[#dde8f0] text-[#101828]" style={{ fontFamily: FONT }}>
      <div
        ref={mountRef}
        role="img"
        aria-label={SCENE_LABEL}
        className={`absolute inset-0 transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
      />

      {failed && (
        <div className="absolute inset-0 flex items-center justify-center bg-alp-ink p-6">
          <div className="w-full max-w-lg text-center text-alp-bone">
            <StationFallback className="mx-auto w-full max-w-md" />
            <p role="status" className="mt-4 text-sm">
              {contextLost
                ? 'Tampilan 3D terhenti sementara. Simulasi akan kembali begitu grafis pulih.'
                : 'Perangkat atau peramban ini tidak dapat menjalankan tampilan 3D (WebGL). Coba buka di laptop dengan peramban terbaru.'}
            </p>
            <Link href={DASHBOARD_HOME} className="mt-4 inline-flex min-h-10 items-center rounded-full bg-white px-4 text-sm font-semibold text-[#101828]">
              Kembali ke dasbor
            </Link>
          </div>
        </div>
      )}

      {/* Bilah atas */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-2 p-3 sm:p-4">
        <Link
          href={DASHBOARD_HOME}
          className="pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/92 px-3.5 text-sm font-semibold shadow-[0_4px_16px_rgb(16_24_40/0.14)] ring-1 ring-black/5 backdrop-blur hover:bg-white"
        >
          <span aria-hidden="true">←</span> Dasbor
        </Link>
        <div className="pointer-events-auto hidden rounded-2xl bg-white/92 px-3.5 py-1.5 shadow-[0_4px_16px_rgb(16_24_40/0.14)] ring-1 ring-black/5 backdrop-blur md:block">
          <h1 className="text-sm leading-tight font-extrabold">SPBU COCO 31.137.01 Gandaria</h1>
          <p className="text-xs text-subtle">Simulasi kunjungan · tenant NFR</p>
        </div>

        <div className="flex-1" />

        {phase !== 'intro' && (
          <div role="group" aria-label="Mode simulasi" className="pointer-events-auto flex rounded-full bg-white/92 p-1 shadow-[0_4px_16px_rgb(16_24_40/0.14)] ring-1 ring-black/5 backdrop-blur">
            {MODES.map(([key, label, short]) => (
              <button
                key={key}
                type="button"
                aria-pressed={phase === key}
                onClick={() => {
                  if (phase === key) return;
                  if (key === 'tour') startTour(0);
                  else if (key === 'iklan') startAds();
                  else startWalk();
                }}
                className={`min-h-9 rounded-full px-3 text-xs font-semibold sm:px-3.5 sm:text-sm ${phase === key ? 'bg-[#101828] text-white' : 'text-muted hover:text-[#101828]'}`}
              >
                <span className="sm:hidden">{short}</span>
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="pointer-events-auto relative">
          <button
            type="button"
            aria-expanded={dirOpen}
            aria-controls="direktori"
            onClick={() => setDirOpen((v) => !v)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/92 px-3.5 text-sm font-semibold shadow-[0_4px_16px_rgb(16_24_40/0.14)] ring-1 ring-black/5 backdrop-blur hover:bg-white"
          >
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none">
              <path d="M2.5 4h11M2.5 8h11M2.5 12h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="hidden sm:inline">Direktori</span>
          </button>
          {dirOpen && (
            <nav id="direktori" aria-label="Direktori titik kunjungan" className="absolute top-12 right-0 z-30 w-72 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl bg-white shadow-[0_12px_40px_rgb(16_24_40/0.22)] ring-1 ring-black/5">
              <ol className="max-h-[70vh] overflow-y-auto py-1.5">
                {stops.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => (phase === 'intro' && s.no === 0 ? startTour(0) : visit(s.id))}
                      className={`flex w-full items-center gap-3 px-3.5 py-2 text-left text-sm hover:bg-canvas ${s.id === openId ? 'bg-canvas' : ''}`}
                    >
                      <span className={`tnum inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${s.no === 0 ? 'bg-brand-blue' : 'bg-brand-red'}`}>
                        {s.no === 0 ? 'i' : s.no}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{s.nama}</span>
                        <span className="block text-xs text-subtle">{s.kind}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </div>

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={fullscreen ? 'Keluar dari layar penuh' : 'Layar penuh'}
          aria-pressed={fullscreen}
          className="pointer-events-auto hidden size-10 items-center justify-center rounded-full bg-white/92 shadow-[0_4px_16px_rgb(16_24_40/0.14)] ring-1 ring-black/5 backdrop-blur hover:bg-white sm:inline-flex"
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            {fullscreen ? <path d="M6 2.5V6H2.5M10 2.5V6h3.5M6 13.5V10H2.5M10 13.5V10h3.5" /> : <path d="M2.5 6V2.5H6M13.5 6V2.5H10M2.5 10v3.5H6M13.5 10v3.5H10" />}
          </svg>
        </button>
      </header>

      {/* Layar pembuka */}
      {phase === 'intro' && !failed && (
        <div className="absolute inset-0 flex items-end justify-center bg-gradient-to-t from-[#060b14]/70 via-[#060b14]/25 to-transparent p-4 sm:items-center sm:p-8">
          <section aria-labelledby="judul-simulasi" className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-[0_20px_60px_rgb(6_11_20/0.35)] sm:p-8">
            <p className="text-xs font-bold tracking-[0.12em] text-brand-red-strong uppercase">Action Learning Project · NFR</p>
            <h2 id="judul-simulasi" className="mt-2 text-2xl leading-tight font-extrabold tracking-[-0.03em] sm:text-3xl">
              Jadi pelanggan di SPBU COCO 31.137.01 Gandaria
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              Anda mampir di SPBU di Jl. Raya Jakarta–Bogor, Pasar Rebo. Ikuti tur melewati {tenantCount} tenant NFR yang benar-benar menyewa lahan di SPBU ini, atau jelajahi sendiri: jalan kaki, naik mobil atau motor, isi BBM di pulau pompa, lalu mampir ke tenant. Setiap titik menampilkan data lahan SPBU ini, angka nasional Brightspace, dan survei konsumen.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                disabled={!ready}
                onClick={() => startTour(0)}
                className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-brand-red-strong px-5 font-semibold text-white hover:bg-brand-red-deep disabled:cursor-wait disabled:opacity-60"
              >
                {ready ? 'Mulai tur terpandu' : 'Menyiapkan SPBU 3D…'}
              </button>
              <button
                type="button"
                disabled={!ready}
                onClick={startWalk}
                className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full px-5 font-semibold ring-1 ring-line hover:bg-canvas disabled:cursor-wait disabled:opacity-60"
              >
                Jelajahi sendiri
              </button>
            </div>
            <button
              type="button"
              disabled={!ready}
              onClick={startAds}
              className="mt-2.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-brand-blue ring-1 ring-brand-blue/30 hover:bg-brand-blue-soft disabled:cursor-wait disabled:opacity-60"
            >
              Konsep BrightAds: iklan di dispenser BBM
            </button>
            <ul className="mt-5 grid gap-1.5 text-sm text-muted sm:grid-cols-2">
              {coarse ? (
                <>
                  <li>Joystick kiri bawah untuk berjalan atau menyetir</li>
                  <li>Geser layar untuk memutar kamera</li>
                  <li>Tombol Naik/Turun dan Isi BBM muncul saat dekat</li>
                  <li>Tur: tombol Berikutnya di kartu</li>
                </>
              ) : (
                <>
                  <li>
                    <Kbd>W A S D</Kbd> jalan / gas, rem, belok
                  </li>
                  <li>
                    <Kbd>F</Kbd> naik/turun mobil atau motor
                  </li>
                  <li>
                    <Kbd>E</Kbd> isi BBM / lihat tenant · <Kbd>Shift</Kbd> lari
                  </li>
                  <li>
                    Tur: <Kbd>→</Kbd> / <Kbd>PgDn</Kbd> berikutnya
                  </li>
                </>
              )}
            </ul>
            <p className="mt-5 border-t border-line pt-3 text-xs leading-relaxed text-subtle">
              Sumber: {sumber.analitik}; {sumber.survei}. Tata letak disusun dari foto Street View 2024 dan foto lahan Brightspace; ukuran dan jarak perkiraan.
            </p>
          </section>
        </div>
      )}

      {/* Kartu tenant: panel kanan di layar lebar, lembar bawah di ponsel */}
      {openStop && phase !== 'intro' && (
        <div className="pointer-events-none absolute inset-x-2 bottom-2 flex max-h-[58vh] flex-col sm:inset-x-auto sm:top-20 sm:right-4 sm:bottom-4 sm:max-h-none sm:w-[400px]">
          <TenantCard key={openStop.id} stop={openStop} tour={tour} onClose={() => setOpenId(null)} />
        </div>
      )}

      {/* Panel BrightAds: panel kanan di layar lebar, lembar bawah di ponsel */}
      {phase === 'iklan' && (
        <div className="pointer-events-none absolute inset-x-2 bottom-2 flex max-h-[56vh] flex-col sm:inset-x-auto sm:top-20 sm:right-4 sm:bottom-4 sm:max-h-none sm:w-[400px]">
          <BrightAdsPanel view={ads} onChange={updateAds} onClose={startWalk} />
        </div>
      )}

      {/* Dialog isi BBM: panel kanan di layar lebar, lembar bawah di ponsel */}
      {refuel && drive.riding && phase === 'walk' && (
        <div className="pointer-events-none absolute inset-x-2 bottom-2 flex justify-center sm:inset-x-auto sm:top-20 sm:right-4 sm:bottom-auto sm:w-[384px]">
          <RefuelPanel
            pulau={refuel.pulau}
            products={refuel.products}
            kind={drive.riding}
            fuel={refuel.fuel}
            reducedMotion={reducedMotion}
            langsungPergi={langsungPergi}
            onFill={() => controllerRef.current?.fillTank()}
            onShowBbm={() => {
              setRefuel(null);
              setOpenId('bbm');
            }}
            onClose={() => setRefuel(null)}
          />
        </div>
      )}

      {/* Aksi saat dekat tenant, kendaraan, atau pompa */}
      <div aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-6 flex flex-wrap justify-center gap-2 px-4 max-sm:bottom-36">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={() => runAction(a.id)}
            disabled={a.disabled}
            className={`pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold shadow-lg backdrop-blur disabled:opacity-70 ${
              a.primary ? 'bg-brand-red-strong text-white hover:bg-brand-red-deep' : 'bg-[#101828]/90 text-white hover:bg-[#101828]'
            }`}
          >
            {!coarse && a.key && <Kbd dark>{a.key}</Kbd>}
            {a.label}
          </button>
        ))}
      </div>

      {/* Speedometer saat berkendara */}
      {phase === 'walk' && drive.riding && !refuel && !openStop && (
        <div className="pointer-events-none absolute right-4 bottom-4 max-sm:top-16 max-sm:bottom-auto">
          <DriveHud store={poseStore} kind={drive.riding} fuel={drive.fuel} />
        </div>
      )}

      {/* Peta mini & bantuan kontrol */}
      {phase !== 'intro' && ready && (
        <div className="pointer-events-none absolute bottom-4 left-4 hidden w-64 flex-col gap-2 sm:flex">
          {!coarse && phase === 'iklan' && (
            <p className="rounded-xl bg-white/85 px-3 py-2 text-xs leading-relaxed text-muted backdrop-blur">
              Klik dispenser untuk memilih · seret memutar kamera · roda tetikus zoom · <Kbd>Esc</Kbd> kembali ke tampak pulau pompa
            </p>
          )}
          {!coarse && phase === 'walk' && !openStop && !refuel && (
            <p className="rounded-xl bg-white/85 px-3 py-2 text-xs leading-relaxed text-muted backdrop-blur">
              {drive.riding ? (
                <>
                  <Kbd>W</Kbd>/<Kbd>S</Kbd> gas &amp; rem/mundur · <Kbd>A</Kbd>/<Kbd>D</Kbd> belok · berhenti di lajur pompa lalu <Kbd>E</Kbd> isi BBM · <Kbd>F</Kbd> turun
                </>
              ) : (
                <>
                  <Kbd>W</Kbd>/<Kbd>S</Kbd> maju-mundur · <Kbd>A</Kbd>/<Kbd>D</Kbd> belok · <Kbd>Shift</Kbd> lari · seret melihat sekeliling · <Kbd>F</Kbd> naik kendaraan · klik penanda merah untuk menuju
                </>
              )}
            </p>
          )}
          <MiniMap store={poseStore} stops={stops} active={openId} onVisit={visit} />
        </div>
      )}

      {coarse && phase === 'walk' && !openStop && !refuel && ready && (
        <div className="pointer-events-none absolute bottom-5 left-5">
          <Joystick onMove={(x, y) => controllerRef.current?.setMove(x, y)} />
        </div>
      )}

      {status === 'loading' && phase !== 'intro' && (
        <p role="status" className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white px-4 py-2 text-sm font-medium shadow">
          Menyiapkan SPBU 3D…
        </p>
      )}
    </div>
  );
}

function Kbd({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <kbd
      className={`inline-flex min-w-6 items-center justify-center rounded-md px-1.5 py-0.5 font-sans text-[11px] font-bold ${dark ? 'bg-white/15 text-white ring-1 ring-white/25' : 'bg-canvas text-[#101828] ring-1 ring-line'}`}
    >
      {children}
    </kbd>
  );
}
