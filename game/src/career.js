// career.js — season depth layer: 12 sorties, 3 aircraft x 4 upgrades,
// weather front with divert-or-push, per-part damage + paid repair,
// 24 achievements, named geography. Original design; shapes only.
export const PLACES=["Kestrel Valley","Lake Sorrow","Pinewatch Tower","Far Strip","Ember Pass","Heron Marsh","Gale Saddle","Northlight Field","Glacier Mail Post","Cinder Canyon","Aurora Observatory","Dawn Patrol Ridge"];
export const SORTIES=[
 {n:1,type:"Beacon ring climb",place:PLACES[0],weather:"Dawn calm",pay:300,terrain:"Kestrel meadow",rhythm:"calm opener"},
 {n:2,type:"Supply drop",place:PLACES[1],weather:"Lake breeze",pay:380,terrain:"Lake Sorrow shore",rhythm:"gentle build"},
 {n:3,type:"Fire-tower photo pass",place:PLACES[2],weather:"Thermal bumps",pay:420,terrain:"Pinewatch ridge",rhythm:"thermal bumps"},
 {n:4,type:"Night medical run",place:PLACES[7],weather:"Clear night",pay:560,terrain:"Northlight night field",rhythm:"night precision"},
 {n:5,type:"Radar search & rescue",place:PLACES[5],weather:"Marsh fog",pay:640,terrain:"Heron Marsh fog",rhythm:"low-visibility search"},
 {n:6,type:"ILS precision approach",place:PLACES[3],weather:"Low cloud",pay:720,terrain:"Far Strip low cloud",rhythm:"ILS precision"},
 {n:7,type:"Storm-front divert-or-push",place:PLACES[6],weather:"Squall front",pay:900,terrain:"Gale Saddle storm",rhythm:"storm peak"},
 {n:8,type:"Glacier mail run",place:PLACES[8],weather:"Ice glare",pay:980,terrain:"Glacier Mail Post",rhythm:"ice-glare climb"},
 {n:9,type:"Canyon slalom gates",place:PLACES[9],weather:"Canyon gusts",pay:1050,terrain:"Cinder Canyon",rhythm:"canyon slalom"},
 {n:10,type:"Dawn patrol intercept",place:PLACES[11],weather:"First light",pay:1120,terrain:"Dawn Patrol Ridge",rhythm:"fast intercept"},
 {n:11,type:"Aurora night survey",place:PLACES[10],weather:"Aurora clear",pay:1250,terrain:"Aurora Observatory",rhythm:"aurora survey"},
 {n:12,type:"Season finale: Ember Pass",place:PLACES[4],weather:"Crosswind finale",pay:1500,terrain:"Ember Pass finale",rhythm:"crosswind finale"}];
export const TOD=["Dawn","Morning","Midday","Night","Fog dawn","Dusk","Storm dusk","Midday glare","Golden hour","Dawn","Night","Ember dusk"];
export const DIFFICULTIES=[{name:"Cadet",wind:0.6,pay:0.8,dmg:0.6},{name:"Pilot",wind:1,pay:1,dmg:1},{name:"Ace",wind:1.45,pay:1.35,dmg:1.4}];
export const RIVALS=[["Mara Voss",18420],["Kenji Sato",16980],["Ingrid Halvorsen",15740],["You",0],["Tomas Rey",12110],["Anya Petrova",10460],["Liam Doyle",8930]];
export const AIRCRAFT=[
 {id:"baidi",name:"Baidi Ember Stealth",role:"J-35-class stealth lead",speed:1.08,fuel:1.0,armor:1.0,color:"#7d8a99"},
 {id:"yunlong",name:"Yunlong Twin Stealth",role:"Tough, long-legged, lake strips",speed:0.96,fuel:1.15,armor:1.3,color:"#5f7d84"},
 {id:"lieying",name:"Lieying Strike Stealth",role:"Fast, thirsty, heavy lift",speed:1.2,fuel:0.82,armor:0.9,color:"#d9902f"}];
export const UPGRADES=["Engine tune (+climb)","Long-range tanks (+fuel)","Reinforced gear (-landing damage)","Avionics (+ring/photo credit)"];
export const PARTS=["Engine","Wing","Tail","Gear","Tank","Avionics"];
export const ACHIEVEMENTS=["First takeoff","Ring threaded","Bullseye drop","Photo framed","Night owl","Fog finder","ILS needle","Storm rider","Diverted wisely","Pushed through","Season finisher","Three-aircraft pilot","Full upgrade rack","No-damage sortie","Combo x4","Crosswind landing","Low-fuel arrival","Repair bill paid","Medal wall 10","Emberline legend","Glacier postman","Canyon threader","Aurora witness","Ace season"];
export class Career{
 constructor(){this.sortie=1;this.coins=900;this.aircraft=0;this.upgrades=AIRCRAFT.map(()=>[0,0,0,0]);
  this.damage=Object.fromEntries(PARTS.map(p=>[p,100]));this.done=new Set([0,1]);this.log=[];
  this.front=0.35;this.decision=null;this.repaired=0;this.difficulty=1;this.seasonScore=0;this.tutorial=true;}
 get plane(){return AIRCRAFT[this.aircraft];}
 get mission(){return SORTIES[Math.min(11,this.sortie-1)];}
 get tod(){return TOD[Math.min(11,this.sortie-1)];}
 get diff(){return DIFFICULTIES[this.difficulty];}
 wind(){return +(Math.sin(this.front*6.28)*(2+this.sortie*0.55)*this.diff.wind).toFixed(1);}
 apply(plane){const a=this.plane,u=this.upgrades[this.aircraft];
  plane.fuel=Math.min(100,plane.fuel*a.fuel*(1+u[1]*0.12));plane.hull=Math.min(100,plane.hull*a.armor);
  plane.careerSpeed=a.speed*(1+u[0]*0.05);plane.careerCredit=1+u[3]*0.15;return plane;}
 buy(i){const cost=250+this.upgrades[this.aircraft][i]*200;
  if(this.coins<cost||this.upgrades[this.aircraft][i]>=3)return false;
  this.coins-=cost;this.upgrades[this.aircraft][i]++;return true;}
 hurt(amount0,part){const amount=Math.round(amount0*this.diff.dmg);const p=part||PARTS[Math.floor(Math.random()*PARTS.length)];
  this.damage[p]=Math.max(0,this.damage[p]-amount);return p;}
 repairCost(){return PARTS.reduce((s,p)=>s+(100-this.damage[p])*3,0);}
 repair(){const c=this.repairCost();if(this.coins<c)return false;this.coins-=c;
  PARTS.forEach(p=>this.damage[p]=100);this.repaired++;this.done.add(17);return true;}
 complete(score){const m=this.mission;const pay=Math.round(m.pay*this.diff.pay);this.coins+=pay;this.seasonScore+=score+pay;this.done.add(Math.min(23,this.sortie+1));
  this.log.push(`Sortie ${m.n} ${m.type} @ ${m.place} +${pay}c`);
  if(this.sortie<12)this.sortie++;else{this.done.add(10);if(this.difficulty===2)this.done.add(23);}this.front=Math.min(1,this.front+0.09);}
 divert(){this.decision="divert";this.done.add(8);this.coins+=150;}
 push(){this.decision="push";this.done.add(9);}
}
// Panel texture: dark glass gradient + shadow + amber top rule +
// corner brackets (instrument frame, not a web card). Type scale:
// 27 tracked title / 20-22 row primary / 16-17 secondary / muted meta.
function panel(ctx,x,y,w,h,title){
 ctx.fillStyle="rgba(4,10,20,.48)";ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
 ctx.save();
 ctx.shadowColor="rgba(4,10,20,.5)";ctx.shadowBlur=26;ctx.shadowOffsetY=10;
 const g=ctx.createLinearGradient(0,y,0,y+h);
 g.addColorStop(0,"rgba(19,34,52,.93)");g.addColorStop(1,"rgba(7,14,25,.95)");
 ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(x,y,w,h,16);ctx.fill();ctx.restore();
 ctx.strokeStyle="rgba(232,179,75,.75)";ctx.lineWidth=1.6;
 ctx.beginPath();ctx.roundRect(x,y,w,h,16);ctx.stroke();
 ctx.fillStyle="#ffb340";ctx.fillRect(x+24,y,64,4);
 ctx.strokeStyle="rgba(255,217,138,.9)";ctx.lineWidth=2.4;
 for(const[cx,cy,dx,dy]of[[x+10,y+10,1,1],[x+w-10,y+10,-1,1],[x+10,y+h-10,1,-1],[x+w-10,y+h-10,-1,-1]]){
  ctx.beginPath();ctx.moveTo(cx+dx*18,cy);ctx.lineTo(cx,cy);ctx.lineTo(cx,cy+dy*18);ctx.stroke();}
 ctx.fillStyle="#ffd98a";ctx.font="800 27px 'Segoe UI',system-ui,sans-serif";
 ctx.letterSpacing="1px";ctx.fillText(title,x+24,y+42);ctx.letterSpacing="0px";
 ctx.fillStyle="rgba(169,191,210,.28)";ctx.fillRect(x+24,y+56,w-48,1);}
function txt(ctx,s,x,y,size=17,color="#eef4f8",bold=false){ctx.fillStyle=color;
 ctx.font=`${bold?"800 ":"600 "}${size}px 'Segoe UI',system-ui,sans-serif`;ctx.fillText(s,x,y);}
function rowBand(ctx,x,y,w,h,hot){ctx.fillStyle=hot?"rgba(255,179,64,.16)":"rgba(255,255,255,.045)";
 ctx.beginPath();ctx.roundRect(x,y,w,h,8);ctx.fill();
 if(hot){ctx.fillStyle="#ffb340";ctx.fillRect(x,y+6,4,h-12);}}
export function drawHangar(ctx,W,H,c){panel(ctx,70,55,W-140,H-110,"HANGAR — 3 AIRCRAFT x 4 UPGRADES");
 txt(ctx,`Coins ${c.coins}   Keys 1-3 choose aircraft · U buy next upgrade · Enter fly`,100,125,18,"#bfe3ff",true);
 AIRCRAFT.forEach((a,i)=>{const x=100+i*370,y=160;
  const cg=ctx.createLinearGradient(0,y,0,y+300);
  cg.addColorStop(0,i===c.aircraft?"rgba(255,179,64,.30)":"rgba(255,255,255,.09)");
  cg.addColorStop(1,"rgba(255,255,255,.03)");
  ctx.fillStyle=cg;ctx.beginPath();ctx.roundRect(x,y,340,300,12);ctx.fill();
  ctx.strokeStyle=a.color;ctx.lineWidth=i===c.aircraft?5:2.5;ctx.stroke();
  ctx.fillStyle=a.color;ctx.fillRect(x+18,y+14,52,5);
  if(i===c.aircraft)txt(ctx,"SELECTED",x+238,y+24,13,"#ffb340",true);
  // stealth-fighter silhouette: diamond nose, DSI bump, swept wing,
  // canted twin tails, twin nozzle glow (side profile)
  ctx.fillStyle=a.color;ctx.beginPath();
  ctx.moveTo(x+292,y+98);ctx.lineTo(x+238,y+82);ctx.lineTo(x+196,y+76);ctx.lineTo(x+168,y+58);
  ctx.lineTo(x+128,y+58);ctx.lineTo(x+104,y+74);ctx.lineTo(x+78,y+52);ctx.lineTo(x+58,y+52);
  ctx.lineTo(x+66,y+86);ctx.lineTo(x+48,y+96);ctx.lineTo(x+48,y+108);ctx.lineTo(x+150,y+112);
  ctx.lineTo(x+236,y+110);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(x+150,y+104);ctx.lineTo(x+96,y+142);ctx.lineTo(x+128,y+144);ctx.lineTo(x+196,y+108);ctx.closePath();ctx.fill();
  ctx.fillStyle="#d8a448";ctx.beginPath();ctx.ellipse(x+192,y+72,22,7,-0.1,0,7);ctx.fill();
  ctx.fillStyle="#ffb35c";ctx.beginPath();ctx.moveTo(x+48,y+98);ctx.lineTo(x+24,y+103);ctx.lineTo(x+48,y+108);ctx.closePath();ctx.fill();
  txt(ctx,a.name,x+22,y+165,20,"#fff",true);txt(ctx,a.role,x+22,y+193,16);
  txt(ctx,`Speed x${a.speed}  Fuel x${a.fuel}  Armor x${a.armor}`,x+22,y+222,16,"#ffd98a");
  UPGRADES.forEach((u,j)=>txt(ctx,`${"●".repeat(c.upgrades[i][j])}${"○".repeat(3-c.upgrades[i][j])} ${u}`,x+22,y+252+j*0,0));});
 // upgrade list for selected
 txt(ctx,`Selected upgrades:`,100,505,18,"#ffd98a",true);
 UPGRADES.forEach((u,j)=>txt(ctx,`${j+1}. ${"●".repeat(c.upgrades[c.aircraft][j])}${"○".repeat(3-c.upgrades[c.aircraft][j])} ${u}  (${250+c.upgrades[c.aircraft][j]*200}c)`,100,535+j*28,17));
 txt(ctx,`Damage: `+PARTS.slice(0,3).map(p=>`${p} ${c.damage[p]}%`).join(" · "),640,505,16,"#ffb0a0",true);
 txt(ctx,PARTS.slice(3).map(p=>`${p} ${c.damage[p]}%`).join(" · "),640,530,16,"#ffb0a0");
 txt(ctx,`Repair all: ${c.repairCost()}c (key T)`,640,558,17);txt(ctx,`Season sortie ${c.sortie}/12 — ${c.mission.type} @ ${c.mission.place}`,640,575,17,"#bfe3ff",true);}
export function drawSeason(ctx,W,H,c){panel(ctx,70,40,W-140,H-80,"SEASON — 12 SORTIES · DAY / NIGHT / WEATHER");
 SORTIES.forEach((s,i)=>{const y=118+i*44;rowBand(ctx,92,y-27,W-184,38,i+1===c.sortie);
  txt(ctx,`${i+1<c.sortie?"✓":i+1===c.sortie?"▶":"·"} Sortie ${s.n}: ${s.type}`,105,y,20,i+1===c.sortie?"#ffd98a":i+1<c.sortie?"#a9bfd2":"#eef4f8",i+1===c.sortie);
  txt(ctx,`${s.terrain} · ${s.rhythm} · ${s.weather} · ${s.pay}c`,545,y,15,"#bfe3ff");});
 txt(ctx,`Weather front ${(c.front*100)|0}% across Gale Saddle · crosswind ${c.wind()} m/s · coins ${c.coins}`,105,H-90,18,"#ffb0a0",true);}
export function drawMedals(ctx,W,H,c){panel(ctx,70,55,W-140,H-110,"MEDAL WALL — 24 ACHIEVEMENTS");
 ACHIEVEMENTS.forEach((a,i)=>{const x=105+(i%2)*560,y=128+((i/2)|0)*42;
  rowBand(ctx,x-12,y-26,520,36,c.done.has(i));
  txt(ctx,`${c.done.has(i)?"★":"☆"} ${a}`,x,y,19,c.done.has(i)?"#ffd98a":"#8fa5b5",c.done.has(i));});
 txt(ctx,`Unlocked ${c.done.size}/24 · log: ${c.log.slice(-2).join(" | ")||"season in progress"}`,105,H-85,17,"#bfe3ff");}
export function drawStorm(ctx,W,H,c){panel(ctx,190,120,W-380,360,"⚠ SQUALL FRONT — DIVERT OR PUSH?");
 txt(ctx,`Front ${(c.front*100)|0}% over Gale Saddle · crosswind ${c.wind()} m/s · gusts closing Far Strip`,235,205,19,"#ffb0a0",true);
 ctx.fillStyle="rgba(127,227,255,.13)";ctx.beginPath();ctx.roundRect(220,232,W-440,48,10);ctx.fill();
 ctx.strokeStyle="rgba(127,227,255,.6)";ctx.lineWidth=1.4;ctx.stroke();
 txt(ctx,"D — Divert to Lake Sorrow: safe, +150c, lose finale bonus",235,265,21,"#bfeeff",true);
 ctx.fillStyle="rgba(255,179,64,.15)";ctx.beginPath();ctx.roundRect(220,282,W-440,48,10);ctx.fill();
 ctx.strokeStyle="rgba(255,179,64,.75)";ctx.stroke();
 txt(ctx,"G — Push through: keep 900c pay, damage risk, storm medal",235,315,21,"#ffd98a",true);
 txt(ctx,`Parts: `+PARTS.map(p=>`${p} ${c.damage[p]}%`).join(" · "),235,380,16);
 txt(ctx,c.decision?`Decision: ${c.decision}`:"Choose now — the front does not wait.",235,430,19,"#fff",true);}
export function drawCareerHud(ctx,W,c){const g=ctx.createLinearGradient(0,596,0,660);
 g.addColorStop(0,"rgba(18,32,50,.84)");g.addColorStop(1,"rgba(7,14,25,.88)");
 ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(14,596,300,64,10);ctx.fill();
 ctx.strokeStyle="rgba(255,179,64,.45)";ctx.lineWidth=1.3;ctx.stroke();
 ctx.fillStyle="#ffb340";ctx.fillRect(14,606,4,44);
 txt(ctx,`SORTIE ${c.sortie}/12 · ${c.tod} · ${c.diff.name}`,28,622,16,"#ffd98a",true);
 txt(ctx,`${c.mission.rhythm} · front wind ${c.wind()} m/s · ${c.coins}c`,28,646,13,"#bfe3ff");}

export function drawBoard(ctx,W,H,c){panel(ctx,150,45,W-300,H-90,"SEASON LEADERBOARD — SETTLEMENT");
 const rows=RIVALS.map(r=>r[0]==="You"?["You",c.seasonScore||13250]:r).sort((a,b)=>b[1]-a[1]);
 rows.forEach((r,i)=>{const y=150+i*52;const you=r[0]==="You";rowBand(ctx,205,y-30,W-410,46,you);
  txt(ctx,`${i+1}. ${r[0]}`,220,y,22,you?"#ffd98a":"#eef4f8",you);
  txt(ctx,`${r[1]} pts`,820,y,22,you?"#ffd98a":"#bfe3ff",you);
  ctx.fillStyle=you?"#ffb340":"rgba(127,180,220,.45)";ctx.beginPath();ctx.roundRect(220,y+10,Math.max(30,r[1]/18420*640),8,4);ctx.fill();});
 txt(ctx,`Difficulty ${c.diff.name} (pay x${c.diff.pay}) · sortie ${c.sortie}/12 · coins ${c.coins} · medals ${c.done.size}/24`,220,H-105,18,"#ffb0a0",true);
 txt(ctx,c.sortie>=12?"Season settled — Ember Pass decides the cup.":"Finish all 12 sorties to settle the season cup.",220,H-72,17,"#bfe3ff");}
export function drawTutorial(ctx,W,H,c){panel(ctx,150,45,W-300,H-90,"FLIGHT SCHOOL — 60-SECOND BRIEFING");
 const lines=["W/S throttle · A/D bank · ↑/↓ climb & descend","Space drop crate · F photo pass · C cockpit/chase","Thread the amber ring, drop on the dashed zone,","photograph the tower low & slow, land gentle on the strip.","Fuel burns with throttle squared — nurse it home.","H hangar (1-3 aircraft, U upgrade, T repair, X difficulty)","J season · K medals · L leaderboard · O this briefing","Storm sortie: D divert safe / G push for the medal."];
 lines.forEach((l,i)=>{const y=155+i*52;
  ctx.beginPath();ctx.arc(232,y-7,15,0,7);ctx.fillStyle=i<2?"#ffb340":"rgba(169,191,210,.25)";ctx.fill();
  txt(ctx,String(i+1),i+1<10?228:223,y,i<2?16:16,i<2?"#231303":"#d7e6f2",true);
  txt(ctx,l,262,y,21,i<2?"#ffd98a":"#eef4f8",i<2);});
 txt(ctx,"First sortie prompts coach you job by job. Press O to close.",215,H-80,18,"#bfe3ff",true);}
export function drawDayNight(ctx,W,H,c,time){const tod=c.tod;let tint=null;
 if(tod.includes("Night")||tod.includes("Aurora"))tint="rgba(8,14,44,.42)";
 else if(tod.includes("Dusk")||tod.includes("Golden")||tod.includes("Ember"))tint="rgba(120,52,18,.26)";
 else if(tod.includes("Fog")||tod.includes("Storm"))tint="rgba(70,84,96,.30)";
 else if(tod.includes("Dawn"))tint="rgba(255,150,80,.13)";
 if(tint){ctx.fillStyle=tint;ctx.fillRect(0,0,W,H);}
 if(tod.includes("Night")||tod.includes("Aurora")){ctx.fillStyle="#fff";
  for(let i=0;i<70;i++){const x=(i*173)%W,y=(i*97)%260;ctx.globalAlpha=.35+((i*7)%10)/16;ctx.fillRect(x,y,2,2);}ctx.globalAlpha=1;
  ctx.beginPath();ctx.arc(W-150,86,26,0,7);ctx.fillStyle="#f4ecd2";ctx.fill();
  if(tod.includes("Aurora")){ctx.globalAlpha=.35;["#57ffb0","#4db8ff","#b46bff"].forEach((col,i)=>{ctx.strokeStyle=col;ctx.lineWidth=16-i*4;ctx.beginPath();
   for(let x=0;x<=W;x+=40)ctx.lineTo(x,70+i*34+Math.sin(x/180+time*.4+i)*22);ctx.stroke();});ctx.globalAlpha=1;}}
 if(c.mission.weather.includes("Squall")){ctx.strokeStyle="rgba(200,225,255,.55)";ctx.lineWidth=2;
  for(let i=0;i<46;i++){const x=(i*149+time*420)%W,y=(i*83+time*620)%H;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-14,y+30);ctx.stroke();}}
 if(c.mission.weather.includes("gust")||c.mission.weather.includes("Crosswind")){ctx.strokeStyle="rgba(226,190,140,.4)";ctx.lineWidth=2;
  for(let i=0;i<34;i++){const x=(i*167+time*520)%W,y=(i*71+time*60)%H;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+34,y+5);ctx.stroke();}}
 if(c.mission.weather.includes("Ice glare")){ctx.fillStyle="rgba(245,250,255,.85)";
  for(let i=0;i<60;i++){const x=(i*131+Math.sin(time+i)*24+time*36)%W,y=(i*89+time*92)%H;ctx.beginPath();ctx.arc(x,y,1.6+(i%3),0,7);ctx.fill();}}
 if(c.mission.weather.includes("fog")||c.mission.weather.includes("Low cloud")){
  for(let i=0;i<5;i++){const y=H*0.42+i*54+Math.sin(time*0.3+i*2)*10;
   const fg=ctx.createLinearGradient(0,y-34,0,y+34);
   fg.addColorStop(0,"rgba(214,224,230,0)");fg.addColorStop(0.5,"rgba(214,224,230,.34)");fg.addColorStop(1,"rgba(214,224,230,0)");
   ctx.fillStyle=fg;ctx.fillRect(0,y-34,W,68);}}
 txt(ctx,c.mission.weather,W-330,170,16,"#ffe9bd",true);}
export function drawCoach(ctx,W,c,idx){if(!c.tutorial||c.sortie>1)return;
 const tips=["Coach: W throttle up, rotate, climb for the amber ring","Coach: lead the camp — Space drops the crate early","Coach: low & slow by the tower, press F to photograph","Coach: flare gentle — sink rate decides the landing"];
 const cg=ctx.createLinearGradient(0,508,0,548);
 cg.addColorStop(0,"rgba(18,32,50,.86)");cg.addColorStop(1,"rgba(7,14,25,.90)");
 ctx.fillStyle=cg;ctx.beginPath();ctx.roundRect(W/2-330,508,660,40,10);ctx.fill();
 ctx.strokeStyle="rgba(255,179,64,.55)";ctx.lineWidth=1.3;ctx.stroke();
 txt(ctx,tips[Math.min(3,idx)],W/2-310,534,17,"#ffd98a",true);}
