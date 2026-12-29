// node tests/ops.mjs <page> [name filter, several with |] [easy|normal|hard] [commander delay, seconds: 0 or a list 0,1,2]
// Plays the operations 05-17 with careful scripted commanders: every advertised way must win and one plain mistake must
// lose. TRACE=1 prints the battle every 15 seconds. The blind rush lives in rush.mjs.
import { open, start } from './harness.mjs';
import { LIB, TACTICS } from './commander.mjs';
const [page, filter = '', level = 'normal', delays = '0'] = process.argv.slice(2);

// Head in front of the first truck, tail behind the last one.
const ESCORT = `const C=Ct.cars();if(C.length){const s=C.slice().sort((a,b)=>b.leg-a.leg||(a.order&&b.order?Math.hypot(a.x-a.order.x,a.y-a.order.y)-Math.hypot(b.x-b.order.x,b.y-b.order.y):0)),lead=s[0],rear=s.at(-1),q=lead.order||lead,k=Math.hypot(q.x-lead.x,q.y-lead.y)||1,j=Math.min(6,k),m=Ct.raid(rear.x,rear.y,13),h=Ct.raid(lead.x,lead.y,12);if(h)K.go(head,h.x,h.y,3);else Ct.form(head,lead.x+(q.x-lead.x)/k*j,lead.y+(q.y-lead.y)/k*j,{gap:2.2});if(m)K.go(tail,m.x,m.y,3);else Ct.form(tail,rear.x,rear.y+1.5,{gap:2.2})}`;
const D = `const d=state.mission.echo;`;
const CASES = [
  // ---- 05 ----
  ['05 north first', 4, 620, 1, `${D}Ct.sapper();K.buy();const A=entity(d.ids.A),B=entity(d.ids.B),h=Ct.team('h','rifle'),a=Ct.team('a','*');Ct.join('h',3);Ct.guard(Ct.team('h',''),40,88,16);
   if(Ct.eng().length&&!window.z){Ct.follow(Ct.eng(),Ct.l.a>=2?54:36,Ct.l.a>=2?53:92)}
   if(A.team!==0){if(Ct.walk('a',a,[[42,82],[47,64],[52,52],[62,50]]))Ct.cap(A)}else{Ct.join('g',5);const g=Ct.team('g','');Ct.guard(g,66,51,12,{gap:2.3});Ct.join('a',14);const a=Ct.team('a','');if(B.team!==0){if(a.length<9&&!window.off&&!Ct.l.b)Ct.guard(a,62,53,12);else if((window.off=1)&&a.length<4){window.off=0;Ct.l.b=0}else if(Ct.walk('b',a,[[79,58],[88,67],[96,80],[103,88]]))Ct.cap(B);else Ct.follow(Ct.eng().slice(0,1),Ct.l.b>=2?88:66,Ct.l.b>=2?68:52)}else Ct.guard(a,104,90,13)}`],
  ['05 quarry first', 4, 620, 1, `${D}Ct.sapper();K.buy();const A=entity(d.ids.A),B=entity(d.ids.B),h=Ct.team('h','rifle'),a=Ct.team('a','*');Ct.join('h',3);Ct.guard(Ct.team('h',''),40,88,16);
   if(B.team!==0){Ct.follow(Ct.eng(),Ct.l.a>=3?96:Ct.l.a>=2?70:36,Ct.l.a>=3?111:Ct.l.a>=2?117:92);if(Ct.walk('a',a,[[45,110],[67,117],[90,114],[106,104],[104,94]]))Ct.cap(B)}else{Ct.join('g',5);Ct.guard(Ct.team('g',''),104,90,12,{gap:2.3});if(A.team!==0){if(Ct.walk('b',a,[[96,80],[88,68],[80,58],[69,51]]))Ct.cap(A);else Ct.follow(Ct.eng().slice(0,1),Ct.l.b>=2?86:102,Ct.l.b>=2?66:92)}else Ct.guard(a,66,51,13)}`],
  // ---- 06 ----
  ['06 causeway', 5, 545, 1, `${D}const e=Ct.eng(),n=k=>entity(d.ids[k]),head=Ct.team('a','tank tank mech rocket scout rifle hover'),tail=Ct.team('b','*');
   if(n('A').team!==0){if(Ct.walk('a',head,[[30,98],[44,90],[55,76],[61,74]]))Ct.cap(n('A'));else Ct.follow(e.slice(0,2),40,93)}
   if(n('B').team!==0){if(Ct.walk('b',tail,[[30,99],[44,107],[60,111],[64,97]])){const g=e[2]||e[1]||e[0];if(g&&!(g.order&&Math.hypot(g.order.x-66,g.order.y-92)<1)){g.hold=false;g.order={kind:'move',x:66,y:92};g.path=[];g.repath=0}}else Ct.follow(e.slice(2),36,102)}
   if(n('A').team===0&&n('B').team===0){const c=Ct.cars(),to=(u,x,y)=>{if(!u.order||Math.hypot(u.order.x-x,u.order.y-y)>1){u.hold=false;u.order={kind:'move',x,y};u.path=[];u.repath=0}};
    if(!Ct.l.t){Ct.guard(head,66,75,10);const q=c.find(u=>u.y>82);if(q)to(q,63,79);if(q)Ct.form(tail,q.x+2,q.y);else Ct.walk('t',tail,[[64,79]])}
    else{const f=[...head,...tail];const at=Ct.l.c||0;if(at<6)Ct.walk('c',f,[[74,74],[82,72],[89,68],[92,66],[99,75],[109,82]],{part:.5,r:7});else Ct.guard(f,109,82,12);for(const u of c)if(at>=5)to(u,112,82);else if(at>=2){const p=[[74,74],[82,72],[88,69]][at-2];to(u,p[0],p[1])}}}`],
  ['06 village', 5, 545, 1, `${D}const e=Ct.eng(),n=k=>entity(d.ids[k]),head=Ct.team('a','tank tank mech rocket scout rifle hover'),tail=Ct.team('b','*');
   if(n('B').team!==0){if(Ct.walk('b',tail,[[30,99],[44,107],[60,111],[64,97]])){const g=e[0];if(g&&!(g.order&&Math.hypot(g.order.x-66,g.order.y-92)<1)){g.hold=false;g.order={kind:'move',x:66,y:92};g.path=[];g.repath=0}}}else if(!window.go)Ct.guard(tail,66,96,12);
   if(n('C').team!==0){if(Ct.walk('a',head,[[31,99],[45,108],[62,113],[76,112],[82,109]])){const g=e.at(-1);if(g&&!(g.order&&Math.hypot(g.order.x-82,g.order.y-109)<1)){g.hold=false;g.order={kind:'move',x:82,y:109};g.path=[];g.repath=0}}}
   if(!Ct.l.a||Ct.l.a<4)Ct.follow(e,Ct.l.a>=3?56:34,Ct.l.a>=3?111:101);
   if(n('B').team===0&&n('C').team===0){const c=Ct.cars();if(Ct.walk('c',head,[[90,104],[98,100],[104,93],[110,84]]))window.go=1;if((Ct.l.c||0)>=2)for(const u of c)if(!u.order){u.hold=false;u.order={kind:'move',x:112,y:82};u.path=[];u.repath=0}if(window.go)Ct.guard(head,109,83,12);if((Ct.l.c||0)>=2&&c[0]){const q=c[c.length-1],m=Ct.raid(q.x,q.y,13);m?K.go(tail,m.x,m.y,3):Ct.form(tail,q.x,q.y)}}`],
  // ---- 07 ----
  ['07 north gate', 6, 905, 1, `${D}Ct.sapper();K.buy();const h=Ct.team('h','rifle rocket'),a=Ct.team('a','*');Ct.join('h',4);Ct.guard(Ct.team('h',''),46,64,17);const f=Ct.join('a',14);
   if(Ct.up('P1')){if(Ct.walk('a',f,[[49,54],[52,43],[62,41],[70,38]]))Ct.raze(f,d.ids.P1)}else if(Ct.up('P2')){if(Ct.walk('b',f,[[78,50],[84,60],[88,72],[90,79]]))Ct.raze(f,d.ids.P2)}else{const t=entity(d.ids.T);if(d.phase===2)Ct.guard(f,109,43,14);else if(Ct.walk('c',f,[[92,74],[104,66],[107,55],[109,44]]))Ct.cap(t);Ct.follow(Ct.eng().filter(u=>u.order?.kind!=='captureBuilding'),Ct.l.c>=3?107:Ct.l.c>=1?90:44,Ct.l.c>=3?56:Ct.l.c>=1?76:66)}`],
  ['07 tunnel, burn', 6, 905, 1, `${D}Ct.sapper();K.buy();const h=Ct.team('h','rifle rocket'),a=Ct.team('a','*');Ct.join('h',4);Ct.guard(Ct.team('h',''),46,64,17);const f=Ct.join('a',14);
   if(Ct.up('P2')){if(Ct.walk('a',f,[[44,84],[52,94],[62,97],[74,97],[87,90]]))Ct.raze(f,d.ids.P2)}else if(Ct.up('P1')){if(Ct.walk('b',f,[[88,72],[80,54],[76,43]]))Ct.raze(f,d.ids.P1)}else if(Ct.walk('c',f,[[84,42],[96,42],[105,41]]))Ct.raze(f,d.ids.T,{safe:5})`],
  // ---- 08 ----
  ['08 west and south', 7, 365, 1, `${D}const o=Ct.team('o','scout'),a=Ct.team('a','tank rocket rifle scout'),b=Ct.team('b','*'),n=Ct.n;if(state.time<70)Ct.walk('o',o,[[34,92],[49,90]],{hurry:1});else Ct.form(o,20,95);if(d.phase===2){Ct.form(a,20,97,{gap:2});Ct.form(b,18,100,{gap:2})}else{if(n('tA')<8){if(Ct.walk('a',a,[[32,93],[34,78],[43,69],[52,63]]))Ct.form(a,54,62)}else Ct.walk('a2',a,[[43,70],[33,80],[20,97]]);if(n('tB')<8){if(Ct.walk('b',b,[[28,106],[48,112],[68,111],[82,106],[85,96]]))Ct.form(b,84,94)}else Ct.walk('b2',b,[[82,106],[66,111],[46,112],[21,100]])}`],
  ['08 west and old road', 7, 365, 1, `${D}const a=Ct.team('a','tank rocket rifle'),b=Ct.team('b','*'),n=Ct.n;if(d.phase===2){Ct.form(a,20,97,{gap:2});Ct.form(b,18,100,{gap:2})}else{if(n('tA')<8){if(Ct.walk('a',a,[[32,93],[34,78],[43,69],[52,63]]))Ct.form(a,54,62)}else Ct.walk('a2',a,[[43,70],[33,80],[20,97]]);if(n('tC')<8){if(Ct.walk('b',b,[[16,76],[26,44],[46,38],[64,46],[82,46],[94,43]]))Ct.form(b,95,43)}else Ct.walk('b2',b,[[64,47],[46,38],[25,44],[18,94]])}`],
  ['08 no action', 7, 370, -1, ``],
  // ---- 09 ----
  ['09 close two', 8, 330, 1, `${D}const n=Ct.n,a=Ct.team('a','tank tank rocket scout rifle'),b=Ct.team('b','rocket hover'),c=Ct.team('c','*'),e=Ct.eng();const run=(d.lists.run||[]).map(entity).filter(u=>u&&u.hp>0&&!u.evacuated),q=run[0];
   if(!n('points'))Ct.walk('a',a,[[52,64],[68,64],[79,63]],{hurry:0});if(!n('bridge')){Ct.walk('b',b,[[44,33],[58,31]]);Ct.follow(e.slice(0,1),Ct.l.b>=1?62:44,Ct.l.b>=1?31:34)}
   const all=[...(n('points')?a:[]),...(n('bridge')?b:[]),...c],near=run.find(u=>u.x<92&&all.some(v=>Math.hypot(u.x-v.x,u.y-v.y)<15));if(near)K.hit(all.filter(v=>Math.hypot(near.x-v.x,near.y-v.y)<15),near.id);else Ct.form(all,66,97)`],
  ['09 three pickets', 8, 330, 1, `${D}const n=Ct.n,a=Ct.team('a','tank rocket scout rifle'),b=Ct.team('b','tank rocket hover'),c=Ct.team('c','*');const run=(d.lists.run||[]).map(entity).filter(u=>u&&u.hp>0&&!u.evacuated);
   for(const [l,x,y]of [[a,66,63],[b,64,32],[c,66,97]]){const q=run.find(u=>l.some(v=>Math.hypot(u.x-v.x,u.y-v.y)<14));if(q)K.hit(l,q.id);else Ct.form(l,x,y)}`],
  ['09 no action', 8, 330, -1, ``],
  // ---- 10 ----
  ['10 jammer first', 9, 545, 1, `${D}K.buy();const h=Ct.team('h','rocket rifle'),s=Ct.team('s','tank rocket rifle'),a=Ct.team('a','*');Ct.join('h',5);Ct.guard(Ct.team('h',''),40,68,16);Ct.guard(s,66,63,11);if(Ct.up('J')){if(Ct.walk('a',a,[[54,80],[70,96],[84,100],[91,92]]))Ct.raze(a,d.ids.J)}else Ct.guard(a,72,64,16);Ct.join('s',9)`],
  ['10 mast first', 9, 545, 1, `${D}K.buy();const h=Ct.team('h','rocket rifle'),s=Ct.team('s','tank rocket rifle'),a=Ct.team('a','*');Ct.join('h',5);Ct.guard(Ct.team('h',''),40,68,16);Ct.guard(s,66,63,11);if(!Ct.n('mast')){if(Ct.walk('a',a,[[56,56],[72,48],[84,42],[91,40]]))Ct.form(a,92,40,{gap:2})}else if(Ct.up('J')&&a.length>3){if(Ct.walk('b',a,[[80,60],[86,78],[92,88]]))Ct.raze(a,d.ids.J)}else Ct.guard(a,72,62,16);Ct.join('s',9)`],
  ['10 silence', 9, 545, -1, `${D}const f=K.fight();if(d.clock<4&&!window.away)K.go(f,66,62,2.4);else{window.away=1;K.march(f,30,70,5)}`],
  // ---- 11 ----
  ['11 short road', 10, 365, 1, `${D}const head=Ct.team('a','tank tank mech rocket scout rifle'),tail=Ct.team('b','*');if(!d.phase){if(Ct.walk('a',head,[[34,68],[46,62]])&&Ct.walk('a2',tail,[[34,70],[44,64]]))Ct.form(head,50,61)}else if(Ct.up('P')&&state.time<190){Ct.guard(tail,34,68,16);if(Ct.walk('p',head,[[54,58],[60,49]]))Ct.raze(head,d.ids.P)}else{${ESCORT}}`],
  ['11 long road', 10, 365, 1, `${D}const head=Ct.team('a','tank tank mech rocket scout rifle'),tail=Ct.team('b','*');if(!d.phase){Ct.walk('a2',tail,[[28,90]]);if(Ct.walk('a',head,[[30,92],[42,102]]))Ct.form(head,46,103)}else{${ESCORT}}`],
  ['11 no action', 10, 365, -1, ``],
  // ---- 12 ----
  ['12 guns', 11, 420, 1, `${D}const f=Ct.save(Ct.team('a','*'),52,86,.2);if(Ct.walk('a',f,[[50,86],[60,75],[68,66]])){const g=['G0','G2','G1'].find(Ct.up);if(g==='G1'){if(Ct.siege(f,d.ids.G1,78,62));}else if(g)Ct.siege(f,d.ids[g],70,64)}`, 'guns'],
  ['12 reactors', 11, 420, 1, `${D}const a=Ct.team('a','tank tank rocket rifle scout mech'),b=Ct.team('b','*');if(Ct.up('P0')){if(Ct.walk('a',a,[[50,96],[72,98],[90,99]]))Ct.raze(a,d.ids.P0,{safe:6})}if(Ct.up('P1')){if(Ct.walk('b',b,[[45,72],[52,50],[66,35],[74,31]]))Ct.raze(b,d.ids.P1,{safe:6})}`, 'power'],
  ['12 crest', 11, 420, 1, `${D}const f=Ct.team('a','*');if(Ct.walk('a',f,[[45,72],[52,50],[66,36],[72,46]],{part:.5})){if(Ct.up('G0'))Ct.siege(f,d.ids.G0,73,50);else{const m=K.mid(f);if(Ct.foes(84,61,7)>1&&!window.up)Ct.form(f,78,57);else{window.up=1;Ct.form(f,84,62,{gap:1.6,wide:4,march:K.near(f,84,62,3.6)<4&&!Ct.foes(84,62,5)})}}}`, 'crest'],
  ['12 no action', 11, 420, -1, ``],
  // ---- 13 ----
  ['13 pickets', 12, 420, 1, `${D}K.buy();const P=[[38,68],[86,47],[68,94]],G=['rocket rifle','rocket rifle','rocket scout'].map((t,i)=>Ct.team('p'+i,t)),m=Ct.team('m','*');for(const i of [0,1,2])if(Ct.team('p'+i,'').length<3)Ct.join('p'+i,3);Ct.join('m');const M=Ct.team('m','');G.forEach((l,i)=>Ct.guard(Ct.team('p'+i,''),P[i][0],P[i][1],10));const f=Ct.raid(62,66,42);if(f)K.go(M,f.x+(62-f.x)*.2,f.y+(66-f.y)*.2,3);else Ct.form(M,64,66)`],
  ['13 sluice', 12, 420, 1, `${D}K.buy();const P=[[38,68],[86,47],[68,94]],G=['rocket rifle','rocket','rocket scout'].map((t,i)=>Ct.team('p'+i,t)),m=Ct.team('m','*');for(const i of [0,1,2])if(Ct.team('p'+i,'').length<3)Ct.join('p'+i,3);Ct.join('m');const M=Ct.team('m','');G.forEach((l,i)=>Ct.guard(Ct.team('p'+i,''),P[i][0],P[i][1],10));if(!Ct.n('open')&&!Ct.l.no){if(Ct.walk('v',M,[[82,60],[89,71],[97,72]]))Ct.form(M,99,72,{gap:2})}else{const f=Ct.raid(62,66,42);if(f)K.go(M,f.x+(62-f.x)*.2,f.y+(66-f.y)*.2,3);else Ct.form(M,66,66)}`],
  ['13 no action', 12, 420, -1, ``],
  // ---- 14 ----
  ['14 quiet, long road', 13, 425, 1, `${D}const q=Ct.team('q','rifle rifle rocket'),head=Ct.team('a','tank tank mech scout rocket hover'),tail=Ct.team('b','*');if(!d.phase){if(Ct.walk('q',q,[[34,72],[44,78],[45,86]]))Ct.form(q,44,88,{gap:1.6});Ct.walk('h',head,[[36,63]])}else{Ct.team('b','');for(const u of q)if(!Ct.g.b.includes(u.id))Ct.g.b.push(u.id);if(d.phase===1){Ct.walk('t',tail,[[40,64],[48,63]]);if(Ct.walk('a',head,[[47,63],[58,63],[66,76]],{part:.5}))Ct.form(head,67,78,{gap:1.8})}else{${ESCORT}}}`, 'lever'],
  ['14 reactor, short road', 13, 425, 1, `${D}const head=Ct.team('a','tank tank mech scout rocket rocket hover'),tail=Ct.team('b','*');if(!d.phase){Ct.guard(tail,24,63,16);if(Ct.walk('a',head,[[29,58],[29,48],[36,41]]))Ct.raze(head,d.ids.P,{safe:6})}else if(d.phase===1){Ct.walk('t',tail,[[40,64],[48,63]]);if(Ct.walk('b',head,[[36,46],[34,62],[48,63],[58,63],[68,53]],{part:.5}))Ct.form(head,69,52,{gap:1.8})}else{${ESCORT}}`, 'power'],
  ['14 breach', 13, 425, 1, `${D}const head=Ct.team('a','tank tank mech scout rocket rocket hover artillery'),tail=Ct.team('b','*');if(!d.phase){Ct.guard(tail,24,63,16);if(Ct.walk('a',head,[[42,63]]))K.hit(head,(d.lists.gate||[]).find(i=>entity(i)?.hp>0))}else if(d.phase===1){Ct.walk('t',tail,[[40,64],[48,63]]);if(Ct.walk('b',head,[[56,63],[67,54]],{part:.5}))Ct.form(head,69,52,{gap:1.8})}else{${ESCORT}}`, 'breach'],
  ['14 no action', 13, 425, -1, ``],
  // ---- 15 ----
  ['15 iron bridge', 14, 605, 1, `${D}const has=k=>Ct.n('met'+k),b=(d.lists.b||[]).map(entity).filter(u=>u?.hp>0),c=(d.lists.c||[]).map(entity).filter(u=>u?.hp>0),a=Ct.team('a','tank tank scout rocket rifle rifle mech');const F=[...K.own()];const ready=has('b')&&has('c')&&(Ct.n('parts')<=5||F.every(u=>u.hp>u.maxHp*.93)||state.time>250);
   if(!ready){if(!window.z){if(Ct.walk('a',a,[[18,44],[25,62]],{part:.7,hurry:1}))window.z=1}else if(!has('b'))Ct.form(a.filter(u=>u.type!=='scout'),26,92);else Ct.form([...a.filter(u=>u.type!=='scout'),...b].filter(u=>Ct.n('parts')<=0||u.hp<u.maxHp*.95),26,69,{gap:1.7});const s=a.find(u=>u.type==='scout');if(window.z&&!has('c')&&s)K.march([s],60,99,3);if(has('c'))Ct.form(c,27,71,{gap:1.7,march:1})}
   else Ct.walk('z',F,[[42,70],[50,64],[62,48],[72,42],[82,38],[96,41],[108,46],[118,60],[120,77]],{part:.55,r:7})&&K.march(F,120,78,2)`],
  ['15 stone bridge', 14, 605, 1, `${D}const has=k=>Ct.n('met'+k),b=(d.lists.b||[]).map(entity).filter(u=>u?.hp>0),c=(d.lists.c||[]).map(entity).filter(u=>u?.hp>0),a=Ct.team('a','tank tank scout rocket rifle rifle mech');const F=[...K.own()];const ready=has('b')&&has('c')&&(Ct.n('parts')<=5||F.every(u=>u.hp>u.maxHp*.93)||state.time>250);
   if(!ready){if(!window.z){if(Ct.walk('a',a,[[18,44],[25,62]],{part:.7,hurry:1}))window.z=1}else if(!has('b'))Ct.form(a.filter(u=>u.type!=='scout'),26,92);else Ct.form([...a.filter(u=>u.type!=='scout'),...b].filter(u=>Ct.n('parts')<=0||u.hp<u.maxHp*.95),26,69,{gap:1.7});const s=a.find(u=>u.type==='scout');if(window.z&&!has('c')&&s)K.march([s],60,99,3);if(has('c'))Ct.form(c,27,71,{gap:1.7,march:1})}
   else Ct.walk('z',F,[[25,84],[34,103],[56,100],[74,100],[88,101],[95,82],[108,80],[119,78]],{part:.55,r:7})&&K.march(F,120,78,2)`],
  // ---- 16 ----
  ['16 hold', 15, 620, 1, `${D}K.buy();const W=[[40,41],[46,68],[40,96]];const L=['rocket rifle scout','rocket rifle artillery','rocket rifle hover'].map((t,i)=>Ct.team('w'+i,t)),m=Ct.team('m','*');for(const i of [0,1,2])if(Ct.team('w'+i,'').length<4)Ct.join('w'+i,4);Ct.join('m');const M=Ct.team('m','');W.forEach((p,i)=>Ct.guard(Ct.team('w'+i,''),p[0],p[1],11));const f=Ct.raid(42,68,38);if(f)K.go(M,f.x+(40-f.x)*.3,f.y,3);else Ct.form(M,38,68)`],
  ['16 counterstrike', 15, 620, 1, `${D}K.buy();const W=[[40,41],[46,68],[40,96]],CP=[[80,36],[84,68],[80,102]];const L=['rocket rifle scout','rocket rifle artillery','rocket rifle hover'].map((t,i)=>Ct.team('w'+i,t)),m=Ct.team('m','*');for(const i of [0,1,2])if(Ct.team('w'+i,'').length<4)Ct.join('w'+i,4);Ct.join('m');const M=Ct.team('m','');W.forEach((p,i)=>Ct.guard(Ct.team('w'+i,''),p[0],p[1],11));const i=Ct.n('last')-1,f=Ct.raid(42,68,30);if(window.t!=null&&!Ct.up('C'+window.t))window.t=null;const lost=['N','M','S'].findIndex(k=>Ct.n('x'+k));if(lost>=0){window.t=null;K.go(M,W[lost][0],W[lost][1],2)}else {if(window.t==null&&i>=0&&Ct.up('C'+i)&&M.length>8&&!f)window.t=i;if(window.t!=null&&M.length>2){const c=CP[window.t];Ct.raze(M,d.ids['C'+window.t],{safe:5.5})}else if(f)K.go(M,f.x+(40-f.x)*.3,f.y,3);else Ct.form(M,42,68)}`, 'camps'],
  ['16 no action', 15, 560, -1, ``],
  // ---- 17 ----
  ['17 north and south', 16, 460, 1, `${D}const h=Ct.team('h','rocket rifle artillery tank'),a=Ct.team('a','tank tank rocket scout rifle mech'),b=Ct.team('b','*');Ct.guard(h,42,66,17);const C=Ct.cars(),step=(k,l,pts,S,p)=>{const c=C.find(u=>u.lane===S);if(!Ct.n('t'+S)){if(Ct.walk(k,l,pts))Ct.form(l,p[0],p[1],{gap:2})}else if(c){const m=Ct.raid(c.x,c.y,13),q=c.order||c,z=Math.hypot(q.x-c.x,q.y-c.y)||1;m?K.go(l,m.x,m.y,3):Ct.form(l,c.x+(q.x-c.x)/z*Math.min(4,z),c.y+(q.y-c.y)/z*Math.min(4,z),{gap:2.2})}else Ct.form(l,46,62)};step('a',a,[[46,46],[55,32],[66,29],[76,31]],'N',[80,31]);step('b',b,[[45,84],[53,97],[66,100],[76,100]],'S',[80,100])`],
  ['17 one by one', 16, 460, 1, `${D}const h=Ct.team('h','rocket rifle artillery tank rifle'),a=Ct.team('a','*');Ct.guard(h,42,66,17);const C=Ct.cars(),c=C[0];if(c){const m=Ct.raid(c.x,c.y,13),q=c.order||c,z=Math.hypot(q.x-c.x,q.y-c.y)||1;m?K.go(a,m.x,m.y,3):Ct.form(a,c.x+(q.x-c.x)/z*Math.min(4,z),c.y+(q.y-c.y)/z*Math.min(4,z),{gap:2.2})}else if(!Ct.n('tN')){if(Ct.walk('a',a,[[46,46],[55,32],[66,29],[76,31]]))Ct.form(a,80,31,{gap:2})}else if(!Ct.n('tS')){if(Ct.walk('b',a,[[45,84],[53,97],[66,100],[76,100]]))Ct.form(a,80,100,{gap:2})}`],
  ['17 no action', 16, 460, -1, ``],
].filter(c => filter.split('|').some(f => c[0].includes(f)));

const tally = {};
async function play([name, index, limit, want, plan, route, delay]) {
  const g = await open(page, { width: 700, height: 460, quality: 'low', lang: 'uk' });
  try {
    await start(g, `AshCampaign.unlocked=()=>true;document.getElementById('difficulty').value='${level}';startMission(${index});state.paused=true`);
    await g.t(LIB); await g.t(TACTICS);
    const begin = await g.t('K.fight().length');
    let out;
    for (let t = 0; t < limit; t += 15) {
      out = JSON.parse(await g.t(`(()=>{state.paused=false;for(let i=0;i<450&&!state.over;i++){if(i%15===0&&state.time>=${delay}){${/no action/.test(name)?'':'Ct.dodge();'}${plan}}tick(1/30)}const o=state.over;if(!o)state.paused=true;return JSON.stringify({level:state.difficulty,over:o,won:!!state.mission.completed,t:Math.round(state.time),status:Echo.status(state,echoApi),left:K.fight().length,why:state.mission.echo.fail||state.mission.echo.route||'',saved:(()=>{try{Echo.validate(JSON.parse(JSON.stringify(state.mission)),JSON.parse(JSON.stringify(state)));return true}catch(e){return e.message}})(),at:Object.entries(Ct.g).map(([k,l])=>{const v=l.map(entity).filter(u=>u&&u.hp>0),m=K.mid(v);return k+':'+v.length+'@'+Math.round(m.x)+','+Math.round(m.y)}).join(' '),legs:Ct.l,foes:state.units.filter(u=>u.team===1&&u.hp>0).length})})()`));
      if (process.env.TRACE) console.log('   ', name, out.t, out.status, '|', out.at, JSON.stringify(out.legs), 'foes', out.foes);
      if (out.over) break;
    }
    const ok = (out.over ? out.won ? 1 : -1 : 0) === want && out.saved === true && !g.errors.length && (!route || out.why === route) && out.level === level;
    (tally[name] ??= []).push({ win: !!out.won, t: out.t, left: out.left, begin });
    console.log((ok ? 'PASS ' : 'FAIL ') + name.padEnd(22), delay ? '+' + delay + 's' : '', JSON.stringify({ over: out.over, won: out.won, t: out.t, status: out.status, left: out.left + '/' + begin, why: out.why, saved: out.saved }), g.errors.length ? 'ERRORS ' + g.errors.slice(0, 2).map(e => e.split('\n').slice(0, 3).join(' < ')) : '');
  } catch (e) { console.log('FAIL ' + name, String(e).slice(0, 400), g.errors.slice(0, 2)); }
  await g.close();
}
const queue = delays.split(',').flatMap(d => CASES.map(c => [...c.slice(0, 5), c[5], Number(d)]));
await Promise.all(Array.from({ length: +(process.env.JOBS || 4) }, async () => { while (queue.length) await play(queue.shift()); }));
if (delays.includes(',')) for (const [name, r] of Object.entries(tally).filter(([n]) => !/no action|silence/.test(n))) {
  const w = r.filter(x => x.win), avg = k => w.length ? (w.reduce((n, x) => n + (x[k] || 0), 0) / w.length).toFixed(1) : '-';
  console.log('ROUTE ' + name.padEnd(22), `wins ${w.length}/${r.length}  time ${avg('t')}  units left ${avg('left')} of ${r[0].begin}`);
}
