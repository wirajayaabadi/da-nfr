'use client';

import { useSyncExternalStore } from 'react';
import { VEHICLES, type VehicleKind } from '@/lib/simulasi/world';
import type { PoseStore } from './MiniMap';

/** Speedometer dan isi tangki saat berkendara. Kecepatan dibaca dari pose (±10× per detik). */
export default function DriveHud({ store, kind, fuel }: { store: PoseStore; kind: VehicleKind; fuel: number }) {
  const speed = useSyncExternalStore(store.subscribe, () => store.get().speed ?? 0, () => 0);
  const kmh = Math.round(Math.abs(speed) * 3.6);
  const pct = Math.round(fuel * 100);
  return (
    <div className="pointer-events-none rounded-2xl bg-[#101828]/88 px-4 py-3 text-white shadow-lg backdrop-blur">
      <p className="text-[11px] font-semibold tracking-[0.12em] text-white/60 uppercase">{VEHICLES[kind].nama}</p>
      <p className="tnum mt-0.5 text-3xl leading-none font-extrabold">
        {speed < -0.2 ? 'R' : kmh}
        <span className="ml-1 text-sm font-semibold text-white/60">km/j</span>
      </p>
      <div className="mt-2.5 flex items-center gap-2 text-[11px] font-semibold text-white/70">
        <span aria-hidden="true">BBM</span>
        <div
          role="meter"
          aria-label="Isi tangki"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-1.5 w-24 overflow-hidden rounded-full bg-white/15"
        >
          <div className={`h-full rounded-full ${fuel < 0.25 ? 'bg-brand-red' : 'bg-brand-green'}`} style={{ width: `${pct}%` }} />
        </div>
        <span className="tnum">{pct}%</span>
      </div>
    </div>
  );
}
