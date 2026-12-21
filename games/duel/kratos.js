import { defineKind, clamp, smooth, withParents } from './rig.js';

// Shipped with the app, independent of the downloadable catalog.
export async function loadKratos() {
  const read = async file => {
    const response = await fetch('/games/duel/assets/spartan/' + file);
    if (!response.ok) throw Error(file + ' ' + response.status);
    return file.endsWith('.json') ? response.json() : response.arrayBuffer();
  };
  const [glb, anim, bin, props] = await Promise.all(['north.glb','combat.json','combat.bin','weapons.bin'].map(read));
  return { glb, anim, bin, weapons: new Float32Array(props) };
}

const moves = {
  jab:'jab', cross:'cross', kick:'front_kick', round:'roundhouse', upper:'uppercut', cjab:'crouch_jab',
  gutcut:'gut_slash', risesword:'rising_axe', shin:'shin_strike', sweep:'sweep', overaxe:'overhead_axe',
  stepkick:'advancing_knee', pushkick:'push_kick', lowkick:'low_kick', qlow:'low_cut', dashatk:'dash_attack',
  apunch:'air_punch', astab:'air_slash', akick:'air_kick', spin:'air_spin', wakeBlade:'wake_axe', wakeLow:'wake_sweep',
  jab2:'spartan_fury', hook:'spartan_fury', knee:'knee_breaker', crossJab:'gods_wrath', emberFist:'gods_wrath',
  wrath:'titan_crusher', cutkick:'chaos_combo', cutjab:'chaos_combo', cutkick2:'spartan_kick', axe2:'axe_massacre',
  axe3:'axe_massacre', cinder:'double_impact', sky1:'sky_destroyer', sky2:'sky_destroyer',
  throw:'spartan_punishment', lash:'twin_chain_pull', recall:'leviathan_return', chop:'executioner',
  blades:'blades_of_chaos', whirl:'chaos_cyclone', ground:'frozen_ground', trip:'chain_trip', charge:'spartan_charge',
  crush:'earth_crusher', rising:'rising_chaos', airaxe:'aerial_execution', grapple:'aerial_grapple',
};
const atk = {};
for (const [move, name] of Object.entries(moves)) {
  atk[move] = { clip:'kr_' + name, map(m, c) {
    if (move === 'recall') return [[0,0],[15,30],[30,60],[45,90],[62,122]];
    if (move === 'lash') return [[0,0],[12,15],[23,25],[36,47],[56,86]];
    if (move === 'whirl') return [[0,0],[18,18],[34,34],[40,51],[70,92]];
    if (move === 'throw') return [[0,0],[m.s,7],[m.s+m.a+m.r,0]];
    const part = ['jab2','crossJab','cutkick','axe2','sky1','cinder'].includes(move) ? 1 :
      ['hook','knee','emberFist','wrath','cutjab','cutkick2','axe3','sky2'].includes(move) ? 2 : 0;
    const hit = c.hits[part];
    return [[0,part ? c.hits[part-1]+6 : 0],[m.s,hit],[m.s+m.a,hit+4],[m.s+m.a+(m.r||20),c.len]];
  }};
}
function pose(s, cin) {
  if (cin) return cin.mine ? { id:'kr_spartan_rage', f:96+cin.t, b:3 } : null;
  if (s.st === 'atk' && s.mv === 'ult') {
    const t=s.t;
    const f=t<24 ? t*56/24 : t<64 ? 60+(t-24)%26 : 87+Math.min(1,(t-64)/20)*19;
    return { id:'kr_spartan_rage', f, b:3 };
  }
  const loop={walkF:['advance',44],walkB:['retreat',50],block:['guard',60],cblock:['low_guard',60]};
  if (Object.hasOwn(loop,s.st)) return {id:'kr_'+loop[s.st][0], f:s.t%loop[s.st][1], b:4};
  if (s.st==='intro') return {id:'kr_entrance',f:Math.min(95,s.t*1.55),b:0};
  if (s.st==='getup' && !s.pn) return {id:'kr_get_up',f:Math.min(30,s.t),b:4};
}

export const kratosKind = (fire, data) => defineKind('kratos', {
  body:'KratosBody', tint:'#9ec6ff', atk, pose, idle:'kr_ready', intro:'kr_entrance',
  win:'kr_triumph', throwing:'kr_spartan_punishment', holdFrom:8, thrown:'rx20_grabbed', airTime:43,
  look: ctx => weapons(ctx,fire,data.weapons),
});

function weapons({ B, scene, N, lib }, fire, samples) {
  const props = [N.K_Axe,N.K_Left,N.K_Right];
  const hands = [N.hand_l,N.hand_r];
  const parents = withParents(N,['hand_l','hand_r']);
  const link = B.MeshBuilder.CreateTorus('Twin chains',{diameter:.054,thickness:.014,tessellation:8},scene);
  link.material = new B.StandardMaterial('Bronze links',scene);
  link.material.diffuseColor.set(.36,.18,.08);
  link.material.emissiveColor.set(.37,.085,.01);
  link.alwaysSelectAsActiveMesh=true;
  link.isPickable=false;
  const matrices=new Float32Array(176*16);
  link.thinInstanceSetBuffer('matrix',matrices,16,false);
  link.isVisible=false;
  const q=new B.Quaternion(), end=new B.Quaternion(), mat=new B.Matrix(), pos=new B.Vector3();
  const scale=new B.Vector3(1.55,1,.85), offset=new B.Vector3();
  let count=0;
  function chain(start,finish,time) {
    const d=finish.subtract(start), n=Math.min(88,Math.ceil(d.length()/.065));
    if (n<3) return;
    const yaw=Math.atan2(-d.z,d.x), pitch=Math.atan2(d.y,Math.hypot(d.z,d.x));
    for(let i=0;i<n;i++){
      const u=(i+.5)/n;
      B.Vector3.LerpToRef(start,finish,u,pos);
      pos.y-=.046*Math.sin(Math.PI*u);
      B.Quaternion.RotationYawPitchRollToRef(yaw,(i%2)*Math.PI/2,pitch,q);
      B.Matrix.ComposeToRef(scale,q,pos,mat);
      mat.copyToArray(matrices,16*count++);
      if(i%3===1) fire.flame('torch',pos.x,pos.y,pos.z,0,1,0,.19+.12*Math.sin(i*1.7+time*.24),-.045,0,0,time+i,.44,false);
    }
  }
  return { meshes:[link], release(){link.isVisible=false;}, update({s,clip,hidden,index,dist}){
    link.isVisible=false;
    if(hidden || !clip) return;
    const c=lib.CLIPS[clip.id], active=clip.id.startsWith('kr_');
    const frame=active ? clamp(clip.f,0,c.len) : 0;
    const sample=active ? c : lib.CLIPS.kr_ready;
    const t=frame/2, a=Math.floor(t), b=Math.min(a+1,sample.n-1), time=fire.frame();
    count=0;
    for (const n of parents) n.computeWorldMatrix(true);
    for(let i=0;i<3;i++){
      const obj=props[i], j=21*(sample.o+a)+i*7, k=21*(sample.o+b)+i*7;
      const p=obj.position;
      B.Vector3.FromArrayToRef(samples,j,p);
      B.Vector3.FromArrayToRef(samples,k,pos);
      B.Vector3.LerpToRef(p,pos,t-a,p);
      B.Quaternion.FromArrayToRef(samples,j+3,q);
      B.Quaternion.FromArrayToRef(samples,k+3,end);
      obj.rotationQuaternion ??= B.Quaternion.Identity();
      B.Quaternion.SlerpToRef(q,end,t-a,obj.rotationQuaternion);
      const hook=i && ['pull','trip','dive'].includes(c.mode);
      if(hook){
        const w=smooth((frame-15)/10)*(1-smooth((frame-35)/14));
        p.z+=(Math.min(c.mode==='pull'?5:3,Math.max(.8,dist))-(c.mode==='pull'?3.25-2.37*smooth((frame-30)/17):2.81))*w;
      }
      if(!i && c.mode==='throw' && frame>=30 && frame<=90)
        p.z=.6+3.6*Math.sin(Math.PI*(frame-30)/60)**1.2;
      obj.computeWorldMatrix(true);
      const hand=i && hands[i-1].getAbsolutePosition();
      if((hook && frame>15 && frame<53) || (i && ['cross','whirl'].includes(c.mode))) chain(hand,obj.getAbsolutePosition(),time);
      if (!i && c.mode==='throw' && frame>=30 && frame<=90) {
        for(let j=1;j<=5;j++){
          const u=clamp((frame-30-j*1.4)/60,0,1);
          const x=s.x+s.f*(.6+3.6*Math.sin(Math.PI*u)**1.2);
          fire.flame('cold',x,1.33+.18*Math.sin(2*Math.PI*u),0,0,1,0,.54-j*.044,0,0,0,time+j*8,.7-j*.1,false);
        }
      }
      const rage=c.mode==='rage' && frame>108;
      const cold=!i && ['throw','chop','axe','airaxe','frozen','sky','victory','intro'].includes(c.mode);
      if(cold || (i && (rage || hook || ['blade','cross','rise','whirl','airblade'].includes(c.mode)))){
        offset.set(cold?-.23:0,cold?.25:0,cold?0:.35);
        const v=rage?hand:B.Vector3.TransformCoordinates(offset,obj.getWorldMatrix());
        fire.flame(cold?'cold':'torch',v.x,v.y,v.z,0,1,0,cold?.63:.42,0,0,0,time+i*17,1,false);
        fire.lamp(index,v.x,v.y,v.z,.75,cold);
      }
    }
    if(count){link.thinInstanceCount=count; link.thinInstanceBufferUpdated('matrix');link.isVisible=true;}
  }};
}
