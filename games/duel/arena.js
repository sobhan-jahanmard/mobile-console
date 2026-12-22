// میدان «حیاط معبد آتش»: ساخته و نورپردازی‌شده در Blender (scripts/blender/build_arena.py → models/arena/).
//  - گروه‌های «lm» (زمین، معماری): بافت تکرارشونده‌ی پرجزئیات × lightmap نورِ پخته (UV دوم). بدون نور زنده.
//  - گروه‌های «full» (گنج‌ها، منقل‌ها، پس‌زمینه): رنگ + نور کامل پخته‌شده، یک ماده = یک draw call.
//  - زمین سنگی خیس: بازتاب آینه‌ای (MirrorTexture) با تاری و fresnel.
//  - آتش منقل‌ها و مشعل‌ها با ذره ساخته می‌شه؛ دو نور نقطه‌ای فقط برای روشن کردن مبارزها.

import { texture } from './packs.js';
export const ARENA_DIR = '/games/duel/assets/models/arena/';

// مقادیر lightmap با (خطی / lmScale) و sRGB ذخیره شدن؛ StandardMaterial در فضای گاما کار می‌کنه،
// پس ضریب درست lmScale^(1/2.2) ـه.
const gammaLevel = (s) => Math.pow(s, 1 / 2.2);
// رنگ‌های Blender خطی‌ان؛ StandardMaterial در فضای گاما ضربشون می‌کنه
const toGamma = (B, c) => new B.Color3(...c.map((v) => Math.pow(Math.max(0, v), 1 / 2.2)));
// شدت هر گروه پخته‌شده (پس‌زمینه کمی تاریک‌تر تا دروازه سفید یکدست نشه)
const GROUP_GAIN = { far: 0.34 };

export function buildArena(scene, B, data, fx) {
  const { meta, glb } = data;
  const level = gammaLevel(meta.lmScale || 4);
  const leveled = [];            // بافت‌هایی که شدتشون موقع ضربه‌ی نهایی کم می‌شه
  const wetMeshes = [];          // سنگ خیسی که کف نیست
  const mirrorMeshes = [];       // هر چیزی که توی زمین خیس بازتاب داره
  const texCache = {};
  const tex = (file, srgb = true) => {
    if (texCache[file]) return texCache[file];
    const t = new B.Texture(texture(ARENA_DIR + file), scene, false, false, B.Texture.TRILINEAR_SAMPLINGMODE);
    t.gammaSpace = srgb; t.anisotropicFilteringLevel = 8;
    return (texCache[file] = t);
  };
  const lightmap = (group) => {
    const t = new B.Texture(texture(ARENA_DIR + `lm_${group}.jpg`), scene, false, false, B.Texture.BILINEAR_SAMPLINGMODE);
    t.coordinatesIndex = 1; t.gain = 1; t.level = level;
    leveled.push(t);
    return t;
  };

  // بازتاب زمین خیس
  const mirror = new B.MirrorTexture('wetFloor', { ratio: 0.5 }, scene, true);
  mirror.mirrorPlane = new B.Plane(0, -1, 0, 0.02);
  mirror.adaptiveBlurKernel = 32;
  mirror.level = 0.24;
  mirror.renderList = mirrorMeshes;
  const fresnel = new B.FresnelParameters();
  fresnel.bias = 0.12; fresnel.power = 2.2;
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
    const t = new B.Texture(texture(ARENA_DIR + `lm_${group}.jpg`), scene, false, false, B.Texture.TRILINEAR_SAMPLINGMODE);
    t.coordinatesIndex = 1; t.anisotropicFilteringLevel = 4;
    t.gain = GROUP_GAIN[group] || 1; t.level = level * t.gain;
    leveled.push(t);
    m.emissiveTexture = t;
    return (mats[key] = m);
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
      else if (kind === 'full') mesh.material = bakedMaterial(group);
      else mesh.material = lmMaterial(old ? old.name : '', group);
      if (old && old !== mesh.material) old.dispose();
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
    // جرقه‌های ریز که بالا می‌رن
    const sp = new B.ParticleSystem('sparks', 16, scene);
    sp.particleTexture = flameTex; sp.emitter = pos.clone();
    sp.minEmitBox = new B.Vector3(-r, 0, -r); sp.maxEmitBox = new B.Vector3(r, 0.1, r);
    sp.color1 = new B.Color4(1, 0.75, 0.3, 1); sp.color2 = new B.Color4(1, 0.45, 0.1, 1); sp.colorDead = new B.Color4(0.6, 0.1, 0, 0);
    sp.minSize = 0.015; sp.maxSize = 0.04; sp.minLifeTime = 0.8; sp.maxLifeTime = 1.8;
    sp.emitRate = 7 * k; sp.blendMode = B.ParticleSystem.BLENDMODE_ADD;
    sp.direction1 = new B.Vector3(-0.3, 1, -0.3); sp.direction2 = new B.Vector3(0.3, 1.6, 0.3);
    sp.minEmitPower = 0.6; sp.maxEmitPower = 1.3; sp.gravity = new B.Vector3(0, 0.3, 0);
    sp.start();
    const h = fx.halo(null, 2.2 * k, new B.Color3(1, 0.5, 0.15), 0.42, pos.add(new B.Vector3(0, 0.3 * k, 0)));
    fires.push({ pos, k, h, seed: Math.random() * 10 });
  }
  // نور مه‌آلود دروازه
  const gate = meta.gate || { z: 23.6, depth: 1.6, floor: 1.5, half: 3.7, top: 6.4 };
  fx.halo(null, gate.half * 3, new B.Color3(0.5, 0.62, 1), 0.1, new B.Vector3(0, (gate.floor + gate.top) / 2, gate.z + gate.depth + 1));

  // دو منقل جلویی مبارزها رو روشن می‌کنن (فقط مبارزها؛ میدان نورش پخته شده)
  const lights = fires.filter((f) => f.k >= 1).slice(0, 2).map((f) => {
    const l = new B.PointLight('fireL', f.pos.add(new B.Vector3(-Math.sign(f.pos.x) * 0.6, 0.5, -1.2)), scene);
    l.diffuse = new B.Color3(1, 0.55, 0.22); l.specular = new B.Color3(1, 0.6, 0.3).scale(0.5);
    l.intensity = 1; l.range = 10; l.falloffType = B.Light.FALLOFF_STANDARD;
    return { l, f };
  });

  const night = nightSky(scene, B, mirrorMeshes, meta, gate);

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
      // Cinematic: a wetter floor; mist and moon shafts from medium up
      mirror.level = level > 1 ? 0.36 : 0.24;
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
      for (const { l, f } of lights) l.intensity = 1.1 * (f.fl || 1) * lightK;
      const lv = level * (0.35 + 0.65 * lightK);
      for (const t of leveled) t.level = lv * t.gain;
      night.update(now, lightK);
    },
  };
}

// ---------------------------------------------------------------- Night (cinematic look, no extra downloads)
// Moonlit sky behind the gate, a bronze sun inlaid in the floor, drifting mist and moon shafts.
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
function seeded(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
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

function nightSky(scene, B, mirrorMeshes, meta, gate) {
  // The approved concept's own view through the gate (moon, temple on the cliff, mist), cut out in
  // scripts/blender/build_arena.py and placed so it fills the opening from the fight camera.
  const v = meta.vista;
  const skyTex = new B.Texture(texture(ARENA_DIR + 'vista.jpg'), scene, false, true, B.Texture.TRILINEAR_SAMPLINGMODE);
  skyTex.wrapU = skyTex.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  const skyMat = new B.StandardMaterial('nightSkyMat', scene);
  skyMat.disableLighting = true; skyMat.fogEnabled = false; skyMat.backFaceCulling = false;
  skyMat.emissiveTexture = skyTex; skyMat.diffuseColor = B.Color3.Black(); skyMat.specularColor = B.Color3.Black();
  // a little larger than the cut so the camera never sees its edge; edges were filled by the bake
  const sky = B.MeshBuilder.CreatePlane('nightSky', { width: (v.x1 - v.x0), height: (v.top - v.bottom) }, scene);
  sky.position.set((v.x0 + v.x1) / 2, (v.top + v.bottom) / 2, v.z);
  sky.material = skyMat; sky.isPickable = false;
  mirrorMeshes.push(sky);

  // Moon shafts through the gate and mist rolling down the stairs (medium and high)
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
  const mistTex = paint(B, scene, 'mist', 512, 128, (g, w, h) => {
    const r = seeded(7);
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = h * (0.35 + r() * 0.4), rad = 18 + r() * 46;
      const m = g.createRadialGradient(x, y, 0, x, y, rad);
      m.addColorStop(0, 'rgba(255,255,255,0.22)'); m.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = m; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      // wrap so the scroll has no seam
      if (x < rad) { g.save(); g.translate(w, 0); g.fillRect(x - rad, y - rad, rad * 2, rad * 2); g.restore(); }
      if (x > w - rad) { g.save(); g.translate(-w, 0); g.fillRect(x - rad, y - rad, rad * 2, rad * 2); g.restore(); }
    }
  });
  mistTex.wrapU = B.Texture.WRAP_ADDRESSMODE;
  const mists = [];
  const gz = gate.z, gf = gate.floor;
  for (const [z, y, w, a, speed] of [[gz + gate.depth + 2, gf + 0.7, 10, 0.45, 0.006], [gz - 0.3, gf + 0.3, 8, 0.32, -0.004],
    [gz - 2.2, gf * 0.55, 9, 0.28, 0.003], [gz - 4.6, 0.4, 18, 0.2, -0.002], [3, 0.25, 26, 0.14, 0.0025]]) {
    const t = mistTex.clone(); t.wrapU = B.Texture.WRAP_ADDRESSMODE; t.uScale = w / 12;
    const m = unlit(B, scene, 'mistMat', t, new B.Color3(0.62, 0.72, 0.95), a, true);
    const p = B.MeshBuilder.CreatePlane('mist', { width: w, height: 2.6 }, scene);
    p.position.set(0, y, z); p.material = m; p.isPickable = false;
    mists.push({ t, m, a, speed });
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
      for (const m of mists) { m.t.uOffset = (now * m.speed) % 1; m.m.alpha = m.a * (0.6 + 0.4 * lightK); }
    },
  };
}
