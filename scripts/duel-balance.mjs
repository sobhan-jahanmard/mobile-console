// Balance check: two bots with the same reflexes play whole matches of Clash of Elements, no graphics.
// node scripts/duel-balance.mjs [matches per reaction time] [details]      prints how often each fighter wins against each other one
// ONLY='arash,dancer': only that pair (run the pairs side by side, one process each). SEED=3: other matches than the usual ones
// Bots read the opponent 10 to 22 frames late, block about half of what they see and know both move lists.
import { createSim, moveData, PROJ } from '../games/duel/sim.js';
let seed = +process.env.SEED || 7; const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed ^ (seed >>> 15)) % 1e6 / 1e6; };
const P1=1,P2=2,K1=4,K2=8,BL=16,TH=32,PW=64;
const pick = (o) => { let s = 0; for (const [w] of o) s += w; let k = R() * s; for (const [w, v] of o) if ((k -= w) <= 0) return v; return o[o.length-1][1]; };
// a script: [frames, buttons, x(+ = towards), y]
const BF=(b)=>[[2,0,-1],[2,0,0],[2,0,1],[2,b,1]], DF=(b)=>[[3,0,0,1],[2,0,1,1],[2,0,1],[2,b,1]], DB=(b)=>[[3,0,0,1],[2,0,-1,1],[2,0,-1],[2,b,-1]];
const DU=[[3,0,0,1],[2],[2,0,0,-1],[2]];
const str=(...p)=>p.flatMap(([b,w])=>[[2,b],[w]]);
const K={
 ember:{
  far:(d)=>[[d>2.4?.9:.3,DF(P1)],[d>2?1.5:.6,BF(P1)],[d<3.6?1.6:.2,BF(P2)],[d<5.6?1:.1,DF(K1)],[d<2.2?1:0,DB(P1)],[6,[[14,0,1]]],[1.2,[[2,0,1],[2],[2,0,1],[8]]],[d<2.6?1:0,[[3,0,1,-1],[18],[2,K1],[16],[2,P1],[9],[2,P2]]],[.8,[[10,0,-1]]],[1.5,[[14,BL]]]],
  mid:(d)=>[[d<1.5?1.8:0,[[2,K2],[16],[2,K1]]],[d<1.7?1.3:0,[[2,K1,1]]],[1.2,DB(P1)],[1.1,BF(P2)],[d<1.4?1.2:0,[[2,K1],[13],[2,K1],[13],[2,P2]]],[d<1.4?1:0,[[2,K2,-1]]],[d<1.35?1:0,[[3,0,0,1],[2,K1,0,1],[11],[2,P2]]],[.8,BF(P1)],[.6,DF(P1)],[4.5,[[8,0,1]]],[.8,[[8,0,-1]]],[1,[[3,0,1,-1],[16],[2,K1],[16],[2,P1],[9],[2,P2]]],[2,[[14,BL]]]],
  close:()=>[[2.5,str([P1,7],[P1,8],[P2,0])],[2,str([P2,10],[P1,8],[K2,0])],[1.6,str([P2,10],[P2,10],[K1,0])],[1.4,str([K1,12],[K1,11],[P2,0])],[1.1,[[3,0,0,1],[2,P1,0,1],[8],[2,P2]]],[1,[[2,K2,1],[10],[2,P2],[10],[2,P2]]],[.9,[[2,K2,-1]]],[.9,[[2,P2,-1]]],[.6,[[2,P2,1]]],[2,[[2,TH]]],[.6,DB(K2)],[1,[[8,0,-1]]],[2.6,[[14,BL]]],[1.6,[[14,BL,0,1]]]],
  aa:DF(P2), punish:(d)=>d<1.05?str([P1,7],[P1,8],[K1,0]):d<1.4?[[2,K2],[16],[2,K1]]:d<2.8?BF(P2):BF(P1),
 },
 frost:{
  far:(d)=>[[d>2?2.4:1.2,DF(P1)],[d<3.2?1:0,BF(K1)],[.9,DB(P1)],[.9,DF(K2)],[.7,DB(P2)],[6,[[14,0,1]]],[d<2.6?1.3:0,[[3,0,1,-1],[18],[2,K2],[16],[2,P1],[9],[2,P2]]],[1,[[10,0,-1]]],[1.5,[[14,BL]]]],
  mid:(d)=>[[1,BF(K1)],[d<1.5?1.8:0,[[2,K2]]],[d<1.4?1.4:0,[[2,P1,-1],[13],[2,K2],[18],[2,K1]]],[d<1.3?.8:0,[[2,P2,1],[22],[2,K2]]],[d<1.3?.6:0,[[2,K1,-1],[12],[2,P2],[12],[2,P1]]],[d<1.4?1:0,[[3,0,0,1],[2,K2,0,1]]],[1.2,DF(P2)],[.7,DF(P1)],[.6,DF(K2)],[4,[[8,0,1]]],[1,[[8,0,-1]]],[1.2,[[3,0,1,-1],[16],[2,K2],[16],[2,P1],[9],[2,P2]]],[2,[[14,BL]]]],
  close:()=>[[2,str([P1,7],[P1,8],[K2,0])],[2.5,str([P1,7],[P2,15],[K2,0])],[2,str([P2,14],[K2,0])],[1.5,str([K1,11],[K1,12],[K2,0])],[1,[[3,0,0,1],[2,K2,0,1]]],[1,[[2,P2,-1]]],[2,[[2,TH]]],[.6,DF(P2)],[1.5,[[8,0,-1]]],[3,[[14,BL]]],[2,[[14,BL,0,1]]]],
  aa:DB(K1), punish:(d,me,op)=>d<1.05?str([P1,7],[P2,15],[K2,0]):op.st==='frozen'?(d<1.4?str([P2,14],[K2,0]):[[Math.min(16,Math.ceil((d-.95)/.04)),0,1]]):d<1.45?[[2,K2]]:d<3?BF(K1):DF(P1),
 },
 dancer:{
  far:(d)=>[[d>3?.9:.3,DF(P1)],[d<3.2?1.2:.1,BF(P1)],[d<4?.6:.2,DB(P1)],[d<2.8?1:0,BF(P2)],[6,[[14,0,1]]],[d<2.6?1.3:0,[[3,0,1,-1],[18],[2,K2],[16],[2,P1],[9],[2,P2]]],[1,[[10,0,-1]]],[1.5,[[14,BL]]]],
  mid:(d)=>[[d<1.7?1.4:.3,DF(K1)],[1.3,BF(P2)],[d<1.4?1.6:0,[[2,P1,-1],[14],[2,K2],[14],[2,K1]]],[d<1.4?1.1:0,[[2,P2,1],[22],[2,P1],[8],[2,P1]]],[d<1.5?1:0,[[2,K1,1],[17],[2,K2]]],[.7,DB(P1)],[4,[[8,0,1]]],[1,[[8,0,-1]]],[1,[[3,0,1,-1],[16],[2,K2],[16],[2,P1],[9],[2,P2]]],[1.2,[[14,BL]]],[1.6,[[14,BL,0,1]]]],
  close:()=>[[2.5,str([P1,7],[P2,11],[K2,0])],[2,str([P2,10],[P1,8],[P2,0])],[1.5,str([K1,11],[K1,12],[P2,0])],[1.2,[[2,K2,1],[13],[2,P2],[9],[2,P2]]],[1,[[3,0,0,1],[2,K2,0,1],[12],[2,K2]]],[2,[[2,TH]]],[1,[[2,P2,-1]]],[.6,DF(K2)],[1.5,[[8,0,-1]]],[3,[[14,BL]]],[2,[[14,BL,0,1]]]],
  aa:DB(P2), punish:(d)=>d<1.05?str([P1,7],[P2,11],[K2,0]):d<1.6?BF(P2):d<2.2?DF(K1):d<3.4?BF(P1):DF(P1),
 },
 kaveh:{
  far:(d)=>[[d<3.1?1.2:0,DF(P2)],[d<3.8?2:.6,BF(P2)],[d>2.4?2:.4,DF(P1)],[7,[[14,0,1]]],[d<2.6?1.3:0,[[3,0,1,-1],[18],[2,P2],[16],[2,P1],[9],[2,P2]]],[.7,[[10,0,-1]]],[1.5,[[14,BL]]]],
  mid:(d)=>[[1.1,BF(P1)],[.6,DF(P2)],[1.1,BF(P2)],[d<1.5?1.3:0,[[2,P2,1],[24],[2,P2]]],[d<1.4?1.6:0,[[2,P1,-1],[13],[2,P1],[13],[2,P1]]],[d<1.5?1:0,[[2,K1,1],[16],[2,K2]]],[d<1.4?1:0,[[2,K1,-1],[13],[2,P2]]],[d<1.4?1:0,[[3,0,0,1],[2,K1,0,1]]],[4,[[8,0,1]]],[1,[[8,0,-1]]],[1,[[3,0,1,-1],[16],[2,P2],[16],[2,P1],[9],[2,P2]]],[2,[[14,BL]]]],
  close:()=>[[2.5,str([P1,8],[P1,8],[P2,0])],[2,str([P2,11],[P1,8],[P2,0])],[1.5,str([P1,8],[P2,11],[P2,0])],[1.2,str([K1,13],[K2,0])],[1.2,[[3,0,0,1],[2,K1,0,1]]],[1,[[3,0,0,1],[2,K2,0,1]]],[2,[[2,TH]]],[.8,[[2,K2,1]]],[.6,DF(K2)],[1,[[8,0,-1]]],[2.5,[[14,BL]]],[1.5,[[14,BL,0,1]]]],
  aa:DB(P2), punish:(d)=>d<1.05?str([P1,8],[P2,11],[P2,0]):d<1.5?[[2,P1,-1],[13],[2,P1],[13],[2,P1]]:d<3.2?BF(P2):DF(P1),
 },
 zahhak:{
  far:(d)=>[[d>2.4?1:.4,DF(P1)],[d<2.9?2.4:0,DB(P1)],[d<4?1.2:.2,BF(P1)],[d<5.4?2.2:.3,DF(P2)],[d<3.3?1.4:0,DF(K1)],[6,[[14,0,1]]],[d<2.6?1.1:0,[[3,0,1,-1],[18],[2,P2],[16],[2,P1],[9],[2,P2]]],[1.2,[[10,0,-1]]],[1.5,[[14,BL]]]],
  mid:(d)=>[[d<1.75?2.6:0,[[2,P1,-1],[17],[2,P1],[13],[2,K2]]],[1.4,DB(P1)],[.5,DF(P1)],[d<1.5?1.1:0,[[2,K2]]],[1.2,BF(P1)],[.9,DF(K1)],[d<1.75?1.2:0,BF(P2)],[d<1.4?1.1:0,[[2,P2,1],[22],[2,P2]]],[3,[[8,0,1]]],[1.6,[[8,0,-1]]],[1,[[3,0,1,-1],[16],[2,P2],[16],[2,P1],[9],[2,P2]]],[2,[[14,BL]]]],
  close:()=>[[2.5,str([P1,7],[P1,8],[P2,0])],[2,str([P1,7],[P2,13],[K2,0])],[1.6,str([P2,13],[P1,0])],[1.2,str([K1,12],[K2,0])],[1.2,[[2,K1,-1],[14],[2,P1]]],[1,[[3,0,0,1],[2,K2,0,1]]],[2,[[2,TH]]],[.9,[[2,P2,-1]]],[1.5,[[8,0,-1]]],[2.5,[[14,BL]]],[1.5,[[14,BL,0,1]]]],
  aa:DB(P2), punish:(d)=>d<1.05?str([P1,7],[P2,13],[K2,0]):d<1.7?[[2,P1,-1],[17],[2,P1],[13],[2,K2]]:d<2.8?DB(P1):d<4?BF(P1):DF(P2),
 },
 rostam:{
  far:(d)=>[[d>2.6?1.6:.2,DF(P1)],[d<3.4?2:0,DB(P2)],[d<3.6?2:.5,BF(P1)],[d<2.4?1:0,BF(P2)],[7,[[14,0,1]]],[d<2.7?1.2:0,[[3,0,1,-1],[18],[2,P2],[16],[2,P1],[9],[2,P2]]],[.8,[[10,0,-1]]],[1.5,[[14,BL]]]],
  mid:(d)=>[[d<1.8?2:0,[[2,P2],[16],[2,P1]]],[d<1.8?1.6:0,[[2,P1,-1],[16],[2,P1],[17],[2,K2]]],[1.2,DB(P2)],[d<1.5?1:0,[[2,P1,1]]],[1.1,BF(P2)],[1.1,DF(K1)],[1,BF(P1)],[d<1.8?1.2:0,[[2,P2,1],[26],[2,P2]]],[.7,DB(P1)],[4,[[8,0,1]]],[1,[[8,0,-1]]],[.9,[[3,0,1,-1],[16],[2,P2],[16],[2,P1],[9],[2,P2]]],[2,[[14,BL]]]],
  close:()=>[[2.5,str([P1,8],[P1,10],[P2,0])],[2,str([P1,8],[P2,14],[K2,0])],[1.3,str([K1,13],[K2,0])],[1.1,[[2,K1,-1],[14],[2,P2]]],[1,DF(K1)],[.8,[[3,0,0,1],[2,P2,0,1]]],[2.2,[[2,TH]]],[.8,[[2,P2,1]]],[1,[[2,P1,1]]],[1,[[8,0,-1]]],[2.5,[[14,BL]]],[1.5,[[14,BL,0,1]]]],
  aa:DF(P2), punish:(d)=>d<1.05?str([P1,8],[P2,14],[K2,0]):d<1.8?[[2,P2],[16],[2,P1]]:d<2.6?BF(P1):DB(P2),
 },
 sohrab:{
  far:(d)=>[[d<3.6?2.2:0,DF(P1)],[d<3.2?1.6:.4,BF(P1)],[d<2.2?1:0,DB(P1)],[6,[[14,0,1]]],[d<2.8?1.2:0,[[3,0,1,-1],[18],[2,P2],[16],[2,P1],[9],[2,P2]]],[1.2,[[10,0,-1]]],[1.5,[[14,BL]]]],
  mid:(d)=>[[d<2?2.6:0,[[2,P1,-1],[13],[2,P1],[12],[2,P1]]],[d<1.6?1.6:0,[[2,P2],[12],[2,P2]]],[1,BF(P1)],[.8,DF(P1)],[.9,DF(K1)],[.7,DB(P1)],[d<1.8?1:0,[[2,P2,1],[22],[2,P2]]],[.6,BF(P2)],[3,[[8,0,1]]],[1.8,[[8,0,-1]]],[.9,[[3,0,1,-1],[16],[2,P2],[16],[2,P1],[9],[2,P2]]],[2,[[14,BL]]]],
  close:()=>[[2.5,str([P1,7],[P1,9],[P2,0])],[2,str([P1,7],[P2,12],[K2,0])],[1.3,str([K1,11],[K2,0])],[1.2,[[2,K1,-1],[12],[2,P2]]],[1.2,[[2,K2,1],[14],[2,P1],[12],[2,P1]]],[1,[[3,0,0,1],[2,K1,0,1]]],[2,[[2,TH]]],[.8,DB(P1)],[1.6,[[8,0,-1]]],[2.6,[[14,BL]]],[1.6,[[14,BL,0,1]]]],
  aa:DF(P2), punish:(d)=>d<1.05?str([P1,7],[P2,12],[K2,0]):d<1.9?[[2,P1,-1],[13],[2,P1],[12],[2,P1]]:d<2.8?BF(P1):DF(P1),
 },
 arash:{
  far:(d)=>[[d>2.2?2:.9,DF(P1)],[d>2.4?1.3:.4,DF(K1)],[d>3?1.1:0,BF(P2)],[d<4.3?1.3:.3,DB(P1)],[d<3?1:.2,BF(P1)],[3.5,[[14,0,1]]],[d<2.8?.8:0,[[3,0,1,-1],[18],[2,P2],[16],[2,P1],[9],[2,P2]]],[1.8,[[10,0,-1]]],[1.5,[[14,BL]]]],
  mid:(d)=>[[d<1.4?2:0,[[2,P1,-1],[14],[2,P1],[12],[2,P2]]],[1.5,DB(K2)],[1,BF(P1)],[.9,DF(P1)],[.7,DF(K1)],[d<1.35?.9:0,[[2,P2,1],[22],[2,P2]]],[2.5,[[8,0,1]]],[2.4,[[8,0,-1]]],[.7,[[3,0,1,-1],[7],[3,0,0,1],[2,0,-1,1],[2,0,-1],[2,K1,-1]]],[.7,[[3,0,1,-1],[16],[2,P2],[16],[2,P1],[9],[2,P2]]],[2,[[14,BL]]]],
  close:()=>[[2.5,str([P1,7],[P1,9],[P2,0])],[2,str([P1,7],[P2,12],[K2,0])],[1.3,str([K1,11],[K2,0])],[1.2,[[2,K1,-1],[14],[2,P2]]],[1,[[2,K2,1],[14],[2,P1],[12],[2,P2]]],[1,[[3,0,0,1],[2,K1,0,1]]],[2,[[2,TH]]],[1.4,DB(K2)],[1.6,[[8,0,-1]]],[2.6,[[14,BL]]],[1.6,[[14,BL,0,1]]]],
  aa:DF(P2), punish:(d)=>d<1.05?str([P1,7],[P2,12],[K2,0]):d<1.4?[[2,P1,-1],[14],[2,P1],[12],[2,P2]]:d<2.8?BF(P1):DF(P1),
 },
 hashashin:{
  far:(d)=>[[d>2.2?1.1:.5,DF(P1)],[d<3.4?1.8:.3,BF(P1)],[d<3.2?1.2:.2,DB(P1)],[d<2.9?1.1:.1,DB(K2)],[d<2.6?.8:0,DF(K1)],[6,[[14,0,1]]],[d<2.8?1.2:0,[[3,0,1,-1],[18],[2,P2],[16],[2,P1],[9],[2,P2]]],[1,[[10,0,-1]]],[1.5,[[14,BL]]]],
  mid:(d)=>[[d<1.4?1.8:0,[[2,K1],[13],[2,K1],[13],[2,K2]]],[d<1.4?1.2:0,[[2,K2,1]]],[d<1.5?1.2:0,[[2,K1,1],[16],[2,K2]]],[1.1,BF(P2)],[.9,BF(P1)],[.9,DF(K1)],[1,DB(P1)],[.8,DB(K2)],[d<1.3?1:0,[[2,P2,1],[24],[2,P1],[9],[2,P1]]],[3.5,[[8,0,1]]],[1.3,[[8,0,-1]]],[.6,[[3,0,1,-1],[7],[3,0,0,1],[2,0,-1,1],[2,0,-1],[2,K1,-1]]],[.9,[[3,0,1,-1],[16],[2,P2],[16],[2,P1],[9],[2,P2]]],[2,[[14,BL]]]],
  close:()=>[[2.5,str([P1,7],[P1,9],[P2,0])],[2,str([P1,7],[P2,12],[K2,0])],[1.5,str([K1,12],[K1,12],[K2,0])],[1.2,[[2,P1,-1],[12],[2,P1],[14],[2,K2]]],[1,[[2,K1,-1],[12],[2,P2]]],[.9,[[2,P2,-1]]],[1,[[3,0,0,1],[2,K1,0,1]]],[2,[[2,TH]]],[.8,DB(P1)],[1.5,[[8,0,-1]]],[2.6,[[14,BL]]],[1.6,[[14,BL,0,1]]]],
  aa:DF(P2), punish:(d)=>d<1.05?str([P1,7],[P2,12],[K2,0]):d<1.4?str([K1,12],[K1,12],[K2,0]):d<2.8?BF(P1):DB(P1),
 },
 shadow:{
  far:(d)=>[[d>1.9?1.8:.9,BF(P1)],[d<5?1.5:.2,BF(P2)],[1,DU],[d<4.2?1:0,DB(P1)],[.7,DB(P2)],[d<5?.9:0,BF(K1)],[6,[[14,0,1]]],[d<2.6?1.3:0,[[3,0,1,-1],[18],[2,K2],[16],[2,P1],[9],[2,P2]]],[1,[[10,0,-1]]],[1.5,[[14,BL]]]],
  mid:(d)=>[[1.1,BF(P2)],[d<1.4?1.5:0,[[2,K2]]],[d<1.5?1.6:0,[[2,P1,-1],[14],[2,P1|K1],[14],[2,P2]]],[d<1.4?1:0,[[3,0,0,1],[2,K2,0,1]]],[d<1.4?.9:0,[[2,K2,1]]],[.9,DB(P1)],[.7,BF(K1)],[.6,DU],[.6,BF(P1)],[4,[[8,0,1]]],[1,[[8,0,-1]]],[1.2,[[3,0,1,-1],[16],[2,K2],[16],[2,P1],[9],[2,P2]]],[2,[[14,BL]]]],
  close:()=>[[2,str([P1,7],[P1,9],[K2,0])],[2.5,str([P1,7],[P1,9],[P2,0])],[2,str([P2,13],[P1,14],[P2,0])],[1.5,str([K1,12],[K2,0])],[1,[[3,0,0,1],[2,K2,0,1]]],[1,[[2,P2,-1]]],[2,[[2,TH]]],[1.5,[[8,0,-1]]],[3,[[14,BL]]],[2,[[14,BL,0,1]]]],
  aa:DB(K2), punish:(d)=>d<1.05?str([P1,7],[P1,9],[K2,0]):d<1.4?[[2,K2]]:d<3.8?BF(P2):pick([[1,DU],[1,DB(P1)]]),
 }};
// every fighter has the same finisher, and every bot spends it on a rival who is open
const punish=(d,me,op)=>(me.m>=200&&d<2.6?[[2,PW]]:K[me.ch].punish(d,me,op)).map((a)=>[...a]);
// what flies: most see how it has to be met (low: guard crouching, not to be blocked: duck), one in five gets it wrong
// in: frames until it arrives. They decide once for each thing that flies and stay with it until it is past
const answer=(P,eta)=>{ const n=Math.min(60,Math.round(eta)+8), jump=[[Math.max(1,n-24),BL],[3,0,1,-1],[16]], block=[[n,BL]], duck=[[n,0,0,1]]; return P.unblock?pick([[3,duck],[1,jump],[1,block]]):P.h==='low'?pick([[3,[[n,BL,0,1]]],[1,jump],[1,block]]):pick([[3,block],[1,jump],[1,duck]]); };
function bot(id, react, guardP){ let q=[],hist=[],seen='',met=0,age=0;
 return (s)=>{ hist.push(s); if(hist.length>react+1) hist.shift(); const i=s.p[0].i===undefined?id:id; const me=s.p[i], opNow=s.p[1-i], old=hist[0], op=old.p[1-i], d=Math.abs(me.x-opNow.x);
  const free=['idle','walkF','walkB','crouch','block','cblock'].includes(me.st);
  if(q.length&&!free&&!['atk','jump','prejump','land'].includes(me.st)) q=[];
  // reactions interrupt plans while free
  if(free){ const m=op.st==='atk'?moveData(op.ch,op.mv):null, key=op.st==='atk'?op.mv+Math.floor(old.n===undefined?0:0)+(op.t<5?'a':'b'):op.st;
   if(key!==seen){ seen=key;
    if(m&&op.t<(m.s+(m.a||0))&&!m.proj){ const od=Math.abs(me.x-op.x); const rr=(m.reach?m.reach[1]:1)+(m.vx?m.vx*.2:0)+(m.near||0)+.4; if(m.h==='air'||op.y>.3){ if(R()<.35) q=K[me.ch].aa.map(a=>[...a]); else if(R()<guardP) q=[[20,BL]]; } else if(od<rr&&R()<guardP){ q=[[m.s+(m.a||0)-op.t+4,BL,0,m.h==='low'?(R()<.65?1:0):m.h==='mid'||m.h==='high'?(R()<.3?1:0):0]]; } }
    // a bow that is drawn or a hand that throws can be seen: as many of these are blocked as of the blows, some are ducked or jumped
    else if(m?.proj&&op.t<m.s&&d>1.2){ if(R()<guardP) q=pick([[PROJ[m.proj].unblock?0:3,[[m.s-op.t+16,BL,0,PROJ[m.proj].h==='low'?1:0]]],[PROJ[m.proj].h==='high'?1.5:0,[[m.s-op.t+12,0,0,1]]],[PROJ[m.proj].h==='low'?1.5:0,[[Math.max(1,m.s-op.t-6)],[3,0,1,-1],[16]]]]); }
    else if(op.st==='jump'&&d<2.2&&R()<.4) q=K[me.ch].aa.map(a=>[...a]);
    else if((m&&op.t>=m.s+(m.a||0)&&(m.r||0)>=18&&R()<.6)||op.st==='recoil'||(op.st==='frozen'&&R()<.9)) q=punish(d,me,op); }
   if(opNow.st==='frozen'&&!q.length&&hist.length>react&&op.st==='frozen') q=punish(d,me,op);
   const pr=old.pr.find(p=>p.o!==i); if(!pr||pr.a<age) met=0; age=pr?pr.a:0;
   if(pr&&!met&&Math.abs(pr.x-me.x)<3&&Math.sign(me.x-pr.x)===pr.f&&R()<.175){ met=1; q=answer(PROJ[pr.k],Math.abs(pr.x-me.x)/PROJ[pr.k].speed*60); }
   // nobody stays away from an archer: one time in four they run in or jump in instead of trading shots with him
   if(!q.length&&opNow.ch==='arash'&&d>1.9&&opNow.st!=='down'&&opNow.st!=='getup'&&R()<.25) q=pick([[3,[[2,0,1],[2],[2,0,1],[14,0,1]]],[1.2,[[3,0,1,-1],[18],[2,P2],[16],[2,P1],[9],[2,P2]]],[1.5,[[8,BL],[16,0,1]]]]);
   if(!q.length){ const k=K[me.ch]; q=pick(opNow.st==='down'||opNow.st==='getup'?[[2,[[8]]],[1,[[6,0,1]]],[1,[[10,BL]]]]:d>1.9?k.far(d,opNow):d>1.05?k.mid(d,opNow):k.close()).map(a=>[...a]); if(R()<.35) q.unshift([Math.ceil(R()*10)]); } }
  if(!q.length) return {x:0,y:0,b:0}; const [,b=0,x=0,y=0]=q[0]; if(--q[0][0]<=0) q.shift(); return {x:x*me.f,y,b}; }; }
// the numbers of a move can be tried out without touching the game: TRY='shadow.strike.dmg=8,proj.arrow.dmg=5' node scripts/duel-balance.mjs
for (const q of (process.env.TRY || '').split(',').filter(Boolean)) { const [k, v] = q.split("="), [ch, mv, f, n] = k.split("."), o = ch === "proj" ? PROJ[mv] : moveData(ch, mv); if (n) o[f][n] = +v; else o[f] = +v; }
export function play(A,B,react=15,guardP=.55,stat){ const s=createSim({players:[{id:'a',name:'a',color:'#fff',ch:A},{id:'b',name:'b',color:'#fff',ch:B}]}); const ba=bot(0,react,guardP),bb=bot(1,react,guardP); let hp=[100,100],pm=['',''],f=0;
 for(;f<60*600;f++){ const q=s.snapshot(); const r=s.step(1/60,q.ph==='fight'?{a:ba(q),b:bb(q)}:{}); const n=s.snapshot(); n.p.forEach((p,i)=>{ const o=n.p[1-i]; if(p.hp<hp[i]-.01&&stat){ const k=o.ch+':'+(o.st==='atk'?o.mv:o.st); stat[k]??=[0,0]; stat[k][0]++; stat[k][1]+=hp[i]-p.hp; } hp[i]=p.hp; if(stat&&p.st==='atk'&&p.mv+''!==pm[i]){ (stat['use '+p.ch+':'+p.mv]??=[0,0])[0]++; } pm[i]=p.st==='atk'?p.mv:''; }); if(n.ph==='over'||n.ph==='end'||(r&&r.done)||n.ph==='matchEnd') return {w:n.p.map(p=>p.s),f,n}; }
 return {w:[0,0],f,n:s.snapshot()}; }
const N = +process.argv[2] || 300, stat = {};
for (const [A, B] of [['frost', 'ember'], ['shadow', 'ember'], ['shadow', 'frost'], ['dancer', 'ember'], ['dancer', 'frost'], ['dancer', 'shadow'], ['kaveh', 'ember'], ['kaveh', 'frost'], ['kaveh', 'shadow'], ['kaveh', 'dancer'], ['zahhak', 'ember'], ['zahhak', 'frost'], ['zahhak', 'shadow'], ['zahhak', 'dancer'], ['zahhak', 'kaveh'], ['rostam', 'ember'], ['rostam', 'frost'], ['rostam', 'shadow'], ['rostam', 'dancer'], ['rostam', 'kaveh'], ['rostam', 'zahhak'], ['sohrab', 'ember'], ['sohrab', 'frost'], ['sohrab', 'shadow'], ['sohrab', 'dancer'], ['sohrab', 'kaveh'], ['sohrab', 'zahhak'], ['sohrab', 'rostam'], ...['ember', 'frost', 'shadow', 'dancer', 'kaveh', 'zahhak', 'rostam', 'sohrab'].map((o) => ['arash', o]), ...['ember', 'frost', 'shadow', 'dancer', 'kaveh', 'zahhak', 'rostam', 'sohrab', 'arash'].map((o) => ['hashashin', o])].filter((p) => !process.env.ONLY || process.env.ONLY.split(',').every((q) => p.includes(q)))) {
  const by = [];
  let won = 0;
  for (const react of [10, 12, 15, 18, 22]) {
    let a = 0;
    for (let i = 0; i < N; i++) {
      const swap = i % 2, [x, y] = play(swap ? B : A, swap ? A : B, react, 0.55, stat).w;
      if (swap ? y > x : x > y) a++;
    }
    by.push(`${react}: ${(100 * a / N).toFixed(0)}%`); won += a;
  }
  console.log(`${A} ${(100 * won / N / 5).toFixed(1)}%  ${B} ${(100 - 100 * won / N / 5).toFixed(1)}%   (${A} by reaction frames ${by.join(', ')})`);
}
if (process.argv[3]) for (const k of Object.keys(stat).filter((k) => !k.startsWith('use')).sort((x, y) => stat[y][1] - stat[x][1])) console.log(k.padEnd(20), 'hits', stat[k][0], 'damage', stat[k][1].toFixed(0), 'used', (stat['use ' + k] || [0])[0]);
