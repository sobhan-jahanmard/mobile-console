// Shared by the encoder, phone and cable renderer. Telegraphs use simulation
// time; moving particles keep flowing during hit stop without spawning twice.
import { GRABS, middleOf, onPath } from './grabs.js';

export function createElements(B, scene, fire, ice) {
  const portals = [0, 1].map(i => {
    const root = new B.TransformNode('rift' + i, scene);
    const rim = B.MeshBuilder.CreateTorus('rim', { diameter:1.6, thickness:.047, tessellation:48 }, scene);
    const hole = B.MeshBuilder.CreateDisc('void', { radius:.8, tessellation:48 }, scene);
    hole.rotation.x = Math.PI / 2;
    for (const m of [rim, hole]) {
      m.parent = root;
      const mat = m.material = new B.StandardMaterial(m.name, scene);
      mat.disableLighting = true;
      mat.backFaceCulling = false;
      mat.emissiveColor = m === rim ? new B.Color3(.62,.2,1.7) : new B.Color3(.012,.003,.026);
    }
    root.setEnabled(false);
    return root;
  });
  function rift(i, x, y, k, t) {
    const root = portals[i];
    root.setEnabled(true);
    root.position.set(x, y, 0);
    root.scaling.set(k, k, .72 * k);
    for (let j = 0; j < 9; j++) {
      const a = j * .698 + t * .065;
      fire.flame('shade', x + .69 * Math.cos(a) * k, y, .51 * Math.sin(a) * k, 0, i ? -1 : 1, 0,
        k * .62, -.24 * Math.sin(a), 0, 0, t + j * 11, .85, j % 2);
    }
    fire.lamp(1,x,y+.3,-.33,2.3*k,'violet');
  }
  // Ground decals stay in world space and fade before the recovery ends.
  function groundMark(magic) {
    const mesh = B.MeshBuilder.CreateGround(magic?'turquoise':'fracture',{width:2,height:2},scene);
    const mat = mesh.material = new B.StandardMaterial(mesh.name,scene);
    const tex = new B.DynamicTexture(mesh.name,512,scene,true);
    const ctx=tex.getContext();
    tex.hasAlpha=true;
    mat.diffuseTexture=tex;
    mat.useAlphaFromDiffuseTexture=true;
    mat.disableLighting=true;
    mat.emissiveTexture=tex;
    mat.emissiveColor.set(1,1,1);
    mat.disableDepthWrite=true;
    mat.zOffset=-3;
    if(magic){
      // Draw the lettering as strokes so it doesn't depend on phone fonts.
      const glyphs = [
        'M0 25V-25L14 -12L0 0L15 23','M-12 -23L10 0L-12 23M10 0V-24',
        'M0 25V-24M-14 -10L0 -24L14 -10','M-12 -24L12 24M12 -24L-12 24',
        'M0 24V-25M0 -8L14 -21M0 5L14 -7','M-13 24V-24L13 0V-24M13 0V24',
        'M-12 -24V24M12 -24V24M-12 -10L12 10','M0 -24L13 -7L-12 24M0 -24L-13 -7L12 24',
        'M-13 -15L0 0L13 -15M0 0V24M0 0V-25','M-12 24V-24L13 -9V24',
      ].map(path=>new Path2D(path));
      ctx.translate(256,256);
      ctx.shadowColor='#00bfae'; ctx.shadowBlur=9;
      ctx.strokeStyle='#4ec8ba';
      for(const r of [155,226,233]){
        ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.lineWidth=r===226?3:2;ctx.stroke();
      }
      ctx.strokeStyle='#85f2d8'; ctx.lineWidth=5; ctx.lineJoin='round';
      for(let j=0;j<24;j++){
        ctx.save();ctx.rotate(j*Math.PI/12);ctx.translate(0,-190);
        ctx.stroke(glyphs[(j*7+Math.floor(j/6))%glyphs.length]);ctx.restore();
      }
      ctx.scale(2.7,2.7);
      ctx.lineWidth=2;
      ctx.stroke(new Path2D('M0 -43V43M-22 -22L0 0L22 -22M-22 22L0 0L22 22M0 -43L14 -28L0 -13L-14 -28Z'));
      mat.alphaMode=B.Constants.ALPHA_ADD;
    }else{
      function split(x,y,a,w,n){
        for(let j=0;j<n;j++){
          const k=w*(1-j/n);
          a+=Math.sin(x*4+y*19)*.59;
          const u=x+Math.cos(a)*21,v=y+Math.sin(a)*21;
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
          ctx.strokeStyle='#eba365';ctx.lineWidth=k+3;ctx.stroke();
          ctx.strokeStyle='#040201';ctx.lineWidth=k;ctx.stroke();
          if(n>5 && (j===2 || j===5)) split(u,v,a+(j===2?.81:-.93),k*.48,3);
          x=u;y=v;
        }
      }
      for(let j=0;j<11;j++) split(256,256,j*.571,8+j%4,7+j%5);
    }
    tex.update(); mesh.isPickable=false; mesh.isVisible=false;
    return mesh;
  }
  const marks=[0,1].map(()=>[groundMark(false),groundMark(true)]);
  const last = ['', ''];
  return s => {
    for (const root of portals) root.setEnabled(false);
    s.p.forEach((p, i) => {
      for(const mesh of marks[i]) mesh.isVisible=false;
      const other = s.p[1-i], t = p.t, d = p.f, x = p.x, age = fire.frame();
      const key = `${p.st}:${p.mv}:${t}`, fresh = key !== last[i];
      last[i] = key;
      fire.hue(p.ch === 'shadow' ? p.sk : other.ch === 'shadow' && p.st === 'portal' && other.sk);
      // Two of Me: he sinks into a rift and comes up out of another one
      const G = p.st === 'throwing' && p.ch === 'shadow' && p.gl === GRABS.shadow.len && GRABS.shadow;
      if (G) {
        const [a0, a1] = G.sink, [b0, b1] = G.rise, open = (t0, t1) => Math.min(1, Math.max(0, (t - t0) / 6)) * Math.min(1, Math.max(0, (t1 - t) / 6));
        if (t > a0 - 4 && t < a1 + 4) rift(0, x, .05, .8 * open(a0 - 4, a1 + 4), age);
        if (t > b0 - 4 && t < b1 + 4) rift(1, middleOf(G, p) + d * onPath(G, 'att', b0)[0], .055, .8 * open(b0 - 4, b1 + 4), age);
      }
      if (p.st === 'portal') {
        rift(0,x,.055,Math.min(1,(34-t)/7),age);
        if (t > 6 && t < 23) rift(1,x,3.2,Math.sin(Math.PI*(t-6)/17),age);
      }
      // بلند شدن (شکلش در rig.js): یخ‌زاد با جهش از زمین یخ می‌پرونه، شبگرد روی انرژی سیاه بلند می‌شه، آتشبان با پشتک تو حلقه‌ی آتش
      if (p.st === 'getup') {
        const sm = (a, b) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
        if (p.ch === 'frost') {
          if (fresh && t === 8) for (let j = 0; j < 9; j++) { const a = j / 9 * 6.283; ice.spike(x + Math.cos(a) * .5, Math.sin(a) * .35, .3 + (j % 3) * .16, .14, Math.cos(a) * .5, .55); }
          if (fresh && t === 17) for (let j = 0; j < 4; j++) ice.spike(x + (j - 1.5) * .3, (j % 2 - .5) * .3, .16, .1, (j - 1.5) * .3, .35);
          if (t > 6 && t < 20) ice.chill(x, .25, 0, .7, 10);
        } else if (p.ch === 'shadow') {
          const k = t < 15 ? sm(2, 8) : 1 - sm(20, 30), up = t < 15 ? .95 * sm(3, 15) : .95 * (1 - sm(15, 30)), flat = 1 - sm(13, 25);
          for (let j = 0; j < 7; j++) {
            // زیر بدن خوابیده دود بالا میاد؛ وقتی راست شد، زیر پاها جمع می‌شه
            const px = x + (j - 3) * .26 * flat - d * .15 * flat, a = j * 1.7 + age * .09;
            fire.flame('shade', px, .02, Math.sin(a) * .22, 0, 1, 0, (.55 + up * .9) * k, 0, .1, 0, age * 1.3 + j * 13, 1.2 * k, j & 1);
          }
          fire.lamp(1, x, .4 + up * .5, -.3, 2.2 * k, 'violet');
        } else {
          // حلقه‌ی آتش دور کمر، هم‌پای چرخش
          const k = p.pn ? 0 : sm(3, 7) * (1 - sm(18, 23)), rise = .55 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 5) / 16)));
          for (let j = 0; j < 10 && k > .02; j++) {
            const a = j / 10 * 6.283 + t * .35 * d, cx = x + Math.cos(a) * .7, cy = .78 + rise + Math.sin(a) * .7;
            fire.flame('torch', cx, Math.max(.05, cy), -.05, -Math.sin(a) * d, Math.cos(a), 0, .55 * k, 0, .15, 0, age * 1.2 + j * 9, 1.1 * k, j & 1);
          }
          if (k > .02) fire.lamp(1, x, .9 + rise, -.4, 6 * k);
          if (fresh && (t === 3 || t === 21)) fire.puff(x, .2, t === 3 ? .9 : .7);
        }
        return;
      }
      if (p.st !== 'atk' || p.ch === 'ember' || p.ch === 'dancer') return;
      if (p.ch === 'kratos') {
        const magic=p.mv==='ground';
        if(magic || p.mv==='crush'){
          const age=t-(magic?16:23);
          const k=Math.min(1,(age+1)/6,(32-age)/12);
          if(k>0){
            const mesh=marks[i][+magic], size=Math.min(1,(age+1)/6);
            mesh.isVisible=true;
            mesh.position.set(x+d*(magic ? .75+size*.73 : .36),.035,0);
            mesh.scaling.set((magic ? 1.42 : 1.18)*size,1,(magic ? 1.42 : 1.02)*size);
            mesh.material.alpha=magic ? k*.62 : k;
            if(magic) fire.lamp(i,mesh.position.x,.24,0,.35*k,true);
          }
        }
        return;
      }
      const frost = p.ch === 'frost';
      const target = x + d * Math.min(6.2, Math.abs(x - other.x));
      if (s.cin?.a === i) {                        // finisher: effects in cinema.js, here only Shadow's rifts
        const u = s.cin.t;
        if (!frost && u > 32 && u < 72) rift(0,other.x,.055,Math.min(1,(u-32)/10,(72-u)/8),age);
        if (!frost && u > 54 && u < 86) rift(1,other.x,3.5,Math.min(1,(u-54)/7,(86-u)/8),age);
        return;
      }
      if (p.mv === 'portal' && t < 35 && other.st !== 'portal') rift(0,target,.055,Math.min(1,t/21),age);
      if (p.mv === 'glacier' && fresh && t >= 17 && t < 30) {
        ice.spike(target + Math.sin(t)*.42, Math.cos(t)*.33, .9 + .8*Math.sin((t-17)*.24), .22, .38*Math.sin(t), .6);
        ice.chill(target,.25,0,.6,10);
      }
      if (p.mv === 'tether' && t >= 9 && t < 37) {
        const length = Math.min(Math.abs(other.x-x), Math.max(.4,(t-13)*.66)) * Math.min(1,(37-t)/9);
        for (let j=0; j<5; j++) {
          const px = x + d * (.28 + length*j/5), y = 1.24 + Math.sin(age*.27+j)*.075;
          if (frost) ice.dart(px,y,-.16,d,.29+length*.14,age+j,.35);
          else fire.flame('shade',px,y,-.14,d,.05,0,.8+length*.1,0,.1,0,age+j*6,1.2,j%2);
        }
      }
      if (p.mv === 'gust' && t >= 8 && t < 31) {
        const k = Math.min(1,(t-8)/7,(31-t)/5);
        for (let j=0;j<5;j++) {
          const px=x+d*(.45+j*.42)*k;
          if (frost) ice.dart(px,1.18+Math.sin(age+j)*.11,-.18,d,.55*k,age+j,k);
          else fire.flame('shade',px,1.1,-.15,d,.08,0,1.55*k,0,.2,0,age+j*7,1.25,j%2);
        }
      }
      if (p.mv === 'spire' && fresh && t < 15) ice.spike(x+d*.52, -.1, .45+t*.095, .17, d*.22, .3);
      if ((p.mv === 'eclipse' || p.mv === 'dive') && t < 38) {
        fire.flame('shade',x,p.y+.5,-.08,-d,.35,0,2,0,.3,0,age,1.25,false);
        fire.lamp(1,x,p.y+.85,-.25,1.85,'violet');
      }
      // یخ خزنده: دست روی زمین، سرما دورش
      if (p.mv === 'creep' && t >= 12 && t < 26) ice.chill(x + d * .5, .15, 0, .4, 8);
      // شیرجه‌ی تبر یخی: تبر تو دست شکل می‌گیره
      if (p.mv === 'airaxe' && t < 10) ice.chill(x + d * .3, p.y + 1.4, 0, .2, 6);
    });
  };
}
