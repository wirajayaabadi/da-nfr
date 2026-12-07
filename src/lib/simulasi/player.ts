import * as THREE from 'three';
import type { MeshKit } from '@/lib/station/helpers';
import type { Rect, VehicleSpec } from './world';

/**
 * Tokoh yang dimainkan di jelajah bebas, plus perhitungan geometri kendaraan yang dikendarai.
 * Tokoh dibangun menghadap +z lokal; kaki dan lengan berengsel di pinggul dan bahu agar bisa
 * melangkah dan duduk di sepeda motor.
 */

export interface Avatar {
  group: THREE.Group;
  /** Diperbarui tiap frame: `stride` = fase langkah (radian), `amount` 0..1 = seberapa cepat berjalan. */
  walk: (stride: number, amount: number) => void;
  /** Pose duduk di sadel sepeda motor (tangan ke setang). */
  ride: () => void;
}

export interface AvatarMaterials {
  shirt: THREE.Material;
  pants: THREE.Material;
  skin: THREE.Material;
  hair: THREE.Material;
  shoes: THREE.Material;
}

const HIP = 0.86;

export function buildAvatar(kit: MeshKit, m: AvatarMaterials): Avatar {
  const group = new THREE.Group();
  group.name = 'tokoh';
  const cast = { cast: true };
  const body = new THREE.Group();
  group.add(body);

  const limb = (x: number, y: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    body.add(pivot);
    return pivot;
  };

  const legs = [-1, 1].map((s) => {
    const pivot = limb(s * 0.1, HIP);
    kit.box(pivot, [0.16, 0.8, 0.2], [0, -0.4, 0], m.pants, 0.05, cast);
    kit.box(pivot, [0.17, 0.1, 0.3], [0, -0.81, 0.05], m.shoes, 0.03, cast);
    return pivot;
  });
  kit.box(body, [0.44, 0.62, 0.26], [0, HIP + 0.31, 0], m.shirt, 0.1, cast);
  // Kerah dan garis bahu memberi tanda arah hadap dari belakang.
  kit.box(body, [0.2, 0.05, 0.04], [0, HIP + 0.6, 0.12], m.pants, 0.01);
  const arms = [-1, 1].map((s) => {
    const pivot = limb(s * 0.28, HIP + 0.56);
    kit.box(pivot, [0.11, 0.5, 0.13], [0, -0.25, 0], m.shirt, 0.05, cast);
    kit.box(pivot, [0.09, 0.1, 0.1], [0, -0.55, 0], m.skin, 0.04);
    return pivot;
  });
  kit.cyl(body, 0.065, 0.1, [0, HIP + 0.66, 0], m.skin, { segments: 10 });
  kit.blob(body, 0.155, [0, HIP + 0.84, 0], m.skin, cast);
  const hair = kit.blob(body, 0.16, [0, HIP + 0.9, -0.03], m.hair);
  hair.scale.set(1, 0.72, 1);

  return {
    group,
    walk: (stride, amount) => {
      const swing = Math.sin(stride) * 0.62 * amount;
      legs[0].rotation.x = swing;
      legs[1].rotation.x = -swing;
      arms[0].rotation.x = -swing * 0.8;
      arms[1].rotation.x = swing * 0.8;
      arms[0].rotation.z = arms[1].rotation.z = 0;
      body.position.y = Math.abs(Math.cos(stride)) * 0.035 * amount;
      body.position.z = 0;
    },
    ride: () => {
      legs[0].rotation.x = legs[1].rotation.x = -1.15;
      arms[0].rotation.x = arms[1].rotation.x = -1.0;
      arms[0].rotation.z = 0.12;
      arms[1].rotation.z = -0.12;
      body.position.y = 0;
      body.position.z = 0;
    },
  };
}

/** Sudut kendaraan di bidang tanah (untuk uji tabrakan): titik-titik di tepi badannya. */
export function vehiclePoints(spec: VehicleSpec, x: number, z: number, heading: number): Array<[number, number]> {
  const fx = Math.cos(heading);
  const fz = -Math.sin(heading);
  // Kanan kendaraan = arah maju diputar −90° di bidang tanah.
  const rx = -fz;
  const rz = fx;
  const hl = spec.length / 2;
  const hw = spec.width / 2;
  const pts: Array<[number, number]> = [];
  for (const a of [-1, -0.5, 0, 0.5, 1])
    for (const b of [-1, 1]) pts.push([x + fx * hl * a + rx * hw * b, z + fz * hl * a + rz * hw * b]);
  pts.push([x + fx * hl, z + fz * hl], [x - fx * hl, z - fz * hl]);
  return pts;
}

export const inRect = (r: Rect, x: number, z: number, pad = 0) => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad;

/** Apakah titik (x, z) berada di badan kendaraan (kotak berputar), ditambah `pad`. */
export function inVehicle(spec: VehicleSpec, vx: number, vz: number, heading: number, x: number, z: number, pad: number) {
  const dx = x - vx;
  const dz = z - vz;
  const along = dx * Math.cos(heading) - dz * Math.sin(heading);
  const across = dx * Math.sin(heading) + dz * Math.cos(heading);
  return Math.abs(along) < spec.length / 2 + pad && Math.abs(across) < spec.width / 2 + pad;
}
