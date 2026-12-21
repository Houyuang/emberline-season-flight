// scene.js — a small software 3D renderer on Canvas 2D. It projects a
// heightfield valley, the landmarks and the route furniture with a
// painter's sort; the aircraft and instruments live in their own files.

import { groundHeight, scatterNear, scatterPropsNear, cabins, VALLEY, hash01 } from "./terrain.js";
import { drawAircraft, drawCockpitFrame } from "./aircraft.js";
import { clamp } from "./flight.js";

const SUN = normalize([0.62, 0.34, 0.45]);

function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.W = canvas.width;
    this.H = canvas.height;
    this.focal = 760;
    this.camHeading = 0;
    this.camPitch = 0;
    this.cabins = cabins();
    this.clouds = [];
    for (let i = 0; i < 64; i++) {
      this.clouds.push({
        x: (hash01(i * 13 + 1) - 0.5) * 9000,
        y: 620 + hash01(i * 17 + 2) * 720,
        z: hash01(i * 19 + 3) * 14000 - 1200,
        size: 260 + hash01(i * 23 + 4) * 420,
      });
    }
  }

  // Build the camera basis for this frame and return a projector.
  camera(plane, mode, dt) {
    const targetH = plane.heading;
    let dh = targetH - this.camHeading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    const ease = mode === "cockpit" ? 1 : Math.min(1, dt * 4.5);
    this.camHeading += dh * ease;
    const targetP = mode === "cockpit" ? plane.pitch : plane.pitch * 0.72 - 0.23;
    this.camPitch += (targetP - this.camPitch) * Math.min(1, dt * 5);

    const h = this.camHeading;
    const p = this.camPitch;
    const fwd = [Math.sin(h) * Math.cos(p), Math.sin(p), Math.cos(h) * Math.cos(p)];
    let right = normalize(cross([0, 1, 0], fwd));
    let up = cross(fwd, right);
    // The camera rolls only part-way with the bank: the horizon tilts
    // enough to feel the turn, never enough to fight the pilot.
    const roll = plane.roll * (mode === "cockpit" ? 0.92 : 0.5);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const r2 = right.map((v, i) => v * cr + up[i] * sr);
    const u2 = up.map((v, i) => up[i] * cr - right[i] * sr);
    right = r2; up = u2;

    let cam;
    if (mode === "cockpit") {
      cam = [plane.x + fwd[0] * 1.2, plane.y + 1.7, plane.z + fwd[2] * 1.2];
    } else {
      const back = 32; // 17 m fighter needs a longer chase arm
      cam = [
        plane.x - Math.sin(h) * back,
        plane.y + 7.2 - Math.sin(p) * back * 0.4,
        plane.z - Math.cos(h) * back,
      ];
      const floorY = groundHeight(cam[0], cam[2]) + 3;
      if (cam[1] < floorY) cam[1] = floorY;
    }
    this.camPos = cam;
    this.fwd = fwd; this.right = right; this.up = up;
    const { W, H, focal } = this;
    this.project = (x, y, z) => {
      const d = [x - cam[0], y - cam[1], z - cam[2]];
      const cz = dot(d, fwd);
      if (cz < 2.5) return null;
      return {
        x: W / 2 + (dot(d, right) / cz) * focal,
        y: H / 2 - (dot(d, up) / cz) * focal,
        depth: cz,
        scale: focal / cz,
      };
    };
    return cam;
  }

  poly(points, fill, stroke) {
    const ctx = this.ctx;
    const pts = points.map((p) => this.project(p[0], p[1], p[2]));
    if (pts.some((p) => !p)) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }

  fog(color, depth) {
    const vis = this.vis ?? 1;
    const near = 500 + vis * 900, far = 2600 + vis * 5200;
    const t = clamp((depth - near) / far, 0, 0.72 - vis * 0.14);
    const fogCol = vis < 0.6 ? [196, 206, 212] : [208, 200, 188];
    return mix(color, fogCol, t);
  }

  drawSky(plane) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, this.H);
    grad.addColorStop(0, "#14365e");
    grad.addColorStop(0.34, "#3d7ab5");
    grad.addColorStop(0.58, "#8fb8d4");
    grad.addColorStop(0.74, "#e9c491");
    grad.addColorStop(0.88, "#ffb877");
    grad.addColorStop(1, "#f0915c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.W, this.H);
    // Dawn sun, low in the east, with a warm halo.
    const sunAt = this.project(
      this.camPos[0] + SUN[0] * 9000,
      this.camPos[1] + SUN[1] * 9000,
      this.camPos[2] + SUN[2] * 9000);
    if (sunAt) {
      const halo = ctx.createRadialGradient(sunAt.x, sunAt.y, 4, sunAt.x, sunAt.y, 340);
      halo.addColorStop(0, "rgba(255,236,190,0.95)");
      halo.addColorStop(0.18, "rgba(255,196,110,0.55)");
      halo.addColorStop(1, "rgba(255,170,80,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(sunAt.x - 340, sunAt.y - 340, 680, 680);
      ctx.beginPath();
      ctx.arc(sunAt.x, sunAt.y, 30, 0, Math.PI * 2);
      ctx.fillStyle = "#fff3d0";
      ctx.fill();
    }
    // Distant ridge silhouettes: two parallax layers so the horizon
    // has depth before the heightfield even starts.
    for (const [amp, base, col, par] of [[64,0.735,"rgba(74,96,128,0.55)",0.35],[96,0.775,"rgba(52,76,104,0.72)",0.6]]) {
      ctx.beginPath(); ctx.moveTo(0,this.H);
      for (let x=0;x<=this.W;x+=32){
        const a=this.camHeading*par + x/this.W*2.4;
        const y=this.H*base - Math.abs(Math.sin(a*2.7))*amp - Math.sin(a*6.3)*amp*0.32;
        ctx.lineTo(x,y);
      }
      ctx.lineTo(this.W,this.H); ctx.closePath(); ctx.fillStyle=col; ctx.fill();
    }
    void plane;
  }

  drawTerrain() {
    const step = 240;
    const extent = 5280;
    const cx = Math.round(this.camPos[0] / step) * step;
    const cz = Math.round(this.camPos[2] / step) * step;
    const quads = [];
    for (let gx = -extent; gx < extent; gx += step) {
      for (let gz = -extent; gz < extent; gz += step) {
        const x = cx + gx;
        const z = cz + gz;
        const corners = [
          [x, groundHeight(x, z), z],
          [x + step, groundHeight(x + step, z), z],
          [x + step, groundHeight(x + step, z + step), z + step],
          [x, groundHeight(x, z + step), z + step],
        ];
        const mid = [
          x + step / 2,
          corners.reduce((s, c) => s + c[1], 0) / 4,
          z + step / 2,
        ];
        const d = [mid[0] - this.camPos[0], mid[1] - this.camPos[1], mid[2] - this.camPos[2]];
        const depth = dot(d, this.fwd);
        if (depth < -step) continue;
        quads.push({ corners, mid, depth });
      }
    }
    quads.sort((a, b) => b.depth - a.depth);
    for (const q of quads) {
      const h = q.mid[1];
      const slope = Math.max(...q.corners.map((c) => c[1])) - Math.min(...q.corners.map((c) => c[1]));
      let base;
      if (h > 760) base = [242, 246, 250];                    // snowfields
      else if (h > 520 || slope > 150) base = [76, 88, 106]; // blue-grey rock
      else if (h > 300) base = [40, 92, 62];                  // high pine
      else if (h > 120) base = [50, 124, 66];                 // forest
      else base = [112, 168, 72];                             // valley meadow
      // Sun shading from the quad normal gives the relief its modelling.
      const n = normalize(cross(
        [q.corners[1][0] - q.corners[0][0], q.corners[1][1] - q.corners[0][1], q.corners[1][2] - q.corners[0][2]],
        [q.corners[3][0] - q.corners[0][0], q.corners[3][1] - q.corners[0][1], q.corners[3][2] - q.corners[0][2]]));
      const lit = 0.60 + 0.64 * Math.max(0, dot(n, SUN));
      const grain = 0.93 + hash01(Math.round(q.mid[0] / 240) * 131 + Math.round(q.mid[2] / 240) * 17) * 0.14;
      const shaded = base.map((v) => Math.min(255, v * lit * grain));
      // Split each quad into two facets: relief reads as real rock /
      // forest modelling instead of flat colour bands.
      const alt = shaded.map((v) => Math.min(255, v * (slope > 60 ? 0.82 : 1.07)));
      this.poly([q.corners[0], q.corners[1], q.corners[2]], css(this.fog(shaded, q.depth)));
      this.poly([q.corners[0], q.corners[2], q.corners[3]], css(this.fog(alt, q.depth)));
      // Near-field micro facets: broken ground texture so meadow and
      // forest floor do not read as flat colour at low altitude.
      if (q.depth < 2300 && slope < 170) {
        const seed = Math.round(q.mid[0]/240)*37 + Math.round(q.mid[2]/240)*91;
        for (let k = 0; k < 3; k++) {
          const u = hash01(seed+k*7), v = hash01(seed+k*13+3);
          const px = q.corners[0][0] + (q.corners[2][0]-q.corners[0][0])*u;
          const pz = q.corners[0][2] + (q.corners[2][2]-q.corners[0][2])*v;
          const py = q.corners[0][1]*(1-u)*(1-v) + q.corners[1][1]*u*(1-v)
            + q.corners[2][1]*u*v + q.corners[3][1]*(1-u)*v + 0.8;
          const r = 16 + hash01(seed+k*17)*30;
          const tone = h > 760 ? "rgba(255,255,255,0.5)"
            : k % 2 ? "rgba(24,52,30,0.28)" : "rgba(214,226,160,0.20)";
          this.poly([[px-r,py,pz],[px,py+1.5,pz-r*0.6],[px+r,py,pz],[px,py+1,pz+r*0.6]], tone);
        }
      }
      // Rock strata lines on steep faces.
      if (slope > 120 && q.depth < 5200) {
        const t = 0.32 + hash01(Math.round(q.mid[0]/240)*7+Math.round(q.mid[2]/240)*13)*0.36;
        const lerp=(a,b)=>[a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
        this.poly([lerp(q.corners[0],q.corners[3]), lerp(q.corners[1],q.corners[2]),
          lerp(q.corners[1],q.corners[2]).map((v,i)=>i===1?v-9:v),
          lerp(q.corners[0],q.corners[3]).map((v,i)=>i===1?v-9:v)],
          "rgba(226,220,205,0.35)");
      }
    }
  }

  // Cultivated field patchwork, a river ribbon and a valley road:
  // the man-made / water detail that sells a lived-in landscape.
  drawFieldsRiverRoad(time) {
    const cell = 460;
    const cx = Math.round(this.camPos[0]/cell)*cell, cz = Math.round(this.camPos[2]/cell)*cell;
    const palette = [[196,168,84],[150,176,78],[120,158,66],[172,140,92],[104,146,74]];
    for (let gx=-6;gx<6;gx++) for (let gz=-6;gz<6;gz++) {
      const x=cx+gx*cell, z=cz+gz*cell, seed=Math.round(x/cell)*911+Math.round(z/cell)*577;
      if (hash01(seed) > 0.52) continue;
      const h = groundHeight(x+cell/2, z+cell/2);
      if (h > 175) continue;
      const bend = Math.sin((z+cell/2)*0.00035)*420;
      if (Math.abs(x+cell/2-bend) > 1050) continue;
      const c = palette[Math.floor(hash01(seed+1)*palette.length)];
      const inset = 14 + hash01(seed+2)*30;
      const corners=[[x+inset,z+inset],[x+cell-inset,z+inset],[x+cell-inset,z+cell-inset],[x+inset,z+cell-inset]]
        .map(([px,pz])=>[px, groundHeight(px,pz)+1.1, pz]);
      if (Math.max(...corners.map(c=>c[1]))-Math.min(...corners.map(c=>c[1])) > 58) continue; // no fields painted on cliffs
      const d=[x+cell/2-this.camPos[0],h-this.camPos[1],z+cell/2-this.camPos[2]];
      const depth=dot(d,this.fwd); if (depth < -cell) continue;
      this.poly(corners, css(this.fog(c, depth)));
      // Crop rows on near fields.
      if (depth < 2600) for (let r=1;r<5;r++){
        const t=r/5, a=corners[0], b=corners[1], e=corners[3], f=corners[2];
        this.poly([[a[0]+(e[0]-a[0])*t,a[1]+(e[1]-a[1])*t+0.4,a[2]+(e[2]-a[2])*t],
          [b[0]+(f[0]-b[0])*t,b[1]+(f[1]-b[1])*t+0.4,b[2]+(f[2]-b[2])*t],
          [b[0]+(f[0]-b[0])*t,b[1]+(f[1]-b[1])*t+0.4,b[2]+(f[2]-b[2])*t+7],
          [a[0]+(e[0]-a[0])*t,a[1]+(e[1]-a[1])*t+0.4,a[2]+(e[2]-a[2])*t+7]],
          "rgba(70,90,40,0.35)");
      }
    }
    // River + road ribbons following the valley bend.
    const ribbon=(off,width,y,col)=>{
      for (let z=-1400; z<12400; z+=340){
        const bend=(zz)=>Math.sin(zz*0.00035)*420+off;
        const seg=[[bend(z)-width,z],[bend(z)+width,z],[bend(z+340)+width,z+340],[bend(z+340)-width,z+340]]
          .map(([px,pz])=>[px, groundHeight(px,pz)+y, pz]);
        const d=[bend(z)-this.camPos[0],0,z-this.camPos[2]];
        if (dot(d,this.fwd) < -500) continue;
        this.poly(seg,col);
      }
    };
    ribbon(-330, 30, 1.6, "rgba(46,128,168,0.92)");       // river
    ribbon(-330, 13, 2.0, "rgba(120,196,226,0.55)");      // river centre shine
    ribbon(300, 15, 1.8, "rgba(74,72,70,0.95)");          // road
    // Road centre dashes.
    for (let z=-1200; z<12200; z+=170){
      const bend=(zz)=>Math.sin(zz*0.00035)*420+300;
      const seg=[[bend(z)-1.6,z],[bend(z)+1.6,z],[bend(z+70)+1.6,z+70],[bend(z+70)-1.6,z+70]]
        .map(([px,pz])=>[px, groundHeight(px,pz)+2.2, pz]);
      this.poly(seg,"rgba(240,236,220,0.85)");
    }
    void time;
  }

  drawLakeAndStrips(time) {
    this.drawFieldsRiverRoad(time);
    const lake = VALLEY.lake;
    const rim = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      rim.push([lake.x + Math.cos(a) * lake.radiusX * 0.96, lake.level,
        lake.z + Math.sin(a) * lake.radiusZ * 0.96]);
    }
    this.poly(rim, "rgba(18,104,152,0.96)");
    // Depth bands toward the middle, foam ring at the shore.
    for (const [k,col] of [[0.8,"rgba(26,132,176,0.9)"],[0.58,"rgba(36,154,196,0.85)"],[0.34,"rgba(66,178,214,0.8)"]]) {
      const band=[];
      for (let i=0;i<40;i++){const a=(i/40)*Math.PI*2;
        band.push([lake.x+Math.cos(a)*lake.radiusX*k, lake.level+0.3, lake.z+Math.sin(a)*lake.radiusZ*k]);}
      this.poly(band,col);
    }
    const ctx0=this.ctx;
    for (let i=0;i<64;i++){
      const a=(i/64)*Math.PI*2;
      if (i%3===2) continue;
      const p=this.project(lake.x+Math.cos(a)*lake.radiusX*0.97, lake.level+0.8,
        lake.z+Math.sin(a)*lake.radiusZ*0.97);
      if(!p) continue;
      ctx0.fillStyle=`rgba(245,250,248,${0.35+0.3*Math.sin(time*1.8+i*1.7)})`;
      ctx0.beginPath(); ctx0.ellipse(p.x,p.y,Math.max(2,p.scale*16),Math.max(1,p.scale*2.4),0,0,Math.PI*2); ctx0.fill();
    }
    // Animated wave arcs.
    for (let i=0;i<34;i++){
      const a=hash01(i*31)*Math.PI*2, rr=0.25+hash01(i*37)*0.62;
      const p=this.project(lake.x+Math.cos(a)*lake.radiusX*rr, lake.level+0.6,
        lake.z+Math.sin(a)*lake.radiusZ*rr);
      if(!p) continue;
      ctx0.strokeStyle=`rgba(220,244,252,${0.22+0.18*Math.sin(time*2.2+i*2.1)})`;
      ctx0.lineWidth=Math.max(1,p.scale*1.1);
      ctx0.beginPath(); ctx0.ellipse(p.x,p.y,Math.max(3,p.scale*22),Math.max(1,p.scale*3),0,Math.PI*1.08,Math.PI*1.72); ctx0.stroke();
    }
    // Sun glitter path on the water.
    const ctx = this.ctx;
    for (let i = 0; i < 26; i++) {
      const gx = lake.x + 180 + Math.sin(i * 7.3 + time * 0.7) * 150;
      const gz = lake.z - 800 + i * 64;
      const p = this.project(gx, lake.level + 0.4, gz);
      if (!p) continue;
      ctx.fillStyle = `rgba(255,214,150,${0.25 + 0.2 * Math.sin(time * 2 + i)})`;
      ctx.fillRect(p.x - p.scale * 14, p.y, p.scale * 28, Math.max(1, p.scale * 1.6));
    }
    for (const strip of [VALLEY.startStrip, VALLEY.farStrip]) {
      this.drawStrip(strip, time);
      this.drawAirfieldBuildings(strip, time);
    }
  }

  drawStrip(strip, time) {
    const dx = Math.sin(strip.heading);
    const dz = Math.cos(strip.heading);
    const rx = dz;
    const rz = -dx;
    const halfL = strip.length / 2;
    const halfW = strip.width / 2;
    const y = groundHeight(strip.x, strip.z) + 0.6;
    const corner = (along, side) => [
      strip.x + dx * along + rx * side, y, strip.z + dz * along + rz * side];
    this.poly([corner(-halfL, -halfW), corner(halfL, -halfW),
      corner(halfL, halfW), corner(-halfL, halfW)], "#3c4148");
    // Threshold bars and centreline dashes.
    for (const end of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        const a = end * (halfL - 26);
        this.poly([corner(a, i * 7 - 2.2), corner(a + end * 34, i * 7 - 2.2),
          corner(a + end * 34, i * 7 + 2.2), corner(a, i * 7 + 2.2)], "#e8e4d8");
      }
    }
    for (let a = -halfL + 90; a < halfL - 80; a += 76) {
      this.poly([corner(a, -1.1), corner(a + 38, -1.1), corner(a + 38, 1.1), corner(a, 1.1)],
        "rgba(240,236,220,0.9)");
    }
    // Edge lights, warm against the dawn.
    const ctx = this.ctx;
    for (let a = -halfL; a <= halfL; a += 92) {
      for (const side of [-halfW - 3, halfW + 3]) {
        const c = corner(a, side);
        const p = this.project(c[0], y + 1.2, c[2]);
        if (!p) continue;
        const tw = 0.65 + 0.35 * Math.sin(time * 3 + a * 0.05);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.4, p.scale * 1.1), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,190,90,${tw})`;
        ctx.fill();
      }
    }
  }

  drawAirfieldBuildings(strip, time) {
    const dx=Math.sin(strip.heading), dz=Math.cos(strip.heading), rx=dz, rz=-dx;
    const y=groundHeight(strip.x,strip.z);
    const at=(along,side,h)=>[strip.x+dx*along+rx*side, y+h, strip.z+dz*along+rz*side];
    // Two arched hangars beside the strip.
    for (const along of [-260, 190]) {
      const side=strip.width/2+62;
      this.poly([at(along-52,side,0),at(along+52,side,0),at(along+52,side,26),at(along-52,side,26)],"#6d7a86");
      this.poly([at(along+52,side,0),at(along+52,side+58,0),at(along+52,side+58,26),at(along+52,side,26)],"#57636f");
      this.poly([at(along-58,side-4,26),at(along+58,side-4,26),at(along+40,side+30,40),at(along-40,side+30,40)],"#8b99a6");
      this.poly([at(along-40,side+30,40),at(along+40,side+30,40),at(along+58,side+62,26),at(along-58,side+62,26)],"#778695");
      this.poly([at(along-34,side-1,2),at(along+34,side-1,2),at(along+34,side-1,22),at(along-34,side-1,22)],"#2c343d");
      this.poly([at(along-34,side-2,22),at(along+34,side-2,22),at(along+34,side-2,25),at(along-34,side-2,25)],"#d8402e");
    }
    // Control tower with glass cab + beacon, fuel tanks, windsock.
    const ta=-40, ts=-(strip.width/2+58);
    this.poly([at(ta-9,ts,0),at(ta+9,ts,0),at(ta+7,ts,44),at(ta-7,ts,44)],"#9aa4ae");
    this.poly([at(ta-13,ts-2,44),at(ta+13,ts-2,44),at(ta+11,ts-2,56),at(ta-11,ts-2,56)],"rgba(150,214,238,0.92)");
    this.poly([at(ta-15,ts-4,56),at(ta+15,ts-4,56),at(ta+15,ts+16,56),at(ta-15,ts+16,56)],"#3c454f");
    const bc=this.project(...at(ta,ts,61));
    if(bc){const ctx=this.ctx;ctx.beginPath();ctx.arc(bc.x,bc.y,Math.max(2,bc.scale*2),0,Math.PI*2);
      ctx.fillStyle=`rgba(255,80,60,${0.5+0.5*Math.sin(time*4)})`;ctx.fill();}
    for (let i=0;i<3;i++){
      const a2=320+i*44, s2=strip.width/2+52;
      this.poly([at(a2-15,s2,0),at(a2+15,s2,0),at(a2+15,s2,17),at(a2-15,s2,17)],"#c8ccd0");
      this.poly([at(a2-15,s2,17),at(a2+15,s2,17),at(a2+10,s2+24,21),at(a2-10,s2+24,21)],"#a9b0b7");
    }
    const ws=at(120,-(strip.width/2+26),0), wt=at(120,-(strip.width/2+26),20);
    const p0=this.project(...ws), p1=this.project(...wt);
    if(p0&&p1){const ctx=this.ctx;ctx.strokeStyle="#e8e4d8";ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(p0.x,p0.y);ctx.lineTo(p1.x,p1.y);ctx.stroke();
      const fl=Math.sin(time*3.1)*4;
      ctx.fillStyle="#ff8a3c";ctx.beginPath();ctx.moveTo(p1.x,p1.y);
      ctx.lineTo(p1.x+p1.scale*17,p1.y+fl);ctx.lineTo(p1.x,p1.y+p1.scale*4.5);ctx.closePath();ctx.fill();}
  }

  drawObjects(plane, sortie, time) {
    const items = [];
    const push = (x, y, z, draw, maxDepth = 9000) => {
      const d = [x - this.camPos[0], y - this.camPos[1], z - this.camPos[2]];
      const depth = dot(d, this.fwd);
      if (depth > 4 && depth < maxDepth) items.push({ depth, draw });
    };

    const cellKey = `${Math.round(plane.x/700)},${Math.round(plane.z/700)}`;
    if (this.scatterKey !== cellKey) {
      this.scatterKey = cellKey;
      this.trees = scatterNear(plane.x, plane.z, 3000);
      this.props = scatterPropsNear(plane.x, plane.z, 2400);
    }
    for (const tree of this.trees) {
      push(tree.x, tree.h, tree.z, () => this.drawPine(tree), 3800);
    }
    for (const prop of this.props) {
      push(prop.x, prop.h, prop.z, () => this.drawProp(prop), 2700);
    }
    push(VALLEY.lake.x, VALLEY.lake.level, VALLEY.lake.z, () => this.drawLakeLife(time));
    push(VALLEY.village.x, groundHeight(VALLEY.village.x, VALLEY.village.z), VALLEY.village.z,
      () => this.drawVillageLife(time));
    push(plane.x, plane.y + 60, plane.z + 900, () => this.drawBirds(plane, time));
    for (const cabin of this.cabins) {
      push(cabin.x, cabin.h, cabin.z, () => this.drawCabin(cabin, time));
    }
    // Fire tower on its shoulder.
    const tower = VALLEY.fireTower;
    push(tower.x, groundHeight(tower.x, tower.z), tower.z, () => this.drawTower(time));
    // Camp: tents, a smoke column and the drop target ring.
    const camp = VALLEY.camp;
    push(camp.x, groundHeight(camp.x, camp.z), camp.z, () => this.drawCamp(time, sortie));
    // Route furniture for the active mission.
    const m = sortie.current;
    if (m && m.id === "ring") push(m.x, m.y, m.z, () => this.drawRing(m, time));
    if (plane.crate) {
      const c = plane.crate;
      push(c.x, c.y, c.z, () => this.drawCrate(c));
    }
    for (const cloud of this.clouds) {
      push(cloud.x, cloud.y, cloud.z, () => this.drawCloud(cloud, time));
      const drift = ((time * 14 + cloud.x) % 18000 + 18000) % 18000 - 9000;
      push(drift, groundHeight(drift, cloud.z), cloud.z,
        () => this.drawCloudShadow(cloud, time));
    }
    items.sort((a, b) => b.depth - a.depth);
    for (const item of items) item.draw();
  }

  drawPine(tree) {
    const base = this.project(tree.x, tree.h, tree.z);
    if (!base) return;
    const s = base.scale * tree.size;
    if (s < 2.5) return;
    const ctx = this.ctx;
    const green = tree.tone > 0.5 ? "#1c5433" : "#27693e";
    const lite = tree.tone > 0.5 ? "#2f7d49" : "#3a9155";
    // Ground shadow sells the tree standing in real light.
    ctx.fillStyle = "rgba(18,34,24,0.34)";
    ctx.beginPath(); ctx.ellipse(base.x + s*0.16, base.y, s*0.4, s*0.07, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#4a3826";
    ctx.fillRect(base.x - s * 0.035, base.y - s * 0.24, s * 0.07, s * 0.24);
    for (let tier = 0; tier < 4; tier++) {
      const w = s * (0.46 - tier * 0.095);
      const yBase = base.y - s * (0.14 + tier * 0.21);
      // Sunlit half / shaded half per tier.
      ctx.beginPath(); ctx.moveTo(base.x - w, yBase); ctx.lineTo(base.x, yBase - s * 0.4);
      ctx.lineTo(base.x, yBase); ctx.closePath(); ctx.fillStyle = green; ctx.fill();
      ctx.beginPath(); ctx.moveTo(base.x, yBase - s * 0.4); ctx.lineTo(base.x + w, yBase);
      ctx.lineTo(base.x, yBase); ctx.closePath();
      ctx.fillStyle = tier === 3 ? "#46a35e" : lite; ctx.fill();
    }
  }

  drawCabin(cabin, time) {
    const w = 13, d = 10, hgt = 6.5;
    const cos = Math.cos(cabin.rot), sin = Math.sin(cabin.rot);
    const local = (lx, ly, lz) => [
      cabin.x + lx * cos - lz * sin, cabin.h + ly, cabin.z + lx * sin + lz * cos];
    const wall = cabin.camp ? "#8a5a34" : "#7c6248";
    this.poly([local(-w/2, 0, -d/2), local(w/2, 0, -d/2), local(w/2, hgt, -d/2), local(-w/2, hgt, -d/2)], wall);
    this.poly([local(w/2, 0, -d/2), local(w/2, 0, d/2), local(w/2, hgt, d/2), local(w/2, hgt, -d/2)], shade(wall, 0.78));
    // Pitched roof: two slopes + gable, snow-dusted ridge.
    const roofC = cabin.camp ? "#7a4a30" : "#5d3b2e";
    this.poly([local(-w/2-1.5,hgt,-d/2-1.3), local(w/2+1.5,hgt,-d/2-1.3),
      local(w/2+1.5,hgt+3.4,0), local(-w/2-1.5,hgt+3.4,0)], shade(roofC,1.18));
    this.poly([local(w/2+1.5,hgt,d/2+1.3), local(-w/2-1.5,hgt,d/2+1.3),
      local(-w/2-1.5,hgt+3.4,0), local(w/2+1.5,hgt+3.4,0)], shade(roofC,0.8));
    this.poly([local(w/2,hgt,-d/2), local(w/2,hgt,d/2), local(w/2,hgt+3.2,0)], shade(wall,0.9));
    this.poly([local(-w/2-1.5,hgt+3.4,0), local(w/2+1.5,hgt+3.4,0),
      local(w/2+1.5,hgt+3.75,0.9), local(-w/2-1.5,hgt+3.75,0.9)], "#eef2f4");
    // Door + second window + chimney with drifting smoke.
    this.poly([local(-4.4,0,-d/2-0.12),local(-2.2,0,-d/2-0.12),local(-2.2,4.4,-d/2-0.12),local(-4.4,4.4,-d/2-0.12)],"#463322");
    const win2=this.project(...local(-0.6,3.6,-d/2-0.12));
    if(win2&&win2.scale>0.35){const c2=this.ctx;c2.fillStyle="rgba(255,214,140,0.92)";
      c2.fillRect(win2.x-win2.scale,win2.y-win2.scale*1.2,win2.scale*2,win2.scale*2.4);}
    const ch=local(3.6,hgt+3.1,0);
    this.poly([local(3.0,hgt+1.8,-0.8),local(4.2,hgt+1.8,-0.8),local(4.2,hgt+4.4,-0.8),local(3.0,hgt+4.4,-0.8)],"#6e5a4a");
    const ctxS=this.ctx;
    for(let i=0;i<4;i++){const rise=((time*5+i*17+cabin.x)%52);
      const p=this.project(ch[0]+rise*0.5,ch[1]+2.4+rise,ch[2]);
      if(!p)continue;ctxS.beginPath();ctxS.arc(p.x,p.y,Math.max(1.6,p.scale*(2+rise*0.13)),0,Math.PI*2);
      ctxS.fillStyle=`rgba(236,234,230,${0.3*(1-rise/52)})`;ctxS.fill();}
    // One lit window per cabin: somebody is awake down there.
    const win = this.project(...local(2.5, 3.4, -d / 2 - 0.1));
    if (win && win.scale > 0.35) {
      const ctx = this.ctx;
      const flicker = 0.8 + 0.2 * Math.sin(time * 5 + cabin.x);
      ctx.fillStyle = `rgba(255,196,96,${flicker})`;
      ctx.fillRect(win.x - win.scale * 1.1, win.y - win.scale * 1.4, win.scale * 2.2, win.scale * 2.8);
    }
  }

  drawTower(time) {
    const { x, z } = VALLEY.fireTower;
    const base = groundHeight(x, z);
    const legTop = base + 34;
    for (const [ox, oz] of [[-7, -7], [7, -7], [7, 7], [-7, 7]]) {
      this.poly([[x + ox, base, z + oz], [x + ox * 0.45, legTop, z + oz * 0.45],
        [x + ox * 0.45 + 1.4, legTop, z + oz * 0.45], [x + ox + 1.4, base, z + oz]], "#5a4632");
    }
    // Cross braces.
    this.poly([[x - 7, base + 4, z - 7], [x + 3.2, legTop - 2, z - 3.2],
      [x + 4.4, legTop - 2, z - 3.2], [x - 5.6, base + 4, z - 7]], "#6b543c");
    this.poly([[x + 7, base + 4, z - 7], [x - 3.2, legTop - 2, z - 3.2],
      [x - 2, legTop - 2, z - 3.2], [x + 8.4, base + 4, z - 7]], "#6b543c");
    // Cabin with a glass band and a red roof.
    this.poly([[x - 8, legTop, z - 8], [x + 8, legTop, z - 8], [x + 8, legTop + 8, z - 8], [x - 8, legTop + 8, z - 8]], "#8a6a48");
    this.poly([[x + 8, legTop, z - 8], [x + 8, legTop, z + 8], [x + 8, legTop + 8, z + 8], [x + 8, legTop + 8, z - 8]], "#755a3d");
    this.poly([[x - 8, legTop + 4.6, z - 8.15], [x + 8, legTop + 4.6, z - 8.15],
      [x + 8, legTop + 7.4, z - 8.15], [x - 8, legTop + 7.4, z - 8.15]], "rgba(170,220,240,0.85)");
    this.poly([[x - 10, legTop + 8, z - 10], [x + 10, legTop + 8, z - 10],
      [x, legTop + 14, z]], "#9c3b2e");
    this.poly([[x + 10, legTop + 8, z - 10], [x + 10, legTop + 8, z + 10],
      [x, legTop + 14, z]], "#843125");
    const beacon = this.project(x, legTop + 15.5, z);
    if (beacon) {
      const ctx = this.ctx;
      const pulse = 0.5 + 0.5 * Math.sin(time * 4);
      ctx.beginPath();
      ctx.arc(beacon.x, beacon.y, Math.max(2, beacon.scale * 2.4), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,90,60,${0.45 + pulse * 0.55})`;
      ctx.fill();
    }
  }

  drawCamp(time, sortie) {
    const { x, z } = VALLEY.camp;
    const base = groundHeight(x, z);
    // Tents.
    for (let i = 0; i < 4; i++) {
      const tx = x + Math.cos(i * 1.9) * 42;
      const tz = z + Math.sin(i * 1.9) * 42;
      const th = groundHeight(tx, tz);
      this.poly([[tx - 7, th, tz], [tx, th + 6.5, tz], [tx + 7, th, tz]], i % 2 ? "#c46a2d" : "#b8542a");
    }
    // Smoke from the campfire, drifting east.
    const ctx = this.ctx;
    for (let i = 0; i < 9; i++) {
      const rise = ((time * 6 + i * 13) % 95);
      const p = this.project(x + rise * 0.55, base + 6 + rise, z + Math.sin(i * 2.4) * 4);
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2, p.scale * (3 + rise * 0.16)), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(232,230,226,${0.34 * (1 - rise / 95)})`;
      ctx.fill();
    }
    // The drop target: a dashed amber circle the size of the scoring zone.
    if (sortie.current && sortie.current.id === "drop") {
      const pts = [];
      for (let i = 0; i <= 44; i++) {
        const a = (i / 44) * Math.PI * 2;
        const px = x + Math.cos(a) * 150;
        const pz = z + Math.sin(a) * 150;
        pts.push(this.project(px, groundHeight(px, pz) + 1.5, pz));
      }
      ctx.beginPath();
      let pen = false;
      pts.forEach((p, i) => {
        if (!p || i % 4 === 3) { pen = false; return; }
        if (!pen) { ctx.moveTo(p.x, p.y); pen = true; } else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = "rgba(255,179,64,0.95)";
      ctx.lineWidth = 3;
      ctx.stroke();
      // A light pillar so the camp can be found from altitude.
      const top = this.project(x, base + 210, z);
      const bot = this.project(x, base, z);
      if (top && bot) {
        ctx.beginPath();
        ctx.moveTo(bot.x, bot.y);
        ctx.lineTo(top.x, top.y);
        ctx.strokeStyle = "rgba(255,170,70,0.35)";
        ctx.lineWidth = Math.max(2, bot.scale * 3);
        ctx.stroke();
      }
    }
  }

  drawProp(prop) {
    const base = this.project(prop.x, prop.h, prop.z);
    if (!base) return;
    const s = base.scale * prop.size;
    if (s < 2) return;
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(18,34,24,0.30)";
    ctx.beginPath(); ctx.ellipse(base.x + s*0.22, base.y, s*0.55, s*0.1, 0, 0, Math.PI*2); ctx.fill();
    if (prop.kind === "rock") {
      const grey = prop.tone > 0.5 ? "#7d8894" : "#66727e";
      ctx.fillStyle = grey;
      ctx.beginPath();
      ctx.moveTo(base.x - s*0.6, base.y); ctx.lineTo(base.x - s*0.25, base.y - s*0.75);
      ctx.lineTo(base.x + s*0.2, base.y - s*0.95); ctx.lineTo(base.x + s*0.62, base.y - s*0.3);
      ctx.lineTo(base.x + s*0.5, base.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.moveTo(base.x - s*0.25, base.y - s*0.75); ctx.lineTo(base.x + s*0.2, base.y - s*0.95);
      ctx.lineTo(base.x + s*0.28, base.y - s*0.55); ctx.lineTo(base.x - s*0.05, base.y - s*0.45);
      ctx.closePath(); ctx.fill();
    } else {
      // Shrub: three overlapping canopy blobs, sunlit top.
      for (const [ox, oy, r, col] of [[-0.3,0.32,0.42,"#2c6e3e"],[0.3,0.3,0.4,"#35804a"],[0,0.55,0.46,"#43a35c"]]) {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.ellipse(base.x + ox*s, base.y - oy*s, r*s, r*s*0.72, 0, 0, Math.PI*2); ctx.fill();
      }
    }
  }

  drawCloudShadow(cloud, time) {
    const drift = ((time * 14 + cloud.x) % 18000 + 18000) % 18000 - 9000;
    const p = this.project(drift + 260, groundHeight(drift, cloud.z) + 2, cloud.z + 180);
    if (!p) return;
    const w = p.scale * cloud.size;
    if (w < 20) return;
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(20,36,44,0.16)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y, w*0.72, w*0.16, 0, 0, Math.PI*2); ctx.fill();
  }

  // Boats, dock and buoys: the lake is lived on, not just looked at.
  drawLakeLife(time) {
    const lake = VALLEY.lake;
    const boats = [[-260, -420, 0.4], [330, 260, -0.7], [-90, 720, 1.9]];
    for (const [ox, oz, rot] of boats) {
      const x = lake.x + ox + Math.sin(time*0.24 + ox)*14;
      const z = lake.z + oz + Math.cos(time*0.19 + oz)*10;
      const bob = Math.sin(time*1.6 + ox)*0.7;
      const c = Math.cos(rot), sn = Math.sin(rot);
      const L = (lx, ly, lz) => [x + lx*c - lz*sn, lake.level + ly + bob, z + lx*sn + lz*c];
      this.poly([L(-16,0,-5), L(16,0,-5), L(11,4.5,0), L(-11,4.5,0)], "#8a4a34");
      this.poly([L(-16,0,5), L(16,0,5), L(11,4.5,0), L(-11,4.5,0)], "#6e3a28");
      this.poly([L(0,4,0), L(0,26,0), L(13,5,0)], "rgba(246,240,226,0.95)");
      this.poly([L(0,4,0), L(0,22,0), L(-10,5,0)], "rgba(232,220,200,0.9)");
      const wake = this.project(x - 26*c, lake.level + 0.5, z - 26*sn);
      if (wake) { const ctx=this.ctx; ctx.strokeStyle="rgba(230,246,252,0.4)";
        ctx.lineWidth=Math.max(1,wake.scale*1.4); ctx.beginPath();
        ctx.ellipse(wake.x, wake.y, Math.max(4,wake.scale*26), Math.max(1.5,wake.scale*4), 0, 0, Math.PI*2); ctx.stroke(); }
    }
    // Dock planks + posts on the east shore, red buoys in the channel.
    const dx0 = lake.x + lake.radiusX*0.82, dz0 = lake.z + 180;
    for (let i = 0; i < 7; i++)
      this.poly([[dx0-i*17, lake.level+2.2, dz0-7],[dx0-i*17-15, lake.level+2.2, dz0-7],
        [dx0-i*17-15, lake.level+2.2, dz0+7],[dx0-i*17, lake.level+2.2, dz0+7]],
        i % 2 ? "#7c5c3c" : "#8d6a44");
    for (let i = 0; i < 5; i++) {
      const p = this.project(lake.x - 420 + i*210, lake.level + 2 + Math.sin(time*2+i*1.8)*0.8, lake.z - 120 + i*90);
      if (!p) continue;
      const ctx=this.ctx; ctx.fillStyle="#d8402e";
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, p.scale*3.2), 0, Math.PI*2); ctx.fill();
      ctx.fillStyle="#fff"; ctx.fillRect(p.x-Math.max(1,p.scale*1.2), p.y-Math.max(1,p.scale*0.7),
        Math.max(2,p.scale*2.4), Math.max(1,p.scale*1.4));
    }
  }

  // Village life: water tower, hay bales, fences, power poles + wires,
  // a bridge where the road crosses the river.
  drawVillageLife(time) {
    const v = VALLEY.village;
    const vh = groundHeight(v.x, v.z);
    // Water tower on four legs with a banded tank.
    const tx = v.x + 210, tz = v.z - 260, th = groundHeight(tx, tz);
    for (const [ox, oz] of [[-11,-11],[11,-11],[11,11],[-11,11]])
      this.poly([[tx+ox,th,tz+oz],[tx+ox*0.55,th+52,tz+oz*0.55],
        [tx+ox*0.55+2,th+52,tz+oz*0.55],[tx+ox+2,th,tz+oz]], "#5d4c38");
    this.poly([[tx-19,th+52,tz-19],[tx+19,th+52,tz-19],[tx+19,th+78,tz-19],[tx-19,th+78,tz-19]], "#9fb4bc");
    this.poly([[tx+19,th+52,tz-19],[tx+19,th+52,tz+19],[tx+19,th+78,tz+19],[tx+19,th+78,tz-19]], "#7e949e");
    this.poly([[tx-19,th+64,tz-19.4],[tx+19,th+64,tz-19.4],[tx+19,th+69,tz-19.4],[tx-19,th+69,tz-19.4]], "#c44a34");
    this.poly([[tx-21,th+78,tz-21],[tx+21,th+78,tz-21],[tx,th+92,tz]], "#6b7d86");
    // Hay bales scattered on the meadow fields.
    for (let i = 0; i < 14; i++) {
      const bx = v.x + (hash01(i*41+7)-0.5)*1500, bz = v.z + (hash01(i*43+9)-0.5)*2100;
      const bh = groundHeight(bx, bz);
      if (bh > 175) continue;
      const p = this.project(bx, bh + 4, bz);
      if (!p || p.scale < 0.06) continue;
      const ctx=this.ctx, r = Math.max(2.5, p.scale*7);
      ctx.fillStyle="#d9b45e"; ctx.beginPath(); ctx.ellipse(p.x,p.y,r,r*0.78,0,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle="rgba(150,116,44,0.7)"; ctx.lineWidth=Math.max(1,p.scale*1.2);
      ctx.beginPath(); ctx.ellipse(p.x,p.y,r*0.55,r*0.42,0,0,Math.PI*2); ctx.stroke();
      ctx.fillStyle="rgba(18,34,24,0.28)";
      ctx.beginPath(); ctx.ellipse(p.x+r*0.3,p.y+r*0.72,r*0.9,r*0.2,0,0,Math.PI*2); ctx.fill();
    }
    // Power poles marching with the road, sagging wires between.
    const ctx=this.ctx; let prevTop = null;
    for (let z = -900; z < 11800; z += 680) {
      const bend = Math.sin(z*0.00035)*420 + 348;
      const gh = groundHeight(bend, z);
      const bot = this.project(bend, gh, z), top = this.project(bend, gh + 30, z);
      if (bot && top && top.scale > 0.03) {
        ctx.strokeStyle="#4c3d2c"; ctx.lineWidth=Math.max(1, top.scale*2.2);
        ctx.beginPath(); ctx.moveTo(bot.x,bot.y); ctx.lineTo(top.x,top.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(top.x-top.scale*9, top.y+top.scale*3);
        ctx.lineTo(top.x+top.scale*9, top.y+top.scale*3); ctx.stroke();
        if (prevTop && top.scale > 0.09) {
          const sag = Math.min(13, Math.hypot(top.x-prevTop.x, top.y-prevTop.y) * 0.045);
          ctx.strokeStyle="rgba(30,34,40,0.5)"; ctx.lineWidth=1;
          ctx.beginPath(); ctx.moveTo(prevTop.x, prevTop.y);
          ctx.quadraticCurveTo((prevTop.x+top.x)/2, Math.max(prevTop.y,top.y)+sag, top.x, top.y);
          ctx.stroke();
        }
        prevTop = top;
      } else prevTop = null;
    }
    // Bridge: road deck + rails over the river near the village.
    const bz = 3050, bendB = Math.sin(bz*0.00035)*420;
    const rx0 = bendB - 330, roadX = bendB + 300;
    const deckY = Math.max(groundHeight(rx0,bz), groundHeight(rx0+330,bz)) + 7;
    const bridgeEnd = rx0 + 330;
    this.poly([[rx0-70,deckY,bz-16],[bridgeEnd,deckY,bz-16],[bridgeEnd,deckY,bz+16],[rx0-70,deckY,bz+16]], "#6d6a64");
    for (const side of [-16, 16]) {
      this.poly([[rx0-70,deckY+3.4,bz+side],[bridgeEnd,deckY+3.4,bz+side],
        [bridgeEnd,deckY+4.6,bz+side],[rx0-70,deckY+4.6,bz+side]], "#c8ccd0");
      for (let i = 0; i <= 10; i++) {
        const px = rx0 - 70 + (bridgeEnd + 70 - rx0) * i / 10;
        this.poly([[px,deckY,bz+side],[px+2.4,deckY,bz+side],[px+2.4,deckY+4.6,bz+side],[px,deckY+4.6,bz+side]], "#8b939c");
      }
    }
    for (const px of [rx0-30, rx0+150, rx0+330]) {
      const gh = groundHeight(px, bz);
      this.poly([[px,gh,bz-13],[px+13,gh,bz-13],[px+13,deckY,bz-13],[px,deckY,bz-13]], "#7d7a72");
    }
    void vh; void time;
  }

  // A loose bird flock working the valley thermals.
  drawBirds(plane, time) {
    const ctx=this.ctx;
    for (let i = 0; i < 9; i++) {
      const a = time*0.11 + i*0.7;
      const cx = plane.x + Math.sin(a)*620 + (i%3-1)*90;
      const cz = plane.z + 900 + Math.cos(a*0.8)*420 + ((i/3)|0)*110;
      const cy = plane.y + 55 + Math.sin(time*0.7+i*1.9)*16;
      const p = this.project(cx, cy, cz);
      if (!p) continue;
      const s = Math.max(2.2, p.scale*4.6), flap = Math.sin(time*7+i*2.3)*s*0.55;
      ctx.strokeStyle="rgba(28,38,48,0.62)"; ctx.lineWidth=Math.max(1.2,p.scale*1.6);
      ctx.beginPath();
      ctx.moveTo(p.x-s, p.y-flap); ctx.quadraticCurveTo(p.x-s*0.4, p.y+s*0.25, p.x, p.y);
      ctx.quadraticCurveTo(p.x+s*0.4, p.y+s*0.25, p.x+s, p.y-flap);
      ctx.stroke();
    }
  }

  drawRing(mission, time) {
    const ctx = this.ctx;
    const pts = [];
    for (let i = 0; i <= 56; i++) {
      const a = (i / 56) * Math.PI * 2;
      pts.push(this.project(
        mission.x + Math.cos(a) * mission.radius,
        mission.y + Math.sin(a) * mission.radius,
        mission.z));
    }
    if (pts.some((p) => !p)) return;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = "rgba(255,190,90,0.10)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,140,40,0.55)";
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.strokeStyle = "#ffb340";
    ctx.lineWidth = 6;
    ctx.stroke();
    // Chasing lights around the rim show the way through.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + time * 1.6;
      const p = this.project(
        mission.x + Math.cos(a) * mission.radius,
        mission.y + Math.sin(a) * mission.radius, mission.z);
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2.2, p.scale * 2.6), 0, Math.PI * 2);
      ctx.fillStyle = "#ffe9bd";
      ctx.fill();
    }
  }

  drawCrate(crate) {
    const ctx = this.ctx;
    const p = this.project(crate.x, crate.y, crate.z);
    if (!p) return;
    const s = Math.max(5, p.scale * 5.6);
    if (!crate.landed) {
      // Parachute canopy and lines.
      ctx.beginPath();
      ctx.arc(p.x, p.y - s * 2.6, s * 2.5, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = "#e8e2d4";
      ctx.fill();
      ctx.strokeStyle = "rgba(60,50,40,0.8)";
      ctx.lineWidth = 1;
      for (const off of [-2.4, -0.8, 0.8, 2.4]) {
        ctx.beginPath();
        ctx.moveTo(p.x + off * s, p.y - s * 2.6);
        ctx.lineTo(p.x, p.y - s * 0.4);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "#9a6a38";
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.strokeStyle = "#6e4a24";
    ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.beginPath();
    ctx.moveTo(p.x - s / 2, p.y);
    ctx.lineTo(p.x + s / 2, p.y);
    ctx.stroke();
  }

  drawCloud(cloud, time = 0) {
    const drift = ((time * 14 + cloud.x) % 18000 + 18000) % 18000 - 9000;
    const p = this.project(drift, cloud.y, cloud.z);
    if (!p) return;
    const ctx = this.ctx;
    const w = p.scale * cloud.size;
    if (w < 14) return;
    // Shadowed belly first, then lit puffs stacked above it.
    ctx.fillStyle = "rgba(96,110,138,0.30)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y + w*0.07, w*0.62, w*0.13, 0, 0, Math.PI*2); ctx.fill();
    for (let i = 0; i < 8; i++) {
      const ox = (i - 3.5) * w * 0.17;
      const oy = Math.sin(i * 2.1) * w * 0.055 - (i%3)*w*0.045;
      const r = w * (0.21 - Math.abs(i - 3.5) * 0.028);
      const grad = ctx.createRadialGradient(p.x + ox, p.y + oy - r * 0.35, r * 0.1, p.x + ox, p.y + oy, r);
      grad.addColorStop(0, "rgba(255,250,240,0.78)");
      grad.addColorStop(0.55, "rgba(248,232,216,0.45)");
      grad.addColorStop(1, "rgba(240,220,205,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, r * 1.5, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  draw(state) {
    const { plane, sortie, mode, time, dt, wingman, profile, rival, thermals } = state;
    this.vis = profile ? profile.vis : 1;
    this.camera(plane, mode, dt);
    this.drawSky(plane);
    this.drawTerrain();
    this.drawLakeAndStrips(time);
    this.drawObjects(plane, sortie, time);
    if (thermals) for (const th of thermals) {
      const base = this.project(th.x, 60, th.z), top = this.project(th.x, 560, th.z);
      if (!base || !top) continue;
      const ctx = this.ctx; ctx.save();
      for (let i = 0; i < 5; i++) {
        const f = ((time * 0.14 + i / 5) % 1);
        const y = base.y + (top.y - base.y) * f;
        const r = Math.max(6, (base.scale || 40) * 0.9 * (0.5 + f));
        ctx.strokeStyle = `rgba(255,214,120,${0.55 * (1 - f)})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(base.x, y, r, r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,226,138,0.95)"; ctx.font = "700 14px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`♨ ${th.name} +${th.lift} m/s`, top.x, top.y - 8);
      ctx.restore();
    }
    if (mode === "cockpit") {
      drawCockpitFrame(this.ctx, this.W, this.H, plane, time);
    } else {
      if (wingman && wingman.x !== undefined) {
        // Pip on the right wing: same stealth-fighter shape, grey-teal
        // paint with amber flash so the pair reads as one flight.
        drawAircraft(this.ctx, this.project, wingman, time,
          { body: "#5f7d84", dark: "#42565e", trim: "#ffb340", top: "#93aeb4" });
        const tag = this.project(wingman.x, wingman.y + 4.2, wingman.z);
        if (tag) {
          this.ctx.font = "700 15px system-ui, sans-serif";
          this.ctx.textAlign = "center";
          this.ctx.fillStyle = "rgba(10,24,34,0.72)";
          this.ctx.beginPath(); this.ctx.roundRect(tag.x - 26, tag.y - 20, 52, 22, 6); this.ctx.fill();
          this.ctx.fillStyle = "#ffe9bd"; this.ctx.fillText("Pip ▸", tag.x, tag.y - 4);
        }
      }
      if (rival && rival.x !== undefined) {
        drawAircraft(this.ctx, this.project, rival, time,
          { body: "#8e3a7d", dark: "#5c2450", trim: "#ffb3e2", top: "#c98bb8" });
        const tag = this.project(rival.x, rival.y + 4.2, rival.z);
        if (tag) {
          this.ctx.font = "700 15px system-ui, sans-serif"; this.ctx.textAlign = "center";
          this.ctx.fillStyle = "rgba(34,10,30,0.78)";
          this.ctx.beginPath(); this.ctx.roundRect(tag.x - 62, tag.y - 20, 124, 22, 6); this.ctx.fill();
          this.ctx.fillStyle = "#ffb3e2"; this.ctx.fillText("Mara ▸ RIVAL", tag.x, tag.y - 4);
        }
      }
      drawAircraft(this.ctx, this.project, plane, time);
    }
    this.drawGrade();
  }

  // Colour grade pass: warm centre, deepened corners. HUD is drawn
  // after the scene, so instruments stay at full contrast on top.
  drawGrade() {
    const ctx = this.ctx;
    const v = ctx.createRadialGradient(
      this.W / 2, this.H * 0.46, this.H * 0.42,
      this.W / 2, this.H * 0.52, this.H * 1.05);
    v.addColorStop(0, "rgba(255,190,110,0.05)");
    v.addColorStop(0.62, "rgba(10,20,38,0)");
    v.addColorStop(1, "rgba(6,12,26,0.34)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, this.W, this.H);
  }
}

function mix(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}
function css(rgb) {
  return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k);
  const g = Math.round(((n >> 8) & 255) * k);
  const b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}
