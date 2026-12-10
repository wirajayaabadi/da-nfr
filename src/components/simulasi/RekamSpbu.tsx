'use client';

import { useEffect, useRef } from 'react';
import { site } from '@/config/site';
import type { BrightAdsView } from '@/lib/simulasi/brightads';
import type { RekamControl, SimSceneController } from '@/lib/simulasi/scene';

const FONT = '"Plus Jakarta Sans Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

/** Antarmuka yang dipakai skrip perekam (Chrome headless) untuk menggerakkan adegan. */
export interface RekamWindow extends RekamControl {
  setBrightAds: (view: BrightAdsView) => void;
  /** Lapisan HTML di atas kanvas untuk judul dan label; diisi skrip perekam. */
  overlay: HTMLDivElement;
}

declare global {
  interface Window {
    __rekam?: RekamWindow;
  }
}

/** Kanvas 3D tanpa HUD. Adegan dibuat dalam mode rekam: tidak bergerak sampai skrip memajukan bingkai. */
export default function RekamSpbu() {
  const mountRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    const overlay = overlayRef.current;
    if (!mount || !overlay) return;
    let cancelled = false;
    let controller: SimSceneController | null = null;
    const noop = () => {};

    (async () => {
      await document.fonts.ready;
      const { createSimulationScene } = await import('@/lib/simulasi/scene');
      if (cancelled) return;
      controller = createSimulationScene(mount, {
        fontFamily: FONT,
        logoSrc: site.brand.logoSrc,
        reducedMotion: false,
        markers: [],
        rekam: true,
        onReady: () => {
          if (cancelled || !controller?.rekam) return;
          controller.setMode('rekam');
          window.__rekam = { ...controller.rekam, setBrightAds: controller.setBrightAds, overlay };
        },
        onContextLost: () => console.error('Rekam SPBU: konteks WebGL hilang'),
        onContextRestored: noop,
        onNear: noop,
        onPose: noop,
        onSelect: noop,
        onArrive: noop,
        onDrive: noop,
        onPickDispenser: noop,
      });
    })().catch((error) => console.error('Rekam SPBU: adegan gagal dimulai', error));

    return () => {
      cancelled = true;
      delete window.__rekam;
      controller?.dispose();
    };
  }, []);

  return (
    <main className="fixed inset-0 overflow-hidden bg-black" style={{ fontFamily: FONT }}>
      <div ref={mountRef} className="absolute inset-0" />
      <div ref={overlayRef} id="rekam-overlay" className="pointer-events-none absolute inset-0" />
    </main>
  );
}
