import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { MeshKit } from '@/lib/station/helpers';
import { createMaterials } from '@/lib/station/materials';
import { buildWorld } from './build-world';
import { DISPENSER_BY_ID, type BrightAdsView } from './brightads';
import { buildKehidupan } from './kehidupan';
import { buildBrightAdsLayer } from './brightads-layer';
import { inRect, inVehicle, vehiclePoints } from './player';
import {
  CANOPY,
  DRIVE_BOUNDS,
  EYE,
  GROUND,
  OVERVIEW_CENTER as CENTER,
  PLACES,
  PLAYER_START,
  PUMP_BAYS,
  ROAD,
  SITE,
  VEHICLE_BLOCKS,
  VEHICLES,
  WALK_BOUNDS,
  type Rect,
  type VehicleKind,
  type VehicleSpec,
  type View,
  type XZ,
} from './world';
import type { StopId } from './types';

export type SimMode = 'intro' | 'walk' | 'tour' | 'iklan' | 'rekam';
export type FlyTarget = StopId | 'spawn';

export interface SimPose {
  x: number;
  z: number;
  yaw: number;
  /** Kecepatan kendaraan yang dikendarai (m/s); 0 saat berjalan kaki. */
  speed?: number;
}

/** Keadaan tokoh di jelajah bebas, dikirim ke UI setiap kali berubah. */
export interface DriveState {
  riding: VehicleKind | null;
  /** Kendaraan yang cukup dekat untuk dinaiki, terdekat lebih dulu (hanya saat berjalan kaki). */
  canBoard: VehicleKind[];
  /** Kendaraan yang dikendarai sedang diam di lajur pompa. */
  pump: { pulau: number; products: string[] } | null;
  /** Kendaraan terlalu cepat untuk turun. */
  moving: boolean;
  /** Isi tangki kendaraan yang dikendarai (0..1). */
  fuel: number;
}

export interface SimSceneOptions {
  fontFamily: string;
  logoSrc: string;
  reducedMotion: boolean;
  /** Titik yang diberi penanda bernomor. */
  markers: Array<{ id: StopId; no: number }>;
  onReady: () => void;
  onContextLost: () => void;
  onContextRestored: () => void;
  /** Titik terdekat yang sedang didatangi pelanggan berubah. */
  onNear: (id: StopId | null) => void;
  /** Posisi pelanggan (±10× per detik) untuk peta mini. */
  onPose: (pose: SimPose) => void;
  /** Tenant atau penandanya diklik. */
  onSelect: (id: StopId) => void;
  /** Kamera tiba di tujuan `flyTo`. */
  onArrive: (target: FlyTarget) => void;
  /** Keadaan tokoh berubah (naik/turun kendaraan, tiba di pompa, isi tangki). */
  onDrive: (state: DriveState) => void;
  /** Dispenser diklik di mode BrightAds. */
  onPickDispenser: (id: string) => void;
  /** Mode rekam video: tanpa loop otomatis; tiap bingkai dimajukan lewat `controller.rekam.frame`. */
  rekam?: boolean;
}

/** Pandangan kamera untuk satu bingkai rekaman. */
export interface RekamView {
  pos: [number, number, number];
  look: [number, number, number];
  /** Sudut pandang vertikal (derajat). Bawaan 62. */
  fov?: number;
}

/** Kendali adegan untuk perekaman video bingkai per bingkai. */
export interface RekamControl {
  /** Majukan jam adegan `dt` detik dengan kamera di `view`, lalu render satu bingkai. */
  frame: (dt: number, view: RekamView) => void;
  /** Suasana cahaya: 0 = siang, 1 = senja. */
  suasana: (senja: number) => void;
  /** Gerai mitra baru di OU-012: 0 = lahan kosong, 1 = gerai beroperasi. */
  gerai: (p: number) => void;
  /** Setel jam kehidupan (mobil pelanggan, pejalan kaki, lalu lintas) ke `t` detik agar rekaman bisa diulang persis. */
  hidup: (t: number) => void;
  /** Posisi layar (px) titik dunia pada bingkai terakhir; null bila di belakang kamera. */
  project: (at: [number, number, number]) => { x: number; y: number } | null;
}

export interface SimSceneController {
  setMode: (mode: SimMode) => void;
  flyTo: (target: FlyTarget) => void;
  /** Masukan analog dari joystick sentuh: x = geser samping, y = maju. Rentang -1..1. */
  setMove: (x: number, y: number) => void;
  setHighlight: (id: StopId | null) => void;
  /** Kartu tenant terbuka di sisi kanan: pusat pandang digeser ke kiri agar subjek tidak tertutup. */
  setPanelOpen: (open: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  /** Naik ke kendaraan `kind` (atau yang terdekat), atau turun bila sedang berkendara dan sudah berhenti. */
  toggleVehicle: (kind?: VehicleKind) => void;
  /** Mengunci kendaraan (mis. selama dialog isi BBM terbuka). */
  setLocked: (locked: boolean) => void;
  /** Tangki kendaraan yang dikendarai diisi penuh. */
  fillTank: () => void;
  /** Keadaan lapisan BrightAds; kamera mendekat ke dispenser yang dipilih. */
  setBrightAds: (view: BrightAdsView) => void;
  /** Hanya ada bila `options.rekam`. */
  rekam: RekamControl | null;
  dispose: () => void;
}

interface Vehicle {
  spec: VehicleSpec;
  group: THREE.Group;
  x: number;
  z: number;
  heading: number;
  speed: number;
  steer: number;
  fuel: number;
}

interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

const RADIUS = 0.32;
const WALK_SPEED = 2.6;
const RUN_SPEED = 5.6;
/** Kamera orang-ketiga: jarak di belakang tokoh dan tinggi titik pandangnya. */
const FOOT_CAM = { dist: 4.2, height: 1.5 };
const FOLLOW_PITCH = -0.2;
const FOLLOW_PITCH_LIMIT: [number, number] = [-1.1, 0.3];
/** Jarak dari badan kendaraan agar bisa dinaiki. */
const BOARD_REACH = 1.4;
/** Kecepatan putar tokoh berjalan kaki (rad/detik). */
const FOOT_TURN_SPEED = 2.6;
const LOOK_SPEED = 0.0045;
const PITCH_LIMIT = 1.2;
const OVERVIEW_CENTER = new THREE.Vector3(...CENTER);
/** Lebar kartu tenant (400 px) + jarak tepi, sama dengan SimulasiSpbu. */
const PANEL_INSET = 416;

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function poseFromView(v: View): Pose {
  const [x, y, z] = v.pos;
  const dx = v.look[0] - x;
  const dy = v.look[1] - y;
  const dz = v.look[2] - z;
  return { x, y, z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

/**
 * Simulasi kunjungan SPBU orang-pertama di dalam `container`. Melempar error bila WebGL tidak
 * dapat dimulai; resource yang sempat dibuat sudah dibersihkan sebelum error dilempar.
 */
export function createSimulationScene(container: HTMLElement, options: SimSceneOptions): SimSceneController {
  const cleanups: Array<() => void> = [];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const fn of cleanups.reverse()) {
      try {
        fn();
      } catch (error) {
        console.error('Simulasi SPBU: gagal membersihkan resource', error);
      }
    }
    cleanups.length = 0;
  };
  const listen = (target: EventTarget, type: string, handler: (event: Event) => void, opts?: AddEventListenerOptions) => {
    target.addEventListener(type, handler, opts);
    cleanups.push(() => target.removeEventListener(type, handler, opts));
  };

  try {
    const width = () => container.clientWidth;
    const height = () => container.clientHeight;
    const mobile = width() < 640 || window.matchMedia('(pointer: coarse)').matches;

    // --- Renderer ---------------------------------------------------------------------
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const canvas = renderer.domElement;
    cleanups.push(() => {
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    });
    // Mode rekam merender 2× lalu diperkecil peramban: tepi, bayangan, dan bayangan kontak jadi lebih halus.
    let pixelRatio = options.rekam ? 2 : Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
    renderer.setPixelRatio(pixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    // --- Adegan ---------------------------------------------------------------------------
    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xdde8f0);
    scene.background = skyColor;
    scene.fog = new THREE.Fog(skyColor, 70, 260);
    const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 420);
    camera.rotation.order = 'YXZ';

    const kit = new MeshKit(renderer, options.fontFamily);
    const mats = createMaterials();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.3;
    room.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xffffff, 0xd9d2c4, 1.5);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff4e6, 2.4);
    // Bayangan mencakup seluruh lahan SPBU (±45 m dari pusatnya) plus jalan raya.
    const siteCenter = new THREE.Vector3((SITE.x0 + SITE.x1) / 2, 0, (SITE.z0 + ROAD.z1) / 2);
    sun.position.copy(siteCenter).add(new THREE.Vector3(-30, 52, 26));
    sun.target.position.copy(siteCenter);
    scene.add(sun.target);
    sun.castShadow = true;
    const shadowSize = mobile ? 2048 : 4096;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 46, bottom: -46, near: 1, far: 170 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.04;
    sun.shadow.bias = -0.0004;
    sun.shadow.radius = mobile ? 2 : 3;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xe4edfb, 0.7);
    fill.position.set(30, 14, 20);
    scene.add(fill);

    // Kubah langit bergradasi.
    const skyTex = kit.canvasTexture(4, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#7fb0dc');
      g.addColorStop(0.5, '#cfe0ee');
      g.addColorStop(1, '#e8eff3');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(360, 32, 16),
      new THREE.MeshBasicMaterial({ map: skyTex.texture, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    scene.add(sky);

    // Langit senja untuk video: kubah kedua yang dibaurkan di atas langit siang (lihat `suasana`).
    const skySenjaTex = kit.canvasTexture(4, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2d3768');
      g.addColorStop(0.45, '#a8657a');
      g.addColorStop(0.75, '#f0a15e');
      g.addColorStop(1, '#f6c48a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const skySenja = new THREE.Mesh(
      new THREE.SphereGeometry(355, 32, 16),
      new THREE.MeshBasicMaterial({ map: skySenjaTex.texture, side: THREE.BackSide, fog: false, depthWrite: false, transparent: true, opacity: 0 }),
    );
    skySenja.visible = false;
    scene.add(skySenja);
    // Lampu kanopi: hanya menyala saat senja (video); siang hari tidak ikut dihitung sama sekali.
    const lampuKanopi = [0.2, 0.5, 0.8].map((u) => {
      const l = new THREE.SpotLight(0xffe6bf, 0, 30, 1.15, 0.9, 1.6);
      const x = CANOPY.x0 + (CANOPY.x1 - CANOPY.x0) * u;
      const z = (CANOPY.z0 + CANOPY.z1) / 2;
      l.position.set(x, GROUND + CANOPY.clearance - 0.15, z);
      l.target.position.set(x, GROUND, z);
      l.visible = false;
      scene.add(l, l.target);
      return l;
    });
    /** Material berpendar (lampu, papan nama, layar) beserta terang siangnya; diisi setelah dunia dibangun. */
    const pendar: Array<{ m: THREE.MeshStandardMaterial; siang: number; senja: number }> = [];
    let bloom: UnrealBloomPass | null = null;
    const SIANG = { fog: new THREE.Color(0xdde8f0), sun: new THREE.Color(0xfff4e6), sunI: 2.4, sunOff: new THREE.Vector3(-30, 52, 26), hemiI: 1.5, hemiSky: new THREE.Color(0xffffff), hemiGround: new THREE.Color(0xd9d2c4), fillI: 0.7, env: 0.3 };
    const SENJA = { fog: new THREE.Color(0xc9a08f), sun: new THREE.Color(0xffa860), sunI: 1.7, sunOff: new THREE.Vector3(-64, 20, 34), hemiI: 0.75, hemiSky: new THREE.Color(0xffd2a8), hemiGround: new THREE.Color(0x5d5468), fillI: 0.3, env: 0.18 };
    function suasana(t: number) {
      const k = Math.min(1, Math.max(0, t));
      skySenja.visible = k > 0;
      (skySenja.material as THREE.MeshBasicMaterial).opacity = k;
      skyColor.copy(SIANG.fog).lerp(SENJA.fog, k);
      (scene.fog as THREE.Fog).color.copy(skyColor);
      sun.color.copy(SIANG.sun).lerp(SENJA.sun, k);
      sun.intensity = SIANG.sunI + (SENJA.sunI - SIANG.sunI) * k;
      sun.position.copy(siteCenter).add(SIANG.sunOff.clone().lerp(SENJA.sunOff, k));
      hemi.intensity = SIANG.hemiI + (SENJA.hemiI - SIANG.hemiI) * k;
      hemi.color.copy(SIANG.hemiSky).lerp(SENJA.hemiSky, k);
      hemi.groundColor.copy(SIANG.hemiGround).lerp(SENJA.hemiGround, k);
      fill.intensity = SIANG.fillI + (SENJA.fillI - SIANG.fillI) * k;
      scene.environmentIntensity = SIANG.env + (SENJA.env - SIANG.env) * k;
      // Senja: lampu dan papan nama benar-benar menyala, dengan pendar tipis di sekelilingnya.
      for (const p of pendar) p.m.emissiveIntensity = p.siang + (p.senja - p.siang) * k;
      for (const l of lampuKanopi) {
        l.visible = k > 0;
        l.intensity = 60 * k;
      }
      if (bloom) {
        bloom.enabled = k > 0.02;
        bloom.strength = 0.34 * k;
      }
    }

    const world = buildWorld(kit, mats);
    scene.add(world.root);
    const ads = buildBrightAdsLayer(kit, mats, world.dispensers);
    scene.add(ads.root);
    const hidup = buildKehidupan(kit, mats, world.hidup);
    world.root.add(hidup.root);
    {
      const sudah = new Set<THREE.Material>();
      world.root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std?.isMeshStandardMaterial || sudah.has(std) || std.userData.dinamis) continue;
          sudah.add(std);
          if (std.emissiveIntensity <= 0 || (!std.emissiveMap && std.emissive.getHex() === 0)) continue;
          // Papan bergambar memancarkan gambarnya sendiri; lampu polos jauh lebih terang.
          pendar.push({ m: std, siang: std.emissiveIntensity, senja: std.emissiveMap ? Math.max(0.75, std.emissiveIntensity * 2.2) : std.emissiveIntensity * 3.6 });
        }
      });
    }

    // --- Pasca-proses: bayangan kontak (ambient occlusion) dan pendar lampu ---------------------
    // Hanya untuk rekaman video. Mode interaktif merender langsung: GTAO menggambar ulang seluruh
    // adegan dan menghitung bayangan kontak per piksel setiap bingkai, terlalu berat untuk laptop.
    let composer: EffectComposer | null = null;
    if (options.rekam) {
      const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 2 });
      composer = new EffectComposer(renderer, target);
      composer.addPass(new RenderPass(scene, camera));
      const gtao = new GTAOPass(scene, camera, 2, 2);
      gtao.updateGtaoMaterial({ radius: 1.4, distanceExponent: 1.2, thickness: 1.4, distanceFallOff: 0.7, scale: 2.4, samples: 60, screenSpaceRadius: false });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 2, radius: 10, radiusExponent: 1.5, rings: 3, samples: 24 });
      gtao.blendIntensity = 1;
      // Sprite penanda dan bidang tembus pandang (kaca, decal) tidak ikut menghitung bayangan kontak.
      const lewati: THREE.Object3D[] = [];
      const renderAo = gtao.render.bind(gtao);
      gtao.render = (...args: Parameters<typeof renderAo>) => {
        scene.traverseVisible((o) => {
          if (o === scene) return;
          const mesh = o as THREE.Mesh;
          const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material | undefined;
          if ((o as THREE.Sprite).isSprite || (mat && (mat.transparent || !mat.depthTest) && !mat.depthWrite)) lewati.push(o);
        });
        for (const o of lewati) o.visible = false;
        renderAo(...args);
        for (const o of lewati) o.visible = true;
        lewati.length = 0;
      };
      composer.addPass(gtao);
      bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0, 0.4, 1.02);
      bloom.enabled = false;
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      const c = composer;
      cleanups.push(() => {
        for (const pass of c.passes) pass.dispose?.();
        c.dispose();
        target.dispose();
      });
    }
    const gambar = () => (composer ? composer.render() : renderer.render(scene, camera));
    const colliders: Rect[] = world.colliders;

    // --- Penanda bernomor & kotak klik ---------------------------------------------------
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitGroup = new THREE.Group();
    scene.add(hitGroup);
    const markers: Array<{ sprite: THREE.Sprite; id: StopId; base: THREE.Vector3; phase: number }> = [];
    options.markers.forEach(({ id, no }, i) => {
      const place = PLACES[id];
      if (place.radius > 0) {
        const s = place.radius * 1.3;
        const box = new THREE.Mesh(new THREE.BoxGeometry(s, 3.6, s), hitMat);
        box.position.set(place.center[0], 1.8, place.center[1]);
        box.userData.stopId = id;
        hitGroup.add(box);
      }
      if (!place.marker) return;
      const tex = kit.canvasTexture(128, 160, (ctx) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(64, 60, 56, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(40, 104);
        ctx.lineTo(88, 104);
        ctx.lineTo(64, 154);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ED1B2F';
        ctx.beginPath();
        ctx.arc(64, 60, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = kit.font(800, 52);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(no), 64, 63);
      });
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.texture, depthTest: false, transparent: true }));
      sprite.renderOrder = 20;
      sprite.center.set(0.5, 0);
      sprite.scale.set(0.8, 1, 1);
      sprite.position.set(...place.marker);
      sprite.userData.stopId = id;
      scene.add(sprite);
      markers.push({ sprite, id, base: sprite.position.clone(), phase: i * 0.7 });
    });

    // --- Logo -------------------------------------------------------------------------------
    const logo = new Image();
    logo.decoding = 'async';
    listen(logo, 'load', () => !disposed && world.applyLogo(logo));
    listen(logo, 'error', () => console.warn('Simulasi SPBU: logo tidak dapat dimuat.'));
    logo.src = options.logoSrc;

    // --- Status -----------------------------------------------------------------------------
    let mode: SimMode = 'intro';
    let reduced = options.reducedMotion;
    let highlight: StopId | null = null;
    let panelOpen = false;
    let inset = 0;
    let appliedInset = -1;
    let near: StopId | null = null;
    let orbitAngle = 0.55;
    const cam: Pose = poseFromView(PLACES.spbu.view);
    let fly: { from: Pose; to: Pose; t: number; dur: number; arc: number; target: FlyTarget | null } | null = null;
    let time = 0;
    const keys = new Set<string>();
    const joy = { x: 0, y: 0 };
    let locked = false;
    /** Kamera orbit mode BrightAds: mengitari titik `target`; `goal` dikejar perlahan. */
    // Tampak umum dari sisi jalur keluar, di bawah kanopi, menyusuri ketiga baris pulau pompa.
    const ORBIT_OVERVIEW = { target: new THREE.Vector3(-19, 1.0, -10), yaw: 1.28, pitch: -0.14, dist: 19 };
    const orbit = { target: ORBIT_OVERVIEW.target.clone(), yaw: ORBIT_OVERVIEW.yaw, pitch: ORBIT_OVERVIEW.pitch, dist: ORBIT_OVERVIEW.dist };
    const orbitGoal = { target: ORBIT_OVERVIEW.target.clone(), yaw: ORBIT_OVERVIEW.yaw, pitch: ORBIT_OVERVIEW.pitch, dist: ORBIT_OVERVIEW.dist };
    let adsFocus: string | null | undefined;
    function orbitPose(o: typeof orbit): Pose {
      const cp = Math.cos(o.pitch);
      return {
        x: o.target.x + Math.sin(o.yaw) * cp * o.dist,
        y: o.target.y - Math.sin(o.pitch) * o.dist,
        z: o.target.z + Math.cos(o.yaw) * cp * o.dist,
        yaw: o.yaw,
        pitch: o.pitch,
      };
    }
    function focusDispenser(id: string | null) {
      const ref = id ? world.dispensers.find((d) => d.id === id) : undefined;
      const info = id ? DISPENSER_BY_ID.get(id) : undefined;
      if (ref && info) {
        orbitGoal.target.set(ref.x, ref.y + 1.15, ref.z);
        // Dari lajur yang kosong, sedikit menyerong agar muka depan dan samping terlihat.
        orbitGoal.yaw = info.muka > 0 ? 0.42 * -ref.sisi : Math.PI + 0.42 * ref.sisi;
        orbitGoal.pitch = -0.2;
        orbitGoal.dist = 3.6;
      } else Object.assign(orbitGoal, { ...ORBIT_OVERVIEW, target: ORBIT_OVERVIEW.target.clone() });
    }

    // --- Tokoh & kendaraan --------------------------------------------------------------------
    const { avatar } = world.actors;
    const vehicles: Record<VehicleKind, Vehicle> = {
      mobil: { spec: VEHICLES.mobil, group: world.actors.mobil, x: 0, z: 0, heading: 0, speed: 0, steer: 0, fuel: 0 },
      motor: { spec: VEHICLES.motor, group: world.actors.motor, x: 0, z: 0, heading: 0, speed: 0, steer: 0, fuel: 0 },
    };
    const vehicleList = Object.values(vehicles);
    /** `yaw` memakai konvensi kamera: arah hadap = (−sin yaw, −cos yaw). */
    const player = { x: 0, z: 0, yaw: 0, riding: null as VehicleKind | null, stride: 0, amount: 0 };
    /** Kamera orang-ketiga yang mengorbit tokoh; diputar dengan seret atau panah kiri/kanan. */
    const follow = { yaw: 0, pitch: FOLLOW_PITCH, dist: FOOT_CAM.dist, height: FOOT_CAM.height, limit: Infinity, lastDrag: -10, rayTimer: 0 };
    const facingOf = (heading: number) => heading - Math.PI / 2;

    function placeVehicle(v: Vehicle) {
      v.group.position.set(v.x, v.group.position.y, v.z);
      v.group.rotation.set(0, v.heading, 0);
    }

    function attachAvatar(kind: VehicleKind | null) {
      if (kind === 'motor') {
        vehicles.motor.group.add(avatar.group);
        avatar.group.position.set(-0.24, 0.04, 0);
        avatar.group.rotation.set(0, Math.PI / 2, 0);
        avatar.ride();
        avatar.group.visible = true;
      } else {
        world.root.add(avatar.group);
        avatar.group.rotation.set(0, 0, 0);
        avatar.walk(0, 0);
        avatar.group.visible = kind === null && mode !== 'tour';
      }
    }

    function syncAvatar() {
      if (player.riding) return;
      avatar.group.position.set(player.x, avatar.group.position.y, player.z);
      avatar.group.rotation.y = player.yaw + Math.PI;
    }

    /** Semua kendaraan kembali ke tempat parkir, tangki ke isi awal, tokoh berdiri di samping mobil. */
    function resetActors() {
      for (const v of vehicleList) {
        Object.assign(v, { x: v.spec.home[0], z: v.spec.home[1], heading: v.spec.heading, speed: 0, steer: 0, fuel: v.spec.fuel0 });
        placeVehicle(v);
      }
      Object.assign(player, { x: PLAYER_START.at[0], z: PLAYER_START.at[1], yaw: PLAYER_START.yaw, riding: null, stride: 0, amount: 0 });
      locked = false;
      attachAvatar(null);
      syncAvatar();
    }

    const hitsStatic = (x: number, z: number, pad: number) => colliders.some((r) => inRect(r, x, z, pad));
    const hitsVehicle = (x: number, z: number, pad: number, except?: Vehicle) =>
      vehicleList.some((v) => v !== except && inVehicle(v.spec, v.x, v.z, v.heading, x, z, pad));
    const footFree = (x: number, z: number) => inRect(WALK_BOUNDS, x, z) && !hitsStatic(x, z, RADIUS) && !hitsVehicle(x, z, RADIUS) && !hidup.kena(x, z, RADIUS);
    /** Mobil pelanggan menghalangi langkah, kecuali tokoh sudah telanjur di dalamnya (agar selalu bisa keluar). */
    const hitsPelanggan = (x: number, z: number) => hidup.kena(x, z, RADIUS) && !hidup.kena(player.x, player.z, RADIUS);

    /** Titik lapang terdekat dari (x, z), dicari melingkar sampai 4 m. */
    function freeSpotNear(x: number, z: number): [number, number] | null {
      if (footFree(x, z)) return [x, z];
      for (let r = 0.4; r <= 4; r += 0.4)
        for (let a = 0; a < 16; a++) {
          const px = x + Math.cos((a / 16) * Math.PI * 2) * r;
          const pz = z + Math.sin((a / 16) * Math.PI * 2) * r;
          if (footFree(px, pz)) return [px, pz];
        }
      return null;
    }

    /** Kendaraan dalam jangkauan tokoh, terdekat lebih dulu. */
    function boardable(): Vehicle[] {
      if (player.riding) return [];
      return vehicleList
        .filter((v) => inVehicle(v.spec, v.x, v.z, v.heading, player.x, player.z, BOARD_REACH))
        .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
    }

    function board(v: Vehicle) {
      player.riding = v.spec.kind;
      v.speed = 0;
      v.steer = 0;
      attachAvatar(v.spec.kind);
    }

    /** Turun di sisi kanan (pintu pengemudi), kiri, atau belakang: mana yang lapang lebih dulu. */
    function dismount() {
      const kind = player.riding;
      if (!kind) return;
      const v = vehicles[kind];
      if (Math.abs(v.speed) > 0.6) return;
      const fx = Math.cos(v.heading);
      const fz = -Math.sin(v.heading);
      const side = v.spec.width / 2 + 0.55;
      const options: Array<[number, number]> = [
        [v.x - fz * side, v.z + fx * side],
        [v.x + fz * side, v.z - fx * side],
        [v.x - fx * (v.spec.length / 2 + 0.6), v.z - fz * (v.spec.length / 2 + 0.6)],
      ];
      const spot = options.find(([x, z]) => footFree(x, z)) ?? freeSpotNear(options[0][0], options[0][1]);
      if (!spot) return;
      v.speed = 0;
      v.steer = 0;
      placeVehicle(v);
      player.riding = null;
      [player.x, player.z] = spot;
      player.yaw = facingOf(v.heading);
      attachAvatar(null);
      syncAvatar();
    }

    /** Tokoh berdiri di bawah titik pandang `view`, menghadap ke arah pandangnya. */
    function placePlayerAt(view: View) {
      if (player.riding) {
        const v = vehicles[player.riding];
        v.speed = 0;
        player.riding = null;
        attachAvatar(null);
      }
      const spot = freeSpotNear(view.pos[0], view.pos[2]) ?? [PLAYER_START.at[0], PLAYER_START.at[1]];
      [player.x, player.z] = spot;
      player.yaw = Math.atan2(-(view.look[0] - spot[0]), -(view.look[2] - spot[1]));
      syncAvatar();
    }

    /** Posisi tokoh (atau kendaraan yang dikendarai) dan tinggi titik pandang kamera. */
    function subject() {
      if (player.riding) {
        const v = vehicles[player.riding];
        return { x: v.x, z: v.z, dist: v.spec.camDist, height: v.spec.camHeight };
      }
      return { x: player.x, z: player.z, dist: FOOT_CAM.dist, height: FOOT_CAM.height };
    }

    /** Pose kamera orang-ketiga saat ini (tanpa penghalusan), untuk tujuan penerbangan. */
    function followPose(): Pose {
      const t = subject();
      const dist = Math.min(t.dist, follow.limit);
      const cp = Math.cos(follow.pitch);
      return {
        x: t.x + Math.sin(follow.yaw) * cp * dist,
        y: GROUND + t.height - Math.sin(follow.pitch) * dist,
        z: t.z + Math.cos(follow.yaw) * cp * dist,
        yaw: follow.yaw,
        pitch: follow.pitch,
      };
    }

    function snapFollowBehind() {
      const t = subject();
      follow.yaw = player.riding ? facingOf(vehicles[player.riding].heading) : player.yaw;
      follow.pitch = FOLLOW_PITCH;
      follow.dist = t.dist;
      follow.height = t.height;
      follow.limit = Infinity;
    }

    function arrive(target: FlyTarget) {
      options.onArrive(target);
    }

    function flyTo(target: FlyTarget) {
      if (mode === 'walk') {
        if (target === 'spawn') resetActors();
        else placePlayerAt(PLACES[target].view);
        snapFollowBehind();
        startFlight(followPose(), target);
        return;
      }
      startFlight(poseFromView(PLACES[target === 'spawn' ? 'spbu' : target].view), target);
    }

    /** Terbang ke `to`; `target` null untuk penerbangan internal. */
    function startFlight(to: Pose, target: FlyTarget | null) {
      const from = { ...cam };
      const dist = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
      if (reduced || dist < 0.05) {
        Object.assign(cam, to);
        fly = null;
        if (target) arrive(target);
        return;
      }
      const lowBoth = from.y < EYE + 1.5 && to.y < EYE + 1.5;
      fly = {
        from,
        to,
        t: 0,
        dur: Math.min(3.4, Math.max(1.2, 1.1 + dist / 14)),
        arc: lowBoth ? Math.min(7, dist * 0.22) : 0,
        target,
      };
    }

    function blockedAxis(nx: number, nz: number, dx: number, dz: number) {
      let x = nx;
      let z = nz;
      for (const r of colliders) {
        if (x > r.x0 - RADIUS && x < r.x1 + RADIUS && z > r.z0 - RADIUS && z < r.z1 + RADIUS) {
          if (dx > 0) x = r.x0 - RADIUS - 1e-4;
          else if (dx < 0) x = r.x1 + RADIUS + 1e-4;
          if (dz > 0) z = r.z0 - RADIUS - 1e-4;
          else if (dz < 0) z = r.z1 + RADIUS + 1e-4;
        }
      }
      return { x, z };
    }

    function walk(dx: number, dz: number) {
      if (dx) {
        const x = blockedAxis(player.x + dx, player.z, dx, 0).x;
        if (!hitsVehicle(x, player.z, RADIUS) && !hitsPelanggan(x, player.z)) player.x = x;
      }
      if (dz) {
        const z = blockedAxis(player.x, player.z + dz, 0, dz).z;
        if (!hitsVehicle(player.x, z, RADIUS) && !hitsPelanggan(player.x, z)) player.z = z;
      }
      player.x = Math.min(WALK_BOUNDS.x1, Math.max(WALK_BOUNDS.x0, player.x));
      player.z = Math.min(WALK_BOUNDS.z1, Math.max(WALK_BOUNDS.z0, player.z));
    }

    /** Kendaraan bertabrakan di posisi ini: bangunan, rintangan, batas pelataran, atau kendaraan lain. */
    function vehicleBlocked(v: Vehicle, x: number, z: number, heading: number) {
      // Mobil pelanggan: menghalangi, kecuali sudah bersinggungan (agar kendaraan tidak terkunci).
      const kena = (pts: Array<[number, number]>) => pts.some(([px, pz]) => hidup.kena(px, pz, 0.05));
      if (kena(vehiclePoints(v.spec, x, z, heading)) && !kena(vehiclePoints(v.spec, v.x, v.z, v.heading))) return true;
      for (const [px, pz] of vehiclePoints(v.spec, x, z, heading)) {
        if (!inRect(DRIVE_BOUNDS, px, pz) || hitsStatic(px, pz, 0.02) || hitsVehicle(px, pz, 0.05, v)) return true;
        if (VEHICLE_BLOCKS.some((r) => inRect(r, px, pz))) return true;
      }
      // Kendaraan lain yang lebih kecil bisa masuk di antara titik uji: periksa juga titik-titiknya.
      return vehicleList.some((o) => o !== v && vehiclePoints(o.spec, o.x, o.z, o.heading).some(([px, pz]) => inVehicle(v.spec, x, z, heading, px, pz, 0.05)));
    }

    function drive(v: Vehicle, throttle: number, steerIn: number, dt: number) {
      const { spec } = v;
      if (locked) {
        throttle = 0;
        steerIn = 0;
        v.speed *= Math.exp(-dt * 8);
      }
      const brake = 9;
      if (throttle > 0.05) v.speed += (v.speed < 0 ? brake : spec.accel) * throttle * dt;
      else if (throttle < -0.05) v.speed += (v.speed > 0 ? -brake : -spec.accel * 0.6) * -throttle * dt;
      else v.speed *= Math.exp(-dt * 1.1);
      if (Math.abs(v.speed) < 0.04 && Math.abs(throttle) < 0.05) v.speed = 0;
      v.speed = Math.max(-spec.maxReverse, Math.min(spec.maxSpeed, v.speed));
      v.steer += (steerIn * spec.maxSteer - v.steer) * (1 - Math.exp(-dt * 7));

      // Dipecah ≤ 0,15 m agar tidak menembus rintangan tipis saat frame lambat.
      const travel = Math.abs(v.speed * dt);
      const steps = Math.max(1, Math.ceil(travel / 0.15));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        const heading = v.heading - (v.speed / spec.wheelBase) * Math.tan(v.steer) * h;
        const x = v.x + Math.cos(heading) * v.speed * h;
        const z = v.z - Math.sin(heading) * v.speed * h;
        // Menabrak: berhenti. Mundur (S) atau belok untuk keluar.
        if (vehicleBlocked(v, x, z, heading)) {
          v.speed = 0;
          break;
        }
        v.x = x;
        v.z = z;
        v.heading = heading;
      }
      v.group.position.set(v.x, v.group.position.y, v.z);
      // Motor miring ke arah belokan; mobil sedikit oleng.
      const lean = Math.max(-0.35, Math.min(0.35, v.steer * v.speed * (spec.kind === 'motor' ? 0.06 : 0.008)));
      v.group.rotation.set(reduced ? 0 : lean, v.heading, 0);
    }

    function pumpBay(): DriveState['pump'] {
      if (!player.riding) return null;
      const v = vehicles[player.riding];
      if (Math.abs(v.speed) > 0.3) return null;
      const bay = PUMP_BAYS.find((b) => inRect(b.r, v.x, v.z));
      return bay ? { pulau: bay.pulau, products: bay.products } : null;
    }

    let driveKey = '';
    function emitDrive() {
      const v = player.riding ? vehicles[player.riding] : null;
      const state: DriveState = {
        riding: player.riding,
        canBoard: mode === 'walk' && !fly ? boardable().map((v) => v.spec.kind) : [],
        pump: mode === 'walk' && !fly ? pumpBay() : null,
        moving: !!v && Math.abs(v.speed) > 0.6,
        fuel: v ? Math.round(v.fuel * 1000) / 1000 : 0,
      };
      const key = JSON.stringify(state);
      if (key === driveKey) return;
      driveKey = key;
      options.onDrive(state);
    }

    resetActors();

    // Penghalang pandangan kamera orang-ketiga: dinding, atap, kanopi. Tokoh dan kendaraannya diabaikan.
    const occRay = new THREE.Raycaster();
    const occSkip = new Set<THREE.Object3D>([avatar.group, ...vehicleList.map((v) => v.group)]);
    function occlusion(from: THREE.Vector3, dir: THREE.Vector3, dist: number) {
      occRay.set(from, dir);
      occRay.near = 0.2;
      occRay.far = dist + 0.3;
      for (const hit of occRay.intersectObject(world.root, true)) {
        let o: THREE.Object3D | null = hit.object;
        let skip = false;
        while (o) {
          if (occSkip.has(o)) {
            skip = true;
            break;
          }
          o = o.parent;
        }
        const mat = (hit.object as THREE.Mesh).material as THREE.Material | undefined;
        if (skip || !hit.object.visible || (mat && !Array.isArray(mat) && !mat.visible)) continue;
        return Math.max(0.6, hit.distance - 0.3);
      }
      return Infinity;
    }

    const typing = (e: Event) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
    };
    const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
    listen(window, 'keydown', (e) => {
      const ev = e as KeyboardEvent;
      if (typing(ev) || ev.metaKey || ev.ctrlKey || ev.altKey || !MOVE_KEYS.has(ev.code)) return;
      if (mode !== 'walk') return;
      keys.add(ev.code);
      if (ev.code.startsWith('Arrow')) ev.preventDefault();
    });
    listen(window, 'keyup', (e) => keys.delete((e as KeyboardEvent).code));
    listen(window, 'blur', () => keys.clear());

    // --- Pointer: seret untuk menoleh, klik untuk memilih tenant --------------------------
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    function pickDispenser(clientX: number, clientY: number): string | null {
      const rect = canvas.getBoundingClientRect();
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return (raycaster.intersectObjects(ads.hitBoxes, false)[0]?.object.userData.dispenserId as string | undefined) ?? null;
    }
    function pick(clientX: number, clientY: number): StopId | null {
      if (mode === 'iklan') return null;
      const rect = canvas.getBoundingClientRect();
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects([...markers.map((m) => m.sprite), ...hitGroup.children], false);
      return (hits[0]?.object.userData.stopId as StopId | undefined) ?? null;
    }

    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    let drag: { id: number; x: number; y: number; sx: number; sy: number; t: number } | null = null;
    canvas.style.cursor = 'grab';
    listen(canvas, 'pointerdown', (e) => {
      const ev = e as PointerEvent;
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      if (drag) return;
      drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, t: performance.now() };
      canvas.setPointerCapture(ev.pointerId);
      canvas.style.cursor = 'grabbing';
    });
    let hoverQueued = false;
    listen(canvas, 'pointermove', (e) => {
      const ev = e as PointerEvent;
      if (drag && drag.id === ev.pointerId) {
        if (mode === 'walk' && !fly) {
          follow.yaw += (ev.clientX - drag.x) * LOOK_SPEED;
          follow.pitch = Math.max(FOLLOW_PITCH_LIMIT[0], Math.min(FOLLOW_PITCH_LIMIT[1], follow.pitch + (ev.clientY - drag.y) * LOOK_SPEED));
          follow.lastDrag = time;
        } else if (mode === 'iklan' && !fly) {
          orbitGoal.yaw += (ev.clientX - drag.x) * LOOK_SPEED;
          orbitGoal.pitch = Math.max(-1.35, Math.min(-0.04, orbitGoal.pitch + (ev.clientY - drag.y) * LOOK_SPEED));
          orbit.yaw = orbitGoal.yaw;
          orbit.pitch = orbitGoal.pitch;
        } else if (mode !== 'intro' && !fly) {
          cam.yaw += (ev.clientX - drag.x) * LOOK_SPEED;
          cam.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, cam.pitch + (ev.clientY - drag.y) * LOOK_SPEED));
        }
        drag.x = ev.clientX;
        drag.y = ev.clientY;
        return;
      }
      if (!canHover || hoverQueued) return;
      hoverQueued = true;
      requestAnimationFrame(() => {
        hoverQueued = false;
        if (!drag && !disposed) canvas.style.cursor = (mode === 'iklan' ? pickDispenser(ev.clientX, ev.clientY) : pick(ev.clientX, ev.clientY)) ? 'pointer' : 'grab';
      });
    });
    const release = (e: Event) => {
      const ev = e as PointerEvent;
      if (!drag || drag.id !== ev.pointerId) return;
      const moved = Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy);
      const quick = performance.now() - drag.t < 500;
      drag = null;
      canvas.style.cursor = 'grab';
      if (e.type === 'pointerup' && moved < 6 && quick && mode === 'iklan') {
        const id = pickDispenser(ev.clientX, ev.clientY);
        if (id) options.onPickDispenser(id);
        return;
      }
      if (e.type === 'pointerup' && moved < 6 && quick && mode !== 'intro') {
        const id = pick(ev.clientX, ev.clientY);
        if (id) options.onSelect(id);
      }
    };
    listen(canvas, 'pointerup', release);
    // Roda tetikus: zoom kamera orbit di mode BrightAds.
    listen(
      canvas,
      'wheel',
      (e) => {
        if (mode !== 'iklan') return;
        e.preventDefault();
        const ev = e as WheelEvent;
        orbitGoal.dist = Math.max(2.2, Math.min(48, orbitGoal.dist * Math.exp(ev.deltaY * 0.0012)));
      },
      { passive: false },
    );
    listen(canvas, 'pointercancel', release);

    // --- Ukuran & visibilitas ---------------------------------------------------------------
    let sized = false;
    function layout() {
      const w = width();
      const h = height();
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      composer?.setPixelRatio(pixelRatio);
      composer?.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = h > w ? 74 : 62;
      appliedInset = -1;
      camera.updateProjectionMatrix();
      sized = true;
    }
    layout();
    const resizeObserver = new ResizeObserver(() => layout());
    resizeObserver.observe(container);
    cleanups.push(() => resizeObserver.disconnect());

    let tabVisible = !document.hidden;
    let lastFrame = performance.now();
    listen(document, 'visibilitychange', () => {
      tabVisible = !document.hidden;
      lastFrame = performance.now();
      keys.clear();
    });
    let contextLost = false;
    listen(canvas, 'webglcontextlost', (event) => {
      event.preventDefault();
      if (disposed) return;
      contextLost = true;
      options.onContextLost();
    });
    listen(canvas, 'webglcontextrestored', () => {
      if (disposed) return;
      contextLost = false;
      options.onContextRestored();
    });

    // --- Loop -----------------------------------------------------------------------------
    let rafId = 0;
    let readySent = false;
    let poseTimer = 0;
    let fpsFrames = 0;
    let fpsTime = 0;
    const roadLength = ROAD.x1 - ROAD.x0;

    function update(dt: number) {
      time += dt;

      if (fly) {
        fly.t = Math.min(1, fly.t + dt / fly.dur);
        const e = easeInOut(fly.t);
        const { from, to } = fly;
        cam.x = from.x + (to.x - from.x) * e;
        cam.z = from.z + (to.z - from.z) * e;
        cam.y = from.y + (to.y - from.y) * e + Math.sin(Math.PI * e) * fly.arc;
        cam.yaw = from.yaw + wrapAngle(to.yaw - from.yaw) * e;
        cam.pitch = from.pitch + (to.pitch - from.pitch) * e - Math.sin(Math.PI * e) * fly.arc * 0.04;
        if (fly.t >= 1) {
          const target = fly.target;
          Object.assign(cam, to);
          fly = null;
          if (target) arrive(target);
        }
      } else if (mode === 'intro') {
        if (!reduced) orbitAngle += dt * 0.05;
        const r = 58;
        const pos = new THREE.Vector3(Math.sin(orbitAngle) * r, 34, Math.cos(orbitAngle) * r).add(OVERVIEW_CENTER);
        Object.assign(cam, poseFromView({ pos: pos.toArray() as [number, number, number], look: OVERVIEW_CENTER.toArray() as [number, number, number] }));
      } else if (mode === 'walk') {
        const k = (code: string) => (keys.has(code) ? 1 : 0);
        const fwd = locked ? 0 : Math.max(-1, Math.min(1, k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown') + joy.y));
        const side = locked ? 0 : Math.max(-1, Math.min(1, k('KeyD') - k('KeyA') + joy.x));
        const turn = locked ? 0 : k('ArrowRight') - k('ArrowLeft');

        if (player.riding) {
          const v = vehicles[player.riding];
          drive(v, fwd, Math.max(-1, Math.min(1, side + turn)), dt);
          player.x = v.x;
          player.z = v.z;
          player.yaw = facingOf(v.heading);
          // Kamera kembali ke belakang kendaraan saat melaju maju dan tidak sedang diseret.
          if (v.speed > 0.8 && time - follow.lastDrag > 1.2) {
            const a = 1 - Math.exp(-dt * 2.2);
            follow.yaw += wrapAngle(player.yaw - follow.yaw) * a;
            follow.pitch += (FOLLOW_PITCH - follow.pitch) * a;
          }
        } else {
          const joyX = locked ? 0 : joy.x;
          const joyY = locked ? 0 : joy.y;
          const joyActive = Math.hypot(joyX, joyY) > 0.05;
          // Papan ketik: W/S maju-mundur searah hadap tokoh, A/D (atau ←/→) memutar tokoh; kamera mengikuti.
          // Joystick ponsel: gerak relatif terhadap kamera (dorong ke atas = menjauh dari kamera).
          const keyFwd = locked ? 0 : k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
          const steer = locked ? 0 : Math.max(-1, Math.min(1, k('KeyD') - k('KeyA') + turn));
          const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
          let mx = 0;
          let mz = 0;
          let speed = 0;
          let gait = 1;
          let turning = false;
          if (joyActive) {
            const len = Math.max(1, Math.hypot(joyY, joyX));
            const sin = Math.sin(follow.yaw);
            const cos = Math.cos(follow.yaw);
            mx = (-sin * joyY + cos * joyX) / len;
            mz = (-cos * joyY - sin * joyX) / len;
            speed = WALK_SPEED * Math.min(1, Math.hypot(joyX, joyY)) * dt;
            player.yaw += wrapAngle(Math.atan2(-mx, -mz) - player.yaw) * (1 - Math.exp(-dt * 12));
          } else {
            player.yaw -= steer * FOOT_TURN_SPEED * dt;
            turning = Math.abs(steer) > 0.05;
            if (keyFwd !== 0) {
              const dir = Math.sign(keyFwd);
              const fast = dir > 0 && run;
              mx = -Math.sin(player.yaw) * dir;
              mz = -Math.cos(player.yaw) * dir;
              // Mundur lebih pelan daripada maju.
              speed = (fast ? RUN_SPEED : WALK_SPEED) * (dir < 0 ? 0.55 : 1) * dt;
              gait = fast ? 1.25 : 1;
            }
          }
          const moving = speed > 0;
          if (moving) {
            const steps = Math.max(1, Math.ceil(speed / 0.2));
            for (let i = 0; i < steps; i++) walk(mx * (speed / steps), mz * (speed / steps));
            player.stride += (speed / 0.62) * Math.PI * 0.5;
            player.amount += (gait - player.amount) * (1 - Math.exp(-dt * 10));
          } else if (turning) {
            // Berputar di tempat: langkah kecil agar tidak terlihat meluncur.
            player.stride += FOOT_TURN_SPEED * dt * 1.6;
            player.amount += (0.5 - player.amount) * (1 - Math.exp(-dt * 10));
          } else {
            player.amount *= Math.exp(-dt * 10);
            if (player.amount < 0.02) player.amount = 0;
          }
          // Kendali papan ketik: kamera mengikuti dari belakang tokoh; seretan tetikus didahulukan sebentar.
          // Joystick tidak memutar kamera, agar arah dorongan tetap sama dengan arah layar.
          if (!joyActive && (moving || turning) && time - follow.lastDrag > 0.8) {
            const a = reduced ? 1 : 1 - Math.exp(-dt * 6);
            follow.yaw += wrapAngle(player.yaw - follow.yaw) * a;
            follow.pitch += (FOLLOW_PITCH - follow.pitch) * (1 - Math.exp(-dt * 2.5));
          }
          avatar.walk(reduced ? 0 : player.stride, reduced ? 0 : player.amount);
          syncAvatar();
        }

        // Kamera orang-ketiga. Jarak dipendekkan bila dinding atau atap menghalangi pandangan ke tokoh.
        const t = subject();
        follow.height += (t.height - follow.height) * (1 - Math.exp(-dt * 6));
        follow.rayTimer -= dt;
        const target = new THREE.Vector3(t.x, GROUND + follow.height, t.z);
        const back = new THREE.Vector3(Math.sin(follow.yaw) * Math.cos(follow.pitch), -Math.sin(follow.pitch), Math.cos(follow.yaw) * Math.cos(follow.pitch));
        if (follow.rayTimer <= 0) {
          follow.rayTimer = 0.05;
          follow.limit = occlusion(target, back, t.dist);
        }
        const want = Math.min(t.dist, follow.limit);
        follow.dist += (want - follow.dist) * (1 - Math.exp(-dt * (want < follow.dist ? 18 : 3)));
        cam.x = target.x + back.x * follow.dist;
        cam.y = Math.max(GROUND + 0.4, target.y + back.y * follow.dist);
        cam.z = target.z + back.z * follow.dist;
        cam.yaw = follow.yaw;
        cam.pitch = follow.pitch;
        // Terlalu dekat: sembunyikan tokoh agar kamera tidak menembus kepalanya.
        if (!player.riding) avatar.group.visible = follow.dist > 1.0;
      }

      if (mode === 'iklan' && !fly) {
        const a = reduced ? 1 : 1 - Math.exp(-dt * 3.2);
        orbit.target.lerp(orbitGoal.target, a);
        orbit.yaw += wrapAngle(orbitGoal.yaw - orbit.yaw) * a;
        orbit.pitch += (orbitGoal.pitch - orbit.pitch) * a;
        orbit.dist += (orbitGoal.dist - orbit.dist) * a;
        Object.assign(cam, orbitPose(orbit));
      }
      ads.tick(time);

      // Tokoh dekat titik mana?
      let next: StopId | null = null;
      if (mode === 'walk' && !fly) {
        let best = 1;
        for (const { id } of options.markers) {
          const p = PLACES[id];
          if (!p.radius) continue;
          const d = Math.hypot(player.x - p.center[0], player.z - p.center[1]) / p.radius;
          if (d < best) {
            best = d;
            next = id;
          }
        }
      }
      if (next !== near) {
        near = next;
        options.onNear(near);
      }
      emitDrive();

      // Penanda melayang; yang sedang didekati/dipilih membesar.
      for (const m of markers) {
        m.sprite.visible = mode !== 'iklan' && mode !== 'rekam';
        const active = m.id === near || m.id === highlight;
        // Ukuran mengikuti jarak: kecil saat dekat (tidak menutupi tenant), tetap terbaca dari jauh.
        const dist = Math.hypot(cam.x - m.base.x, cam.y - m.base.y, cam.z - m.base.z);
        const s = (active ? 1.25 : 1) * Math.min(2.2, Math.max(0.45, dist * 0.075));
        m.sprite.scale.set(0.8 * s, s, 1);
        m.sprite.position.y = m.base.y + (reduced ? 0 : Math.sin(time * 2 + m.phase) * 0.15);
      }

      // Kehidupan: mobil pelanggan memberi jalan kepada tokoh pemain (bila terlihat) dan kendaraannya.
      if (!reduced) {
        const lain: XZ[] = vehicleList.map((v) => [v.x, v.z]);
        if (mode === 'walk' && !player.riding) lain.push([player.x, player.z]);
        hidup.update(dt, lain);
      }

      // Lalu lintas jalan.
      if (!reduced)
        for (const car of world.roadCars) {
          const d = (((car.start + car.speed * time) % roadLength) + roadLength) % roadLength;
          car.group.position.x = car.dir === 1 ? ROAD.x0 + d : ROAD.x1 - d;
        }

      camera.position.set(cam.x, cam.y, cam.z);
      camera.rotation.set(cam.pitch, cam.yaw, 0);

      const insetTarget = panelOpen && width() >= 640 ? PANEL_INSET : 0;
      inset += (insetTarget - inset) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
      if (Math.abs(inset - insetTarget) < 0.5) inset = insetTarget;
      if (inset !== appliedInset) {
        appliedInset = inset;
        if (inset > 0) camera.setViewOffset(width(), height(), inset / 2, 0, width(), height());
        else camera.clearViewOffset();
        camera.updateProjectionMatrix();
      }

      poseTimer += dt;
      if (poseTimer > 0.1) {
        poseTimer = 0;
        if (mode === 'walk') options.onPose({ x: player.x, z: player.z, yaw: player.yaw, speed: player.riding ? vehicles[player.riding].speed : 0 });
        else options.onPose({ x: cam.x, z: cam.z, yaw: cam.yaw });
      }
    }

    function frame(now: number) {
      rafId = requestAnimationFrame(frame);
      // Batas 0,25 s: perangkat lambat tetap menyelesaikan penerbangan tepat waktu; jalan kaki dipecah per langkah.
      const dt = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.25);
      lastFrame = now;
      if (!tabVisible || contextLost || !sized) return;
      if (options.rekam && readySent) return;
      update(dt);
      gambar();
      if (!readySent) {
        readySent = true;
        options.onReady();
      }
      // Turunkan resolusi bila perangkat konsisten lambat.
      fpsFrames++;
      fpsTime += dt;
      if (fpsTime > 3) {
        if (!options.rekam && fpsFrames / fpsTime < 40 && pixelRatio > 1) {
          pixelRatio = Math.max(1, pixelRatio - 0.25);
          renderer.setPixelRatio(pixelRatio);
          layout();
        }
        fpsFrames = 0;
        fpsTime = 0;
      }
    }
    update(0);
    renderer.compile(scene, camera);
    rafId = requestAnimationFrame(frame);
    cleanups.push(() => cancelAnimationFrame(rafId));

    cleanups.push(() => {
      const materials = new Set<THREE.Material>();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const list = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
        list.forEach((m) => materials.add(m));
      });
      world.materials.forEach((m) => materials.add(m));
      Object.values(mats).forEach((m) => materials.add(m));
      materials.forEach((m) => {
        for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
        m.dispose();
      });
      kit.dispose();
      env.dispose();
    });

    return {
      setMode: (next) => {
        const prev = mode;
        mode = next;
        keys.clear();
        if (next === 'intro') fly = null;
        // Tur: kendaraan kembali ke parkir agar tidak menghalangi sudut pandang tenant; tokoh disembunyikan.
        if (next === 'tour' || next === 'iklan' || next === 'rekam' || (next === 'walk' && prev !== 'walk')) resetActors();
        avatar.group.visible = next !== 'tour' && next !== 'iklan' && next !== 'rekam';
        if (next === 'iklan' && prev !== 'iklan') {
          // Mulai orbit dari pose kamera sekarang agar perpindahannya mulus.
          fly = null;
          const look = new THREE.Vector3(-Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch));
          const d = Math.max(4, Math.min(40, Math.hypot(cam.x - orbitGoal.target.x, cam.y - orbitGoal.target.y, cam.z - orbitGoal.target.z)));
          orbit.target.set(cam.x, cam.y, cam.z).addScaledVector(look, d);
          orbit.yaw = cam.yaw;
          orbit.pitch = cam.pitch;
          orbit.dist = d;
        }
      },
      flyTo,
      setMove: (x, y) => {
        joy.x = x;
        joy.y = y;
      },
      setHighlight: (id) => {
        highlight = id;
      },
      setPanelOpen: (open) => {
        panelOpen = open;
      },
      setReducedMotion: (next) => {
        reduced = next;
      },
      toggleVehicle: (kind) => {
        if (mode !== 'walk' || fly || locked) return;
        if (player.riding) dismount();
        else {
          const list = boardable();
          const v = list.find((o) => o.spec.kind === kind) ?? list[0];
          if (v) board(v);
        }
        follow.lastDrag = -10;
        emitDrive();
      },
      setLocked: (next) => {
        locked = next;
        keys.clear();
      },
      setBrightAds: (view) => {
        ads.apply(view);
        if (view.aktif && view.dipilih !== adsFocus) {
          adsFocus = view.dipilih;
          focusDispenser(view.dipilih);
        }
        if (!view.aktif) adsFocus = undefined;
      },
      fillTank: () => {
        if (player.riding) vehicles[player.riding].fuel = 1;
        emitDrive();
      },
      rekam: options.rekam
        ? {
            frame: (dt, view) => {
              if (mode !== 'rekam') return;
              fly = null;
              Object.assign(cam, poseFromView({ pos: view.pos, look: view.look }));
              const fov = view.fov ?? 62;
              if (camera.fov !== fov) {
                camera.fov = fov;
                camera.updateProjectionMatrix();
              }
              update(dt);
              gambar();
            },
            suasana,
            gerai: (p) => world.geraiBaru(p),
            hidup: (t) => {
              time = t;
              hidup.setel(t);
            },
            project: (at) => {
              const v = new THREE.Vector3(...at).project(camera);
              if (v.z > 1) return null;
              return { x: ((v.x + 1) / 2) * width(), y: ((1 - v.y) / 2) * height() };
            },
          }
        : null,
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
