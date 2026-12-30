// The 3D view of a heist. Draws what the server reports; all rules live elsewhere.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { alarmLevel, CAMERA_FOV, CAMERA_RANGE, GUARD, BLACKOUT_SIGHT, hex, JAIL_PINS, LOOT, MAP_H, MAP_W, raycast, TILE, type GameEvent, type LootItemNet, type PlayerNet } from '@heist/shared';
import { loadComicFont } from '../game/effects/comic';
import { HeistController, type LocalPlayer } from '../game/HeistController';
import type { GameClient } from '../game/net/GameClient';
import { pickResolution } from '../game/quality';
import { isTouchDevice } from '../services/settings';
import { useApp } from '../store/appStore';
import { inputState, useHud } from '../store/hudStore';
import { Bag, disposeTree, gem, ringGeo } from './bag';
import { Fx3D, sizeSprite, textSprite } from './fx3d';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeFigure, preloadFigures, type Figure } from './figure';
import { FilmShader } from './grade';
import { Jail } from './jail';
import { makeCamera, makeCrate, makeLoot } from './models';
import { glowTexture } from './textures';
import { buildWorld, Door3D, type Lamp } from './world';

const K = 1 / TILE;
const FAN_RAYS = 20;
const MAX_FANS = 30;
const CAMERA_TILT = new THREE.Vector3(0, 13.5, 12).normalize();

interface Actor {
  fig: Figure;
  root: THREE.Group;
  stride: number;
  effort: number;
  lastX: number;
  lastY: number;
}
interface PlayerActor extends Actor {
  tag: THREE.Sprite;
  status: THREE.Sprite | null;
  statusText: string;
  ring: THREE.Mesh;
  bar: THREE.Mesh;
  fort: THREE.Group | null;
  bag: THREE.Object3D;
  gone: boolean;
}
interface GuardActor extends Actor {
  icon: THREE.Sprite;
  iconText: string;
  vines: THREE.Group | null;
  chase: boolean;
  held: boolean;
}

export class Heist3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 1, 90);
  private composer: EffectComposer | null = null;
  private world: RenderPass | null = null;
  private film: ShaderPass | null = null;
  private jail: Jail | null = null;
  private env: THREE.Texture;
  private dust: THREE.Points;
  /** 0..1 push-in for dramatic moments; decays by itself. */
  private drama = 0;
  private hit = 0;
  private lead = new THREE.Vector3();
  private dist = 15;
  private hemi: THREE.HemisphereLight;
  private fx: Fx3D;
  private ctl: HeistController;
  private me: LocalPlayer;
  private focus: THREE.Vector3;
  private players = new Map<string, PlayerActor>();
  private guards = new Map<number, GuardActor>();
  private loot = new Map<number, { item: LootItemNet; obj: THREE.Group; phase: number }>();
  private doors: Door3D[];
  private crates: THREE.Group[];
  private cams: THREE.Group[];
  private lasers: THREE.Group[];
  private smokes = new Map<number, THREE.Group>();
  private decoys = new Map<number, THREE.Object3D>();
  private fans: THREE.BufferGeometry;
  private torches: THREE.SpotLight[] = [];
  private lampLights: THREE.PointLight[] = [];
  private lamps: Lamp[];
  private aura: THREE.PointLight;
  private moon: THREE.DirectionalLight;
  private resolution: number;
  private observer: ResizeObserver;
  /** Automated visual tests need a fixed resolution. */
  private steady = new URLSearchParams(window.location.search).has('steady');
  private slow = 0;
  private reduced = false;
  private frames = 0;
  private second = performance.now();
  private last = performance.now();
  private debug: { focus: { x: number; y: number } | null; zoom?: number } = { focus: null };

  constructor(
    private parent: HTMLElement,
    private client: GameClient,
  ) {
    const { graphics, hdr, comicStyle } = useApp.getState().settings;
    const low = graphics === 'performance';
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = !low;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    parent.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.resolution = pickResolution(graphics, this.width, this.height);
    loadComicFont();

    const bank = client.bank;
    const self = client.self;
    this.me = { x: self.x, y: self.y, dir: -Math.PI / 2, tp: self.tp, moving: false };
    this.focus = new THREE.Vector3(self.x * K, 0, self.y * K);
    this.scene.background = new THREE.Color(0x04050a);
    this.scene.fog = new THREE.Fog(0x05070f, 24, 60);

    // Night-time base light, a shadow-casting key light and a warm pool round the player.
    this.hemi = new THREE.HemisphereLight(0xbcd0ff, bank.theme.wall, 0.55);
    this.scene.add(this.hemi);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.scene.environment = this.env;
    this.scene.environmentIntensity = 0.34;
    this.moon = new THREE.DirectionalLight(0xcfdcff, 1.15);
    this.moon.castShadow = !low;
    this.moon.shadow.mapSize.setScalar(isTouchDevice() ? 1024 : 2048);
    Object.assign(this.moon.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 40 });
    this.moon.shadow.normalBias = 0.04;
    this.scene.add(this.moon, this.moon.target);
    this.aura = new THREE.PointLight(0xffe2b8, 7, 9, 1.4);
    this.scene.add(this.aura);
    for (let i = 0; i < (low ? 2 : 4); i++) {
      const t = new THREE.SpotLight(0xfff0c0, 0, 8.5, 0.52, 0.5, 1.1);
      this.scene.add(t, t.target);
      this.torches.push(t);
    }
    for (let i = 0; i < (low ? 1 : 3); i++) {
      const l = new THREE.PointLight(0xffffff, 0, 10, 1.4);
      this.scene.add(l);
      this.lampLights.push(l);
    }

    const maxTex = this.renderer.capabilities.maxTextureSize;
    const floorPx = low || isTouchDevice() ? 32 : maxTex >= 8192 && this.resolution > 1.5 ? 96 : 64;
    const world = buildWorld(bank, { floorPx, outline: comicStyle, anisotropy: Math.min(8, this.renderer.capabilities.getMaxAnisotropy()) });
    this.scene.add(world.root);
    this.lamps = world.lamps;

    this.fx = new Fx3D(
      this.scene,
      () => useApp.getState().settings.screenShake,
      () => useApp.getState().settings.comicStyle,
    );
    this.doors = bank.doors.map((d, i) => {
      const door = new Door3D(d, bank.theme.accent);
      door.snap(client.latest.doors[i]);
      this.scene.add(door.root);
      return door;
    });
    const place = (o: THREE.Group, x: number, y: number, h = 0) => {
      o.position.set(x * K, h, y * K);
      this.scene.add(o);
      return o;
    };
    this.crates = bank.gadgetCrates.map((c) => place(makeCrate(), c.x, c.y));
    this.cams = bank.cameras.map((c) => place(makeCamera(), c.x, c.y, 1.3));
    this.lasers = bank.lasers.map((l) => {
      const g = new THREE.Group();
      const len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1) * K;
      for (const h of [0.25, 0.55, 0.85]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.035, 0.035), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a4d).multiplyScalar(2.4) }));
        m.position.y = h;
        g.add(m);
      }
      g.rotation.y = -Math.atan2(l.y2 - l.y1, l.x2 - l.x1);
      return place(g, (l.x1 + l.x2) / 2, (l.y1 + l.y2) / 2);
    });

    // All vision cones share one dynamic mesh.
    this.fans = new THREE.BufferGeometry();
    const verts = MAX_FANS * FAN_RAYS * 3;
    this.fans.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.fans.setAttribute('color', new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const fanMesh = new THREE.Mesh(this.fans, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    fanMesh.frustumCulled = false;
    this.scene.add(fanMesh);

    const motes = new Float32Array(260 * 3);
    for (let i = 0; i < motes.length; i++) motes[i] = Math.random();
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(motes, 3));
    this.dust = new THREE.Points(mg, new THREE.PointsMaterial({ map: glowTexture(), color: 0xffe9c4, size: 0.09, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.dust.scale.set(26, 3.6, 20);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);

    this.rebuildLoot();
    for (const info of client.players.values()) {
      const fig = makeFigure(info.classId);
      const root = new THREE.Group();
      root.add(fig.root, fig.bust);
      const isYou = info.id === client.you;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 36), new THREE.MeshBasicMaterial({ color: info.color, transparent: true, opacity: 0.9 }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      const bar = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.72, 40), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      bar.rotation.x = -Math.PI / 2;
      bar.position.y = 0.05;
      bar.visible = false;
      const tag = textSprite(info.name, { color: isYou ? '#5effc1' : hex(info.color), font: '600 {px}px Inter, sans-serif' });
      sizeSprite(tag, 0.32);
      tag.position.set(0, 2.1, -0.75);
      const bag = new Bag().add(gem(), 0x7a5a34, { at: [0, 0, 0], size: [0.34, 0.42, 0.34] }).build();
      bag.position.set(0.55, 0.5, 0.1);
      root.add(bag);
      root.add(ring, bar, tag);
      this.scene.add(root);
      this.players.set(info.id, { fig, root, stride: 0, effort: 0, lastX: 0, lastY: 0, tag, status: null, statusText: '', ring, bar, fort: null, bag, gone: false });
    }

    this.ctl = new HeistController(client, this.me, {
      fx: this.fx,
      addLoot: (l) => this.addLoot(l),
      removeLoot: (id) => this.removeLoot(id),
      setDoor: (id, open) => {
        if (this.doors[id]) this.doors[id].open = open;
      },
      position: (id) => {
        const a = this.players.get(id);
        return a ? { x: a.root.position.x * TILE, y: a.root.position.z * TILE } : null;
      },
      resync: () => {
        this.rebuildLoot();
        client.latest.doors.forEach((o, i) => this.doors[i]?.snap(o));
      },
    });

    if (hdr && !low) {
      // Light is computed in a wide floating-point range; bloom lets the brightest parts spill over.
      this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
      this.composer.addPass((this.world = new RenderPass(this.scene, this.camera)));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.36, 0.5, 0.97));
      this.composer.addPass(new OutputPass());
      this.composer.addPass((this.film = new ShaderPass(FilmShader)));
    }
    this.resize();
    this.observer = new ResizeObserver(() => {
      const want = pickResolution(useApp.getState().settings.graphics, this.width, this.height);
      this.resolution = this.reduced ? Math.min(want, this.resolution) : want;
      this.resize();
    });
    this.observer.observe(parent);
    if (new URLSearchParams(window.location.search).has('debug')) {
      (window as unknown as { __HEIST__: unknown }).__HEIST__ = { client, me: this.me, input: inputState, debug: this.debug, info: this.renderer.info, loadMs: Math.round(performance.now() - this.last) };
    }
    void preloadFigures([...client.players.values()].map((q) => q.classId));
    void preloadFigures(['guard', 'police']);
    this.unsub = client.onGameEvents((es) => es.forEach((e) => this.react(e)));
    this.renderer.setAnimationLoop(this.frame);
  }

  private unsub: () => void;
  /** Camera reactions to big moments. */
  private react(e: GameEvent) {
    const you = this.client.you;
    if (e.type === 'loot_taken' && e.by === you) this.drama = Math.max(this.drama, e.value >= 5000 ? 1 : 0.25);
    else if (e.type === 'door' && e.open && this.client.bank.doors[e.doorId]?.kind === 'vault') this.drama = 1;
    else if ((e.type === 'detected' || e.type === 'tackled' || e.type === 'stunned') && e.playerId === you) this.hit = 1;
    else if (e.type === 'pick' && e.playerId === you && this.jail) {
      this.jail.shake();
      this.jail.open = e.hits >= JAIL_PINS;
    }
  }

  destroy() {
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.unsub();
    this.ctl.dispose();
    if (this.jail) disposeTree(this.jail.scene);
    this.env.dispose();
    useHud.getState().set({ cine: false });
    disposeTree(this.scene);
    this.composer?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private get width() {
    return this.parent.clientWidth || 1280;
  }
  private get height() {
    return this.parent.clientHeight || 720;
  }

  private resize() {
    const { width: w, height: h } = this;
    this.renderer.setPixelRatio(this.resolution);
    this.renderer.setSize(w, h);
    this.composer?.setPixelRatio(this.resolution);
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ── Loot ──────────────────────────────────────────────────
  private rebuildLoot() {
    for (const v of this.loot.values()) this.discard(v.obj);
    this.loot.clear();
    for (const l of this.client.loot.values()) this.addLoot(l);
  }
  private addLoot(item: LootItemNet) {
    const obj = makeLoot(item.type);
    if (LOOT[item.type].value >= 5000) {
      const halo = new Bag().add(ringGeo(0.03), LOOT[item.type].color, { at: [0, 0.03, 0], size: 0.95, rot: [Math.PI / 2, 0, 0], glow: true }).build();
      obj.add(halo);
    }
    obj.position.set(item.x * K, 0.1, item.y * K);
    this.scene.add(obj);
    this.loot.set(item.id, { item, obj, phase: Math.random() * 6 });
  }
  private removeLoot(id: number): LootItemNet | null {
    const v = this.loot.get(id);
    if (!v) return null;
    this.loot.delete(id);
    this.discard(v.obj);
    return v.item;
  }
  private discard(o: THREE.Object3D) {
    o.removeFromParent();
    disposeTree(o);
  }

  // ── Frame ─────────────────────────────────────────────────
  private frame = () => {
    if (this.client.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.25, (now - this.last) / 1000);
    this.last = now;
    this.ctl.step(dt);
    const sample = this.client.sample();
    this.drawPlayers(sample.players, dt, now);
    this.drawGuards(sample.guards, dt, now);
    this.drawWorld(sample.cameraAngles, dt, now);
    this.fx.update(dt);
    this.aim(dt, now);
    this.showJail(dt);
    const scene = this.jail?.scene ?? this.scene;
    const camera = this.jail?.camera ?? this.camera;
    if (this.composer && this.world) {
      this.world.scene = scene;
      this.world.camera = camera;
      this.grade(dt, now);
      this.composer.render(dt);
    } else this.renderer.render(scene, camera);
    this.ctl.afterFrame(dt * 1000);
    this.watchSpeed(now);
  };

  /** On Auto, lower the resolution if the device cannot keep up; drop bloom last. */
  private watchSpeed(now: number) {
    this.frames++;
    if (now - this.second < 1000) return;
    const fps = (this.frames * 1000) / (now - this.second);
    this.frames = 0;
    this.second = now;
    if (this.steady || document.hidden || useApp.getState().settings.graphics !== 'auto') return;
    this.slow = fps < 42 ? this.slow + 1 : 0;
    if (this.slow < 4) return;
    this.slow = 0;
    if (this.resolution > 0.75) {
      this.reduced = true;
      this.resolution = Math.max(0.75, this.resolution * 0.75);
      this.resize();
    } else if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
  }

  private showJail(dt: number) {
    const inside = this.client.self.status === 'detained';
    if (inside && !this.jail) this.jail = new Jail(this.client.players.get(this.client.you)!.classId, this.env);
    else if (!inside && this.jail) {
      disposeTree(this.jail.scene);
      this.jail = null;
      this.focus.set(this.me.x * K, 0, this.me.y * K);
    }
    this.jail?.update(dt, this.camera.aspect);
  }

  private grade(dt: number, now: number) {
    if (!this.film) return;
    const u = this.film.uniforms;
    const chased = [...this.guards.values()].some((g) => g.chase && g.root.position.distanceTo(this.focus) < 9);
    const alarm = this.client.latest.alarm / 100;
    this.hit = Math.max(0, this.hit - dt * 1.6);
    const danger = this.jail ? 0.12 : Math.max(this.hit, chased ? 0.42 + Math.sin(now / 140) * 0.12 : alarm * 0.16);
    u.danger.value += (danger - u.danger.value) * Math.min(1, dt * 6);
    u.lens.value += ((this.jail ? 0.25 : this.intro > 0 ? 1 : 0.32 + this.drama * 0.5) - u.lens.value) * Math.min(1, dt * 4);
    u.time.value = (now / 1000) % 60;
    u.aspect.value = this.camera.aspect;
  }

  /** Remaining share of the opening shot, 1 → 0. */
  private intro = 0;

  private aim(dt: number, now: number) {
    const snap = this.client.latest;
    const f = this.debug.focus ?? this.me;
    // Look slightly ahead of the way we are running.
    const run = this.me.moving ? 1.5 : 0;
    this.lead.lerp(new THREE.Vector3(Math.cos(this.me.dir) * run, 0, Math.sin(this.me.dir) * run), Math.min(1, dt * 2.2));
    const lead = this.debug.focus ? new THREE.Vector3() : this.lead;
    const x = THREE.MathUtils.clamp(f.x * K + lead.x, 8, MAP_W - 8);
    const z = THREE.MathUtils.clamp(f.y * K + lead.z, 4, MAP_H - 4);
    this.focus.lerp(new THREE.Vector3(x, 0, z), Math.min(1, dt * 6));

    this.drama = Math.max(0, this.drama - dt * 0.75);
    const punch = Math.sin(Math.min(1, this.drama) * Math.PI) * 0.26;
    const chased = [...this.guards.values()].some((g) => g.chase && g.root.position.distanceTo(this.focus) < 8);
    const want = (this.debug.zoom ?? (chased ? 12.4 : 14)) * (1 - punch);
    this.dist += (want - this.dist) * Math.min(1, dt * 2.6);
    // Narrow (phone) screens step back so the sides stay visible.
    const far = this.dist * Math.max(1, 1.15 / this.camera.aspect);
    const to = this.focus.clone().addScaledVector(CAMERA_TILT, far);
    // A hand-held drift keeps the frame alive.
    to.x += Math.sin(now / 1900) * 0.12;
    to.y += Math.sin(now / 2300) * 0.08;
    const look = new THREE.Vector3(this.focus.x, 0.7, this.focus.z);

    // Opening shot: sweep low from the vault and settle on the player.
    const left = (this.client.init.prepEndsAt - this.client.serverNow()) / 1000;
    const total = Math.min(8, (this.client.init.prepEndsAt - this.client.init.serverNow) / 1000);
    this.intro = snap.phase === 'prep' && total > 2 && !this.debug.focus ? THREE.MathUtils.clamp((left - 0.8) / (total - 0.8), 0, 1) : 0;
    if (this.intro > 0) {
      const v = this.client.bank.rooms.find((r) => r.id === 'vault')!;
      const k = 1 - this.intro;
      const e = k * k * (3 - 2 * k);
      const vault = new THREE.Vector3((v.x1 + v.x2 + 1) / 2, 0.8, (v.y1 + v.y2 + 1) / 2);
      const a = 0.9 - k * 1.5;
      const start = vault.clone().add(new THREE.Vector3(Math.sin(a) * 6.5, 3.4, Math.cos(a) * 6.5));
      to.lerpVectors(start, to.clone(), Math.max(0, (e - 0.35) / 0.65));
      to.y += Math.sin(Math.max(0, (e - 0.35) / 0.65) * Math.PI) * 5;
      look.lerpVectors(vault, look.clone(), Math.max(0, (e - 0.3) / 0.7));
    }
    const cine = this.intro > 0 || !!this.jail;
    if (useHud.getState().cine !== cine) useHud.getState().set({ cine });

    this.camera.position.copy(to);
    const s = this.fx.shakeAmount;
    if (s > 0) this.camera.position.add(new THREE.Vector3((Math.random() - 0.5) * s, 0, (Math.random() - 0.5) * s));
    this.camera.lookAt(look);
    this.camera.rotateZ(chased ? Math.sin(now / 330) * 0.012 : 0);
    this.dust.position.set(this.focus.x - 13, 0, this.focus.z - 10);
    this.dust.rotation.y = Math.sin(now / 9000) * 0.04;
    (this.dust.material as THREE.PointsMaterial).opacity = 0.4 + Math.sin(now / 1200) * 0.12;
    const dark = snap.blackout ? 0.18 : 1;
    this.hemi.intensity += (0.55 * dark - this.hemi.intensity) * Math.min(1, dt * 5);
    this.moon.intensity += (1.15 * dark - this.moon.intensity) * Math.min(1, dt * 5);
    this.scene.environmentIntensity = 0.34 * Math.max(0.3, this.hemi.intensity / 0.55);
    this.moon.position.set(this.focus.x - 7, 16, this.focus.z + 5);
    this.moon.target.position.copy(this.focus);
    this.aura.position.set(this.me.x * K, 2.6, this.me.y * K);

    // Real lights are expensive, so only the nearest lamps get one.
    const near = this.lamps.map((l) => ({ l, d: Math.hypot(l.x - this.focus.x, l.z - this.focus.z) })).sort((a, b) => a.d - b.d);
    this.lampLights.forEach((light, i) => {
      const { l } = near[i];
      light.position.set(l.x, 3.2, l.z);
      light.color.set(l.color);
      light.intensity = l.power * (this.client.latest.blackout ? 0.1 : 1);
    });
  }

  private walk(a: Actor, x: number, y: number, dir: number, moving: boolean, dt: number, now: number) {
    const d = Math.hypot(x - a.lastX, y - a.lastY);
    a.lastX = x;
    a.lastY = y;
    if (d < 60) a.stride += d * 0.19;
    a.effort += ((moving ? 1 : 0) - a.effort) * Math.min(1, dt * 10);
    a.root.position.set(x * K, 0, y * K);
    let turn = -dir - a.fig.root.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    a.fig.root.rotation.y += turn * Math.min(1, dt * 14);
    a.fig.pose(a.stride, a.effort, now, dir);
  }

  private setStatus(a: PlayerActor, text: string, color: string) {
    if (a.statusText === text) return;
    a.statusText = text;
    if (a.status) this.discard(a.status);
    a.status = null;
    if (!text) return;
    a.status = textSprite(text, { color });
    sizeSprite(a.status, 0.36);
    a.status.position.set(0, 2.5, -0.85);
    a.root.add(a.status);
  }

  private drawPlayers(players: Map<string, PlayerNet>, dt: number, now: number) {
    for (const [id, a] of this.players) {
      const p = players.get(id);
      if (!p) continue;
      const you = id === this.client.you;
      const status = you ? this.client.self.status : p.status;
      if (you) this.walk(a, this.me.x, this.me.y, this.me.dir, this.me.moving, dt, now);
      else this.walk(a, p.x, p.y, p.dir, p.moving, dt, now);
      a.gone = status === 'extracted' || status === 'left';
      const s = THREE.MathUtils.lerp(a.root.scale.x, a.gone ? 0.001 : 1, Math.min(1, dt * 6));
      a.root.scale.setScalar(s);
      a.root.visible = s > 0.02;
      a.bag.visible = p.carried > 0;
      a.bag.scale.setScalar(0.7 + Math.min(1, p.carried * 0.12));
      const down = status === 'stunned' || status === 'detained';
      a.fig.bust.rotation.z = THREE.MathUtils.lerp(a.fig.bust.rotation.z, down ? 0.4 : 0, Math.min(1, dt * 9));
      if (!p.connected) this.setStatus(a, 'RECONNECTING', '#94a3b8');
      else if (status === 'detained') this.setStatus(a, 'BUSTED', '#ff3b5c');
      else if (status === 'stunned') this.setStatus(a, 'STUNNED', '#fde047');
      else this.setStatus(a, '', '');
      a.bar.visible = !!p.action;
      if (p.action) {
        a.bar.geometry.dispose();
        a.bar.geometry = new THREE.RingGeometry(0.58, 0.74, 40, 1, Math.PI / 2, -Math.max(0.01, p.action.progress) * Math.PI * 2);
        const m = a.bar.material as THREE.MeshBasicMaterial;
        m.side = THREE.DoubleSide;
        m.color.set(p.action.kind === 'extract' ? 0x22e39a : p.action.kind === 'force' ? 0xff8a3d : p.action.kind === 'collect' ? 0xfacc15 : 0x38bdf8);
      }
      if (p.shielded && !a.fort) {
        const quilt = [0xc4a1ff, 0xffd37a, 0x7fd8be, 0xff9eb5];
        const b = new Bag();
        for (let i = 0; i < 8; i++) b.add(gem(), quilt[i % 4], { at: [Math.cos((i / 8) * 6.283) * 0.85, 0.35, Math.sin((i / 8) * 6.283) * 0.85], size: [0.6, 0.7, 0.6] });
        a.root.add((a.fort = b.build()));
      } else if (!p.shielded && a.fort) {
        this.discard(a.fort);
        a.fort = null;
      }
      if (a.fort) a.fort.rotation.y = now / 900;
    }
  }

  private drawGuards(guards: ReturnType<GameClient['sample']>['guards'], dt: number, now: number) {
    for (const g of guards.values()) {
      let a = this.guards.get(g.id);
      if (!a) {
        const fig = makeFigure(g.police ? 'police' : 'guard');
        const root = new THREE.Group();
        root.add(fig.root, fig.bust);
        const icon = textSprite('?', { color: '#ffb020' });
        icon.position.set(0, 2.2, -0.75);
        root.add(icon);
        this.scene.add(root);
        a = { fig, root, stride: 0, effort: 0, lastX: g.x, lastY: g.y, icon, iconText: '?', vines: null, chase: false, held: false };
        this.guards.set(g.id, a);
      }
      const moving = Math.hypot(g.x - a.lastX, g.y - a.lastY) > 0.12;
      this.walk(a, g.x, g.y, g.dir, moving && !g.held, dt, now);
      a.chase = g.state === 'chase';
      a.held = !!g.held;
      const icon = g.held === 'stun' ? '★' : a.chase ? '!' : g.state === 'investigate' || g.alert > 0.25 ? '?' : '';
      if (icon !== a.iconText) {
        a.iconText = icon;
        this.discard(a.icon);
        a.icon = textSprite(icon || ' ', { color: icon === '!' ? '#ff3b5c' : icon === '★' ? '#fde047' : '#ffb020' });
        a.icon.position.set(0, 2.2, -0.75);
        sizeSprite(a.icon, 0.6);
        a.root.add(a.icon);
      }
      a.icon.visible = !!icon;
      if (g.held === 'briar' && !a.vines) {
        const b = new Bag();
        for (let i = 0; i < 4; i++) b.add(ringGeo(0.07), i % 2 ? 0x3f8f4f : 0x2f6f3f, { at: [0, 0.2 + i * 0.25, 0], size: 0.85 - i * 0.06, rot: [Math.PI / 2 + 0.25 * (i % 2 ? 1 : -1), 0, 0] }).add(gem(), 0xf472a8, { at: [Math.cos(i * 2) * 0.4, 0.25 + i * 0.25, Math.sin(i * 2) * 0.4], size: 0.2 });
        a.root.add((a.vines = b.build()));
      } else if (g.held !== 'briar' && a.vines) {
        this.discard(a.vines);
        a.vines = null;
      }
    }

    // Real flashlight beams for the closest guards.
    const lit = [...this.guards.values()].filter((a) => !a.held).sort((p, q) => p.root.position.distanceToSquared(this.focus) - q.root.position.distanceToSquared(this.focus));
    this.torches.forEach((t, i) => {
      const a = lit[i];
      t.intensity = a ? (a.chase ? 20 : 14) : 0;
      if (!a) return;
      const ang = -a.fig.root.rotation.y;
      const { x, z } = a.root.position;
      t.color.set(a.chase ? 0xff8a7a : 0xfff0c0);
      t.position.set(x + Math.cos(ang) * 0.35, 0.85, z + Math.sin(ang) * 0.35);
      t.target.position.set(x + Math.cos(ang) * 5, 0.1, z + Math.sin(ang) * 5);
    });
  }

  private drawWorld(angles: Map<number, number>, dt: number, now: number) {
    const snap = this.client.latest;
    const server = this.client.serverNow();
    const { doorState, bank } = this.client;
    snap.doors.forEach((o, i) => this.doors[i] && (this.doors[i].open = o));
    this.doors.forEach((d) => d.update(dt));
    snap.crates.forEach((ok, i) => {
      this.crates[i].scale.setScalar(ok ? 1 : 0.55);
      this.crates[i].position.y = ok ? Math.abs(Math.sin(now / 500 + i)) * 0.05 : 0;
    });
    snap.lasers.forEach((on, i) => (this.lasers[i].visible = on));
    for (const v of this.loot.values()) {
      v.obj.rotation.y = now / 1400 + v.phase;
      v.obj.position.y = 0.12 + Math.sin(now / 520 + v.phase) * 0.05;
    }

    // Vision cones, cut short by walls exactly as the server does it.
    const pos = this.fans.getAttribute('position') as THREE.BufferAttribute;
    const col = this.fans.getAttribute('color') as THREE.BufferAttribute;
    let n = 0;
    const c = new THREE.Color();
    const fan = (x: number, y: number, angle: number, fov: number, range: number, color: number, power: number) => {
      if ((n + FAN_RAYS * 3) * 3 > pos.array.length || Math.hypot(x * K - this.focus.x, y * K - this.focus.z) > 26) return;
      c.set(color).multiplyScalar(power);
      let px = 0;
      let py = 0;
      for (let i = 0; i <= FAN_RAYS; i++) {
        const a = angle - fov / 2 + (fov * i) / FAN_RAYS;
        const d = raycast(x, y, a, range, doorState);
        const qx = (x + Math.cos(a) * d) * K;
        const qy = (y + Math.sin(a) * d) * K;
        if (i) {
          pos.setXYZ(n, x * K, 0.045, y * K);
          col.setXYZ(n++, c.r, c.g, c.b);
          pos.setXYZ(n, px, 0.045, py);
          col.setXYZ(n++, c.r * 0.22, c.g * 0.22, c.b * 0.22);
          pos.setXYZ(n, qx, 0.045, qy);
          col.setXYZ(n++, c.r * 0.22, c.g * 0.22, c.b * 0.22);
        }
        px = qx;
        py = qy;
      }
    };
    snap.cameras.forEach((cam) => {
      const def = bank.cameras[cam.id];
      const ang = angles.get(cam.id) ?? cam.angle;
      this.cams[cam.id].rotation.set(0, -ang, -0.35, 'YXZ');
      if (!cam.disabled) fan(def.x, def.y, ang, CAMERA_FOV, CAMERA_RANGE, cam.alert ? 0xff2040 : 0xffa020, cam.alert ? 0.4 : 0.1);
      else if (Math.random() < dt * 1.5) this.fx.burst(def.x, def.y, 0x38bdf8, 2, 50);
    });
    const range = GUARD.visionRange * (1 + 0.08 * alarmLevel(snap.alarm)) * (snap.blackout ? BLACKOUT_SIGHT : 1);
    for (const a of this.guards.values()) {
      if (!a.held) fan(a.lastX, a.lastY, -a.fig.root.rotation.y, a.chase ? Math.PI * 0.6 : GUARD.visionFov, range, a.chase ? 0xff2040 : 0xfff0b0, a.chase ? 0.3 : 0.09);
    }
    this.fans.setDrawRange(0, n);
    pos.needsUpdate = true;
    col.needsUpdate = true;

    // Smoke and fog banks
    const alive = new Set(snap.smokes.map((s) => s.id));
    for (const s of snap.smokes) {
      let g = this.smokes.get(s.id);
      if (!g) {
        g = new THREE.Group();
        const mat = new THREE.MeshLambertMaterial({ color: 0xc3ccda, transparent: true, opacity: 0.4, depthWrite: false });
        const puff = new THREE.IcosahedronGeometry(1, 2);
        for (let i = 0; i < 16; i++) {
          const m = new THREE.Mesh(puff, mat);
          const a = Math.random() * 6.283;
          const r = Math.sqrt(Math.random()) * s.r * K * 0.8;
          m.position.set(Math.cos(a) * r, 0.35 + Math.random() * 0.7, Math.sin(a) * r);
          m.scale.setScalar(s.r * K * (0.28 + Math.random() * 0.2));
          g.add(m);
        }
        g.position.set(s.x * K, 0, s.y * K);
        g.scale.setScalar(0.1);
        this.scene.add(g);
        this.smokes.set(s.id, g);
      }
      g.scale.setScalar(Math.min(1, g.scale.x + dt * 2.6));
      g.rotation.y += dt * 0.12;
      ((g.children[0] as THREE.Mesh).material as THREE.Material).opacity = 0.4 * Math.min(1, Math.max(0, (s.until - server) / 1500));
    }
    for (const [id, g] of this.smokes) {
      if (alive.has(id)) continue;
      this.smokes.delete(id);
      this.discard(g);
    }

    // Decoys
    const live = new Set(snap.decoys.map((d) => d.id));
    for (const d of snap.decoys) {
      let o = this.decoys.get(d.id);
      if (!o) {
        o = new Bag().add(gem(), 0xffb020, { at: [0, 0.4, 0], size: [0.45, 0.2, 0.7], glow: true }).add(gem(), 0xfff3d6, { at: [0, 0.4, 0], size: [0.7, 0.14, 0.2] }).build();
        o.position.set(d.x * K, 0, d.y * K);
        this.scene.add(o);
        this.decoys.set(d.id, o);
      }
      o.rotation.y = now / 260;
      o.position.y = 0.2 + Math.abs(Math.sin(now / 200)) * 0.35;
      if (Math.random() < dt * 1.6) this.fx.ring(d.x, d.y, 0xffb020, 90, 800);
    }
    for (const [id, o] of this.decoys) {
      if (live.has(id)) continue;
      this.decoys.delete(id);
      this.discard(o);
    }
  }
}
