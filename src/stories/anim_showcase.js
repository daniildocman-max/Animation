// Каталог анимаций стиля 3: в каждом сегменте три разных реалистичных персонажа (cast.js) играют один клип из библиотеки
// Mixamo (docs/mixamo_animations.md). Подпись сверху: русское название + код клипа для hero.anim('Код', t).
// Рендер: node render.js video --story stories/anim_showcase --from 0 --to <DURATION> --w 1080 --h 1920 --workers 4 --out renders/anim_showcase.mp4
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { lerp, seg, smooth, easeOut, easeOutBack, clamp, rng, canvasTex } from '../lib.js';
import { HUDBase } from '../hud2d.js';
import { realEnv, pbr, realReady, makeRealTree, RealGrade } from '../real.js';
import { castMember, CAST } from '../cast.js';
import { charactersReady } from '../characters.js';
import { loadModel, modelReady } from '../models.js';

// [код клипа, подпись, разовый (играть с начала)?, особая сцена]
const LIST = [
  ['Idle2', 'Стоит', 0], ['Walk', 'Идёт', 0], ['Running1', 'Бежит', 0], ['GoofyRunning', 'Бежит смешно', 0], ['SneakWalk2', 'Крадётся', 0],
  ['SneakingForward', 'Подкрадывается', 0], ['CrouchLookAroundCorner', 'Выглядывает из-за угла', 0], ['DrunkWalk', 'Пьяная походка', 0], ['InjuredWalk', 'Хромает', 0],
  ['Crawling', 'Ползёт на четвереньках', 0], ['RunningCrawl', 'Ползёт быстро', 0], ['ZombieCrawl', 'Ползёт как зомби', 0],
  ['Swimming', 'Плывёт', 0, 'water'], ['TreadingWater', 'Держится на воде', 0, 'water'], ['ClimbingUpWall', 'Лезет по стене', 0, 'wall'],
  ['Jumping', 'Прыгает', 1], ['Cartwheel', 'Колесо', 1], ['VaultOverBox', 'Перепрыгивает ящик', 1, 'box'], ['FallingIdle', 'Падает с высоты', 0, 'fall'], ['HardLanding', 'Жёсткое приземление', 1],
  ['Tripping', 'Спотыкается', 1], ['KnockedDown', 'Сбивает с ног', 1], ['GettingUp', 'Встаёт с земли', 1], ['Dodging', 'Уворачивается', 1], ['HitToHead', 'Удар по голове', 1], ['Stunned', 'Оглушён', 1],
  ['Terrified', 'В ужасе', 0], ['Scared', 'Испуган', 0], ['Crying', 'Плачет', 0], ['Angry', 'Злится', 0], ['Cheering', 'Радуется', 0], ['Clapping', 'Хлопает', 0],
  ['Waving', 'Машет', 0], ['Pointing', 'Показывает', 0], ['Talking', 'Говорит', 0], ['TalkingOnPhone', 'Говорит по телефону', 0], ['Texting', 'Пишет в телефоне', 0],
  ['Thinking', 'Думает', 0], ['Shrugging', 'Пожимает плечами', 0], ['Victory', 'Победа', 0], ['Praying', 'Молится', 0],
  ['Digging', 'Копает', 0], ['PickingUp', 'Поднимает', 1], ['Pushing', 'Толкает', 0], ['Throwing', 'Бросает', 1], ['Drinking', 'Пьёт', 0],
  ['SittingIdle', 'Сидит', 0, 'chair'], ['SittingClap', 'Хлопает сидя', 0, 'chair'], ['LayingSleeping', 'Спит лёжа', 0], ['KneelingIdle', 'На коленях', 0],
  ['Kicking', 'Удар ногой', 1], ['PunchingBag', 'Бьёт грушу', 0], ['PistolIdle', 'С пистолетом', 0], ['RifleRun', 'Бег с винтовкой', 0], ['Stab', 'Удар кинжалами', 0],
];
const INTRO = 1.6;
let acc = INTRO; const SEGS = LIST.map(([code, ru, once, fx], i) => { const d = once ? 2.6 : 1.5; const s = { code, ru, once, fx, t0: acc, t1: acc + d, i }; acc += d; return s; });
export const DURATION = +(acc + 1.0).toFixed(2);
const ROLES = ['hero', 'blonde', 'builder', 'hoodie', 'businesswoman', 'teen', 'man', 'woman2', 'swat', 'woman', 'businessman', 'guy', 'soldier2', 'prisoner'];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SLOTS = [[-1.15, -0.5], [0, 0.45], [1.15, -0.5]];

export async function init(renderer, W, H) {
  const scene = new THREE.Scene();
  await realEnv(renderer, scene, { bg: 'sky_partly_cloudy_2k.hdr', bgIntensity: 1.0, exposure: 1.0 });
  scene.fog = new THREE.Fog(0xc4d0dc, 40, 300);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 1500);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4); sun.position.set(-5, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 40 }); scene.add(sun);
  // площадка: плитка + трава до горизонта, деревья по кругу
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), pbr('leafy_grass', [300, 300], { normalScale: 1.4, color: 0xa8d488 })); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(7, 64), pbr('rectangular_paving', [5, 5])); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.01; pad.receiveShadow = true; scene.add(pad);
  { const r = rng(3); for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2 + r() * 0.2, d = 16 + r() * 30; const t = makeRealTree(5 + r() * 3, i + 1); t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d - 6); scene.add(t); } }
  // реквизит под особые клипы
  const chairs = await Promise.all(SLOTS.map(() => loadModel('plastic_monobloc_chair_01'))); chairs.forEach((c, i) => { c.position.set(SLOTS[i][0], 0, SLOTS[i][1] - 0.32); scene.add(c); });
  const boxes = await Promise.all(SLOTS.map(() => loadModel('wooden_crate_02', { height: 0.6 }))); boxes.forEach((b, i) => { b.rotation.y = Math.PI / 2; scene.add(b); });
  const wallM = pbr('painted_plaster_wall', [3, 2], { color: 0xd8d0c4 }); const wall = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 0.3), wallM); wall.position.set(0, 3, -1.15); wall.castShadow = wall.receiveShadow = true; scene.add(wall);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshPhysicalMaterial({ color: 0x2a7090, roughness: 0.05, transmission: 0.0, transparent: true, opacity: 0.78, metalness: 0.1, normalMap: pbr('leafy_grass').normalMap, normalScale: new THREE.Vector2(0.15, 0.15) }));
  water.rotation.x = -Math.PI / 2; scene.add(water);
  // актёры: все 14, видны только трое текущего сегмента
  const cast = await Promise.all(ROLES.map((r) => castMember(r))); cast.forEach((c) => { c.visible = false; scene.add(c); });
  const trio = (s) => [0, 1, 2].map((k) => cast[(s.i * 3 + k) % cast.length]);

  // post
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.15, 0.5, 0.92)); composer.addPass(new OutputPass());
  const grade = new ShaderPass(RealGrade); grade.uniforms.res.value.set(W, H); grade.uniforms.sat.value = 1.04; composer.addPass(grade);

  class ShowHUD extends HUDBase {
    constructor() { super(renderer, W, H, { words: [], keys: new Set(), group: new Set(), end: DURATION }); }
    plate(x, y, w, h, r, col) { const g = this.g; g.fillStyle = col; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, r); g.fill(); }
    draw(t) { this.begin(); const s = this.s, g = this.g;
      if (t < INTRO + 0.2) { const k = seg(t, 0.1, 0.5) * (1 - seg(t, INTRO - 0.1, INTRO + 0.2)); this.title('АНИМАЦИИ', this.H * 0.16, k, 110, '#ffd21f', `${LIST.length} движений · 14 персонажей`); }
      const sg = SEGS.find((q) => t >= q.t0 && t < q.t1); if (sg) { const k = easeOutBack(seg(t, sg.t0, sg.t0 + 0.18), 2); const S = 66 * s; g.save(); g.font = `800 ${S}px Mont`; const w = g.measureText(sg.ru.toUpperCase()).width + S * 1.0;
        g.translate(this.W / 2, this.H * 0.12); g.scale(k, k); this.plate(0, 0, w, S * 1.55, 22 * s, 'rgba(255,255,255,0.94)'); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sg.ru.toUpperCase(), 0, S * 0.05);
        g.font = `800 ${38 * s}px Mont`; const code = `hero.anim('${sg.code}')`; const w2 = g.measureText(code).width + 40 * s; this.plate(0, S * 1.35, w2, 60 * s, 14 * s, 'rgba(20,20,20,0.75)'); g.fillStyle = '#ffd21f'; g.fillText(code, 0, S * 1.35 + 2 * s); g.restore();
        this.text(`${sg.i + 1} / ${LIST.length}`, this.W - 120 * s, this.H * 0.035, 34 * s, '#ffffff', { stroke: 0.14 });
        const names = trio(sg).map((c) => ROLES[cast.indexOf(c)]); this.text(names.join(' · '), this.W / 2, this.H * 0.93, 34 * s, '#ffffff', { stroke: 0.16 }); }
      this.end(); }
  }
  const hud = new ShowHUD();
  await Promise.all([realReady(), charactersReady(), modelReady()]);

  return {
    render(t) {
      const sg = SEGS.find((q) => t >= q.t0 && t < q.t1) || (t < INTRO ? null : SEGS[SEGS.length - 1]);
      const fx = sg ? sg.fx : null; cast.forEach((c) => { c.visible = false; });
      chairs.forEach((c) => { c.visible = fx === 'chair'; }); boxes.forEach((b) => { b.visible = fx === 'box'; }); wall.visible = fx === 'wall'; water.visible = fx === 'water';
      const actors = sg ? trio(sg) : [cast[0], cast[1], cast[2]];
      actors.forEach((c, k) => { c.visible = true; const [x, z] = SLOTS[k]; const u = sg ? t - sg.t0 : t;
        c.position.set(x, 0, z); c.rotation.y = fx === 'wall' ? Math.PI : 0;
        if (fx === 'wall') c.position.z = -0.75;
        if (fx === 'water') c.position.y = sg.code === 'Swimming' ? -0.55 : -1.05;
        if (fx === 'box') { const dl = 0.1 + k * 0.12, v = c.speed(sg.code); c.position.z = z - v * 1.6 + v * clamp(u - dl, 0, 2.5); boxes[k].position.set(x, 0, z); }
        if (fx === 'fall') c.position.y = 2.2 + Math.sin(u * 3 + k) * 0.05;
        if (!sg) c.anim('Idle2', t + k * 0.7);
        else if (sg.once) c.anim(sg.code, Math.max(0, u - 0.1 - k * 0.12), { loop: false });
        else c.anim(sg.code, u + k * 0.37); });
      if (fx === 'water') water.position.y = 0.32;
      // камера: на каждом сегменте медленный наезд и дрейф, ракурс чередуется
      const u = sg ? seg(t, sg.t0, sg.t1) : seg(t, 0, INTRO); const side = sg ? ((sg.i % 3) - 1) * 0.9 : 0;
      const high = fx === 'water' || fx === 'chair' ? 1.2 : fx === 'wall' || fx === 'fall' ? 0.3 : 0;
      const tgY = fx === 'wall' ? 1.6 + u * 0.6 : fx === 'fall' ? 2.9 : fx === 'water' ? 0.4 : 0.95;
      cam.position.set(side + Math.sin(t * 0.5) * 0.2, 1.5 + high + (fx === 'fall' ? 1.2 : 0), lerp(7.6, 6.8, easeOut(u)) + (fx === 'wall' ? 1 : 0)); cam.lookAt(side * 0.25, tgY, 0); cam.updateProjectionMatrix();
      grade.uniforms.time.value = t; grade.uniforms.fade.value = t > DURATION - 0.4 ? seg(t, DURATION - 0.4, DURATION) : 0;
      composer.render(); hud.draw(t);
    },
  };
}
