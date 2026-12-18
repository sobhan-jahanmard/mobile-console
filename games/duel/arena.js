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
      // The painted night sky (nightSky) replaces everything baked behind the gate (far floor, glow wall, far temple)
      if (group === 'far') { mesh.setEnabled(false); continue; }
      // Real metal coins (coinPiles) replace the baked coin heaps
      if (group === 'coins') { mesh.setEnabled(false); continue; }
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
  fx.halo(null, 8, new B.Color3(0.5, 0.62, 1), 0.12, new B.Vector3(0, 3.6, 24));

  // دو منقل جلویی مبارزها رو روشن می‌کنن (فقط مبارزها؛ میدان نورش پخته شده)
  const lights = fires.filter((f) => f.pos.z < 3 && f.k >= 1).map((f) => {
    const l = new B.PointLight('fireL', f.pos.add(new B.Vector3(0, 0.5, -0.4)), scene);
    l.diffuse = new B.Color3(1, 0.55, 0.22); l.specular = new B.Color3(1, 0.6, 0.3).scale(0.5);
    l.intensity = 1; l.range = 10; l.falloffType = B.Light.FALLOFF_STANDARD;
    return { l, f };
  });

  const night = nightSky(scene, B, mirrorMeshes);
  const coins = coinPiles(scene, B, mirrorMeshes);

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
      coins.detail(level);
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

function nightSky(scene, B, mirrorMeshes) {
  const rnd = seeded(23);
  // Sky: 50 × 34 m at z 56, in front of the baked gate glow. Moon right of the far temple's middle tier.
  const SW = 40, SH = 22, SY = 6;
  const skyTex = paint(B, scene, 'nightSky', 1024, 704, (g, w, h) => {
    const v = (y) => (SY + SH / 2 - y) / SH * h, u = (x) => (x + SW / 2) / SW * w;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#040814'); sky.addColorStop(0.45, '#0d1a35'); sky.addColorStop(0.72, '#2a3f66'); sky.addColorStop(1, '#41557a');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 380; i++) {
      g.fillStyle = `rgba(220,232,255,${0.25 + rnd() * 0.6})`;
      const r = rnd() < 0.08 ? 1.6 : 0.9;
      g.fillRect(rnd() * w, rnd() * h * 0.55, r, r);
    }
    // moon
    const mx = u(3.9), my = v(9.3), mr = 24;
    let gl = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 7);
    gl.addColorStop(0, 'rgba(190,212,255,0.55)'); gl.addColorStop(0.25, 'rgba(120,150,220,0.22)'); gl.addColorStop(1, 'rgba(60,80,140,0)');
    g.fillStyle = gl; g.fillRect(0, 0, w, h);
    gl = g.createRadialGradient(mx - 6, my - 6, 2, mx, my, mr);
    gl.addColorStop(0, '#fbfcff'); gl.addColorStop(0.7, '#e3e9f6'); gl.addColorStop(1, '#bcc8e2');
    g.fillStyle = gl; g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(150,165,200,0.35)';
    for (const [dx, dy, r] of [[-8, 4, 7], [9, -7, 5], [4, 11, 4], [-12, -9, 3]]) { g.beginPath(); g.arc(mx + dx, my + dy, r, 0, Math.PI * 2); g.fill(); }
    // clouds lit by the moon
    for (let i = 0; i < 70; i++) {
      const cx = rnd() * w, cy = h * (0.08 + rnd() * 0.42), r = 30 + rnd() * 90;
      gl = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      const near = Math.max(0, 1 - Math.hypot(cx - mx, cy - my) / 360);
      const c = Math.round(70 + near * 110);
      gl.addColorStop(0, `rgba(${c},${c + 12},${c + 40},${0.16 + near * 0.18})`); gl.addColorStop(1, 'rgba(40,55,90,0)');
      g.fillStyle = gl; g.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    // mountains in three misty layers
    const ridge = (base, amp, color, seed, step) => {
      g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += step) {
        const k = Math.sin(x * 0.009 + seed) * 0.6 + Math.sin(x * 0.023 + seed * 3) * 0.3 + Math.sin(x * 0.061 + seed * 7) * 0.1;
        g.lineTo(x, v(base + amp * (0.5 + 0.5 * k)));
      }
      g.lineTo(w, h); g.fill();
    };
    ridge(5.5, 5.5, '#263553', 1.3, 6);
    const mist = (y, a) => { const m = g.createLinearGradient(0, v(y + 2.5), 0, v(y - 1.5)); m.addColorStop(0, 'rgba(120,140,180,0)'); m.addColorStop(0.6, `rgba(150,170,205,${a})`); m.addColorStop(1, `rgba(150,170,205,${a * 0.6})`); g.fillStyle = m; g.fillRect(0, v(y + 2.5), w, v(y - 1.5) - v(y + 2.5)); };
    mist(4.5, 0.45);
    ridge(3, 4, '#1a2640', 4.1, 5);
    mist(2.2, 0.55);
    ridge(0.5, 2.6, '#121b2f', 8.7, 4);
    // pines on the near ridge
    g.fillStyle = '#0b1222';
    for (let i = 0; i < 140; i++) {
      const x = rnd() * w, y = v(0.8 + rnd() * 2.2), s = 5 + rnd() * 9;
      g.beginPath(); g.moveTo(x, y - s * 2.2); g.lineTo(x - s * 0.7, y); g.lineTo(x + s * 0.7, y); g.fill();
    }
    // the distant temple on its cliff, lamps in the windows
    const px = u(-0.6), base = v(3.2), m2px = w / SW;
    g.fillStyle = '#0d1424';
    g.beginPath(); g.moveTo(px - 4.2 * m2px, v(0)); g.lineTo(px - 2.6 * m2px, base + 4); g.lineTo(px - 1.6 * m2px, base);
    g.lineTo(px + 1.8 * m2px, base); g.lineTo(px + 2.4 * m2px, base + 6); g.lineTo(px + 3.9 * m2px, v(0)); g.fill();
    let y = 3.2;
    for (const [bw, bh] of [[3.4, 1.3], [2.8, 1.1], [2.2, 1.0], [1.6, 0.9]]) {
      const top = y + bh;
      g.fillStyle = '#141d33'; g.fillRect(px - bw / 2 * m2px, v(top), bw * m2px, (bh - 0.05) * m2px);
      g.fillStyle = 'rgba(255,170,80,0.9)';
      for (let k = 0; k < Math.round(bw * 2.4); k++) if (k % 3 !== 1) g.fillRect(px - bw / 2 * m2px + (0.25 + k * 0.4) * m2px, v(y + bh * 0.62), 0.18 * m2px, 0.3 * m2px);
      // upturned roof with a moonlit edge
      const rw = bw * 0.8 + 0.6;
      g.fillStyle = '#0a1020'; g.beginPath();
      g.moveTo(px - rw * m2px, v(top + 0.05)); g.quadraticCurveTo(px - rw * 0.6 * m2px, v(top + 0.1), px - 0.25 * m2px, v(top + 0.55));
      g.lineTo(px + 0.25 * m2px, v(top + 0.55)); g.quadraticCurveTo(px + rw * 0.6 * m2px, v(top + 0.1), px + rw * m2px, v(top + 0.05)); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(160,185,230,0.55)'; g.lineWidth = 1.2; g.stroke();
      y = top + 0.5;
    }
    g.fillStyle = '#0a1020'; g.fillRect(px - 0.04 * m2px, v(y + 0.9), 0.08 * m2px, 0.9 * m2px);
    const glow = g.createRadialGradient(px, v(4.5), 4, px, v(4.5), 3 * m2px);
    glow.addColorStop(0, 'rgba(255,150,70,0.22)'); glow.addColorStop(1, 'rgba(255,150,70,0)');
    g.fillStyle = glow; g.fillRect(px - 3 * m2px, v(7.5), 6 * m2px, 6 * m2px);
    mist(1.6, 0.6);
    mist(0.2, 0.5);
  });
  skyTex.hasAlpha = false; skyTex.level = 0.66;
  const skyMat = new B.StandardMaterial('nightSkyMat', scene);
  skyMat.disableLighting = true; skyMat.fogEnabled = false; skyMat.backFaceCulling = false;
  skyMat.emissiveTexture = skyTex; skyMat.diffuseColor = B.Color3.Black(); skyMat.specularColor = B.Color3.Black();
  const sky = B.MeshBuilder.CreatePlane('nightSky', { width: SW, height: SH }, scene);
  sky.position.set(0, SY, 56); sky.material = skyMat; sky.isPickable = false;
  mirrorMeshes.push(sky);

  // Bronze sun inlaid where the fighters stand
  const sunTex = paint(B, scene, 'sunSigil', 1024, 1024, (g, n) => {
    const c = n / 2;
    g.clearRect(0, 0, n, n);
    const ring = (r, width, color) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); };
    const bronze = 'rgba(214,150,74,0.95)', dark = 'rgba(30,18,10,0.55)';
    ring(486, 30, dark); ring(486, 9, bronze); ring(458, 4, bronze);
    ring(300, 26, dark); ring(300, 6, bronze);
    ring(150, 18, dark); ring(150, 6, bronze); ring(112, 3, bronze);
    // flame rays
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, long = i % 2 === 0;
      const r0 = 160, r1 = long ? 440 : 360, wv = long ? 0.13 : 0.09;
      g.save(); g.translate(c, c); g.rotate(a);
      g.beginPath();
      g.moveTo(r0, -r0 * wv * 1.6);
      g.bezierCurveTo((r0 + r1) / 2, -r0 * wv * 2.6, r1 * 0.85, r1 * wv * 0.4, r1, 0);
      g.bezierCurveTo(r1 * 0.8, r1 * wv * 0.5, (r0 + r1) / 2, r0 * wv * 2.2, r0, r0 * wv * 1.6);
      g.closePath();
      g.fillStyle = dark; g.fill();
      g.lineWidth = 5; g.strokeStyle = bronze; g.stroke();
      g.restore();
    }
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; g.fillStyle = bronze; g.beginPath(); g.arc(c + Math.cos(a) * 472, c + Math.sin(a) * 472, 5, 0, Math.PI * 2); g.fill(); }
    const core = g.createRadialGradient(c, c, 0, c, c, 100);
    core.addColorStop(0, 'rgba(240,180,90,0.8)'); core.addColorStop(1, 'rgba(120,70,30,0.6)');
    g.fillStyle = core; g.beginPath(); g.arc(c, c, 100, 0, Math.PI * 2); g.fill();
  });
  const sunMat = new B.StandardMaterial('sunSigilMat', scene);
  sunMat.disableLighting = true; sunMat.diffuseTexture = sunTex; sunMat.useAlphaFromDiffuseTexture = true;
  sunMat.emissiveTexture = sunTex; sunMat.diffuseColor = B.Color3.Black(); sunMat.specularColor = B.Color3.Black();
  sunMat.emissiveColor = new B.Color3(0.34, 0.28, 0.23); sunMat.alpha = 0.8;
  const sun = B.MeshBuilder.CreateGround('sunSigil', { width: 5.4, height: 5.4 }, scene);
  sun.position.set(0, 0.012, 0.7); sun.material = sunMat; sun.isPickable = false;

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
  for (const [x, w, tilt] of [[-1.8, 2.4, 0.08], [0.6, 3.2, -0.02], [2.6, 1.8, -0.1]]) {
    const p = B.MeshBuilder.CreatePlane('moonShaft', { width: w, height: 18 }, scene);
    p.material = shaftMat; p.isPickable = false;
    // top at the gate opening, falling forward onto the courtyard
    p.position.set(x, 3.2, 15.5); p.rotation.set(1.18, 0, tilt);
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
  for (const [z, y, w, a, speed] of [[24.5, 1.2, 22, 0.5, 0.006], [21.5, 0.55, 16, 0.42, -0.004], [17, 0.35, 20, 0.3, 0.003], [10, 0.25, 26, 0.18, -0.002]]) {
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
      sunMat.emissiveColor.set(0.34 * lightK, 0.28 * lightK, 0.23 * lightK);
      if (!shown) return;
      shaftMat.alpha = (0.07 + 0.02 * Math.sin(now * 0.7)) * lightK;
      for (const m of mists) { m.t.uOffset = (now * m.speed) % 1; m.m.alpha = m.a * (0.6 + 0.4 * lightK); }
    },
  };
}

// ---------------------------------------------------------------- Gold coins
// Heaps of real coins: a gold mound under thousands of tilted metal coins (one draw call each), lit by the
// braziers and the arena's env probe. Same places and sizes as the heaps in scripts/blender/build_arena.py.
const PILES = [[-5.6, 3.2, 1.3, 0.55, 220], [-6.6, 5.6, 1.0, 0.4, 150], [5.8, 3.6, 1.4, 0.6, 240], [6.4, 6.6, 0.9, 0.35, 120],
  [-4.2, 9.5, 0.9, 0.3, 90], [4.6, 10.5, 1.0, 0.35, 100], [-2.6, 18.6, 1.1, 0.4, 120], [2.8, 18.8, 1.2, 0.45, 140]];
function coinPiles(scene, B, mirrorMeshes) {
  const rnd = seeded(91);
  // Coins painted overlapping each other cover the heap; the 3D coins on top give relief and glints
  const coinTex = paint(B, scene, 'coinHeap', 512, 512, (g, n) => {
    const r = seeded(5);
    g.fillStyle = '#3a2108'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i++) {
      const x = r() * n, y = r() * n, rad = 11 + r() * 6, squash = 0.45 + r() * 0.55, turn = r() * Math.PI;
      const tone = 0.75 + r() * 0.35;
      for (const [dx, dy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) {
        if (x + dx < -rad || x + dx > n + rad || y + dy < -rad || y + dy > n + rad) continue;
        g.save(); g.translate(x + dx, y + dy); g.rotate(turn); g.scale(1, squash);
        g.fillStyle = 'rgba(25,12,2,0.55)'; g.beginPath(); g.arc(1.5, 2.5, rad, 0, Math.PI * 2); g.fill();
        const gr = g.createLinearGradient(-rad, -rad, rad, rad);
        gr.addColorStop(0, `rgb(${255 * tone | 0},${222 * tone | 0},${120 * tone | 0})`);
        gr.addColorStop(0.5, `rgb(${214 * tone | 0},${150 * tone | 0},${52 * tone | 0})`);
        gr.addColorStop(1, `rgb(${130 * tone | 0},${78 * tone | 0},${22 * tone | 0})`);
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rad, 0, Math.PI * 2); g.fill();
        g.strokeStyle = `rgba(255,236,170,${0.5 * tone})`; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, rad - 2.5, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = 'rgba(90,50,10,0.45)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, rad * 0.45, 0, Math.PI * 2); g.stroke();
        g.restore();
      }
    }
  });
  coinTex.hasAlpha = false;
  coinTex.wrapU = coinTex.wrapV = B.Texture.WRAP_ADDRESSMODE;
  const bed = new B.StandardMaterial('coinBed', scene);
  bed.diffuseTexture = coinTex; bed.emissiveTexture = coinTex; coinTex.level = 1;
  bed.emissiveColor = B.Color3.Black(); bed.diffuseColor = new B.Color3(0.9, 0.82, 0.7);
  bed.specularColor = new B.Color3(1, 0.82, 0.45); bed.specularPower = 38; bed.maxSimultaneousLights = 6;
  const glowTex = coinTex.clone(); glowTex.level = 0.32; bed.emissiveTexture = glowTex;
  const gold = new B.StandardMaterial('coinGold', scene);
  gold.diffuseColor = new B.Color3(0.86, 0.56, 0.17); gold.emissiveColor = new B.Color3(0.24, 0.13, 0.03);
  gold.specularColor = new B.Color3(1, 0.86, 0.52); gold.specularPower = 70; gold.maxSimultaneousLights = 6;
  // heap profile: steep top, wide skirt
  // same dome as the baked heap (scripts/blender/build_arena.py coin_pile), a little larger so it covers it
  const height = (r, R, h) => h * Math.pow(Math.max(0, 1 - (r / R) ** 2), 0.625);
  const coin = B.MeshBuilder.CreateCylinder('coin', { diameter: 0.085, height: 0.011, tessellation: 12 }, scene);
  coin.material = gold; coin.isPickable = false;
  const all = [], few = [];
  const m = new B.Matrix(), q = new B.Quaternion(), scale = new B.Vector3(1, 1, 1), at = new B.Vector3();
  const put = (x, y, z, tiltX, tiltZ, spin, list) => {
    B.Quaternion.FromEulerAnglesToRef(tiltX, spin, tiltZ, q);
    at.set(x, y, z);
    B.Matrix.ComposeToRef(scale, q, at, m);
    for (let i = 0; i < 16; i++) list.push(m.m[i]);
  };
  const mounds = [];
  for (const [px, pz, R0, h0, n] of PILES) {
    const R = R0 * 1.1, h = h0 * 1.1 + 0.03;
    const shape = [];
    for (let i = 0; i <= 16; i++) { const r = R * i / 16; shape.push(new B.Vector3(r, height(r, R, h) * 0.97, 0)); }
    const mound = B.MeshBuilder.CreateLathe('coinBed', { shape, tessellation: 40, closed: false }, scene);
    mound.position.set(px, 0, pz); mound.material = bed; mound.isPickable = false;
    // one painted coin is about as big as a real one: tile the texture by the heap's size
    const uv = mound.getVerticesData(B.VertexBuffer.UVKind);
    for (let i = 0; i < uv.length; i += 2) { uv[i] *= 2 * Math.PI * R / 0.55; uv[i + 1] *= (R + h) / 0.55; }
    mound.setVerticesData(B.VertexBuffer.UVKind, uv);
    mound.scaling.z = 1 + rnd() * 0.08;
    mounds.push(mound);
    const count = n * 4;
    for (let i = 0; i < count; i++) {
      const r = R * Math.sqrt(rnd()) * 1.02, a = rnd() * Math.PI * 2;
      const slope = Math.atan((height(Math.max(0, r - 0.05), R, h) - height(r + 0.05, R, h)) / 0.1);
      const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r * mound.scaling.z;
      // lean down the slope, plus a little disorder
      const lean = slope * (0.75 + rnd() * 0.5) + (rnd() - 0.5) * 0.6;
      const list = i % 2 ? few : all;
      put(x, height(r, R, h) + 0.004, z, Math.sin(a) * lean, -Math.cos(a) * lean, rnd() * 6.3, list);
    }
    // stray coins on the floor around the heap, some on their edge
    for (let i = 0; i < 26; i++) {
      const r = R * (1 + rnd() * 0.9), a = rnd() * Math.PI * 2, edge = rnd() < 0.15;
      put(px + Math.cos(a) * r, edge ? 0.043 : 0.006, pz + Math.sin(a) * r, edge ? Math.PI / 2 : (rnd() - 0.5) * 0.2, 0, rnd() * 6.3, rnd() < 0.5 ? all : few);
    }
  }
  const half = new Float32Array(all), rest = new Float32Array(few);
  const full = new Float32Array(all.length + few.length); full.set(half); full.set(rest, half.length);
  coin.thinInstanceSetBuffer('matrix', full, 16, true);
  coin.alwaysSelectAsActiveMesh = true;
  for (const mesh of mounds) { mesh.freezeWorldMatrix(); mirrorMeshes.push(mesh); }
  let level = -1;
  return {
    // Low: half the coins, none in the floor reflection
    detail(q) {
      if (q === level) return;
      level = q;
      coin.thinInstanceSetBuffer('matrix', q > 0 ? full : half, 16, true);
      const i = mirrorMeshes.indexOf(coin);
      if (q > 1 && i < 0) mirrorMeshes.push(coin);
      if (q <= 1 && i >= 0) mirrorMeshes.splice(i, 1);
    },
  };
}
