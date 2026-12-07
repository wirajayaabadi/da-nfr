'use client';

import { useSyncExternalStore } from 'react';
import { MAP_SHAPES, PLACES, ROAD, SITE } from '@/lib/simulasi/world';
import type { SimPose } from '@/lib/simulasi/scene';
import type { Stop, StopId } from '@/lib/simulasi/types';

export interface PoseStore {
  get: () => SimPose;
  set: (pose: SimPose) => void;
  subscribe: (fn: () => void) => () => void;
}

/** Wadah kecil posisi pelanggan agar hanya peta mini yang dirender ulang 10× per detik. */
export function createPoseStore(initial: SimPose): PoseStore {
  let pose = initial;
  const subs = new Set<() => void>();
  return {
    get: () => pose,
    set: (next) => {
      pose = next;
      subs.forEach((fn) => fn());
    },
    subscribe: (fn) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  };
}

const FILL = { bangunan: '#cfd6df', kanopi: '#f3c7cc', lahan: '#fbe7b5', rumput: '#dbe8c4', jalur: '#e3e2dd' } as const;
const PAD = 1;
const VIEW = { x: SITE.x0 - PAD, y: SITE.z0 - PAD, w: SITE.x1 - SITE.x0 + PAD * 2, h: ROAD.z1 - SITE.z0 + PAD * 2 };

interface Props {
  store: PoseStore;
  stops: Stop[];
  active: StopId | null;
  onVisit: (id: StopId) => void;
}

export default function MiniMap({ store, stops, active, onVisit }: Props) {
  const pose = useSyncExternalStore(store.subscribe, store.get, store.get);
  return (
    <figure className="pointer-events-auto rounded-2xl bg-white/92 p-2 shadow-[0_6px_24px_rgb(16_24_40/0.16)] ring-1 ring-black/5 backdrop-blur">
      <svg viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} className="block h-auto w-full" role="group" aria-label="Peta mini SPBU. Pilih nomor untuk menuju tenant.">
        <rect x={SITE.x0} y={SITE.z0} width={SITE.x1 - SITE.x0} height={SITE.z1 - SITE.z0} rx={1.2} fill="#f2f1ec" />
        <rect x={VIEW.x} y={ROAD.z0} width={VIEW.w} height={ROAD.z1 - ROAD.z0} fill="#7b818a" />
        <line x1={VIEW.x} x2={VIEW.x + VIEW.w} y1={(ROAD.z0 + ROAD.z1) / 2} y2={(ROAD.z0 + ROAD.z1) / 2} stroke="#fff" strokeWidth={0.3} strokeDasharray="2 2" />
        {MAP_SHAPES.map(({ r, kind }, i) => (
          <rect key={i} x={r.x0} y={r.z0} width={r.x1 - r.x0} height={r.z1 - r.z0} rx={0.4} fill={FILL[kind]} stroke={kind === 'lahan' ? '#d9a62e' : 'none'} strokeWidth={0.3} strokeDasharray={kind === 'lahan' ? '1 0.8' : undefined} />
        ))}
        {stops
          .filter((s) => s.no > 0)
          .map((s) => {
            const [x, z] = PLACES[s.id].center;
            const on = s.id === active;
            return (
              <g
                key={s.id}
                role="button"
                tabIndex={0}
                aria-label={`Menuju titik ${s.no}: ${s.nama}`}
                onClick={() => onVisit(s.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onVisit(s.id);
                  }
                }}
                className="cursor-pointer outline-none [&:focus-visible>circle]:stroke-[#006cb8] [&:focus-visible>circle]:stroke-[0.6]"
              >
                <circle cx={x} cy={z} r={on ? 2.8 : 2.3} fill={on ? '#a90f22' : '#ED1B2F'} stroke="#fff" strokeWidth={0.45} />
                <text x={x} y={z + 0.05} fill="#fff" fontSize={2.4} fontWeight={800} textAnchor="middle" dominantBaseline="central">
                  {s.no}
                </text>
              </g>
            );
          })}
        <g transform={`translate(${pose.x} ${pose.z}) rotate(${(-pose.yaw * 180) / Math.PI})`} aria-hidden="true">
          <circle r={2.6} fill="#006CB8" opacity={0.18} />
          <path d="M0 -2.4 L1.6 1.6 L0 0.7 L-1.6 1.6 Z" fill="#006CB8" stroke="#fff" strokeWidth={0.35} strokeLinejoin="round" />
        </g>
      </svg>
      <figcaption className="px-1 pt-1 text-[11px] text-subtle">Panah biru = Anda · Jl. Raya Bogor di bawah · utara ←</figcaption>
    </figure>
  );
}
