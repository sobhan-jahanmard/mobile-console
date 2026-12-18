// Shared by the encoder, phone and cable renderer. Telegraphs use simulation
// time; moving particles keep flowing during hit stop without spawning twice.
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
      mat.emissiveColor = m === rim ? new B.Color3(1.65,.35,3) : new B.Color3(.012,.003,.026);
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
  const last = ['', ''];
  return s => {
    for (const root of portals) root.setEnabled(false);
    s.p.forEach((p, i) => {
      const other = s.p[1-i], t = p.t, d = p.f, x = p.x, age = fire.frame();
      const key = `${p.st}:${p.mv}:${t}`, fresh = key !== last[i];
      last[i] = key;
      if (p.st === 'portal') {
        rift(0,x,.055,Math.min(1,(34-t)/7),age);
        if (t > 6 && t < 23) rift(1,x,3.2,Math.sin(Math.PI*(t-6)/17),age);
      }
      if (p.st === 'getup') {
        if (p.ch === 'frost') {
          if (fresh && t === 3) for (let j = 0; j < 5; j++) ice.spike(x + (j - 2) * .22, Math.sin(j * 2.1) * .25, .35 + (j % 2) * .2, .12, (j - 2) * .15, .35);
          if (t < 12) ice.chill(x, .2, 0, .5, 8);
        } else if (p.ch === 'shadow') {
          const k = Math.sin(Math.PI * Math.min(1, t / 22));
          for (let j = 0; j < 6; j++) {
            const a = j * 1.05 + age * .12;
            fire.flame('shade', x + Math.cos(a) * .45, .05 + k * .2, Math.sin(a) * .3, 0, j % 2 ? -1 : 1, 0, .7 + k * .6, 0, .25, 0, age + j * 9, 1.1, j % 2);
          }
          fire.lamp(1, x, .6, -.3, 1.6 * k, 'violet');
        } else if (fresh && t === 2) fire.puff(x, .2, .8);
        return;
      }
      if (p.st !== 'atk' || p.ch === 'ember') return;
      const frost = p.ch === 'frost';
      const target = x + d * Math.min(6.2, Math.abs(x - other.x));
      if (s.cin?.a === i) {
        const u = s.cin.t;
        if (frost) {
          if (fresh && u % 4 === 0) ice.spike(other.x + Math.cos(u)*.47, Math.sin(u)*.35, .45+u/64, .21, .35*Math.cos(u), .5);
          ice.chill(other.x,1,0,.6,15);
        } else {
          rift(0,other.x,.055,1,age);
          fire.darkbolt(other.x + Math.cos(u*.14)*.55,.4 + (u%32)/20, Math.sin(u*.14)*.45,d,u,.65,1);
        }
        return;
      }
      if (p.mv === 'portal' && t < 35 && other.st !== 'portal') rift(0,target,.055,Math.min(1,t/21),age);
      if (p.mv === 'glacier' && fresh && t >= 17 && t < 30) {
        ice.spike(target + Math.sin(t)*.42, Math.cos(t)*.33, .9 + .8*Math.sin((t-17)*.24), .22, .38*Math.sin(t), .6);
        ice.chill(target,.25,0,.6,10);
      }
      if ((p.mv === 'tether' || p.mv === 'harpoon') && t >= 9 && t < 37) {
        const length = Math.min(Math.abs(other.x-x), Math.max(.4,(t-13)*.66)) * Math.min(1,(37-t)/9);
        for (let j=0; j<5; j++) {
          const px = x + d * (.28 + length*j/5), y = 1.24 + Math.sin(age*.27+j)*.075;
          if (frost) ice.dart(px,y,-.16,d,.29+length*.14,age+j,.35);
          else fire.flame('shade',px,y,-.14,d,.05,0,.8+length*.1,0,.1,0,age+j*6,1.2,j%2);
        }
      }
      if ((p.mv === 'gust' || p.mv === 'veil') && t >= 8 && t < 31) {
        const k = Math.min(1,(t-8)/7,(31-t)/5);
        for (let j=0;j<5;j++) {
          const px=x+d*(.45+j*.42)*k;
          if (frost) ice.dart(px,1.18+Math.sin(age+j)*.11,-.18,d,.55*k,age+j,k);
          else fire.flame('shade',px,1.1,-.15,d,.08,0,1.55*k,0,.2,0,age+j*7,1.25,j%2);
        }
      }
      if (p.mv === 'spire' && fresh && t < 15) ice.spike(x+d*.52, -.1, .45+t*.095, .17, d*.22, .3);
      if ((p.mv === 'eclipse' || p.mv === 'rush') && t < 25) {
        fire.flame('shade',x,p.y+.5,-.08,-d,.35,0,2,0,.3,0,age,1.25,false);
        fire.lamp(1,x,p.y+.85,-.25,1.85,'violet');
      }
    });
  };
}
