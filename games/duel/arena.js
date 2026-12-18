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
const GROUP_GAIN = { far: 0.6 };

export function buildArena(scene, B, data, fx) {
  const { meta, glb } = data;
  const level = gammaLevel(meta.lmScale || 4);
  const leveled = [];            // بافت‌هایی که شدتشون موقع ضربه‌ی نهایی کم می‌شه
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

  const ready = B.SceneLoader.ImportMeshAsync('', '', new Uint8Array(glb), scene, undefined, '.glb').then((res) => {
    // ریشه‌ی glTF: فقط تبدیل دست‌راستی به دست‌چپی. Blender X → x ، Blender Z (بالا) → y ، Blender Y (عمق) → z
    const root = res.meshes.find((m) => m.name === '__root__');
    if (root) { root.rotationQuaternion = B.Quaternion.Identity(); root.scaling.set(1, 1, -1); }
    for (const mesh of res.meshes) {
      if (!mesh.getTotalVertices || !mesh.getTotalVertices()) continue;
      let node = mesh, group = null;
      while (node && !group) { const mm = /^LM_([a-z]+)/.exec(node.name); if (mm) group = mm[1]; node = node.parent; }
      if (!group) continue;
      const kind = meta.kind[group];
      const old = mesh.material;
      if (kind === 'full') mesh.material = bakedMaterial(group);
      else mesh.material = lmMaterial(old ? old.name : '', group);
      if (old && old !== mesh.material) old.dispose();
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = group === 'floor';
      if (group !== 'floor') mirrorMeshes.push(mesh);
      mesh.computeWorldMatrix(true); mesh.freezeWorldMatrix();
      mesh.doNotSyncBoundingInfo = true;
    }
    // نقشه‌ی محیط برای فلز زره‌ها (PBR): یک بار از وسط میدان گرفته می‌شه
    const probe = new B.ReflectionProbe('arenaEnv', 128, scene, true, true);
    probe.position = new B.Vector3(0, 1.4, -1);
    for (const m of mirrorMeshes) probe.renderList.push(m);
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
  fx.halo(null, 14, new B.Color3(1, 0.82, 0.6), 0.22, new B.Vector3(0, 4.5, 23));

  // دو منقل جلویی مبارزها رو روشن می‌کنن (فقط مبارزها؛ میدان نورش پخته شده)
  const lights = fires.filter((f) => f.pos.z < 3 && f.k >= 1).map((f) => {
    const l = new B.PointLight('fireL', f.pos.add(new B.Vector3(0, 0.5, -0.4)), scene);
    l.diffuse = new B.Color3(1, 0.55, 0.22); l.specular = new B.Color3(1, 0.6, 0.3).scale(0.5);
    l.intensity = 1; l.range = 10; l.falloffType = B.Light.FALLOFF_STANDARD;
    return { l, f };
  });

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
    },
    unreflect(meshes) { for (const m of meshes) { const i = mirrorMeshes.indexOf(m); if (i >= 0) mirrorMeshes.splice(i, 1); } },
    // شعله‌ی منقل‌ها با همون شبیه‌سازی آتش مبارز
    burn(fire) {
      const T = fire.frame();
      for (const f of fires) fire.flame('bowl', f.pos.x, f.pos.y - 0.02, f.pos.z, 0, 1, 0, 1.25 * f.k, 0, 0, 0, T * 0.9 + f.seed * 31, 0.9, f.seed > 5);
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
    },
  };
}
