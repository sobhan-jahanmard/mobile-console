// میدان «حیاط معبد آتش»: ساخته و نورپردازی‌شده در Blender (scripts/blender/build_arena.py → models/arena/).
//  - گروه‌های «lm» (زمین، معماری): بافت تکرارشونده‌ی پرجزئیات × lightmap نورِ پخته (UV دوم). بدون نور زنده.
//  - گروه‌های «full» (گنج‌ها، منقل‌ها، پس‌زمینه): رنگ + نور کامل پخته‌شده، یک ماده = یک draw call.
//  - زمین سنگی خیس: بازتاب آینه‌ای (MirrorTexture) با تاری و fresnel.
//  - آتش منقل‌ها و مشعل‌ها با ذره ساخته می‌شه؛ دو نور نقطه‌ای فقط برای روشن کردن مبارزها.

//
// Three arenas come this way: the Fire Temple at night, Persepolis at sunset (scripts/blender/build_persepolis.py → models/persepolis/)
// and the castle of Alamut over its valley (scripts/blender/build_alamut.py → models/alamut/).
// `look` is the light on the fighters and the air between them and the camera; the arena itself is baked.
import { writeVertices } from './buffers.js';
const MODELS = '/games/duel/assets/models/';
export const ARENAS = {
  temple: {
    dir: MODELS + 'arena/', mirror: [0.24, 0.36], fresnel: [0.12, 2.2],
    look: {
      // Night: warm braziers in front, cold moonlight from the gate behind the fighters
      clear: [0.04, 0.06, 0.12], fog: [0.11, 0.13, 0.21], density: 0.014,
      hemi: [0.72, 0.74, 0.86], ground: [0.24, 0.13, 0.07],
      keyDir: [0.25, -0.75, 0.6], key: [1, 0.78, 0.55],
      rimDir: [-0.2, -0.3, -1], rim: [0.58, 0.72, 1], shine: [0.7, 0.82, 1],
      // Only the fighters take these lights (the arena is baked): strong enough to read black cloth from the sofa
      power: { hemi: 0.78, key: 1.55, rim: 2.3 },
      exposure: 1.2, contrast: 1.18, vignette: [0.05, 0.02, 0],
      motes: [[1, 0.6, 0.2, 0.8], [1, 0.35, 0.1, 0.5], [0.5, 0.1, 0, 0]],
    },
  },
  persepolis: {
    dir: MODELS + 'persepolis/', mirror: [0.12, 0.2], fresnel: [0.05, 2.6],
    look: {
      // Sunset: the low sun from the right, gold on every edge, violet sky in the shade
      clear: [0.42, 0.34, 0.46], fog: [0.62, 0.47, 0.50], density: 0.0065,
      hemi: [0.80, 0.72, 0.92], ground: [0.36, 0.24, 0.17],
      keyDir: [-0.80, -0.42, 0.52], key: [1, 0.76, 0.50],
      rimDir: [-0.55, -0.28, -0.85], rim: [1, 0.70, 0.40], shine: [1, 0.80, 0.55],
      power: { hemi: 0.86, key: 1.9, rim: 2.1 },
      exposure: 1.2, contrast: 1.18, vignette: [0.06, 0.02, 0.03],
      motes: [[1, 0.80, 0.45, 0.55], [1, 0.66, 0.35, 0.35], [0.7, 0.4, 0.2, 0]],
    },
  },
  alamut: {
    dir: MODELS + 'alamut/', mirror: [0.10, 0.17], fresnel: [0.04, 2.8],
    look: {
      // Sunset in the mountains: the low sun from the left, cool blue air out of the valley
      clear: [0.46, 0.43, 0.56], fog: [0.60, 0.53, 0.62], density: 0.0075,
      hemi: [0.76, 0.74, 0.94], ground: [0.34, 0.25, 0.20],
      keyDir: [0.80, -0.42, 0.52], key: [1, 0.77, 0.52],
      rimDir: [0.55, -0.28, -0.85], rim: [1, 0.72, 0.45], shine: [1, 0.82, 0.60],
      power: { hemi: 0.86, key: 1.9, rim: 2.1 },
      exposure: 1.2, contrast: 1.18, vignette: [0.05, 0.02, 0.04],
      motes: [[1, 0.82, 0.55, 0.5], [0.9, 0.7, 0.5, 0.3], [0.6, 0.45, 0.35, 0]],
    },
  },
};

// مقادیر lightmap با (خطی / lmScale) و sRGB ذخیره شدن؛ StandardMaterial در فضای گاما کار می‌کنه،
// پس ضریب درست lmScale^(1/2.2) ـه.
const gammaLevel = (s) => Math.pow(s, 1 / 2.2);
// رنگ‌های Blender خطی‌ان؛ StandardMaterial در فضای گاما ضربشون می‌کنه
const toGamma = (B, c) => new B.Color3(...c.map((v) => Math.pow(Math.max(0, v), 1 / 2.2)));
// شدت هر گروه پخته‌شده (پس‌زمینه کمی تاریک‌تر تا دروازه سفید یکدست نشه)
const GROUP_GAIN = { far: 0.34 };

export function buildArena(scene, B, data, fx) {
  const { meta, glb } = data, { dir: ARENA_DIR, mirror: SHEEN, fresnel: SLANT } = ARENAS[data.id];
  const level = gammaLevel(meta.lmScale || 4);
  const leveled = [];            // بافت‌هایی که شدتشون موقع ضربه‌ی نهایی کم می‌شه
  const wetMeshes = [];          // سنگ خیسی که کف نیست
  const mirrorMeshes = [];       // هر چیزی که توی زمین خیس بازتاب داره
  const texCache = {};
  const tex = (file, srgb = true) => {
    if (texCache[file]) return texCache[file];
    const t = new B.Texture(ARENA_DIR + file, scene, false, false, B.Texture.TRILINEAR_SAMPLINGMODE);
    t.gammaSpace = srgb; t.anisotropicFilteringLevel = 8;
    return (texCache[file] = t);
  };
  const lightmap = (group) => {
    const t = new B.Texture(ARENA_DIR + `lm_${group}.jpg`, scene, false, false, B.Texture.BILINEAR_SAMPLINGMODE);
    t.coordinatesIndex = 1; t.gain = 1; t.level = level;
    leveled.push(t);
    return t;
  };

  // بازتاب زمین خیس
  const mirror = new B.MirrorTexture('wetFloor', { ratio: 0.5 }, scene, true);
  mirror.mirrorPlane = new B.Plane(0, -1, 0, 0.02);
  mirror.adaptiveBlurKernel = 32;
  mirror.level = SHEEN[0];
  mirror.renderList = mirrorMeshes;
  const fresnel = new B.FresnelParameters();
  [fresnel.bias, fresnel.power] = SLANT;
  fresnel.leftColor = B.Color3.White(); fresnel.rightColor = B.Color3.Black();

  const mats = {};
  const wetMats = [];
  let mirrorLevel = 2;   // 0 خاموش، 1 تاری کم، 2 کامل
  function lmMaterial(name, group) {
    const key = name + '|' + group;
    if (mats[key]) return mats[key];
    const info = meta.materials[name] || { color: [0.5, 0.5, 0.5] };
    const m = new B.StandardMaterial('arena_' + key, scene);
    m.disableLighting = true;
    m.diffuseColor = B.Color3.Black();
    m.specularColor = B.Color3.Black();
    if (info.tex) {
      const s = 1 / info.scale;
      const d = tex(`tex/${info.tex}_Diffuse.jpg`).clone(); d.uScale = s; d.vScale = s;
      m.diffuseTexture = d;
      m.emissiveColor = toGamma(B, info.tint);
      if (info.wet) {
        // زمین: برجستگی (برای پیچ‌وتاب بازتاب) + بازتاب آینه‌ای
        const n = tex(`tex/${info.tex}_nor_gl.jpg`, false).clone(); n.uScale = s; n.vScale = s;
        n.level = 0.6;
        m.bumpTexture = n;
        m.invertNormalMapY = true;
        m.reflectionTexture = mirrorLevel > 0 ? mirror : null;
        m.reflectionFresnelParameters = fresnel;
        wetMats.push(m);
      }
    } else {
      // ماده‌ی رنگ ساده (فلز، چوب سقف ...)
      const c = info.color;
      m.emissiveColor = toGamma(B, c);
      if (info.strength) m.emissiveColor.addInPlace(new B.Color3(...info.emit).scale(info.strength * 0.08));
    }
    if (info.thin) m.backFaceCulling = false;          // cloth is seen from both sides
    m.lightmapTexture = lightmap(group);
    m.useLightmapAsShadowmap = true;
    return (mats[key] = m);
  }
  function bakedMaterial(group) {
    const key = 'baked|' + group;
    if (mats[key]) return mats[key];
    const m = new B.StandardMaterial('arena_' + key, scene);
    m.disableLighting = true;
    m.diffuseColor = B.Color3.Black(); m.specularColor = B.Color3.Black();
    const t = new B.Texture(ARENA_DIR + `lm_${group}.jpg`, scene, false, false, B.Texture.TRILINEAR_SAMPLINGMODE);
    t.coordinatesIndex = 1; t.anisotropicFilteringLevel = 4;
    t.gain = GROUP_GAIN[group] || 1; t.level = level * t.gain;
    leveled.push(t);
    m.emissiveTexture = t;
    return (mats[key] = m);
  }

  // Trees and flowers: flat cards with clear parts, their light painted in
  function cardMaterial(group) {
    const m = new B.StandardMaterial('arena_' + group, scene);
    m.disableLighting = true; m.backFaceCulling = false;
    m.diffuseColor = B.Color3.Black(); m.specularColor = B.Color3.Black();
    const t = new B.Texture(ARENA_DIR + `${group}.webp`, scene, false, false, B.Texture.TRILINEAR_SAMPLINGMODE);
    t.hasAlpha = true; t.gain = meta.cards || 1; t.level = t.gain; t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE;
    leveled.push(t);
    m.diffuseTexture = t; m.useAlphaFromDiffuseTexture = true; m.transparencyMode = B.Material.MATERIAL_ALPHATEST; m.alphaCutOff = 0.42;
    m.emissiveColor = B.Color3.White();
    return m;
  }

  function coinGold() {
    if (mats.coins) return mats.coins;
    const m = new B.StandardMaterial('arena_coins', scene);
    m.diffuseColor = new B.Color3(0.86, 0.56, 0.17); m.emissiveColor = new B.Color3(0.24, 0.13, 0.03);
    m.specularColor = new B.Color3(1, 0.86, 0.52); m.specularPower = 70; m.maxSimultaneousLights = 6;
    return (mats.coins = m);
  }

  const ready = B.SceneLoader.ImportMeshAsync('', '', new Uint8Array(glb), scene, undefined, '.glb').then((res) => {
    // ریشه‌ی glTF: فقط تبدیل دست‌راستی به دست‌چپی. Blender X → x ، Blender Z (بالا) → y ، Blender Y (عمق) → z
    const root = res.meshes.find((m) => m.name === '__root__');
    if (root) { root.rotationQuaternion = B.Quaternion.Identity(); root.scaling.set(1, 1, -1); }
    for (const mesh of res.meshes) {
      if (!mesh.getTotalVertices || !mesh.getTotalVertices()) continue;
      let node = mesh, group = null;
      while (node && !group) { const mm = /^LM_([a-z]+)/.exec(node.name); if (mm) group = mm[1]; node = node.parent; }
      if (!group) continue;
      // Behind the gate the vista card (nightSky) is shown instead of anything baked there
      if (group === 'far') { mesh.setEnabled(false); continue; }
      const kind = meta.kind[group];
      const old = mesh.material;
      // Real coins: shiny metal lit by the braziers instead of baked colour
      if (group === 'coins') mesh.material = coinGold();
      else if (kind === 'cards') mesh.material = cardMaterial(group);
      else if (kind === 'full') mesh.material = bakedMaterial(group);
      else mesh.material = lmMaterial(old ? old.name : '', group);
      if (old && old !== mesh.material) old.dispose();
      // A level floor: its reflection needs a clean way up, the model carries none
      if (meta.materials[old?.name]?.level) mesh.setVerticesData('normal', Array.from({ length: mesh.getTotalVertices() * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)));
      mesh.hasVertexAlpha = false;             // the tones of the slabs are solid colours
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = group === 'floor';
      // Wet stone shows the mirror itself, so it can't be drawn into it (reading and writing one texture at once)
      if (group !== 'floor') (wetMats.includes(mesh.material) ? wetMeshes : mirrorMeshes).push(mesh);
      mesh.computeWorldMatrix(true); mesh.freezeWorldMatrix();
      mesh.doNotSyncBoundingInfo = true;
    }
    // نقشه‌ی محیط برای فلز زره‌ها (PBR): یک بار از وسط میدان گرفته می‌شه
    const probe = new B.ReflectionProbe('arenaEnv', 128, scene, true, true);
    probe.position = new B.Vector3(0, 1.4, -1);
    for (const m of [...mirrorMeshes, ...wetMeshes]) probe.renderList.push(m);
    probe.refreshRate = B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    scene.environmentTexture = probe.cubeTexture;
  });

  // آتش‌ها
  const fires = [];
  const flameTex = fx.spark;
  for (const f of meta.fires) {
    const k = f.k;
    const pos = new B.Vector3(f.x, f.y, f.z);
    const r = 0.16 * k;
    if (!fx.flames) {                       // فقط وقتی شعله‌های واقعی (fire.js) بار نشدن
    const ps = new B.ParticleSystem('fire', k > 0.8 ? 70 : 34, scene);
    ps.particleTexture = flameTex; ps.emitter = pos.clone();
    ps.minEmitBox = new B.Vector3(-r, 0, -r); ps.maxEmitBox = new B.Vector3(r, 0.05, r);
    ps.addColorGradient(0, new B.Color4(1, 0.85, 0.45, 0.9));
    ps.addColorGradient(0.35, new B.Color4(1, 0.45, 0.08, 0.8));
    ps.addColorGradient(1, new B.Color4(0.35, 0.05, 0, 0));
    ps.addSizeGradient(0, 0.28 * k); ps.addSizeGradient(0.4, 0.36 * k); ps.addSizeGradient(1, 0.08 * k);
    ps.minLifeTime = 0.35; ps.maxLifeTime = 0.7;
    ps.emitRate = k > 0.8 ? 75 : 36;
    ps.blendMode = B.ParticleSystem.BLENDMODE_ADD;
    ps.direction1 = new B.Vector3(-0.08, 1, -0.08); ps.direction2 = new B.Vector3(0.08, 1.4, 0.08);
    ps.minEmitPower = 0.5 * k; ps.maxEmitPower = 1.0 * k; ps.gravity = new B.Vector3(0, 1.4 * k, 0);
    ps.minAngularSpeed = -2; ps.maxAngularSpeed = 2;
    ps.start();
    }
    const h = fx.halo(null, 2.2 * k, new B.Color3(1, 0.5, 0.15), 0.42, pos.add(new B.Vector3(0, 0.3 * k, 0)));
    fires.push({ pos, k, h, seed: Math.random() * 10 });
  }
  // Lanterns only glow: their flame is behind glass
  const lamps = (meta.lamps || []).map((l) => ({ h: fx.halo(null, 2.4 * l.k, new B.Color3(1, 0.55, 0.2), 0.4, new B.Vector3(l.x, l.y, l.z)), seed: l.x * 3 }));
  const bird = meta.bird ? eagle(scene, B) : null;
  // جرقه‌های ریز که بالا می‌رن. One system for all fires: each one of its own cost two draws and a buffer per frame
  const heat = fires.reduce((n, f) => n + f.k, 0);
  if (heat) {
    const sp = new B.ParticleSystem('sparks', 16 * fires.length, scene);
    sp.particleTexture = flameTex; sp.emitter = B.Vector3.Zero();
    sp.startPositionFunction = (world, at) => {
      let i = 0;
      for (let n = Math.random() * heat; i < fires.length - 1 && (n -= fires[i].k) > 0;) i++;
      const { pos, k } = fires[i], r = 0.32 * k;
      at.set(pos.x + (Math.random() - 0.5) * r, pos.y + Math.random() * 0.1, pos.z + (Math.random() - 0.5) * r);
    };
    sp.color1 = new B.Color4(1, 0.75, 0.3, 1); sp.color2 = new B.Color4(1, 0.45, 0.1, 1); sp.colorDead = new B.Color4(0.6, 0.1, 0, 0);
    sp.minSize = 0.015; sp.maxSize = 0.04; sp.minLifeTime = 0.8; sp.maxLifeTime = 1.8;
    sp.emitRate = 7 * heat; sp.blendMode = B.ParticleSystem.BLENDMODE_ADD;
    sp.direction1 = new B.Vector3(-0.3, 1, -0.3); sp.direction2 = new B.Vector3(0.3, 1.6, 0.3);
    sp.minEmitPower = 0.6; sp.maxEmitPower = 1.3; sp.gravity = new B.Vector3(0, 0.3, 0);
    sp.start();
  }
  // نور مه‌آلود دروازه
  const gate = meta.gate || { z: 23.6, depth: 1.6, floor: 1.5, half: 3.7, top: 6.4 };
  if (!meta.sky) fx.halo(null, gate.half * 3, new B.Color3(0.5, 0.62, 1), 0.1, new B.Vector3(0, (gate.floor + gate.top) / 2, gate.z + gate.depth + 1));

  // دو منقل جلویی مبارزها رو روشن می‌کنن (فقط مبارزها؛ میدان نورش پخته شده)
  const lights = fires.filter((f) => f.k >= 1).slice(0, 2).map((f) => {
    const l = new B.PointLight('fireL', f.pos.add(new B.Vector3(-Math.sign(f.pos.x) * 0.6, 0.5, -1.2)), scene);
    l.diffuse = new B.Color3(1, 0.55, 0.22); l.specular = new B.Color3(1, 0.6, 0.3).scale(0.5);
    l.intensity = 1; l.range = 10; l.falloffType = B.Light.FALLOFF_STANDARD;
    return { l, f };
  });

  const night = meta.sky ? openSky(scene, B, ARENA_DIR, mirrorMeshes, meta) : nightSky(scene, B, ARENA_DIR, mirrorMeshes, meta, gate);

  return {
    ready,
    mirror,
    // مش‌های مبارزها (و جلوه‌ها) که باید توی زمین بازتاب داشته باشن
    reflect(meshes) { for (const m of meshes) if (!mirrorMeshes.includes(m)) mirrorMeshes.push(m); },
    // کیفیت: بازتاب زمین خاموش/روشن، تاری کمتر
    setMirror(level) {
      mirrorLevel = level;
      for (const m of wetMats) m.reflectionTexture = level > 0 ? mirror : null;
      mirror.adaptiveBlurKernel = level > 1 ? 32 : 16;
      // Cinematic: a wetter floor; moon shafts from medium up
      mirror.level = SHEEN[level > 1 ? 1 : 0];
      night.detail(level > 0);
    },
    unreflect(meshes) { for (const m of meshes) { const i = mirrorMeshes.indexOf(m); if (i >= 0) mirrorMeshes.splice(i, 1); } },
    // شعله‌ی منقل‌ها با همون شبیه‌سازی آتش مبارز
    burn(fire) {
      const T = fire.frame();
      for (const f of fires) {
        if (f.k >= 1) fire.flame('bowl', f.pos.x, f.pos.y - 0.02, f.pos.z, 0, 1, 0, 1.25 * f.k, 0, 0, 0, T * 0.9 + f.seed * 31, 0.9, f.seed > 5);
        else fire.flame('torch', f.pos.x, f.pos.y - 0.03, f.pos.z, 0, 1, 0, 1.5 * f.k, 0, 0, 0, T + f.seed * 31, 0.9, f.seed > 5);
      }
    },
    update(now, lightK) {
      for (const f of fires) {
        const fl = 0.86 + Math.sin(now * 13 + f.seed) * 0.08 + Math.sin(now * 31 + f.seed * 2) * 0.06;
        f.h.scaling.setAll(0.9 + fl * 0.2);
        f.fl = fl;
      }
      for (const { h, seed } of lamps) h.scaling.setAll(1 + Math.sin(now * 7 + seed) * 0.04 + Math.sin(now * 17 + seed * 2) * 0.03);
      if (bird) bird(now);
      for (const { l, f } of lights) l.intensity = 1.1 * (f.fl || 1) * lightK;
      const lv = level * (0.35 + 0.65 * lightK);
      for (const t of leveled) t.level = lv * t.gain;
      night.update(now, lightK);
    },
  };
}

// ---------------------------------------------------------------- Night (cinematic look, no extra downloads)
// Moonlit sky behind the gate, a bronze sun inlaid in the floor and moon shafts.
// Everything is painted once into canvases here, so the arena pack stays the same.
function paint(B, scene, name, w, h, draw) {
  const t = new B.DynamicTexture(name, { width: w, height: h }, scene, true);
  const g = t.getContext();
  draw(g, w, h);
  t.hasAlpha = true;
  t.update();
  t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  return t;
}
const unlit = (B, scene, name, tex, color, alpha, add) => {
  const m = new B.StandardMaterial(name, scene);
  m.disableLighting = true; m.backFaceCulling = false;
  m.emissiveTexture = tex; m.opacityTexture = tex; m.emissiveColor = color;
  m.diffuseColor = B.Color3.Black(); m.specularColor = B.Color3.Black();
  m.alpha = alpha; m.fogEnabled = false; m.disableDepthWrite = !!add;
  if (add) m.alphaMode = B.Engine.ALPHA_ADD;
  return m;
};

// ---------------------------------------------------------------- Open sky
// A painted sky all round: `sky.jpg` is a quarter of the way round and joins itself,
// from `low` to `high` degrees; `glow` is where the sun stands and how much gold it leaves on the clouds near it.
function openSky(scene, B, ARENA_DIR, mirrorMeshes, meta) {
  const { low, high, span, radius, gain, glow: [sunAt, gold] } = meta.sky, D = Math.PI / 180, ACROSS = 64, UP = 10;
  const tex = new B.Texture(ARENA_DIR + 'sky.jpg', scene, false, true, B.Texture.TRILINEAR_SAMPLINGMODE);
  tex.wrapU = B.Texture.WRAP_ADDRESSMODE; tex.wrapV = B.Texture.CLAMP_ADDRESSMODE; tex.level = gain;
  const mat = new B.StandardMaterial('openSkyMat', scene);
  mat.disableLighting = true; mat.fogEnabled = false; mat.backFaceCulling = false;
  mat.emissiveTexture = tex; mat.diffuseColor = B.Color3.Black(); mat.specularColor = B.Color3.Black();
  const positions = [], uvs = [], indices = [], colors = [];
  for (let j = 0; j <= UP + 1; j++) {
    const el = (j > UP ? 89.9 : low + (high - low) * j / UP) * D;            // the last ring closes the top
    for (let i = 0; i <= ACROSS; i++) {
      const az = i / ACROSS * 360;
      positions.push(Math.sin(az * D) * Math.cos(el) * radius, Math.sin(el) * radius, Math.cos(az * D) * Math.cos(el) * radius);
      const near = gold * Math.max(0, Math.cos((az - sunAt) * D)) ** 2 * Math.max(0, 1 - el / D / 50);
      colors.push(1 + near * 0.9, 1 + near * 0.25, 1 - near * 0.45, 1);
      uvs.push((az + span / 2) / span, Math.min(1, j / UP));
    }
  }
  for (let j = 0; j <= UP; j++) for (let i = 0; i < ACROSS; i++) {
    const a = j * (ACROSS + 1) + i, b = a + ACROSS + 1;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const sky = new B.Mesh('openSky', scene), data = new B.VertexData();
  data.positions = positions; data.uvs = uvs; data.indices = indices; data.colors = colors; data.applyToMesh(sky);
  sky.material = mat; sky.hasVertexAlpha = false; sky.isPickable = false; sky.freezeWorldMatrix();
  mirrorMeshes.push(sky);
  return { detail() {}, update(now, lightK) { tex.level = gain * (0.35 + 0.65 * lightK); } };
}

// An eagle that circles over the valley: one small mesh, bent anew every frame. It glides, and now and then beats its wings
function eagle(scene, B) {
  // One wing seen from above: [out from the body, forward], leading edge first, then the fingers of the hand and the back edge
  const WING = [[0.05, 0.16], [0.30, 0.24], [0.56, 0.27], [0.80, 0.20], [1.12, 0.10], [0.86, 0.10], [1.14, -0.04], [0.84, 0.01], [1.08, -0.17], [0.79, -0.07], [0.96, -0.27], [0.70, -0.14], [0.52, -0.22], [0.28, -0.20], [0.05, -0.16]];
  const BODY = [[0, 0.42], [0.05, 0.36], [0.06, 0.26], [0.09, 0.10], [0.08, -0.14], [0.05, -0.28], [0.17, -0.52], [0.06, -0.56], [0, -0.57]];
  const outline = [...WING.map(([x, z]) => [x, z, 1]), ...WING.map(([x, z]) => [-x, z, 1]), ...BODY.map(([x, z]) => [x, z, 0]), ...BODY.map(([x, z]) => [-x, z, 0])];
  const n = WING.length, k = BODY.length, indices = [], fan = (at, list) => { for (const [a, b, c] of list) indices.push(at + a, at + b, at + c); };
  const feathers = [[0, 1, 13], [0, 13, 14], [1, 2, 12], [1, 12, 13], [2, 3, 11], [2, 11, 12], [3, 4, 5], [3, 5, 7], [5, 6, 7], [3, 7, 9], [7, 8, 9], [3, 9, 11], [9, 10, 11]];
  fan(0, feathers); fan(n, feathers);
  for (let i = 0; i < k - 1; i++) indices.push(2 * n + i, 2 * n + i + 1, 2 * n + k + i, 2 * n + k + i, 2 * n + i + 1, 2 * n + k + i + 1);
  const at = new Float32Array(outline.length * 3), colors = outline.flatMap(([x, z, wing]) => { const c = wing ? 1 - 0.55 * Math.abs(x) : z > 0.3 ? 2.2 : 0.8; return [0.36 * c, 0.27 * c, 0.21 * c, 1]; });
  const mesh = new B.Mesh('eagle', scene), data = new B.VertexData();
  data.positions = at; data.indices = indices; data.colors = colors; data.applyToMesh(mesh, true);
  const m = new B.StandardMaterial('eagleMat', scene);
  m.disableLighting = true; m.backFaceCulling = false; m.emissiveColor = new B.Color3(1, 1, 1); m.diffuseColor = B.Color3.Black(); m.specularColor = B.Color3.Black();
  mesh.material = m; mesh.hasVertexAlpha = false; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true;
  return (now) => {
    const turn = now * 0.17, beat = Math.max(0, Math.sin(now * 0.43) - 0.62) / 0.38, flap = Math.sin(now * 8.5) * beat;
    outline.forEach(([x, z, wing], i) => {
      const s = Math.abs(x), arm = Math.min(s, 0.5), hand = Math.max(0, s - 0.5), up = 0.16 + flap * 0.62, tip = 0.30 + flap * 0.35 - Math.cos(now * 8.5) * beat * 0.5;
      at[i * 3] = Math.sign(x) * (wing ? arm * Math.cos(up) + hand * Math.cos(tip) : s); at[i * 3 + 1] = wing ? arm * Math.sin(up) + hand * Math.sin(tip) : -0.02; at[i * 3 + 2] = z;
    });
    writeVertices(mesh, { position: at });
    mesh.position.set(-7 + Math.sin(turn) * 8, 9.6 + Math.sin(now * 0.31) * 0.7 + beat * 0.3, 40 + Math.cos(turn) * 9);
    mesh.rotation.set(-0.04, turn + Math.PI / 2, -0.42);        // it leans into the curve
    mesh.freezeWorldMatrix();                                     // view.js freezes what stands still; this takes the new place
  };
}

function nightSky(scene, B, ARENA_DIR, mirrorMeshes, meta, gate) {
  // The approved concept's own view through the gate (moon, temple on the cliff, mist), cut out in
  // scripts/blender/build_arena.py and placed so it fills the opening from the fight camera.
  const v = meta.vista;
  const skyTex = new B.Texture(ARENA_DIR + 'vista.jpg', scene, false, true, B.Texture.TRILINEAR_SAMPLINGMODE);
  skyTex.wrapU = skyTex.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  const skyMat = new B.StandardMaterial('nightSkyMat', scene);
  skyMat.disableLighting = true; skyMat.fogEnabled = false; skyMat.backFaceCulling = false;
  skyMat.emissiveTexture = skyTex; skyMat.diffuseColor = B.Color3.Black(); skyMat.specularColor = B.Color3.Black();
  // a little larger than the cut so the camera never sees its edge; edges were filled by the bake
  const sky = B.MeshBuilder.CreatePlane('nightSky', { width: (v.x1 - v.x0), height: (v.top - v.bottom) }, scene);
  sky.position.set((v.x0 + v.x1) / 2, (v.top + v.bottom) / 2, v.z);
  sky.material = skyMat; sky.isPickable = false;
  mirrorMeshes.push(sky);

  // Moon shafts through the gate (medium and high)
  const shaftTex = paint(B, scene, 'moonShaft', 64, 256, (g, w, h) => {
    const across = g.createLinearGradient(0, 0, w, 0);
    across.addColorStop(0, 'rgba(255,255,255,0)'); across.addColorStop(0.5, 'rgba(255,255,255,1)'); across.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = across; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const along = g.createLinearGradient(0, 0, 0, h);
    along.addColorStop(0, 'rgba(0,0,0,0.9)'); along.addColorStop(0.55, 'rgba(0,0,0,0.35)'); along.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = along; g.fillRect(0, 0, w, h);
  });
  const shaftMat = unlit(B, scene, 'moonShaftMat', shaftTex, new B.Color3(0.55, 0.7, 1), 0.085, true);
  const extras = [];
  for (const [x, w, tilt] of [[-0.8, 1.2, 0.08], [0.3, 1.6, -0.02], [1.1, 0.9, -0.1]]) {
    const p = B.MeshBuilder.CreatePlane('moonShaft', { width: w, height: 12 }, scene);
    p.material = shaftMat; p.isPickable = false;
    // top at the gate opening, falling forward down the stairs onto the courtyard
    p.position.set(x, gate.floor + 0.6, gate.z - 4.2); p.rotation.set(1.22, 0, tilt);
    extras.push(p);
  }
  let shown = true;
  return {
    detail(on) {
      if (on === shown) return;
      shown = on;
      for (const p of extras) p.setEnabled(on);
    },
    update(now, lightK) {
      skyTex.level = 0.35 + 0.65 * lightK;
      if (!shown) return;
      shaftMat.alpha = (0.07 + 0.02 * Math.sin(now * 0.7)) * lightK;
    },
  };
}
